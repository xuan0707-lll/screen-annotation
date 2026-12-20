const test = require("node:test"), assert=require("node:assert/strict");
const {EventEmitter}=require("node:events");
const {protectEditor,requestStop}=require("../overlay-exit.cjs");
const fs=require('node:fs'), path=require("node:path");
function mock(available=true,escapeKey){
  const w=new EventEmitter(),calls=[];
  w.webContents=new EventEmitter();
  w.isDestroyed=()=>false;
  let visible=true;
  w.hide=()=>{visible=false;calls.push("hide");};
  w.isVisible=()=>visible;
  w.show=()=>{visible=true;calls.push("show");};
  w.focus=()=>calls.push("focus");
  w.webContents.isCrashed=()=>false;
  w.webContents.send=(...args)=>calls.push(args.join(" "));
  w.setIgnoreMouseEvents=flag=>calls.push("ignore "+flag);
  w.setAlwaysOnTop=flag=>calls.push("top "+flag);
  const keys={register(name,fn){keys.name=name;keys.callback=fn;return available},
    unregister(name){calls.push("unregister "+name)}};
  const guard=protectEditor(w,keys,()=>calls.push("detach"),()=>calls.push("finish"),escapeKey);
  assert.equal(keys.name,escapeKey??"Control+Shift+Escape");
  w.safety=guard;
  return {w,calls,guard,keys};
}
const expected=["hide","top false","ignore true","detach","finish"];
test("global emergency key releases first; repeated inputs are idempotent",()=>{
  const {keys,w,calls,guard}=mock();
  keys.callback();w.emit("unresponsive");guard.dismiss();
  assert.deepEqual(calls,expected);assert(guard.detached);
  w.emit("closed");assert.equal(calls.at(-1),"unregister Control+Shift+Escape");
});
test("hung renderer releases the desktop without a renderer callback",()=>{
  const {w,calls}=mock();w.emit("unresponsive");assert.deepEqual(calls,expected);
});
test("suspension preserves an unsaved canvas and never restores a detached one",()=>{
  const {w,calls,guard}=mock();
  guard.suspend();guard.suspend();
  assert(!w.isVisible());assert(guard.suspended);assert(!guard.detached);
  assert(guard.resume());assert(w.isVisible());assert(!guard.suspended);
  assert.deepEqual(calls,["hide","show","focus"]);
  guard.suspend();guard.dismiss();
  assert(!guard.resume());assert(!w.isVisible());
  assert.deepEqual(calls.slice(-5),expected);
});
test("stop hands off notes once and releases the desktop before waiting",async()=>{
  const {w,calls}=mock(), rec={};
  const fallback=()=>calls.push("fallback");
  requestStop(w,rec,fallback,5);requestStop(w,rec,fallback,5);
  assert(!w.isVisible());
  assert.deepEqual(calls,[...expected.slice(0,-1),"record-command stop"]);
  rec.stopping=true;
  await new Promise(resolve=>setTimeout(resolve,15));
  assert(!calls.includes("fallback"));
});
test("ignored stop commands and crashed renderers are finalized by the main process",async()=>{
  for (const crashed of [false,true]) {
    const {w,calls}=mock(), rec={};
    w.webContents.isCrashed=()=>crashed;
    const fallback=()=>{calls.push("fallback");rec.stopping=true;};
    requestStop(w,rec,fallback,5);requestStop(w,rec,fallback,5);
    assert(!w.isVisible());
    await new Promise(resolve=>setTimeout(resolve,15));
    assert.equal(calls.filter(c=>c==="fallback").length,1);
    assert.equal(calls.includes("record-command stop"),!crashed);
  }
});
test("a failed release step does not block emergency cleanup",t=>{
  const {w}=mock();
  const calls=[];
  t.mock.method(console,"error",()=>{});
  const guard=protectEditor(w,{register:()=>false},()=>{throw Error("release failed");},()=>calls.push("finish"));
  guard.dismiss();guard.dismiss();
  assert(!w.isVisible());
  assert.deepEqual(calls,["finish"]);
});

