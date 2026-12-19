"use strict";
// Exercise the real settings window off screen. No desktop or microphone access.
const {app,BrowserWindow,ipcMain,nativeTheme}=require("electron");
const path=require("node:path"), fs=require("node:fs"), os=require("node:os");
const assert=require("node:assert/strict");
const {setTimeout:delay}=require("node:timers/promises");
const root=path.resolve(__dirname,"..");
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),"updates-ui-"));
app.setPath("userData",scratch);
if(process.platform==="darwin")app.setActivationPolicy("prohibited");
const preview=process.env.ANNOTATION_PREVIEW;
const windows=process.platform==="win32" || (preview && process.argv.includes("--preview-win"));
const target=windows?"win-x64":"mac-arm64";
let preload=path.join(root,"preload.cjs");
if(windows && process.platform!=="win32"){
  const code=fs.readFileSync(preload,"utf8");
  preload=path.join(scratch,"preload.cjs");
  fs.writeFileSync(preload,code.replaceAll("process.platform",'"win32"'));
}

async function run(){
  const prefs={openKey:"Control+KeyS",openKeyMode:windows?"app":"persistent",autoCheck:true,
    switchKey:windows?"AltRight+ControlRight":"AltRight+MetaRight",recordStart:windows?"Control+Enter":"Meta+Enter",
    recordStop:windows?"Control+Alt+Enter":"Alt+Meta+Enter",recordPause:"",transcriptMode:"full",
    directory:windows?"Pictures / 屏幕批注":"图片 / 屏幕批注",microphone:true,transcribe:true,version:windows?"0.2.2":"0.1.0"};
  const item={current:prefs.version,version:windows?"0.2.3":"0.2.0",target,
    summary:windows?"Windows 滚动批注与附件分享":"边滚边标，按标记整理录屏讲解",size:windows?225023394:130086767};
  const actions=[];
  ipcMain.handle("settings-get",()=>prefs);
  ipcMain.handle("settings-save",(_,value)=>Object.assign(prefs,value));
  ipcMain.handle("access-status",()=>({mic:true,screen:true,ink:true}));
  ipcMain.handle("update-state",()=>({current:prefs.version,target,phase:"idle"}));
  ipcMain.handle("update-action",(_,action)=>{actions.push(action)});
  nativeTheme.themeSource="light";
  const window=new BrowserWindow({show:false,focusable:false,width:495,height:740,useContentSize:true,
    webPreferences:{sandbox:true,contextIsolation:true,offscreen:true,preload,backgroundThrottling:false}});
  const web=window.webContents,errors=[];
  web.on("console-message",(_,details)=>{if(details.level==="error")errors.push(details.message)});
  const js=s=>web.executeJavaScript(s,true);
  const draw=async(phase,props={})=>{
    web.send("update-changed",{...item,phase,...props});
    await delay(90);
    assert.equal(await js("document.getElementById('updates').dataset.phase"),phase);
    assert.ok(await js("document.querySelector('.settings-scroll').scrollWidth<=innerWidth && document.querySelector('#updates').getBoundingClientRect().right<=innerWidth"));
  };
  const click=async(action)=>{
    await js("document.getElementById('update-action').click()");
    await delay(40);
    assert.equal(actions.pop(),action);
  };
  async function save(name,crop=true){
    if(!preview)return;
    const rect=crop?await js("({x:0,y:0,width:innerWidth,height:Math.ceil(document.getElementById('updates').getBoundingClientRect().bottom+14)})"):undefined;
    const picture=await web.capturePage(rect);
    assert.ok(!picture.isEmpty());
    fs.writeFileSync(path.join(preview,target+"-"+name+".png"),picture.toPNG());
  }
  await window.loadFile(path.join(root,"index.html"),{query:{kind:"settings"}});
  await delay(240);
  assert.ok(await js('!!document.querySelector("#updates #update-action")'),"Missing update control");
  assert.equal(await js('document.querySelector("#auto-check").checked'),true);
  await save("idle");
  await click("check");
  await draw("checking");
  await draw("available");
  await save("available");
  await save("settings",false);
  await click("download");
  await draw("downloading",{received:Math.round(item.size*0.62)});
  await save("downloading");
  await click("cancel");
  await draw("verifying");
  await draw("ready",{file:"Downloads/Screen-Annotation-v"+item.version+"-"+target+".zip"});
  await save("ready");
  await click("reveal");
  await draw("failed",{message:"安装包校验失败，已停止更新。"});
  await click("download");
  await draw("error",{message:"暂时无法检查更新，请检查网络后重试。"});
  await click("check");
  await draw("current",{version:undefined});
  await js('document.querySelector("#auto-check").click();document.querySelector("#save-settings").click()');
  await delay(75);
  assert.equal(prefs.autoCheck,false);
  const state={items:[],message:"",shortcut:windows?"Ctrl+S":"⌃S",updateVersion:item.version};
  ipcMain.once("request-state",event=>event.sender.send("tray-state",state));
  let opened=false;
  ipcMain.once("settings-open",()=>{opened=true});
  window.setContentSize(windows?248:208,112);
  await window.loadFile(path.join(root,"index.html"),{query:{kind:"tray"}});
  await delay(200);
  assert.ok(await js("document.getElementById('update-badge').offsetWidth>0"));
  await save("tray",false);
  await js('document.getElementById("update-badge").click()');
  await delay(75);
  assert.ok(opened);
  state.items=[{name:"1.png"},{name:"2.png"}];
  web.send("tray-state",state);
  await delay(100);
  assert.ok(await js("Array.from(document.querySelectorAll('.tray-handle button:not([hidden])')).every(b=>b.getBoundingClientRect().right<innerWidth-4 && b.offsetHeight<29)"), "Tray controls must fit with the update badge");
  web.send("tray-state",{...state,updateVersion:""});
  await delay(90);
  assert.equal(await js("document.getElementById('update-badge').offsetWidth"),0);
  assert.deepEqual(errors,[]);
  assert.equal(window.isVisible(),false);
  window.destroy();
  console.log(target,"settings, availability, progress, cancel, reveal, retry, preferences and tray OK");
}
app.whenReady().then(run).then(()=>app.exit(0)).catch(e=>{console.error(e);app.exit(1)});
app.on("quit",()=>{
  try {fs.rmSync(scratch,{recursive:true,force:true,maxRetries:3});}
  catch (error) {if(process.platform!=="win32")throw error;} // Chromium may hold a cache lock until exit.
});
