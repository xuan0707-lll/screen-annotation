"use strict";

// node --test tests/tray-visibility.test.cjs
// Exercise production startup, capture IPC, editor teardown, files and notes.
// No Electron process, real windows, media devices, browser link or user data.
const {test} = require("node:test");
const assert = require("node:assert/strict");
const {EventEmitter} = require("node:events");
const {createRequire} = require("node:module");
const {setTimeout:wait} = require("node:timers/promises");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");

const png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";
const image = {isEmpty:()=>false, resize:()=>image, toDataURL:()=>png, setTemplateImage(){}};
const area = {x:0, y:0, width:1280, height:800};
const display = {id:1, bounds:area, workArea:area, scaleFactor:1};
const screen = {
  getPrimaryDisplay:()=>display, getDisplayMatching:()=>display, getAllDisplays:()=>[display],
  getDisplayNearestPoint:()=>display, getCursorScreenPoint:()=>({x:300,y:200})
};

async function until(check, message) {
  const deadline = Date.now()+1500;
  while (!check()) {
    if (Date.now() > deadline) assert.fail(message);
    await wait(10);
  }
}

async function setup(t,{loseFirstShow=false,seedArchive}={}) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "tray-visibility-"));
  const archive = path.join(home,"annotation-tray","已保留");
  t.after(()=>fs.rmSync(home,{recursive:true,force:true}));
  fs.mkdirSync(archive,{recursive:true});
  seedArchive?.(archive);
  const handlers = new Map(), ipcMain = new EventEmitter();
  ipcMain.handle = (channel, handler) => handlers.set(channel, handler);
  const shortcuts = new Map();
  let tray, editor, startup, finishSpeech, menu, settings;
  const intervals = new Set();
  function repeat(...args) {
    const handle = setInterval(...args);
    intervals.add(handle);
    return handle;
  }
  class Window extends EventEmitter {
    constructor({x,y,width,height}) {
      super();
      this.bounds = {x,y,width,height};
      this.onSpace = true;
      this.webContents = Object.assign(new EventEmitter(), {
        setWindowOpenHandler(){}, setBackgroundThrottling(){}, setIgnoreMenuShortcuts(){},
        isCrashed:()=>false,
        send:(channel,value)=>{
          if (channel === "tray-state") this.state = value;
          if (channel === "recording-notes-updated") this.updated = value;
        }
      });
    }
    async loadFile(_file,{query:{kind}}) {
      if (kind === "tray") tray = this;
      if (kind === "settings") settings = this;
      if (kind === "editor") editor = this;
    }
    setAlwaysOnTop(){} setVisibleOnAllWorkspaces(){} moveTop(){}
    getNativeWindowHandle(){return this;}
    getBounds(){return {...this.bounds};}
    setBounds(bounds){this.bounds = {...bounds};}
    setIgnoreMouseEvents(value){this.ignore = value;}
    isMinimized(){return false;}
    isVisible(){return !!this.visible;}
    isDestroyed(){return !!this.dead;}
    isFocused(){return !!this.focused;}
    focus(){this.focused = true;}
    show(){this.visible = true;}
    showInactive(){if (!loseFirstShow) this.show();}
    hide(){this.visible = false; this.emit("hide");}
    destroy(){this.dead = true; this.visible = false; this.emit("closed");}
    close(){
      let prevented = false;
      this.emit("close",{preventDefault(){prevented = true;}});
      if (!prevented) this.destroy();
    }
    emitIPC(channel,...args){ipcMain.emit(channel,{sender:this.webContents},...args);}
    invoke(channel,...args){return handlers.get(channel)({sender:this.webContents},...args);}
  }
  const native = {
    trayState:w=>({visible:w.isVisible(),onSpace:w.onSpace,occluded:!!w.occluded}),
    setTrayFloating(w,enabled) {
      if (!enabled || loseFirstShow) return;
      w.show(); w.onSpace = true; w.occluded = false;
    },
    startCapture(...args){args.at(-1)(null);},
    stopCapture(){}, longInput:()=>true,
    startRecord(file,...args){
      fs.writeFileSync(file.toString(), "synthetic video");
      args.at(-1)(null);
    },
    stopRecord(done){done(null);}
  };
  const electron = {
    ipcMain, screen, BrowserWindow:Window,
    session:{fromPartition:()=>({fetch:async()=>Response.json([{
      tag_name:"v0.3.0",prerelease:false,draft:false,name:"屏幕批注 v0.3.0 · 更方便的升级",
      assets:[{state:"uploaded",name:"Screen-Annotation-v0.3.0-mac-arm64.zip",size:42,digest:"sha256:"+"0".repeat(64),
        browser_download_url:"https://github.com/xuan0707-lll/screen-annotation/releases/download/v0.3.0/Screen-Annotation-v0.3.0-mac-arm64.zip"}]
    }])})},
    app:{
      getPath:()=>home, getVersion:()=>"0.2.0", setPath(){}, setName(){}, on(){}, requestSingleInstanceLock:()=>true,
      whenReady:()=>({then:start=>({catch:handler=>startup=start().catch(handler)})})
    },
    globalShortcut:{
      register(key,callback){shortcuts.set(key,callback);return true;},
      unregister:key=>shortcuts.delete(key), isRegistered:key=>shortcuts.has(key)
    },
    systemPreferences:{getMediaAccessStatus:()=>"granted"},
    desktopCapturer:{getSources:async()=>[{display_id:"1",thumbnail:image}]},
    nativeImage:{createFromPath:()=>image},
    Tray:class {setToolTip(){} setContextMenu(items){menu=items;}}, Menu:{buildFromTemplate:items=>items},
    protocol:{registerSchemesAsPrivileged(){},handle(){}},
    dialog:{showErrorBox(_title,message){throw Error(message);}}
  };
  const main = path.resolve(process.env.TEST_DESKTOP || path.join(__dirname,".."),"main.cjs");
  const load = createRequire(main);
  function mockRequire(id) {
    if (id === "electron") return electron;
    if (id.endsWith("file-drag.node")) return native;
    if (id === "./browser-link.cjs") return {createBrowserLink(){}};
    if (id === "node:child_process") return {execFile(_file,args,_options,callback){
      assert.equal(args[0],"transcribe");
      finishSpeech = async () => {
        callback(null,{stdout:JSON.stringify([{start:1,end:2,text:"测试讲解"}])});
        await until(()=>fs.readFileSync(args[1]+".json","utf8").includes("测试讲解"),"转写说明未写回");
        await wait(20);
      };
    }};
    return load(id);
  }
  t.after(()=>{
    for (const handle of intervals) clearInterval(handle);
  });
  const run = new Function("require","__dirname","process","setInterval",fs.readFileSync(main,"utf8"));
  run(mockRequire,path.dirname(main),{platform:"darwin",arch:"arm64",argv:[]},repeat);
  await startup;
  const ready = () => {
    const {x,y,width,height} = tray.getBounds();
    return tray.isVisible() && tray.onSpace && !tray.occluded && !tray.ignore &&
      x>=0 && y>=0 && x+width<=area.width && y+height<=area.height;
  };
  if (loseFirstShow) {
    assert.equal(tray.isVisible(),false);
    loseFirstShow = false;
  }
  await until(ready,"启动时首次显示失效后，托盘未恢复");
  return {
    get settings(){return settings;}, menu:()=>menu,
    tray, ready, native, transcribe:()=>finishSpeech(),
    clickMenu(label) {
      const command = menu.find(item=>item.label===label);
      assert.ok(command,"缺少菜单项 "+label);
      return command.click();
    },
    async capture() {
      await shortcuts.get("Control+S")();
      assert.ok(editor?.isVisible(),tray.state.message);
      assert.equal(tray.isVisible(),false);
      await editor.invoke("live-start");
      return editor;
    }
  };
}

