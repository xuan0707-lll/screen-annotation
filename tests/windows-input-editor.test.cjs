"use strict";

// Run the actual editor scripts with in-memory canvases, a procedural scroll
// fixture and deterministic events. No desktop, browser, or audio input.
const assert=require("node:assert/strict");
const {test}=require("node:test");
const vm=require("node:vm");
const fs=require("node:fs");
const path=require("node:path");
const {randomUUID}=require("node:crypto");
const {createCanvas,loadImage}=require("@napi-rs/canvas");
const W=640,H=480;
const settle=()=>new Promise(done=>setImmediate(done));

function fixture(beginLive=async()=>{}){
  const items=new Map(), keys={}, timers=new Map();
  const logs={clicks:[],scroll:[],marks:[],ink:[],holds:[],images:[],pass:[]};
  let serial=0,top=0,id=0;
  function element(tagName="DIV",node={}) {
    const events={};
    return Object.assign(node, {
      tagName,hidden:false,dataset:{},style:{setProperty(){}},children:[],classList:{toggle(){}},
      setAttribute(){},closest(){return null},matches(){return false},
      append(...children){this.children.push(...children)},replaceChildren(...children){this.children=children},
      getBoundingClientRect(){return {top:0,left:0,width:120,height:36,right:120,bottom:36}},
      offsetHeight:100,offsetWidth:80,setPointerCapture(){},focus(){},blur(){},
      querySelector:get,addEventListener(type,fn){events[type]=fn},emit(type,value){return events[type](value)}
    });
  }
  function get(key){
    if(!items.has(key))items.set(key,element());
    return items.get(key);
  }
  const buttons=(values,name)=>values.map(value=>{
    const el=element("BUTTON");el.dataset[name]=value;return el;
  });
  const modes=buttons(["still","region","long","record"],"mode");
  const shapes=buttons(["line","box","ellipse","arrow","text","mosaic"],"shape");
  const canvas=element("CANVAS",createCanvas(W,H));
  items.set("screen",canvas);
  get("comment").hidden=get("mark-rail").hidden=get("audio-popover").hidden=true;
  get("session-transcribe").closest=()=>get("transcribe-label");
  const paper=createCanvas(W,H*2), g=paper.getContext("2d");
  g.fillStyle="white";g.fillRect(0,0,W,H*2);g.fillStyle="black";
  for(let i=0;i<61;i++)g.fillRect(i*19%110,16*i,130+(i*i)%270,4+i%9);
  const init=()=>{const b=createCanvas(W,H);b.getContext("2d").drawImage(paper,0,-top);return b;};
  const tray={
    isWindows:true,isMac:false,image(cb){cb({source:"still"})},
    longStroke(){},recordCommand(){},inputRestored(){},finalizing(){},editorGeometry(){},
    editorSettings(cb){cb({audio:false,microphone:true,transcribe:true,recordStart:"Control+Enter",recordStop:"Control+Alt+Enter"})},
    cancel(){logs.canceled=true},beginLive,endLive(){},hasScrollAccess:async()=>true,
    frame:async()=>({bitmap:init(),serial:++serial,context:1,elapsed:0}),
    prepareMic:async()=>true,recordStart:async opts=>{logs.start=opts},
    recordStop:async events=>{logs.stop=events},
    scroll:async(y,x)=>{top+=y;logs.scroll.push([y,x]);return "forwarded"},
    forwardClick:async p=>{logs.clicks.push([p.x,p.y]);return "forwarded"},
    holdSource:async value=>{logs.holds.push(value);return false},
    recordMarks:layer=>logs.ink.push(layer),markEvent:(key,value)=>logs.marks.push(value),
    save:async data=>logs.images.push(data),passThrough:yes=>logs.pass.push(yes)
  };
  const addEventListener=(type,fn)=>(keys[type]??=[]).push(fn);
  const document={
    body:element(),getElementById:get,querySelectorAll:q=>q==="[data-mode]"?modes:shapes,
    createElement:tag=>tag==="canvas"?createCanvas(1,1):element(tag)
  };
  const world=vm.createContext({
    document,console,URLSearchParams,innerWidth:W,innerHeight:H,performance,crypto:{randomUUID},
    window:{tray,addEventListener},location:{search:"?kind=editor"},addEventListener,
    Image:function(){
      const image=init();
      Object.defineProperties(image,{naturalWidth:{value:W},naturalHeight:{value:H},src:{set(){image.onload?.()}}});
      return image;
    },
    ResizeObserver:class {observe(){}},MutationObserver:class {observe(){}},
    setTimeout(fn){timers.set(++id,fn);return id},clearTimeout:key=>timers.delete(key),
    requestAnimationFrame:()=>++id,cancelAnimationFrame(){}
  });
  for(const file of ["scroll-capture.js","mark-session.js","live-editor.js","ui.js"]){
    vm.runInContext(fs.readFileSync(path.join(__dirname,"..",file),"utf8"),world,{filename:file});
  }
  async function poll(){
    const [index,fn]=[...timers].find(([,f])=>f.name==="poll");
    timers.delete(index);
    await fn();
  }
  function key(code,up=false,mods={}){
    for (const fn of keys[up?"keyup":"keydown"])fn({code,key:code,target:canvas,preventDefault(){},
      stopImmediatePropagation(){},ctrlKey:false,altKey:false,shiftKey:false,metaKey:false,...mods});
  }
  function pointer(action,x,y){canvas["onpointer"+action]({clientX:x,clientY:y,pointerId:8,button:0})}
  function roll(y,buttons=0,wheelDeltaY){return canvas.emit("wheel",{buttons,clientX:240,clientY:240,deltaMode:0,wheelDeltaY,
    deltaX:0,deltaY:y,preventDefault(){},stopPropagation(){}})}
  async function begin(mode){
    const node=modes.find(m=>m.dataset.mode===mode);
    assert.equal(node.hidden,false);
    node.onclick();await settle();await poll();
    assert.equal(get("save").disabled,false);
    get(mode==="record"?"record-toggle":"save").onclick();
    await settle();
  }
  return {get,logs,canvas,pointer,key,roll,begin,poll,shapes,modes,document};
}

