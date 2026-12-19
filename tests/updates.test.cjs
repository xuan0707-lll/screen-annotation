"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { createUpdates } = require("../updates.cjs");

const home = "https://github.com/xuan0707-lll/screen-annotation";
const sha = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
function release(version, target="win-x64") {
  const name = "Screen-Annotation-v"+version+"-"+target+".zip";
  return {tag_name:"v"+version, name:"屏幕批注 v"+version+" · 可滚动批注", draft:false, prerelease:false,
    assets:[{name, state:"uploaded", size:3, digest:"sha256:"+sha, browser_download_url:home+"/releases/download/v"+version+"/"+name}]};
}
function client(options={}) {
  const releases=options.releases || [release("0.2.3")];
  return createUpdates({platform:"win32",arch:"x64",current:"0.2.2",
    session:{fetch:async()=>Response.json(releases)}, ...options});
}

test("手动检查按系统、架构和版本号找正式版，Mac 不会收到 Windows 独有的更新",async()=>{
  const releases=[release("0.2.9"),release("0.2.3","mac-arm64"), release("0.2.10"),
    {...release("9.0.0"),prerelease:true},{...release("9.1.0"),draft:true},release("0.2.11-beta.1")];
  const windows = client({releases});
  await windows.check();
  assert.equal(windows.state().phase,"available");
  assert.equal(windows.state().version,"0.2.10");
  assert.equal(windows.state().summary,"可滚动批注");
  const mac=client({releases,platform:"darwin",arch:"arm64",current:"0.2.3"});
  await mac.check();
  assert.equal(mac.state().phase,"current");
  assert.equal(mac.state().version,undefined);
});

test("没有受支持的正式包、校验码丢失或链接被替换时，不能误报最新版或允许下载",async()=>{
  for (const patch of [{digest:null},{browser_download_url:"https://example.org/update.zip"},
    {state:"open"},{size:0},{name:"Screen-Annotation-v0.2.3-win-arm64.zip"}]) {
    const entry=release("0.2.3");
    Object.assign(entry.assets[0],patch);
    const updates=client({releases:[entry]});
    await updates.check();
    assert.equal(updates.state().phase,"error");
    assert.ok(updates.state().message);
  }
  const unknown=client({platform:"linux"});
  await unknown.check();
  assert.equal(unknown.state().phase,"error");
});

test("公开接口限流时用同一仓库的正式发布页和附件校验值，不把预发布版当更新",async()=>{
  const entry=release("0.2.0","mac-arm64");
  const folder="/xuan0707-lll/screen-annotation/releases";
  const section=(version,badge="")=>'<section id="release-v'+version+'"><a href="'+folder+
    '/tag/v'+version+'">屏幕批注 v'+version+' · 边滚边画</a><span>'+badge+'</span></section>';
  const requests=[];
  const mac=client({platform:"darwin",arch:"arm64",current:"0.1.0",session:{fetch:async url=>{
    requests.push(url);
    if(url.startsWith('https://api.github.com/'))return new Response("rate limit",{status:403});
    if(url===home+"/releases")return new Response(section("0.3.0","Pre-release")+section("0.2.3","Latest")+section("0.2.0"));
    if(url.endsWith("/v0.2.3"))return new Response('<li><a href="'+folder+'/download/v0.2.3/Screen-Annotation-v0.2.3-win-x64.zip">Win</a></li>');
    if(url.endsWith("/v0.2.0"))return new Response('<li><a href="'+new URL(entry.assets[0].browser_download_url).pathname+'">Mac</a><span>sha256:'+sha+'</span></li>');
    throw Error(url);
  }}});
  await mac.check();
  assert.equal(mac.state().phase,"available");
  assert.equal(mac.state().version,"0.2.0");
  assert.equal(mac.state().summary,"边滚边画");
  assert.equal(requests.some(url=>url.includes('0.3.0')),false);
});

const fs=require("node:fs/promises");
const path=require("node:path");
const os=require("node:os");
const {EventEmitter}=require("node:events");
async function downloads(t,simulate,extra={}) {
  const directory=await fs.mkdtemp(path.join(os.tmpdir(),"screen-annotation-download-"));
  t.after(()=>fs.rm(directory,{recursive:true,force:true}));
  const events=[],requests=[];
  const session=Object.assign(new EventEmitter(),{
    fetch:async()=>Response.json([release("0.2.3")]),
    downloadURL(url) {
      requests.push(url);
      let output="",received=0;
      const item=Object.assign(new EventEmitter(),{
        setSavePath(file){output=file;},
        getURLChain:()=>[url,extra.redirect||"https://release-assets.githubusercontent.com/github-production-release-asset/1/x"],
        getTotalBytes:()=>3,getReceivedBytes:()=>received,
        cancel:()=>item.emit("done",{},"cancelled")
      });
      let prevented=false;
      session.emit("will-download",{preventDefault(){prevented=true}},item);
      if(!prevented) simulate({
        item,output,
        progress(n){received=n;item.emit("updated",{},"progressing")},
        finish(){item.emit("done",{},"completed")}
      });
    }
  });
  const updates=client({session,directory,notify:s=>events.push(s),...extra});
  await updates.check();
  return {updates,directory,events,requests};
}
test("用户选择下载后才传输，显示进度、核验原件并定位 ZIP，不运行安装包",async t=>{
  const {updates,directory,events,requests}=await downloads(t,async d=>{
    await fs.writeFile(d.output,"abc");
    d.progress(2);
    d.finish();
  });
  assert.equal(requests.length,0);
  await updates.download();
  assert.deepEqual(requests,[release("0.2.3").assets[0].browser_download_url]);
  assert.equal(updates.state().phase,"ready");
  assert.ok(events.some(s=>s.phase==="downloading" && s.received===2 && s.size===3));
  assert.ok(events.some(s=>s.phase==="verifying"));
  const file=path.join(directory,"Screen-Annotation-v0.2.3-win-x64.zip");
  assert.equal(updates.state().file,file);
  assert.equal(await fs.readFile(file,"utf8"),"abc");
  assert.deepEqual(await fs.readdir(directory),[path.basename(file)]);
});