test("首次显示托盘失效后能恢复，调起编辑器期间不会被旧重试打断",async t=>{
  const {tray,capture} = await setup(t,{loseFirstShow:true});
  const editor = await capture();
  await wait(1100);
  assert.equal(tray.isVisible(),false);
  editor.emitIPC("cancel");
});

test("长截图结束后托盘从失效的显示器位置恢复，图片能打开，主动关闭后保持隐藏",async t=>{
  const {tray,ready,capture} = await setup(t);
  const editor = await capture();
  const rect = [0,0,700,500];
  await editor.invoke("long-input",rect,false,{mode:"long",area:rect,rects:[]});
  tray.setBounds({...tray.getBounds(),x:2400});
  await editor.invoke("save",png);
  editor.emitIPC("live-end");
  editor.emitIPC("cancel");
  assert.ok(editor.isDestroyed());
  await until(ready,"长截图后托盘仍在屏幕外");
  const [item] = tray.state.items;
  assert.equal(item.video,false);
  tray.emitIPC("tray-preview",true);
  assert.ok(tray.getBounds().width > 500);
  assert.equal(await tray.invoke("tray-image",item.name),png);
  tray.emitIPC("tray-preview",false);
  tray.emitIPC("tray-close");
  await until(()=>!tray.isVisible(),"用户关闭托盘失效");
  await wait(1100);
  assert.equal(tray.isVisible(),false,"延迟重试不应重新打开已关闭的托盘");
});

