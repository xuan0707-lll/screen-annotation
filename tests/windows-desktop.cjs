"use strict";
// Only in the disposable GitHub-hosted Windows VM. No user audio, files or
// images leave the runner. The public ZIP never contains this test harness.
const {app, BrowserWindow, dialog, screen, nativeImage}=require("electron");
const path=require("node:path"),fs=require("node:fs");
const assert=require("node:assert/strict");
const {setTimeout:delay}=require("node:timers/promises");
if(process.platform!=="win32" || process.env.RUNNER_ENVIRONMENT!=="github-hosted" || process.env.GITHUB_ACTIONS!=="true")
  throw Error("Run only via Windows x64 CI");
const work=fs.mkdtempSync(path.join(process.env.RUNNER_TEMP,"annotate-"));
app.setPath("appData",work);
app.setPath("userData",work);
const root=process.env.TEST_WIN_APP;
let stage="startup";
let closeDocument;
const timeout=setTimeout(()=>fail("editor harness timeout in "+stage),300000);
function fail(e){closeDocument?.();console.error("Failure in",stage,e.stack || e.message || e);app.exit(1);}
dialog.showErrorBox=(msg,details)=>fail(msg+" "+details);
let view;
app.on("browser-window-created",(_e,w)=>{
  w.webContents.on("console-message",(info)=>{
    if(info.level==="error")console.error(info.message.slice(0,250));
  });
});
// Run a separate app, with a different userData directory and no capture
// preload. Load the distribution's entire GPL as a plain text document.
// Selection and scroll observations are passive: we never move the page
// programmatically or add an event handler that can scroll it for the app.
if (process.env.ANNOTATION_TEST_DOCUMENT) {
  app.whenReady().then(async()=>{
    const file=path.join(work,"GPL-3.0.txt");
    fs.copyFileSync(path.resolve(root,"../../LICENSE"),file);
    const doc=new BrowserWindow({...screen.getPrimaryDisplay().workArea,frame:false,
      show:false,webPreferences:{sandbox:true,contextIsolation:true,backgroundThrottling:false}});
    await doc.loadFile(file);
    await doc.webContents.insertCSS("pre { font: 17px/24px Consolas, monospace; white-space: pre-wrap }");
    doc.show();
    doc.focus();
    await doc.webContents.executeJavaScript(`{
      window.stats={down:0,selections:0,wheels:0};
      document.addEventListener('wheel',()=>stats.wheels++,{passive:true});
      document.addEventListener('mousedown',()=>stats.down++,true);
      document.addEventListener('selectionchange',()=>{if(getSelection().toString())stats.selections++});
      true;
    }`);
    let last;
    for(;;) {
      const state=await doc.webContents.executeJavaScript(`JSON.stringify({
        ...stats, y:scrollY, selected:getSelection().toString().length,
        height:document.documentElement.scrollHeight,
        gpl:document.body.innerText.includes("GNU GENERAL PUBLIC LICENSE")
      })`);
      if(state!==last)fs.appendFileSync(process.env.ANNOTATION_TEST_DOCUMENT,state+"\n");
      last=state;
      await delay(45);
    }
  }).catch(fail);
  return;
}