test("Still screenshot: clicking with the text tool keeps focus until the annotation is confirmed",()=>{
  const {canvas,get,shapes,key,pointer}=fixture();
  const input=get("comment");
  shapes.find(b=>b.dataset.shape==="box").onclick();
  pointer("down",40,60);pointer("up",360,240);
  shapes.find(b=>b.dataset.shape==="text").onclick();
  let focused=false, prevented=false;
  input.focus=()=>{focused=true};
  input.blur=()=>{if(focused){focused=false;input.onblur()}};
  canvas.onpointerdown({clientX:80,clientY:100,pointerId:8,button:0,preventDefault(){prevented=true}});
  // Chromium follows pointerdown with a mousedown that blurs the new textarea.
  if(!prevented)input.blur();
  pointer("up",80,100);
  assert.ok(focused && !input.hidden,"the text field must survive the full click");
  input.value="中文批注 123";
  input.oninput();
  key("Enter",false,{target:input,isComposing:true});
  assert.ok(focused && !input.hidden);
  key("Enter",false,{target:input});
  assert.ok(!focused && input.hidden);
  get("undo").onclick();
  assert.equal(get("undo").disabled,false,"undoing the text leaves the original rectangle");
});

test("Windows recording distinguishes clicks, canceled drags and numbered strokes without native input taps",async()=>{
  const {canvas,logs,get,begin,key,pointer,roll,shapes}=fixture();
  const alpha=()=>canvas.getContext("2d").getImageData(10,10,1,1).data[3];
  assert.equal(alpha(),255);
  await begin("record");
  assert.equal(alpha(),0,"no still screenshot obscures the real desktop");
  assert.equal(canvas.style.backgroundColor,"#00000001");
  assert.equal(logs.start.transcribe,true);
  assert.equal(get("transcribe-label").hidden,false);
  pointer("down",100,100);
  assert.deepEqual(logs.clicks,[]);
  pointer("up",100,100);
  assert.deepEqual(logs.clicks,[[100/W,100/H]]);
  assert.deepEqual(logs.holds,[]);
  pointer("down",150,150);pointer("move",200,200);
  await roll(60);key("Space");key("Space",true);
  assert.deepEqual(logs.scroll,[]);
  assert.deepEqual(logs.pass,[]);
  pointer("up",150,150);
  pointer("down",100,100);pointer("cancel",110,100);pointer("up",110,100);
  key("Digit2");pointer("down",100,100);pointer("up",260,190);key("Digit2",true);
  pointer("down",200,200);key("Digit4");pointer("up",370,310);key("Digit4",true);
  shapes[2].onclick();pointer("down",80,90);pointer("up",240,180);
  assert.deepEqual(logs.marks.map(v=>v.shape),["line","box","box","ellipse"]);
  assert.ok(logs.marks.every(v=>v.image?.thumb?.startsWith("data:image/jpeg")));
  assert.equal(logs.clicks.length,1);
  await roll(1,1);await roll(60);assert.deepEqual(logs.scroll,[[60,0]]);
  key("Space");await roll(80);key("Space",true);
  assert.deepEqual(logs.pass,[true,false]);
  key("AltLeft",false,{altKey:true,ctrlKey:true});key("AltLeft",true);
  key("AltRight");key("AltRight",true);
  assert.deepEqual(logs.pass,[true,false]);
  key("AltLeft",false,{altKey:true});await roll(75);key("AltLeft",true);
  assert.deepEqual(logs.pass,[true,false,true,false]);
  assert.equal(logs.scroll.length,1);
  get("record-toggle").onclick();await settle();
  assert.equal(logs.stop.length,4);
  assert.equal(logs.ink.at(-1).width,W);
});

