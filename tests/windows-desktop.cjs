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
let stage="startup";
const timeout=setTimeout(()=>{console.error("editor harness timeout in",stage);app.exit(1);},300000);
function fail(e){console.error("Failure in",stage,e.stack || e.message || e);app.exit(1);}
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
async function until(fn,label,ms=12000) {
  stage=label;
  const limit=Date.now()+ms;
  while(Date.now()<limit){if(await fn())return;await delay(120);}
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
  async function drawMark() {
    const send=event=>view.webContents.sendInputEvent(event);
    send({type:"mouseDown",button:"left",x:180,y:220,clickCount:1});
    for(let i=0;i<6;i++){await delay(50);send({type:"mouseMove",x:180+i*28,y:220+i*14,button:"left",modifiers:["leftButtonDown"]});}
    send({type:"mouseUp",button:"left",x:320,y:290,clickCount:1});
  }
  await drawMark();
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
  await until(()=>!find("editor"),"silent editor teardown");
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
