"use strict";
// The default tests run with in-memory HTTP and a simulated Chrome worker.
// Set BROWSER_LINK_REAL=1 for a local-only HTTP transport check, with no browser.
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const {EventEmitter,once}=require("node:events");
const {randomUUID,createHash}=require("node:crypto");
const {setImmediate:next}=require("node:timers/promises");
const desktop=file=>fs.readFileSync(path.join(__dirname,"..",file),"utf8");
const extension=file=>fs.readFileSync(path.join(__dirname,"../网页联动",file),"utf8");
const manifest=JSON.parse(extension("manifest.json"));
const id=createHash("sha256").update(Buffer.from(manifest.key,"base64")).digest("hex")
  .slice(0,32).replace(/./g,c=>String.fromCharCode(97+parseInt(c,16)));
const origin="chrome-extension://"+id, endpoint="http://127.0.0.1:47381/v1/clock";

test("only explicit tab access and loopback; bundled page code matches the app",()=>{
  assert.deepEqual(manifest.permissions,["activeTab","scripting"]);
  assert.deepEqual(manifest.host_permissions,["http://127.0.0.1/*"]);
  assert.ok(!manifest.content_scripts);
  assert.equal(extension("page-pause.js"),desktop("page-pause.js"));
  assert.equal(manifest.background.service_worker,"worker.js");
});

async function setup(t) {
  let ready,post;
  const shim={createServer(options,handle){
    if (process.env.BROWSER_LINK_REAL==="1") {
      const server=require("node:http").createServer(options,handle);
      ready=once(server,"listening");
      post=(url,options,from=origin)=>fetch(url,{...options,headers:{origin:from}});
      return server;
    }
    post=(url,options,from=origin)=>new Promise((resolve,reject)=>{
      const req=Object.assign(new EventEmitter(),{
        socket:{remoteAddress:"127.0.0.1"},method:options.method,url:new URL(url).pathname,
        headers:{host:new URL(url).host,origin:from,"content-type":"text/plain",
          "content-length":String(Buffer.byteLength(options.body))}
      });
      const headers={},res=Object.assign(new EventEmitter(),{
        setHeader(key,value){headers[key]=value;},
        writeHead(status){this.status=status;return this;},
        end(body=""){
          headers["content-length"]=String(Buffer.byteLength(body));
          resolve(new Response(body,{status:this.status||200,headers}));
          res.emit("close");
        }
      });
      options.signal?.addEventListener("abort",()=>{res.emit("close");reject(new Error("abort"));},{once:true});
      handle(req,res);
      req.emit("data",Buffer.from(options.body));
      req.emit("end");
    });
    return Object.assign(new EventEmitter(),{
      listen(port,host,fn){assert.equal(host,"127.0.0.1");assert.equal(port,47381);fn();},
      setTimeout(){},unref(){},close(){}
    });
  }};
  const module={exports:{}};
  vm.runInNewContext(desktop("browser-link.cjs"),{module,setTimeout,clearTimeout,
    require(name){assert.equal(name,"node:http");return shim;}});
  const link=module.exports.createBrowserLink();
  t.after(()=>link.close());
  await ready;
  return {link,post};
}

test("rejects foreign origin and invalid receipts; cancellation wins over stale acknowledgements",async t=>{
  const {link,post}=await setup(t);
  const session=randomUUID();
  const send=(tuple,from)=>post(endpoint,{method:"POST",body:JSON.stringify(tuple)},from);
  assert.equal(await link.hold("unpaired"),false);
  assert.equal((await send([session,-1,"hello"],"https://example.org")).status,403);
  assert.equal((await send([{toString:null},0,"hello"])).status,400);
  const [rev,initial]=await (await send([session,-1,"hello"])).json();
  assert.equal(initial,"release");
  assert.equal((await (await send([randomUUID(),-1,"hello"])).json())[1],"end");
  const response=send([session,rev,"idle"]);
  const result=link.hold("first");
  const [sent,command]=await (await response).json();
  assert.equal(command,"hold");
  link.release("first");
  assert.equal(await result,false);
  const [,action]=await (await send([session,sent,"held"])).json();
  assert.equal(action,"release");
  await send([session,sent,"bye"]);
  assert.equal(await link.hold("after disconnect"),false);
});

