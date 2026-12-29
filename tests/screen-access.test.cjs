"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {EventEmitter}=require("node:events");
const {createRequire}=require("node:module");
const path=require("node:path");
const fs=require("node:fs");
const tick=()=>new Promise(resolve=>setImmediate(resolve));

// Run the actual main process and IPC handlers against an in-memory Mac.
// No enrollment, desktop reads, shell launches or changes to the user's tray.
async function fixture(earlySettings=false){
  const root=path.resolve(__dirname,".."), main=path.join(root,"main.cjs");
  const load=createRequire(main);
  const ipc=new EventEmitter(), app=new EventEmitter(), handlers=new Map(), windows={};
  const state={granted:false,requests:0,external:0,captures:0};
  const display={id:1,workArea:{x:0,y:0,width:1200,height:800},bounds:{},scaleFactor:1};
  let startup;
  ipc.handle=(channel,fn)=>handlers.set(channel,fn);
  Object.assign(app,{
    getPath:()=>"/mock",getVersion:()=>"0.2.0",setPath(){},setName(){},requestSingleInstanceLock:()=>true,
    whenReady:()=>({then:fn=>({catch:fail=>{startup=Promise.resolve().then(fn).catch(fail)}})})
  });
  class Window extends EventEmitter {
    constructor(bounds){
      super();
      this.bounds=bounds;
      this.webContents=Object.assign(new EventEmitter(),{
        setWindowOpenHandler(){},isCrashed:()=>!!this.crashed,
        setBackgroundThrottling(){},setIgnoreMenuShortcuts(){},
        send:(channel,value)=>{
          if(channel==="tray-state")this.state=value;
          if(channel==="editor-settings")this.settings=value;
          if(channel==="screen-image")this.image=value;
        }
      });
    }
    async loadFile(_,options){windows[options.query.kind]=this}
    getBounds(){return this.bounds}
    setAlwaysOnTop(){}
    setVisibleOnAllWorkspaces(){} moveTop(){} getNativeWindowHandle(){}
    showInactive(){this.show()} show(){this.visible=true} hide(){this.visible=false}
    restore(){this.minimized=false} focus(){this.focused=true}
    isVisible(){return !!this.visible} isMinimized(){return !!this.minimized}
    isDestroyed(){return !!this.dead} destroy(){this.dead=true;this.emit("closed")}
    ipc(channel){ipc.emit(channel,{sender:this.webContents})}
    invoke(channel,...args){return handlers.get(channel)({sender:this.webContents},...args)}
  }
  const native={
    hasScreenAccess:()=>state.granted,requestScreenAccess:()=>{state.requests++;return false},
    hasScrollAccess:()=>true,setTrayFloating(){},startCapture(){assert.fail("unexpected stream")}
  };
  const electron={
    app,ipcMain:ipc,BrowserWindow:Window,session:{fromPartition:()=>({})},
    screen:{getPrimaryDisplay:()=>display,getDisplayMatching:()=>display,getAllDisplays:()=>[display],
      getDisplayNearestPoint:()=>display,getCursorScreenPoint:()=>({})},
    shell:{openExternal:async()=>{state.external++}},
    desktopCapturer:{getSources:async()=>{state.captures++;return []}},
    systemPreferences:{getMediaAccessStatus:()=>"granted"},
    globalShortcut:{register:()=>true,isRegistered:()=>true},
    nativeImage:{createFromPath:()=>({setTemplateImage(){}}),
      createFromBuffer:png=>({isEmpty:()=>!png.length,toDataURL:()=>png.toString()})},
    Tray:class{setToolTip(){}setContextMenu(){}},Menu:{buildFromTemplate:items=>items},
    protocol:{registerSchemesAsPrivileged(){},handle(){}},
    dialog:{showErrorBox:(_,message)=>assert.fail(message)}
  };
  function mock(id){
    if(id==="electron")return electron;
    if(id==="node:fs/promises")return {readFile:async()=>"{}",mkdir:async()=>{},readdir:async()=>[]};
    if(id==="node:fs")return {existsSync:()=>false};
    if(id.endsWith("file-drag.node"))return native;
    if(id==="./updates.cjs")return {createUpdates:()=>({state:()=>({phase:"idle"}),stop(){}})};
    return load(id);
  }
  const run=new Function("require","__dirname","process","setInterval",fs.readFileSync(main,"utf8"));
  run(mock,root,{platform:"darwin",arch:"arm64",argv:[]},()=>({unref(){}}));
  const open=()=>app.emit("second-instance",null,["--show-settings"]);
  if(earlySettings)open();
  await startup;
  await tick();
  return {app,windows,state,open,native,electron};
}