async function startDocument() {
  const file=path.join(work,"document.jsonl");
  const child=require("node:child_process").spawn(process.execPath,[__filename],{
    stdio:["ignore","ignore","inherit"],
    env:{...process.env,ANNOTATION_TEST_DOCUMENT:file}
  });
  function close(){if(child.exitCode===null && !child.killed)child.kill();}
  closeDocument=close;
  app.once("will-quit",close);
  child.on("error",fail);
  const state=()=>{
    if(child.exitCode!==null)throw Error("Document closed unexpectedly "+child.exitCode);
    if(!fs.existsSync(file))return {};
    const lines=fs.readFileSync(file,"utf8").split("\n");
    return lines.length>1?JSON.parse(lines.at(-2)):{};
  };
  await until(()=>state().gpl && state().height>screen.getPrimaryDisplay().size.height,"selectable GPL document");
  const user=require("koffi").load("user32.dll");
  const setCursor=user.func("SetCursorPos","int32_t",["int32_t","int32_t"]);
  const mouse=user.func("mouse_event","void",["uint32_t","uint32_t","uint32_t","uint32_t","uintptr_t"]);
  const move=(x,y)=>{
    const pt=screen.dipToScreenPoint({x,y});
    assert(setCursor(pt.x,pt.y),"Cannot move cursor on runner desktop");
  };
  async function drag() {
    move(180,220);await delay(90);
    mouse(2,0,0,0,0);
    try {for(let i=1;i<=7;i++){await delay(50);move(180+i*20,220+i*10);}}
    finally {mouse(4,0,0,0,0);}
    await delay(250);
  }
  async function wheel(label,baseline) {
    const before=state().y;
    move(250,250);await delay(120);
    mouse(0x800,0,0,(-120)>>>0,0);
    try {await until(()=>state().y>before,label+" wheel on document",5000);}
    catch(error){console.log("Document state",state(),"cursor",screen.getCursorScreenPoint());throw error;}
    await delay(600);
    const distance=state().y-before;
    console.log(label,"wheel",before,"->",state().y,"delta",distance,"total wheel events",state().wheels);
    if(baseline)assert(distance>0 && distance<baseline*1.75,"Missing or repeated wheel delivery");
    return distance;
  }
  await drag();
  await until(()=>state().selected>10,"selection control without overlay");
  console.log("Control selected",state().selected,"characters on the GPL document");
  mouse(2,0,0,0,0);mouse(4,0,0,0,0);
  await until(()=>state().selected===0,"clear control selection");
  const baseline=await wheel("Control");
  const control=state();
  function assertProtected(){
    const current=state();
    assert.equal(current.selected,0,"Drawing selected underlying text");
    assert.equal(current.selections,control.selections,"Drawing briefly selected underlying text");
    assert.equal(current.down,control.down,"Drawing reached underlying app");
  }
  return {wheel:label=>wheel(label,baseline),drag,assertProtected,close};
}

