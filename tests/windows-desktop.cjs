"use strict";
// Only in the disposable GitHub-hosted Windows VM. No user audio, files or
// images leave the runner. The public ZIP never contains this test harness.
const {app, BrowserWindow, dialog}=require("electron");
const path=require("node:path"),fs=require("node:fs");
const assert=require("node:assert/strict");
const {setTimeout:delay}=require("node:timers/promises");
if(process.platform!=="win32" || process.env.RUNNER_ENVIRONMENT!=="github-hosted" || process.env.GITHUB_ACTIONS!=="true")
  throw Error("Run only via Windows x64 CI");
const work=fs.mkdtempSync(path.join(process.env.RUNNER_TEMP,"annotate-"));
app.setPath("appData",work);
app.setPath("userData",work);
const root=process.env.TEST_WIN_APP;
const timeout=setTimeout(()=>{console.error("editor harness timeout");app.exit(1);},75000);
function fail(e){console.error(e.message || e);app.exit(1);}
dialog.showErrorBox=(msg,details)=>fail(msg+" "+details);
let view;
app.on("browser-window-created",(_e,w)=>{
  w.webContents.on("console-message",(info)=>{
    if(info.level==="error")console.error(info.message.slice(0,250));
  });
});
// Observe Chromium's capture decisions without changing the selected source.
const capture=require(path.join(root,"windows-recording.cjs"));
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
require(path.join(root,"main.cjs"));
const find=kind=>BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith("?kind="+kind));
async function until(fn,label) {
  for(let i=0;i<100;i++){if(await fn())return;await delay(120);}
  const message=view && !view.isDestroyed()?await evaluate("document.getElementById('mode')?.textContent"):"";
  throw Error(label+" timed out "+message);
}
function evaluate(script){return view.webContents.executeJavaScript(script,true);}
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
  await evaluate("document.getElementById('save').click()");
  await until(()=>fs.readdirSync(dir).some(n=>n.endsWith(".png")) && tray.isVisible() && !find("editor"),"saved still");
  console.log("PNG saved; tray restored");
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
  await evaluate("document.getElementById('save').click()");
  await until(()=>fs.readdirSync(dir).filter(n=>n.endsWith(".png")).length>=2 && tray.isVisible() && !find("editor"),"saved long capture");
  console.log("Long capture saved; tray restored");
  await open();
  await click("[data-mode=record]");
  await until(()=>evaluate("!document.getElementById('record-toggle').disabled && !document.querySelector('#record-transport').hidden"),"video preview");
  await evaluate("document.getElementById('record-toggle').click()");
  await until(()=>evaluate("!document.getElementById('recording-status').hidden"),"recording");
  const send=event=>view.webContents.sendInputEvent(event);
  send({type:"mouseDown",button:"left",x:180,y:220,clickCount:1});
  for(let i=0;i<6;i++){await delay(50);send({type:"mouseMove",x:180+i*28,y:220+i*14,button:"left",modifiers:["leftButtonDown"]});}
  send({type:"mouseUp",button:"left",x:320,y:290,clickCount:1});
  await delay(1500);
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
  clearTimeout(timeout);
  app.exit(0);
}
app.whenReady().then(run).catch(fail);