test("Picker uses only the selected display and never opens a stream or a permission dialog",async()=>{
  const {windows,native,state,electron}=await fixture();
  const second={id:7,bounds:{x:1200,y:0,width:900,height:600}};
  second.workArea=second.bounds;
  const displays=electron.screen.getAllDisplays();
  electron.screen.getAllDisplays=()=>[...displays,second];
  let picks=0;
  native.pickScreenshot=cb=>{picks++;setImmediate(()=>cb(null,Buffer.from("selected"),7));return true};
  windows.tray.ipc("capture");
  windows.tray.ipc("capture");
  await new Promise(resolve=>setTimeout(resolve,240));
  assert.equal(picks,1);
  assert.equal(windows.editor?.image.source,"selected",windows.tray.state.message);
  assert.equal(windows.editor.bounds.x,1200);
  assert.equal(windows.editor.settings.pickedStill,true);
  await assert.rejects(windows.editor.invoke("live-start"),/本次只允许截图/);
  assert.deepEqual(state,{granted:false,requests:0,external:0,captures:0});
});

test("Picker cancellation or failure keeps the tray available for retry, and quit cancels pending selection",async()=>{
  const {windows,native,state,app}=await fixture();
  const tray=windows.tray;
  for(const result of [[null,null,0],["error",null,0],[null,Buffer.from("png"),9],false]){
    native.pickScreenshot=cb=>{if(!result)return false;setImmediate(()=>cb(...result));return true};
    tray.ipc("capture");
    await new Promise(resolve=>setTimeout(resolve,240));
    assert.equal(windows.editor,undefined);
    assert.equal(tray.state.needsScreenPermission,false);
    assert.equal(tray.isVisible(),true);
  }
  let cancelled=0;
  native.pickScreenshot=cb=>{
    native.cancelPickScreenshot=()=>{cancelled++;setImmediate(()=>cb(null,null,0))};
    return true;
  };
  tray.ipc("capture");
  await new Promise(resolve=>setTimeout(resolve,240));
  app.emit("before-quit",{preventDefault(){}});
  await tick();
  assert.equal(cancelled,1);
  assert.equal(tray.isVisible(),false);
  assert.deepEqual(state,{granted:false,requests:0,external:0,captures:0});
});

test("Rechecking a stale screen warning restores the tray without opening System Settings or capturing",async()=>{
  const {windows,state}=await fixture();
  const tray=windows.tray;
  tray.ipc("capture");
  assert.equal(tray.state.needsScreenPermission,true);
  assert.equal(state.requests,1);
  state.granted=true;
  tray.ipc("open-screen-settings");
  assert.equal(tray.state.needsScreenPermission,false);
  assert.equal(tray.state.message,"");
  assert.equal(windows.settings,undefined);
  await tick();
  assert.deepEqual(state,{granted:true,requests:1,external:0,captures:0});
});

test("A denied recheck opens only the app preferences, which can unlock the tray",async()=>{
  const {windows,state,app}=await fixture();
  const tray=windows.tray;
  tray.ipc("capture");
  tray.ipc("open-screen-settings");
  await tick();
  const prefs=windows.settings;
  assert.ok(prefs.isVisible());
  assert.equal(prefs.invoke("access-status").screen,false);
  assert.equal(prefs.invoke("access-status").screenRequested,true);
  assert.equal(tray.state.needsScreenPermission,true);
  assert.equal(state.external,0);
  assert.equal(state.requests,1);
  state.granted=true;
  assert.equal(prefs.invoke("access-status").screen,true);
  assert.equal(tray.state.needsScreenPermission,false);
  await prefs.invoke("access-request","screen");
  assert.deepEqual(state,{granted:true,requests:1,external:0,captures:0});
  state.granted=false;
  tray.ipc("capture");
  state.granted=true;
  app.emit("activate");
  assert.equal(tray.state.needsScreenPermission,false);
  assert.equal(state.external,0);
});

test("A settings request during startup survives and a hidden or crashed window can be reopened",async()=>{
  const {windows,open,state}=await fixture(true);
  const prefs=windows.settings;
  assert.ok(prefs?.isVisible());
  prefs.hide();prefs.minimized=true;
  open();
  assert.ok(prefs.isVisible() && !prefs.isMinimized() && prefs.focused);
  prefs.crashed=true;
  open();await tick();
  assert.notEqual(windows.settings,prefs);
  assert.ok(windows.settings.isVisible());
  assert.deepEqual(state,{granted:false,requests:0,external:0,captures:0});
});