test("a missing page receipt fails closed and the next poll releases even a late pause",async t=>{
  const {link,post}=await setup(t);
  const session=randomUUID();
  const poll=async (id,status)=>(await post(endpoint,{
    method:"POST",body:JSON.stringify([session,id,status])
  })).json();
  const [initial]=await poll(-1,"hello");
  const nextCommand=poll(initial,"idle");
  const result=link.hold("unacknowledged");
  const [sent,action]=await nextCommand;
  assert.equal(action,"hold");
  assert.equal(await result,false);
  assert.equal((await poll(sent,"held"))[1],"release");
});

async function worker(t) {
  const {link,post}=await setup(t);
  const events={},calls=[],badges=[],outgoing=[];
  function on(name){return {addListener(f){events[name]=f;}};}
  const tab={windowId:42,id:123,active:true,url:"https://example.org/movie/private"};
  const win={focused:true};
  const chrome={
    action:{onClicked:on("click"),setBadgeText: async e=>badges.push(e.text),setTitle:async()=>{}},
    windows:{onFocusChanged:on("focus"),get:async()=>win},
    tabs:{get:async()=>tab,onActivated:on("activate"),onUpdated:on("update"),
      onDetached:on("detach"),onReplaced:on("replace"),onRemoved:on("remove")},
    runtime:{onSuspend:on("suspend")},
    scripting:{executeScript:async e=>{
      if (!e.args) return [{documentId:"original"}];
      calls.push(e);
      return [{result:{ok:true}}];
    }}
  };
  const context=vm.createContext({chrome,crypto:{randomUUID},AbortSignal,AbortController,
    setTimeout,clearTimeout,importScripts(name){vm.runInContext(extension(name),context);},
    fetch(url,options){
      outgoing.push({url,body:options.body});
      return post(url,options);
    }});
  vm.runInContext(extension("worker.js"),context);
  t.after(()=>events.suspend());
  assert.equal(outgoing.length,0);
  events.click(tab);
  await wait(()=>badges.includes("连"));
  return {link,events,tab,win,calls,badges,outgoing};
}
async function wait(condition) {
  const until=Date.now()+1800;
  while (!condition()) {
    if (Date.now()>until) assert.fail("Expected worker state was not reached");
    await next();
  }
}

test("worker renews a lease on one document, never shares page content and releases on mouse-up",async t=>{
  const {link,events,tab,calls,badges,outgoing}=await worker(t);
  assert.equal(await link.hold("desktop-only"),true);
  assert.equal(await link.hold("desktop-only"),true);
  assert.equal(calls.length,1);
  assert.equal(calls[0].target.tabId,tab.id);
  assert.deepEqual(Array.from(calls[0].target.documentIds),["original"]);
  assert.equal(calls[0].world,"MAIN");
  assert.equal(calls[0].func.name,"pagePause");
  const token=calls[0].args[0];
  assert.equal(calls[0].args[1],true);
  assert.notEqual(token,"desktop-only");
  link.release("stale");
  await new Promise(resolve=>setTimeout(resolve,2080));
  assert.ok(calls.length>=2);
  assert.equal(calls[1].args[0],token);
  assert.equal(calls[1].args[1],true);
  link.release("desktop-only");
  await wait(()=>calls.at(-1).args[1]===false);
  assert.equal(calls.at(-1).args[0],token);
  assert.equal(await link.hold("next"),true);
  events.activate({windowId:tab.windowId,tabId:999});
  assert.equal(calls.at(-1).args[1],false);
  assert.equal(badges.at(-1),"");
  for (const message of outgoing) {
    assert.equal(message.url,endpoint);
    assert.ok(message.body.length<90);
    assert.doesNotMatch(message.body,/movie|desktop-only|private|example/);
    assert.ok(!message.body.includes(token));
  }
});

test("losing focus restores the page, and navigation or record stop ends the connection",async t=>{
  const {link,events,tab,win,calls,badges}=await worker(t);
  assert.equal(await link.hold("first"),true);
  win.focused=false;
  events.focus(-1);
  assert.equal(calls.at(-1).args[1],false);
  link.release("first");
  assert.equal(await link.hold("second"),false);
  win.focused=true;
  assert.equal(await link.hold("third"),true);
  events.update(tab.id,{status:"loading"});
  assert.equal(calls.at(-1).args[1],false);
  assert.equal(badges.at(-1),"");
});

test("ending a recording restores a held tab with no new user action",async t=>{
  const {link,calls,badges}=await worker(t);
  assert.equal(await link.hold("first"),true);
  link.close();
  await wait(()=>badges.at(-1)==="");
  assert.equal(calls.at(-1).args[1],false);
  assert.equal(await link.hold("again"),false);
});