test("校验失败不能留下伪装成安装包的文件，重试时不覆盖下载目录里同名文件",async t=>{
  let count=0;
  const {updates,directory}=await downloads(t,async d=>{
    await fs.writeFile(d.output,++count===1?"bad":"abc");
    d.finish();
  });
  await updates.download();
  assert.equal(updates.state().phase,"failed");
  assert.match(updates.state().message,/校验/);
  assert.deepEqual(await fs.readdir(directory),[]);
  const name=release("0.2.3").assets[0].name;
  const other=path.join(directory,name);
  await fs.writeFile(other,"another file");
  await updates.download();
  assert.equal(updates.state().phase,"ready");
  assert.equal(await fs.readFile(other,"utf8"),"another file");
  assert.equal(await fs.readFile(updates.state().file,"utf8"),"abc");
  assert.equal((await fs.readdir(directory)).length,2);
});

test("一次只下载一份，取消后清理临时文件并可以重试",async t=>{
  const started=Promise.withResolvers();
  const {updates,directory,requests}=await downloads(t,async d=>{
    await fs.writeFile(d.output,"a");
    d.progress(1);
    started.resolve();
  });
  const done=updates.download();
  await started.promise;
  await updates.check();
  assert.equal(updates.state().phase,"downloading");
  void updates.download();
  updates.cancel();
  await done;
  assert.equal(requests.length,1);
  assert.deepEqual(await fs.readdir(directory),[]);
  assert.equal(updates.state().phase,"available");
});

test("从官方 GitHub 跳转到非发布域名时拒绝保存",async t=>{
  const {updates,directory}=await downloads(t,async d=>{
    await fs.writeFile(d.output,"abc");
    d.finish();
  },{redirect:"https://release-assets.githubusercontent.com.evil.example/x"});
  await updates.download();
  assert.equal(updates.state().phase,"failed");
  assert.deepEqual(await fs.readdir(directory),[]);
});

test("下载文件保留系统的 Internet 来源标记", {skip:!["darwin","win32"].includes(process.platform)}, async t=>{
  const {updates}=await downloads(t,async d=>{await fs.writeFile(d.output,"abc");d.finish()});
  await updates.download();
  const {file}=updates.state();
  assert.ok(file);
  if(process.platform==="win32") {
    assert.match(await fs.readFile(file+":Zone.Identifier","utf8"),/ZoneId=3/i);
  } else {
    const {execFileSync}=require("node:child_process");
    assert.match(execFileSync("/usr/bin/xattr",["-p","com.apple.quarantine",file],{encoding:"utf8",stdio:"pipe"}),/^[0-9a-f]+;/i);
  }
});

test("关闭自动检查或正在批注时不联网，重复启动时一天内复用结果，允许手动检查",async t=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),"screen-annotation-prefs-"));
  t.after(()=>fs.rm(root,{recursive:true,force:true}));
  let clock=Date.now(),count=0;
  const options={cache:path.join(root,"updates.json"),now:()=>clock,session:{
    async fetch(){
      count++;
      return Response.json([release(count===1?"0.2.3":"0.2.4")]);
    }
  }};
  const first=client(options);
  await first.poll({enabled:false,busy:false});
  await first.poll({enabled:true,busy:true});
  assert.equal(count,0);
  await first.poll({enabled:true});
  assert.equal(first.state().version,"0.2.3");
  assert.equal(first.state().notify,true);
  const restart=client(options);
  await restart.poll({enabled:true});
  assert.equal(restart.state().version,"0.2.3");
  assert.equal(count,1);
  await restart.check();
  assert.equal(restart.state().version,"0.2.4");
  clock+=24*60*60*1000;
  await restart.poll({enabled:true});
  assert.equal(count,3);
});

test("下载后可在文件夹中定位，文件移走后给出重新下载入口",async t=>{
  const {updates}=await downloads(t,async d=>{await fs.writeFile(d.output,"abc");d.finish()});
  const opened=[];
  await updates.reveal(file=>opened.push(file));
  assert.deepEqual(opened,[]);
  await updates.download();
  const path=updates.state().file;
  await updates.reveal(file=>opened.push(file));
  assert.deepEqual(opened,[path]);
  await fs.unlink(path);
  await updates.reveal(file=>opened.push(file));
  assert.equal(updates.state().phase,"failed");
  assert.deepEqual(opened,[path]);
});

test("下载目录已有经校验的同版安装包时不重复下载，文件被替换后不能继续显示为已校验",async t=>{
  const {updates,requests,directory}=await downloads(t,async d=>{await fs.writeFile(d.output,"abc");d.finish()});
  const file=path.join(directory,release("0.2.3").assets[0].name);
  await fs.writeFile(file,"abc");
  await updates.download();
  assert.equal(updates.state().phase,"ready");
  assert.equal(requests.length,0);
  await fs.writeFile(file,"xyz");
  let shown=false;
  await updates.reveal(()=>{shown=true});
  assert.equal(shown,false);
  assert.equal(updates.state().phase,"failed");
  await updates.download();
  assert.equal(requests.length,1);
  assert.equal(updates.state().phase,"ready");
  assert.notEqual(updates.state().file,file);
  assert.equal(await fs.readFile(file,"utf8"),"xyz");
});