// Load the real IPC handlers with inert app/window objects. Never import
// Electron or load the native addon, and never let app.whenReady run start().
function mainHarness(helperInstalled=false,paths=path) {
  const filename=path.resolve(__dirname,"../main.cjs");
  const localRequire=require("node:module").createRequire(filename);
  const {w,calls}=mock();
  w.isFocused=()=>false;
  const app=Object.assign(new EventEmitter(),{
    setName(){},setPath(){},getPath:()=>"/mock",requestSingleInstanceLock:()=>true,
    whenReady:()=>new Promise(()=>{}),quit:()=>calls.push("quit")
  });
  const ipcMain=Object.assign(new EventEmitter(),{handle(name,callback){this[name]=callback;}});
  const electron={app,ipcMain,globalShortcut:{},protocol:{registerSchemesAsPrivileged(){}}};
  const context={w,console,setImmediate,setTimeout,clearTimeout,clearInterval,Buffer,
    process:{platform:"darwin",argv:[]},__dirname:path.dirname(filename),
    require(name){
      if(name==="electron")return electron;
      if(name==="node:path")return paths;
      if(name==="node:fs" && helperInstalled)return {...fs,existsSync:f=>f===paths.join(app.getPath("userData"),"shortcut","屏幕批注快捷键")};
      return localRequire(name);
    }};
  const run=code=>require("node:vm").runInNewContext(code,context);
  run(fs.readFileSync(filename,"utf8"));
  run("editor=liveOwner=inkOwner=w; tray={hide(){},getNativeWindowHandle(){}}; nativeDrag={setTrayFloating(){},getFrame(){throw Error('hidden capture')}};");
  return {run,w,calls,ipcMain,app};
}
test("long capture sleeps on app change and the hotkey resumes the same canvas",async()=>{
  const {run,w,ipcMain}=mainHarness();
  w.inkMode="long";
  run("suspendIfBackground(w)");
  await new Promise(setImmediate);
  assert(w.safety.suspended);
  assert.equal(ipcMain["live-frame"]({sender:w.webContents}),null);
  assert.equal(ipcMain["live-scroll"]({sender:w.webContents},1,0),false);
  await run("capture()");
  assert(w.isVisible());assert.equal(run("inkOwner"),w);
  assert.equal(ipcMain["live-scroll"]({sender:w.webContents},1,0),false);
});
test("recording stays visible on app change and quit frees the screen first",async()=>{
  const {run,w,calls,app}=mainHarness();
  w.inkMode="record";
  run("suspendIfBackground(w)");
  await new Promise(setImmediate);
  assert(w.isVisible());
  run("recordingFile={}");
  let prevented=false;
  app.emit("before-quit",{preventDefault(){prevented=true;}});
  clearTimeout(run("recordingFile.stopTimer"));
  assert(prevented);assert(!w.isVisible());assert(w.safety.detached);
  assert.equal(calls.at(-1),"record-command stop");
});
test("local exit works when the global key is already taken",()=>{
  for(const [combo,key] of [
    [{code:"Escape",control:true,shift:true}],
    [{code:"KeyW",meta:true}],
    [{code:"F12",control:true,shift:true},"Control+Shift+F12"]
  ]){
    const {w,calls,guard}=mock(false,key);assert(!guard.registered);
    w.webContents.emit("before-input-event",{}, {type:"keyDown",code:"Escape"});
    assert.equal(calls.length,0);
    let prevented=false;
    w.webContents.emit("before-input-event",{preventDefault(){prevented=true}},{type:"keyDown",...combo});
    assert(prevented);w.emit("closed");assert.deepEqual(calls,expected);
  }
});
test("fixtures stay in one desktop and have a close key and expiry",()=>{
  for(const file of ["Practice.swift","WebProof.swift"]){
    const src=fs.readFileSync(path.join(__dirname,file),"utf8");
    assert.doesNotMatch(src,/canJoinAllSpaces|fullScreenAuxiliary|orderFrontRegardless|\.floating|ignoringOtherApps/);
    assert.match(src,/keyEquivalent=/);assert.match(src,/asyncAfter.*performClose/);
    assert.match(src,/\.width\*0\.76/);
  }
  const main=fs.readFileSync(path.join(__dirname,"../main.cjs"),"utf8");
  assert.doesNotMatch(main,/overlay\.setVisibleOnAllWorkspaces\(true/);
});
test("a wake request arriving while the tray loads is retained",()=>{
  const {run,app}=mainHarness();
  app.emit("second-instance",{},["屏幕批注","--capture"]);
  assert.equal(run("captureRequested"),true);
  assert.equal(run("settings.openKey"),"Control+KeyS");
});
test("a running instance gets exactly one capture, diagnostic launches never capture",()=>{
  const {run,app}=mainHarness();
  run("let wakes=0, reports=0; readyForCapture=true;retryOpenBinding=()=>{};capture=()=>{wakes++};reportShortcut=async()=>{reports++}");
  app.emit("second-instance",{},["屏幕批注","--check-shortcut","--background"]);
  assert.equal(run("wakes"),0);
  assert.equal(run("reports"),1);
  app.emit("second-instance",{},["屏幕批注","--capture"]);
  assert.equal(run("wakes"),1);
});
for(const [host,paths] of [["Windows",path.win32],["POSIX",path.posix]])test("a live external shortcut is never registered a second time ("+host+" host)",()=>{
  const {run}=mainHarness(true,paths);
  run("helperState=()=>({key:'Control+KeyS',requested:'Control+KeyS',error:0})");
  assert.equal(run("registerOpen(settings.openKey)"),true);
  assert.equal(run("shortcut"),"⌃S");
  assert.equal(run("ownsOpenKey('Control+KeyX')"),false);
  assert.equal(run("ownsOpenKey('Control+Shift+KeyX')"),false);
  assert.equal(run("ownsOpenKey(settings.openKey)"),true);
});

test("quit menu and settings distinguish a working login helper from an inactive file",()=>{
  const {run}=mainHarness(true);
  run(`let state=null;
    helperState=()=>state;
    const bound=new Set();
    Object.assign(globalShortcut,{isRegistered:k=>bound.has(k),register:k=>{bound.add(k);return true},unregister:k=>bound.delete(k)});`);
  assert.equal(run("registerOpen(settings.openKey)"),true);
  assert.equal(run("openKeyMode()"),"inactive");
  assert.equal(run("bound.size"),1);
  run(`state={key:settings.openKey,error:0};registerOpen(settings.openKey)`);
  assert.equal(run("openKeyMode()"),"persistent");
  assert.equal(run("bound.size"),0);
  run(`app.isPackaged=true; app.getPath=k=>k==="exe"?"/Applications/屏幕批注.app/Contents/MacOS/屏幕批注":"/mock";`);
  assert.equal(run("openKeyMode()"),"other");
  run('state.appPath="/Applications/屏幕批注.app"');
  assert.equal(run("openKeyMode()"),"persistent");
  run("state.error=1;state.key=''");
  assert.equal(run("openKeyMode()"),"unavailable");
});
test("a clean Mac can register the chord locally without promising launch after quit",()=>{
  const {run}=mainHarness();
  run(`Object.assign(globalShortcut,{isRegistered:()=>true,register:()=>true});registerOpen(settings.openKey)`);
  assert.equal(run("openKeyMode()"),"app");
});