async function finishRecording(capture) {
  const editor = await capture();
  await editor.invoke("record-start",{system:false,microphone:true,transcribe:true},[0,0,1,1]);
  await editor.invoke("record-stop",[{id:"first",kind:"mark",time:0}],3);
  await until(()=>editor.isDestroyed(),"录屏结束后编辑器未关闭");
}

test("保存录屏时保留进度托盘，文件写完后可以主动关闭",async t=>{
  const {tray,ready,capture} = await setup(t);
  const editor = await capture();
  await editor.invoke("record-start",{system:false,microphone:false},[0,0,1,1]);
  const saving = editor.invoke("record-stop",[],3);
  assert.match(tray.state.message,/正在保存/);
  assert.ok(ready());
  tray.emitIPC("tray-close");
  assert.ok(ready(),"写入进行中不应隐藏进度托盘");
  await saving;
  await until(()=>editor.isDestroyed(),"录屏写入后编辑器未关闭");
  const [item] = tray.state.items;
  assert.ok(item.video && !item.pending);
  tray.emitIPC("tray-close");
  await until(()=>!tray.isVisible(),"文件写入结束后无法收起托盘");
});

test("录屏结束后被隐藏的托盘恢复，转写中能预览，切换空间后能看到转写结果",async t=>{
  const {tray,ready,capture,transcribe} = await setup(t);
  await finishRecording(capture);
  tray.hide(); // External hide, not a deliberate tray-close IPC.
  await until(ready,"录屏已保存，托盘被隐藏后未恢复");
  const [item] = tray.state.items;
  assert.ok(item.video && item.pending);
  tray.emitIPC("tray-preview",true);
  assert.ok(tray.getBounds().width > 500);
  assert.equal((await tray.invoke("recording-notes",item.name)).pending,true);
  tray.emitIPC("tray-preview",false);
  await wait(1100); // Let the initial reveal retries finish before speech completes.
  tray.onSpace = false;
  tray.occluded = true; // Electron still reports isVisible() === true.
  await transcribe();
  await until(()=>tray.updated === item.name && ready(),"完成转写后仍无法从当前桌面查看托盘");
  assert.equal(tray.state.items[0].pending,false);
  tray.emitIPC("tray-preview",true);
  const notes = await tray.invoke("recording-notes",item.name);
  assert.equal(notes.pending,false);
  assert.equal(notes.rows[0].text,"测试讲解");
});

test("前一次录屏转写完成时正在截新图，托盘要等当前编辑器退出再显示",async t=>{
  const {tray,ready,capture,transcribe} = await setup(t);
  await finishRecording(capture);
  const [item] = tray.state.items;
  const next = await capture();
  await transcribe();
  await until(()=>tray.updated===item.name,"前一次录屏转写没有完成");
  assert.equal(tray.isVisible(),false);
  next.emitIPC("cancel");
  await until(ready,"退出编辑器后未恢复前一次录屏");
  assert.equal((await tray.invoke("recording-notes",item.name)).rows[0].text,"测试讲解");
});

test("转写中预览被系统收起，完成后在当前桌面保留预览尺寸和说明",async t=>{
  const {tray,ready,capture,transcribe} = await setup(t);
  await finishRecording(capture);
  const [item] = tray.state.items;
  const compact = tray.getBounds();
  tray.emitIPC("tray-preview",true);
  const preview = tray.getBounds();
  assert.ok(preview.width > compact.width);
  assert.equal((await tray.invoke("recording-notes",item.name)).pending,true);
  await wait(1100);
  tray.onSpace = false;
  tray.hide();
  await transcribe();
  await until(ready,"转写完成后预览窗口未恢复");
  assert.deepEqual(tray.getBounds(),preview);
  assert.equal((await tray.invoke("recording-notes",item.name)).rows[0].text,"测试讲解");
  tray.emitIPC("tray-preview",false);
  assert.deepEqual(tray.getBounds(),compact);
});

test("转写中主动关闭托盘，结束后保持隐藏，仍能通过菜单找回录屏和说明",async t=>{
  const {tray,ready,capture,transcribe,clickMenu} = await setup(t);
  await finishRecording(capture);
  const [item] = tray.state.items;
  tray.emitIPC("tray-close");
  assert.equal(tray.isVisible(),false);
  await transcribe();
  assert.equal(tray.isVisible(),false);
  assert.equal(tray.state.items.length,0);
  await clickMenu("找回最近的录屏");
  await until(()=>ready() && tray.state.items[0]?.name===item.name,"无法找回刚关闭的录屏");
  assert.equal((await tray.invoke("recording-notes",item.name)).rows[0].text,"测试讲解");
});