test("Windows: Esc releases the overlay during a stalled live display request",async()=>{
  let finish;
  const {logs,modes,key}=fixture(()=>new Promise(resolve=>{finish=resolve}));
  modes.find(m=>m.dataset.mode==="record").onclick();
  key("Escape");
  assert.equal(logs.canceled,true);
  finish();
  await settle();
  assert.equal(logs.start,undefined);
});

test("Windows: preserve discrete wheel units and accumulate fine trackpad deltas",async()=>{
  const {logs,begin,roll}=fixture();
  await begin("long");
  await roll(100,0,-120);
  await roll(0.5);await roll(0.5);
  assert.deepEqual(logs.scroll,[[120,0],[1,0]]);
});

test("Windows scrolling remains live during capture and exports a stitched image with the numbered box",async()=>{
  const {get,logs,begin,key,pointer,roll,poll}=fixture();
  await begin("long");
  key("Digit2");pointer("down",20,200);pointer("up",160,370);key("Digit2",true);
  await roll(96);await poll();
  assert.deepEqual(logs.scroll,[[96,0]]);
  assert.equal(logs.clicks.length,0);
  get("save").onclick();await settle();
  assert.equal(logs.images.length,1);
  const out=await loadImage(logs.images[0]);
  assert.equal(out.height,H+96);
  const c=createCanvas(W,H+96).getContext("2d");
  c.drawImage(out,0,0);
  const [r,,b]=c.getImageData(20,250,1,1).data;
  assert.ok(b>r+80,"the blue box remains anchored to original content");
});

test("Windows right Alt + right Ctrl cycles modes and Ctrl/Alt mirror Mac recording commands",async()=>{
  const {get,logs,key,poll}=fixture();
  function chord() {
    key("AltRight");key("ControlRight");key("AltRight",true);key("ControlRight",true);
  }
  chord();await settle();
  assert.match(get("save").textContent,/确认选区/);
  chord();await settle();await poll();
  assert.match(get("save").textContent,/开始长截图/);
  chord();await settle();await poll();
  assert.equal(get("record-transport").hidden,false);
  key("Enter",false,{ctrlKey:true});await settle();
  assert.ok(logs.start);
  key("Enter",true);
  key("Enter",false,{ctrlKey:true,altKey:true});await settle();
  assert.ok(logs.stop);
});