// Observe Chromium's capture decisions without changing the selected source.
const capture=require(path.join(root,"windows-recording.cjs"));
const openMovie=capture.openMovie;
capture.openMovie=async file=>{
  const writer=await openMovie(file);
  const write=writer.write.bind(writer);
  let seen=0;
  writer.write=bytes=>{
    if(seen<4)console.log("WebM opening chunk length",bytes.length);
    seen+=bytes.length;
    return write(bytes);
  };
  return writer;
};
const install=capture.installDisplayCapture;
capture.installDisplayCapture=(session,desktop,current)=>{
  const observe={
    setDisplayMediaRequestHandler(fn) {
      session.setDisplayMediaRequestHandler((req,reply)=>{
        console.log("Display request",req.videoRequested,req.audioRequested,req.userGesture,"current frame",req.frame === current()?.frame);
        return fn(req,value=>{console.log("Source returned",!!value?.video);reply(value);});
      });
    },
    setPermissionRequestHandler(fn) {
      session.setPermissionRequestHandler((wc,kind,reply,details)=>fn(wc,kind,result=>{
        console.log("Permission request",kind,result);reply(result);
      },details));
    },
    setPermissionCheckHandler(fn) {
      session.setPermissionCheckHandler((...args)=>{
        const allowed=fn(...args);
        if(["display-capture","media"].includes(args[1]))console.log("Permission check",args[1],allowed);
        return allowed;
      });
    }
  };
  return install(observe,desktop,current);
};
// Retain the packaged input implementation. Distinguish an undelivered
// wheel from a native call that succeeded without moving the source.
const input=require(path.join(root,"windows-input.cjs"));
const create=input.createWindowsInput;
input.createWindowsInput=(...args)=>{
  const api=create(...args);
  const forward=api.forwardScroll.bind(api);
  api.forwardScroll=(handle,...values)=>{
    const result=forward(handle,...values);
    console.log("Forwarded wheel",values,result);
    return result;
  };
  return api;
};
require(path.join(root,"main.cjs"));
const find=kind=>BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith("?kind="+kind));
async function until(fn,label,ms=12000) {
  stage=label;
  const limit=Date.now()+ms;
  while(Date.now()<limit){if(await fn())return;await delay(120);}
  const message=view && !view.isDestroyed()?await evaluate("document.getElementById('mode')?.textContent"):"";
  throw Error(label+" timed out "+message);
}
function evaluate(script){return view.webContents.executeJavaScript(script,true);}
async function checkStillText(){
  // Let Chromium deliver the whole click, including the default mousedown
  // that used to blur the textarea. All input stays inside this test editor.
  const dev=view.webContents.debugger;
  dev.attach("1.3");
  const send=(name,args)=>dev.sendCommand("Input."+name,args);
  const mouse=(type,x,y)=>send("dispatchMouseEvent",{type,x,y,button:"left",
    buttons:type==="mouseReleased"?0:1,clickCount:1});
  const click=async(x,y)=>{await mouse("mousePressed",x,y);await mouse("mouseReleased",x,y)};
  async function tool(name){
    const [x,y]=await evaluate(`(()=>{
      const b=document.querySelector('[data-shape="${name}"]').getBoundingClientRect();
      return [b.x+b.width/2,b.y+b.height/2];
    })()`);
    await click(x,y);
    assert.equal(await evaluate(`document.querySelector('[data-shape="${name}"]').getAttribute("aria-pressed")`),"true");
  }
  async function key(key,code,windowsVirtualKeyCode,text,modifiers=0){
    const event={key,code,windowsVirtualKeyCode,modifiers};
    await send("dispatchKeyEvent",{type:"keyDown",...event,text});
    await send("dispatchKeyEvent",{type:"keyUp",...event});
  }
  try {
    const [w,h]=await evaluate("[innerWidth,innerHeight]");
    const x=Math.round(w/2)-150,y=Math.round(h/2)-50;
    await tool("box");
    await mouse("mousePressed",x,y);
    await mouse("mouseMoved",x+300,y+115);
    await mouse("mouseReleased",x+300,y+115);
    await until(()=>evaluate("!document.getElementById('undo').disabled"),"still rectangle");
    await tool("text");
    await click(x+25,y+20);
    const field="document.getElementById('comment')";
    await until(()=>evaluate(`!${field}.hidden && document.activeElement===${field}`),"text focus after mouse release");
    await send("imeSetComposition",{text:"zhongwen",selectionStart:8,selectionEnd:8});
    await send("insertText",{text:"中文批注"});
    await key("2","Digit2",50,"2");
    assert.equal(await evaluate("document.querySelector('#palette [aria-pressed=true]').dataset.key"),"1",
      "Typing 2 must not change the pen color");
    await key("Enter","Enter",13,"\r",8); // Shift+Enter
    await send("insertText",{text:"第二行"});
    assert.equal(await evaluate(field+".value"),"中文批注2\n第二行");
    await key("Enter","Enter",13,"\r");
    await until(()=>evaluate(field+".hidden && !document.getElementById('save').disabled"),"confirm text without saving prematurely");
    return {x,y,w,h};
  } finally {
    if(dev.isAttached())dev.detach();
  }
}
function verifyStillPNG(file,{x,y,w,h}){
  const png=nativeImage.createFromPath(file);
  const {width,height}=png.getSize();
  const scale=Math.min(w/width,h/height);
  function redPixels(dx,dy,cw,ch){
    const pixels=png.crop({x:Math.round((x+dx-(w-width*scale)/2)/scale),
      y:Math.round((y+dy-(h-height*scale)/2)/scale),
      width:Math.round(cw/scale),height:Math.round(ch/scale)}).toBitmap();
    let count=0;
    for(let i=0;i<pixels.length;i+=4)
      if(pixels[i+2]>160 && pixels[i+1]<120 && pixels[i]<120)count++; // BGRA
    return count;
  }
  assert(redPixels(5,-3,285,7)>100,"Saved PNG lacks the red rectangle");
  assert(redPixels(20,20,190,30)>20 && redPixels(20,51,190,30)>20,"Saved PNG lacks two lines of red text");
  console.log("PASS Windows still: box, text focus, IME, digit, Shift+Enter, Enter and PNG");
}
async function run(){
  assert.equal(path.resolve(app.getAppPath()).toLowerCase(),path.resolve(root).toLowerCase(),"Harness and packaged resource roots must match");
  await until(()=>find("tray")?.isVisible(),"tray");
  const tray=find("tray");
  const dir=path.join(work,"screen-annotation-preview","annotation-tray","已保留");
  async function open(){
    await tray.webContents.executeJavaScript("window.tray.capture()",true);
    await until(()=>find("editor")?.isVisible(),"editor");
    view=find("editor");
    await until(()=>evaluate("document.querySelector('#screen').width>300 && !!window.windowsEditor"),"capture");
  }
  await open();
  const frame=await checkStillText();
  await evaluate("document.getElementById('save').click()");
  await until(()=>fs.readdirSync(dir).some(n=>n.endsWith(".png")) && tray.isVisible() && !find("editor"),"saved still");
  verifyStillPNG(path.join(dir,fs.readdirSync(dir).find(n=>n.endsWith(".png"))),frame);
  console.log("PNG saved; tray restored");
  const documentApp=await startDocument();
  await open();
  await evaluate(`{
    const devices = navigator.mediaDevices;
    const get = devices.getDisplayMedia.bind(devices);
    devices.getDisplayMedia = async options => {
      try { return await get(options); }
      catch (error) {
        console.error([error.name,error.message,"focused",document.hasFocus(),"active",navigator.userActivation.isActive].join(" "));
        throw error;
      }
    };
    true;
  }`);
  const click = async selector => {
    const [x,y] = await evaluate(`(()=>{const b = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return [Math.round(b.x+b.width/2),Math.round(b.y+b.height/2)]})()`);
    for (const type of ["mouseDown","mouseUp"]) view.webContents.sendInputEvent({type,button:"left",x,y,clickCount:1});
  };
  await click("[data-mode=long]");
  await until(()=>evaluate("document.body.classList.contains('live-capture') && !document.getElementById('save').disabled"),"live long preview");
  console.log("Live scrolling source ready");
  await evaluate("document.getElementById('save').click()");
  await until(()=>evaluate("document.getElementById('save').textContent.includes('完成长截图')"),"long capture");
  const prior=new Set(fs.readdirSync(dir));
  const viewport=await evaluate("document.getElementById('screen').height");
  const progress=()=>evaluate("Number(document.getElementById('long-progress').textContent.replace(/[^0-9]/g,''))");
  await documentApp.wheel("Long capture");
  await until(async()=>await progress()>viewport,"stitched first scroll");
  const first=await progress();
  await documentApp.drag();
  documentApp.assertProtected();
  await until(()=>evaluate("!document.getElementById('undo').disabled"),"long annotation");
  await documentApp.wheel("After drawing");
  await until(async()=>await progress()>first,"stitched second scroll");
  await evaluate("document.getElementById('save').click()");
  await until(()=>fs.readdirSync(dir).filter(n=>n.endsWith(".png")).length>=2 && tray.isVisible() && !find("editor"),"saved long capture");
  const file=fs.readdirSync(dir).find(n=>n.endsWith(".png")&&!prior.has(n));
  const height=fs.readFileSync(path.join(dir,file)).readUInt32BE(20);
  assert(height>viewport,"Long capture ended at the initial viewport");
  console.log("Long capture saved",viewport,"->",height,"px; tray restored");
  await require(path.join(root,"windows-delivery-desktop.cjs"))({tray,dir});
  await open();
  await click("[data-mode=record]");
  await until(()=>evaluate("!document.getElementById('record-toggle').disabled && !document.querySelector('#record-transport').hidden"),"video preview");
  await evaluate("document.getElementById('record-toggle').click()");
  await until(()=>evaluate("!document.getElementById('recording-status').hidden"),"recording");
  async function drawMark() {
    const send=event=>view.webContents.sendInputEvent(event);
    send({type:"mouseDown",button:"left",x:180,y:220,clickCount:1});
    for(let i=0;i<6;i++){await delay(50);send({type:"mouseMove",x:180+i*28,y:220+i*14,button:"left",modifiers:["leftButtonDown"]});}
    send({type:"mouseUp",button:"left",x:320,y:290,clickCount:1});
  }
  await documentApp.wheel("Recording");
  await documentApp.drag();
  documentApp.assertProtected();
  await documentApp.wheel("Recording after drawing");
  await delay(500);
  await evaluate("document.getElementById('record-toggle').click()");
  await until(()=>fs.readdirSync(dir).some(n=>n.endsWith(".webm.json")) && tray.isVisible(),"saved video and notes");
  const movie=path.join(dir,fs.readdirSync(dir).find(n=>n.endsWith(".webm")));
  const data=fs.readFileSync(movie);
  assert.equal(data.readUInt32BE(),0x1a45dfa3);
  assert(data.length>500);
  const notes=JSON.parse(fs.readFileSync(movie+".json","utf8"));
  console.log("WebM saved",data.length,"bytes; notes",notes.rows.length,"tray visible");
  assert(notes.rows.length>0,"Missing gesture note");
  assert(fs.readdirSync(dir).some(n=>n.endsWith(".jpg")),"Missing mark thumbnail");
  await until(()=>!find("editor"),"silent editor teardown");
  documentApp.close();
  assert(!data.includes("A_OPUS"),"Mic-off recording unexpectedly included audio");

  // The isolated runner has no physical mic. Only replace its getUserMedia
  // source. Keep the real Web Audio graph, recording, IPC, ASR and tray UI.
  stage="load public Mandarin sample";
  const sample=fs.readFileSync(process.env.SPEECH_SAMPLE_FILE);
  assert.equal(sample.toString("ascii",0,4),"RIFF");
  await open();
  await click("[data-mode=record]");
  await until(()=>evaluate("!document.getElementById('record-toggle').disabled && !document.getElementById('record-transport').hidden"),"second video preview");
  stage="set up microphone";
  const seconds=await evaluate(`(async()=>{
    const ctx=new AudioContext({sampleRate:48000});
    await ctx.resume();
    const source=ctx.createBufferSource();
    source.buffer=await ctx.decodeAudioData(Uint8Array.from(atob("${sample.toString("base64")}"), c=>c.charCodeAt(0)).buffer);
    const destination=ctx.createMediaStreamDestination();
    source.connect(destination);
    const mic=window.testMic={ctx,source,destination,ended:false,requests:0};
    source.onended=()=>{mic.ended=true;};
    navigator.mediaDevices.getUserMedia=async request=>{
      if(!request.audio || request.video) throw Error("Unexpected media request");
      mic.requests++;
      return destination.stream;
    };
    return source.buffer.duration;
  })()`);
  assert(seconds>4 && seconds<8,"Unexpected speech sample duration: "+seconds);
  await evaluate("document.getElementById('record-mic').click()");
  assert.equal(await evaluate("document.getElementById('record-mic').textContent.trim()"),"麦克风开 · 转写","Expected automatic speech recognition");
  await evaluate("document.getElementById('record-toggle').click()");
  await until(()=>evaluate("!document.getElementById('recording-status').hidden"),"recording with mic",20000);
  assert.equal(await evaluate("window.testMic.requests"),1,"Mock mic was not used exactly once");
  await drawMark();
  await delay(150);
  await evaluate("window.testMic.source.start()");
  await until(()=>evaluate("window.testMic.ended"),"Mandarin sample playback",18000);
  await delay(500);
  await evaluate("document.getElementById('record-toggle').click()");
  const spokenFile=()=>fs.readdirSync(dir).find(n=>n.endsWith(".webm") && n!==path.basename(movie));
  await until(()=>spokenFile() && fs.existsSync(path.join(dir,spokenFile()+".json")) && tray.isVisible(),"saved narrated recording",25000);
  const name=spokenFile(),spoken=path.join(dir,name),webm=fs.readFileSync(spoken);
  assert.equal(webm.readUInt32BE(),0x1a45dfa3);
  assert(webm.includes("A_OPUS") && webm.includes("OpusHead"),"Narrated WebM missing its Opus track");
  console.log("Narrated WebM + Opus saved",webm.length,"bytes. Waiting for local speech recognition.");

  const inTray=script=>tray.webContents.executeJavaScript(script,true);
  const tile=`Array.from(document.querySelectorAll('#stack .thumbnail.is-video')).find(t=>t.dataset.name===${JSON.stringify(name)})`;
  await until(()=>inTray(`!!${tile}`),"narrated thumbnail");
  await inTray(`${tile}.click()`);
  await until(()=>inTray(`(()=>{
    const player=document.getElementById("full-video");
    if(player.error)throw Error(player.error.message);
    return !player.hidden && player.readyState>=2 && player.videoWidth>0;
  })()`),"WebM preview");
  await inTray("document.getElementById('full-video').muted=true; document.getElementById('full-video').play()");
  await until(()=>inTray("document.getElementById('full-video').currentTime>0.3"),"WebM playback");
  await inTray("document.getElementById('full-video').pause()");
  await until(()=>inTray("!document.getElementById('transcript-add').disabled && !!document.querySelector('#transcript-segments textarea:not([readonly])')"),"local Mandarin transcript in editable preview",180000);
  const noteIO=require(path.join(root,"recording-notes.cjs"));
  function checkExport() {
    const saved=JSON.parse(fs.readFileSync(spoken+".json","utf8"));
    const md=fs.readFileSync(spoken+".md","utf8");
    assert.equal(md,noteIO.markdown(saved.rows,spoken),"JSON and Markdown differ");
    const mark=saved.rows.find(row=>!row.unmatched && row.images?.length);
    assert(mark,"Missing annotated image for the microphone recording");
    assert(mark.end>mark.start && mark.end-mark.start>=seconds-0.5,"Mark does not cover the speech sample");
    const [jpeg]=noteIO.pictures(spoken,[mark]);
    assert(fs.existsSync(jpeg) && md.includes(path.basename(jpeg)),"Missing linked annotation JPEG");
    console.log("Speech mark",mark.start,mark.end,"text",JSON.stringify(mark.text),"status",saved.message);
    assert.match(mark.text.replace(/\s/g,""),/语音识别|語音識別/,"Missing Mandarin phrase in marked speech: "+saved.message);
    return mark;
  }
  stage="verify timed Mandarin export";
  const original=checkExport();
  const editor="document.querySelector('#transcript-segments .segment-frame')?.closest('article')?.querySelector('textarea')";
  assert.equal(await inTray(`${editor}?.value`),original.text,"Preview differs from saved transcript");
  const updated=original.text+"（已核对）";
  await inTray(`(()=>{
    const field=${editor};
    if(!field || field.readOnly || field.disabled)throw Error("Transcript is not editable");
    field.value=${JSON.stringify(updated)};
    field.dispatchEvent(new Event("input",{bubbles:true}));
  })()`);
  await until(()=>fs.readFileSync(spoken+".json","utf8").includes(updated),"speech edit autosave");
  assert.equal(checkExport().text,updated,"Edit did not persist");
  console.log("Verified annotated speech, preview, edit, JSON and Markdown exports");
  clearTimeout(timeout);
  app.exit(0);
}
app.whenReady().then(run).catch(fail);