for (const saved of [false,true]) {
  test("转写期间主动关闭托盘，旧任务结束不得关闭新截图"+(saved?"的托盘":"的编辑器"),async t=>{
    const {tray,ready,capture,transcribe} = await setup(t);
    await finishRecording(capture);
    tray.emitIPC("tray-close");
    const next = await capture();
    async function saveNext() {
      await next.invoke("save",png);
      next.emitIPC("cancel");
      await until(ready,"新截图未显示");
    }
    if (saved) await saveNext();
    await transcribe();
    if (!saved) {
      assert.ok(next.isVisible() && !next.isDestroyed(),"旧托盘关闭动作误关了编辑器");
      assert.equal(tray.isVisible(),false);
      await saveNext();
    }
    assert.ok(ready(),"旧任务结束后隐藏了新截图的托盘");
    assert.equal(tray.state.items.length,1);
    assert.equal(await tray.invoke("tray-image",tray.state.items[0].name),png);
  });
}

test("找回最近的录屏和截图仅在点菜单时加入最新一项，重复点击不重复加载",async t=>{
  const names = new Map();
  function seedArchive(archive) {
    const now = Date.now();
    for (const age of [90000,60000,30000]) {
      for (const ext of [".mp4",".png"]) {
        const name = "批注-"+(now-age)+"-abcdef12"+ext;
        const file = path.join(archive,name);
        names.set(ext,name);
        fs.writeFileSync(file,ext===".png" ? Buffer.from(png.split(",")[1],"base64") : "synthetic");
        const date = new Date(now-age);
        fs.utimesSync(file,date,date);
        if (ext===".mp4") fs.writeFileSync(file+".json",JSON.stringify({rows:[{text:"保留的说明"}]}));
      }
    }
  }
  const {tray,ready,clickMenu} = await setup(t,{seedArchive});
  const displayed = () => tray.state.items.map(item=>item.name).sort();
  assert.deepEqual(displayed(),[]);
  tray.emitIPC("tray-close");
  await until(()=>!tray.isVisible(),"关闭空托盘失败");
  const expected = [];
  for (const [ext,label] of [[".mp4","找回最近的录屏"],[".png","找回最近的截图"]]) {
    const name = names.get(ext);
    expected.push(name);
    await clickMenu(label);
    await until(()=>ready() && displayed().includes(name),"菜单没有找回 "+name);
    assert.deepEqual(displayed(),expected.sort());
    await clickMenu(label);
    await wait(100);
    assert.deepEqual(displayed(),expected);
  }
  assert.equal((await tray.invoke("recording-notes",names.get(".mp4"))).rows[0].text,"保留的说明");
  assert.equal(await tray.invoke("tray-image",names.get(".png")),png);
});

test("准备阶段取消无需等待编码器即可释放采集，迟到的回调不会重启录制",async t=>{
  const {native,capture}=await setup(t);
  const editor=await capture();
  let complete,stopped=0;
  native.startRecord=(...args)=>{complete=args.at(-1);};
  native.stopCapture=()=>{stopped++;};
  const starting=editor.invoke("record-start",{system:false,microphone:true},[0,0,1,1]);
  assert.equal(typeof complete,"function");
  editor.emitIPC("cancel");
  await assert.rejects(starting,/已取消录屏准备/);
  assert.ok(stopped>0);
  assert.ok(editor.isDestroyed());
  complete(null);
  const next=await capture();
  assert.notEqual(next,editor);
  next.emitIPC("cancel");
});

test("检查更新从菜单进入设置，托盘显示提醒，只有设置窗口能启动下载",async t=>{
  const app=await setup(t);
  await app.clickMenu("检查更新…");
  await until(()=>app.settings?.isVisible() && app.tray.state.updateVersion==="0.3.0","未显示更新入口");
  assert.ok(app.menu().some(item=>item.label.includes("v0.3.0")));
  assert.equal(app.settings.invoke("update-state").current,"0.2.0");
  assert.equal(app.settings.invoke("update-state").phase,"available");
  assert.equal(app.tray.invoke("update-action","download"),undefined);
  assert.equal(app.settings.invoke("update-state").phase,"available");
  const prefs=app.settings.invoke("settings-get");
  assert.equal(prefs.autoCheck,true);
  await app.settings.invoke("settings-save",{...prefs,autoCheck:false});
  assert.equal(app.settings.invoke("settings-get").autoCheck,false);
  assert.ok(!app.tray.state.updateVersion);
  assert.ok(app.menu().some(item=>item.label==="检查更新…"));
});
