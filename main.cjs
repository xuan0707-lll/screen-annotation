const { app, clipboard, ClipboardItem, BrowserWindow, desktopCapturer, dialog, globalShortcut, ipcMain, Menu, nativeImage, protocol, screen, shell, systemPreferences, Tray } = require("electron");
const fs = require("node:fs/promises");
const {readFileSync, createReadStream, existsSync, linkSync, mkdtempSync} = require("node:fs");
const { randomUUID } = require("node:crypto");
const path = require("node:path");
const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const { Readable } = require("node:stream");

const {createUpdates}=require("./updates.cjs");
const {protectEditor, requestStop} = require("./overlay-exit.cjs");
const notes = require("./recording-notes.cjs");
const noteJobs = new Map();
const material = require("./source-window.cjs");
const {createBrowserLink} = require("./browser-link.cjs");
const reviewImages = new Map(), pictures = new Map();
async function saveNotes(file,value){
  const stored=await notes.writeNotes(file,value);
  pictures.set(file,notes.pictures(file,stored.rows));
  return stored;
}
function releaseSource(session=recordingFile){
  if(!session?.held)return;
  const token=session.held;
  session.held=null;
  clearTimeout(session.holdTimer);
  material.release();
  session.browserLink?.release(token);
}
function closeLinks(session){
  releaseSource(session);
  session?.browserLink?.close();
}
ipcMain.handle("hold-source",async (event,hold)=>{
  const session=recordingFile;
  if(!session||event.sender!==liveOwner?.webContents||session.stopping)return false;
  if(hold!==true){releaseSource();return false}
  if(session.held)return false;
  const token=session.held=randomUUID();
  session.holdTimer=setTimeout(()=>{if(session.held===token)releaseSource(session)},60000);
  let ok=false;
  try {
    if(session.context && session.context===material.sourceID()){
      ok=await material.pause(session.context);
    }else if(session.browser)ok=await session.browserLink?.hold(token);
  }catch{}
  if(session.held!==token)return false;
  if(!ok)releaseSource(session);
  return !!ok;
});
ipcMain.on("mark-event",(event,id,change)=>{
  const s=recordingFile;
  if(!s||s.stopping||event.sender!==liveOwner?.webContents||typeof id!=="string"||id.length>55)return;
  if(change===null)s.marks.delete(id);
  else if(change?.kind==="mark" && Number.isFinite(change.time))s.marks.set(id,change);
});
// Never share the old installation's lock, hotkey launcher, tray, or login state.
app.setName("屏幕批注");
app.setPath("userData",path.join(app.getPath("appData"), "screen-annotation-preview"));

protocol.registerSchemesAsPrivileged([{scheme:"annotation-media", privileges:{standard:true, secure:true, stream:true}}]);

let tray, editor, output, helpWindow, helpReady;
let helpWanted = false;
let files = [];
let capturing = false;
let pickingScreenshot = false;
let shortcut = "";
let pinned = false;
let previewing = false;
let compactBounds;
let dragging = false;
let nativeDrag;
let captureRequested = false;
let settingsRequested = false;
let readyForCapture = false;
// Explicit, one-shot acceptance mode. Normal launches have no expiry.
let shortCheck = process.argv.includes("--short-check");
function armCheck(window) {
  if (!shortCheck) return;
  shortCheck=false;
  const counts=window.checkCounts={wheel:0,box:0,stroke:0,click:0,toolbar:0};
  const stop=setTimeout(()=>window.safety.dismiss(),30000);
  window.once("closed",()=>{
    clearTimeout(stop);
    console.log("手势验收", JSON.stringify(counts));
  });
}
const thumbnails = new Map();
let status = "";
let needsScreenPermission = false;
let requestedScreenPermission = false;
let menuBar, updates, updatePhase;
let quitting = false, quitRequested = false, exitWork;
let settingsWindow, settingsFile, archive, editorDisplay, liveOwner, recordingFile;
let settingsWrite = Promise.resolve();
let spaceReleaseTimer, inkOwner;
const isWindows = process.platform === "win32";
const windowsSpeech = isWindows ? require("./windows-transcription.cjs") : null;
const windowsRecording = isWindows ? require("./windows-recording.cjs") : null;
let winInput;
const videoExtension = isWindows ? ".webm" : ".mp4";
const defaults = {autoCheck:true, openKey:"Control+KeyS", switchKey:"AltRight+MetaRight", autoClean:false, audio:false, microphone:false, transcribe:true,
  transcriptMode:"full", toolbarEdge:"top", recordStart:"Meta+Enter", recordStop:"Alt+Meta+Enter", recordPause:""};
if (isWindows) Object.assign(defaults,{switchKey:"AltRight+ControlRight",recordStart:"Control+Enter",recordStop:"Control+Alt+Enter"});
let settings = {...defaults};
const run = promisify(execFile);

const isMac = process.platform === "darwin";
const accelerator = "Control+S";
const shortcutLabel = isMac ? "⌃S" : "Ctrl+S";
const loginOptions = {args: ["--background"]};
const captureURL = "local-screen-annotation-preview://capture";
const screenPermissionMessage = "在系统设置的「隐私与安全性 → 录屏与系统录音」中允许「屏幕批注」，如果系统提供「退出并重新打开」，请选择它。";
const trayWidth = isWindows ? 248 : 208;
let trayWanted = false, trayRevision = 0, trayDisplayId;
const acceleratorFor = code => isWindows ? code.replace(/Key|Digit/g,"").replace(/Meta/g,"Super") : code.replace(/Key|Digit/g,"").replace(/Meta/g,"Command").replace(/Alt/g,"Option").replace(/Enter/g,"Return");
const displayKey = code => isWindows ? code.replace(/Control/g,"Ctrl").replace(/Meta/g,"Win").replace(/Key|Digit/g,"") : code.replace(/Control\+/g, "⌃").replace(/Shift\+/g,"⇧").replace(/Alt\+/g,"⌥").replace(/Meta\+/g,"⌘").replace(/Key|Digit/g,"");
let openBinding;
const liveBindings = new Set();
const shortcutHome=path.join(app.getPath("userData"),"shortcut");
const hasHelper=()=>isMac && existsSync(path.join(shortcutHome,"屏幕批注快捷键"));
function helperState() {
  try {
    const data=JSON.parse(readFileSync(path.join(shortcutHome,"state.json"),"utf8"));
    if (!Number.isSafeInteger(data.pid) || data.pid<=1) return null;
    process.kill(data.pid,0);
    return data;
  } catch { return null; }
}
function activeHelper() {
  return hasHelper() ? helperState() : null;
}
function openKeyMode() {
  const state = activeHelper();
  if (state) {
    const target = state.appPath || path.join(app.getPath("home"),"Applications","屏幕批注.app");
    if (app.isPackaged && path.resolve(app.getPath("exe"),"../../..") !== path.resolve(target)) return "other";
    return state.key === settings.openKey && state.error === 0 ? "persistent" : "unavailable";
  }
  if (!ownsOpenKey(settings.openKey)) return "unavailable";
  return hasHelper() ? "inactive" : "app";
}
function ownsOpenKey(code) {
  const state = activeHelper();
  if (state) return state.key===code;
  return Boolean(openBinding && openBinding===acceleratorFor(code) && globalShortcut.isRegistered(openBinding));
}
function registerOpen(code) {
  const name = acceleratorFor(code);
  if(isWindows && name==="Control+Shift+F12")return false;
  const state = activeHelper();
  if (state) {
    // Carbon owns the binding for the entire login session, including
    // while the editor is open. Never race it or steal the old Control+X.
    if (openBinding) globalShortcut.unregister(openBinding);
    openBinding=undefined;
    shortcut=state.key===code ? displayKey(code) : "";
    return Boolean(shortcut);
  }
  if (openBinding === name && globalShortcut.isRegistered(name)) {shortcut=displayKey(code);return true;}
  if (!globalShortcut.register(name,capture)) return false;
  if (openBinding && openBinding !== name) globalShortcut.unregister(openBinding);
  openBinding=name;shortcut=displayKey(code);
  return true;
}
function retryOpenBinding() {
  if ((!isMac && !isWindows) || quitRequested || (shortcut && ownsOpenKey(settings.openKey))) return;
  if (registerOpen(settings.openKey)) {
    if (status.startsWith("快捷键")) status="";
  } else status="快捷键暂不可用，点这里截图。";
  createAppMenu();
}
async function awaitBinding(key) {
  for(let n=0;n<35;n++){
    const state=helperState();
    if(state?.key===key && state.requested===key)return;
    if(state?.requested===key && state.error!==0)throw Error("这个快捷键已被占用，请换一个组合。");
    await new Promise(resolve=>setTimeout(resolve,80));
  }
  throw Error("快捷键程序没有响应，已恢复之前的设置。");
}
function clearLiveBindings() {
  for (const value of liveBindings) globalShortcut.unregister(value);
  liveBindings.clear();
}
function recordBindings(window) {
  clearLiveBindings();
  for (const [key, value] of [["stop",settings.recordStop],["pause",settings.recordPause]]) {
    if (!value) continue;
    const name = acceleratorFor(value);
    if (globalShortcut.register(name, () => {
      if (window !== liveOwner || !recordingFile || window.isDestroyed()) return;
      if (key === "stop") stopFromMain(window);
      else window.webContents.send("record-command",key);
    })) liveBindings.add(name);
  }
}

function windowFor(options) {
  const {webPreferences, ...windowOptions} = options;
  const window = new BrowserWindow({
    show: false, backgroundColor: "#16191f", autoHideMenuBar: true,
    ...windowOptions,
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), sandbox: true, contextIsolation: true, ...webPreferences }
  });
  window.webContents.setWindowOpenHandler(() => ({action: "deny"}));
  window.webContents.on("will-navigate", (event) => event.preventDefault());
  return window;
}

function trayBounds(display) {
  const {x, y, width, height} = display.workArea;
  const compactHeight = trayHeight();
  return {x: x + width - trayWidth - 20, y: y + Math.min(Math.round(height * .66), height - compactHeight - 12),
    width: trayWidth, height: compactHeight};
}

function trayHeight() {
  return 112;
}

function insideArea(b, a) {
  return b.x >= a.x && b.y >= a.y && b.x+b.width <= a.x+a.width && b.y+b.height <= a.y+a.height;
}

function currentDisplay() {
  return screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
}

function previewBounds(area) {
  const width = Math.min(1040, area.width - 40), height = Math.min(720, area.height - 40);
  return {x:area.x + Math.round((area.width - width) / 2),
    y:area.y + Math.round((area.height - height) / 2), width, height};
}

function fitTray(bounds = tray.getBounds(), display = screen.getDisplayMatching(bounds)) {
  const next = {...bounds, width:trayWidth, height:trayHeight()};
  if (!insideArea(next,display.workArea)) tray.setBounds(trayBounds(display));
  else if (next.width !== bounds.width || next.height !== bounds.height) tray.setBounds(next);
}

function trayState() {
  if (!tray || tray.isDestroyed()) return {visible:false};
  const bounds = tray.getBounds();
  const native = nativeDrag?.trayState?.(tray.getNativeWindowHandle());
  return {visible:tray.isVisible() && !tray.isMinimized() && native?.visible !== false,
    onSpace:native?.onSpace !== false, occluded:!!native?.occluded,
    inBounds:insideArea(bounds,screen.getDisplayMatching(bounds).workArea),
    wanted:trayWanted, previewing, count:files.length, pending:noteJobs.size};
}

function refresh(message = status) {
  status = message;
  if (tray && !tray.isDestroyed()) {
    if (!previewing) fitTray();
    const items = files.map(file => {
      const video = path.extname(file) === videoExtension;
      const source = video ? pictures.get(file)?.[0] : file;
      if (source && !thumbnails.has(file)) {
        const image = nativeImage.createFromPath(source);
        if (!image.isEmpty()) thumbnails.set(file,image.resize({width:200}).toDataURL());
      }
      return {name: path.basename(file), thumbnail: thumbnails.get(file), video,pending:noteJobs.has(file)};
    });
    tray.webContents.send("tray-state", {items, message, shortcut, pinned, needsScreenPermission,
      updateVersion:updateBadge()});
  }
}

function showTray() {
  if (quitRequested || capturing) return;
  if (editor && !editor.isDestroyed() && !editor.safety.detached && !editor.safety.suspended) {
    // Keep the result panel out of a live capture. Never re-open the overlay
    // as a side effect of selecting the tray menu item.
    return;
  }
  if (tray && !tray.isDestroyed()) {
    revealTray(currentDisplay());
    refresh();
  }
}

function ensureTray(revision, force = false) {
  if (revision !== trayRevision || !trayWanted || quitRequested || !tray || tray.isDestroyed() ||
      dragging || (!force && capturing) ||
      (editor && !editor.isDestroyed() && !editor.safety?.detached && !editor.safety?.suspended)) return;
  const display = screen.getAllDisplays().find(d => d.id === trayDisplayId) || currentDisplay();
  trayDisplayId = display.id;
  if (!previewing) fitTray(tray.getBounds(),display);
  else if (!insideArea(tray.getBounds(),display.workArea)) {
    compactBounds = trayBounds(display);
    tray.setBounds(previewBounds(display.workArea));
  }
  const state = trayState();
  if (previewing && !force && state.visible && state.onSpace) return;
  if (!force && state.visible && state.onSpace && !state.occluded && state.inBounds) return;
  if (tray.isMinimized()) tray.restore();
  if (!isMac) { tray.show(); return; }
  tray.showInactive();
  tray.moveTop();
  nativeDrag?.setTrayFloating(tray.getNativeWindowHandle(), true);
}

function revealTray(display = editorDisplay || currentDisplay()) {
  if (quitRequested || !tray || tray.isDestroyed()) return;
  trayDisplayId = display.id;
  trayWanted = true;
  const revision = ++trayRevision;
  ensureTray(revision, true);
  // A native panel can be ordered out again as the old full-screen window
  // closes. Bound retries to this reveal and never undo a subsequent hide.
  for (const ms of [80,300,950]) setTimeout(() => ensureTray(revision),ms).unref();
}

function hideTray() {
  trayWanted = false;
  ++trayRevision;
  if (isMac) nativeDrag?.setTrayFloating(tray.getNativeWindowHandle(), false);
  tray.hide();
}

function setPreview(enabled) {
  if (previewing === enabled) return;
  previewing = enabled;
  if (enabled) {
    void showHelp(false);
    compactBounds = tray.getBounds();
    const area = screen.getDisplayMatching(compactBounds).workArea;
    tray.setBounds(previewBounds(area));
  } else if (compactBounds) {
    tray.setBounds(compactBounds);
    fitTray(compactBounds);
    compactBounds = undefined;
  }
}

async function showHelp(visible) {
  helpWanted = visible;
  if (!visible) {
    if (helpWindow && !helpWindow.isDestroyed()) helpWindow.hide();
    return;
  }
  if (previewing || !tray.isVisible()) return;
  if (!helpWindow || helpWindow.isDestroyed()) {
    const tip = windowFor({width:272, height:110, frame:false, transparent:true,
      backgroundColor:"#00000000", hasShadow:false, focusable:false, skipTaskbar:true,
      resizable:false, alwaysOnTop:true});
    helpWindow = tip;
    tip.setIgnoreMouseEvents(true);
    if (isMac) tip.setVisibleOnAllWorkspaces(true, {visibleOnFullScreen:true});
    helpReady = tip.loadFile("index.html", {query:{kind:"help"}}).then(() => true, error => {
      if (!tip.isDestroyed()) tip.destroy();
      console.error(error.message);
      return false;
    });
  }
  if (!await helpReady || !helpWanted || previewing || !tray.isVisible() || helpWindow.isDestroyed()) return;
  const bounds = tray.getBounds();
  const area = screen.getDisplayMatching(bounds).workArea;
  const [width, height] = helpWindow.getSize();
  helpWindow.setPosition(Math.max(area.x, Math.min(bounds.x + bounds.width - width, area.x + area.width - width)),
    bounds.y - height >= area.y ? bounds.y - height : bounds.y + bounds.height);
  helpWindow.showInactive();
}

async function closeTray() {
  if (dragging || editor) return;
  const batch = [...files];
  if (previewing) tray.webContents.send("close-preview");
  setPreview(false);
  pinned = false;
  hideTray();
  // Closing a saved recording must not wait for speech recognition, or
  // close a new capture when that previous background job finishes.
  await discard(batch);
}

function removeHandoff(directory) {
  void fs.rm(directory, {recursive:true, force:true}).catch(error => console.error(error.message));
}

// Explorer can open the right folder but lose the selection on its first
// launch. Only repair an empty selection in that specific folder. The local
// path is data, never part of the command. No elevation or policy changes.
function revealUpdate(file) {
  shell.showItemInFolder(file);
  if (!isWindows || !process.env.SystemRoot) return;
  const powershell=path.join(process.env.SystemRoot,"System32","WindowsPowerShell","v1.0","powershell.exe");
  const select=`
    $folder = [IO.Path]::GetDirectoryName($env:ANNOTATION_UPDATE_ZIP)
    $name = [IO.Path]::GetFileName($env:ANNOTATION_UPDATE_ZIP)
    $shell = New-Object -ComObject Shell.Application
    for ($i=0; $i -lt 16; $i++) {
      Start-Sleep -Milliseconds 300
      foreach ($win in $shell.Windows()) {
        try {
          $view = $win.Document
          if ($view.Folder.Self.Path -ne $folder -or $win.Busy) { continue }
          if ($view.SelectedItems().Count -gt 0) { exit 0 }
          $zip = $view.Folder.ParseName($name)
          if ($zip -and $zip.Path -eq $env:ANNOTATION_UPDATE_ZIP) {
            $view.SelectItem($zip, 29)
            break
          }
        } catch { continue }
      }
    }`;
  // If PowerShell or COM is unavailable, the normal folder reveal above
  // still works. This helper never starts or extracts the downloaded file.
  execFile(powershell,["-NoProfile","-NonInteractive","-Command",select],
    {windowsHide:true,timeout:8500,env:{...process.env,ANNOTATION_UPDATE_ZIP:file}},()=>{});
}

function updateBadge() {
  const state=updates?.state();
  return settings.autoCheck && state?.notify ? state.version : "";
}

function updateMenu() {
  const state=updates?.state();
  const label=state?.phase==="ready" ? "更新已下载，查看文件…" :
    state?.phase==="downloading" || state?.phase==="verifying" ? "查看下载进度…" :
    updateBadge() ? "发现新版本 v"+state.version+"…" : "检查更新…";
  return {label,click:async()=>{
    await showSettings(true);
    if (updates && !updateBadge() && updates.state().phase!=="ready") void updates.check();
  }};
}

function startUpdates() {
  updates=createUpdates({
    platform:process.platform,arch:process.arch,current:app.getVersion(),
    directory:app.getPath("downloads"),cache:path.join(app.getPath("userData"),"updates.json"),
    session:require("electron").session.fromPartition("annotation-updates",{cache:false}),
    notify(state) {
      if(quitRequested)return;
      if(settingsWindow && !settingsWindow.isDestroyed()) settingsWindow.webContents.send("update-changed",state);
      if(updatePhase!==state.phase) {
        updatePhase=state.phase;
        createAppMenu();
        refresh();
      }
    }
  });
  // Quiet checks never show a window or change focus. No background requests
  // during capture, narration, transcription or automated launch diagnostics.
  if(!app.isPackaged || process.argv.includes("--startup-check") || process.argv.includes("--check-shortcut"))return;
  const poll=()=>void updates.poll({enabled:settings.autoCheck,
    busy:!!(quitRequested || capturing || editor || recordingFile || noteJobs.size || dragging)});
  setTimeout(poll,30000).unref();
  setInterval(poll,15*60*1000).unref();
}

function createAppMenu() {
  const closeItem = {label: "关闭托盘并保留快捷键", click: () => void closeTray()};
  if (!menuBar) {
    let icon = nativeImage.createFromPath(path.join(__dirname, "icons", isWindows ? "Annotation.png" : "TrayTemplate.png"));
    if(isWindows && icon.isEmpty()) icon=nativeImage.createFromPath(path.join(__dirname,"icons","TrayTemplate.png"));
    if(isMac) icon.setTemplateImage(true);
    menuBar = new Tray(icon);
    if(isWindows) menuBar.on("click",showTray);
  }
  menuBar.setToolTip(shortcut ? `屏幕批注 ${shortcut}` : `${displayKey(settings.openKey)} 注册失败，可从菜单框选`);
  menuBar.setContextMenu(Menu.buildFromTemplate([
    {label: shortcut ? `屏幕批注  ${shortcut}` : `快捷键 ${displayKey(settings.openKey)} 被占用，点此截图`, click: () => void capture()},
    {label: "紧急收起批注层", click: () => editor?.safety?.dismiss()},
    ...(isMac ? [{label: "打开网页或视频讲解…", click: () => {if(!editor&&!recordingFile)material.choose();}}] : []),
    {label: "显示批注托盘", click: showTray},
    ...recentMenu(),
    {label: "设置…", click: () => void showSettings()},
    updateMenu(),
    closeItem,
    ...(isMac ? [{label: "录屏权限…", click: () => void openScreenSettings()}] : []),
    {label: "登录时也启动主程序", type: "checkbox", enabled: app.isPackaged,
      checked: app.isPackaged && app.getLoginItemSettings(loginOptions).openAtLogin,
      click: item => {
        app.setLoginItemSettings({...loginOptions, openAtLogin: item.checked});
        item.checked = app.getLoginItemSettings(loginOptions).openAtLogin;
      }},
    {type: "separator"},
    {label: openKeyMode()==="persistent" ? "退出屏幕批注（保留快捷键）" : "退出屏幕批注", click: () => app.quit()}
  ]));
}

async function withDeadline(promise, milliseconds, message) {
  let timer;
  try {
    return await Promise.race([promise, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(message)), milliseconds);
    })]);
  } finally {
    clearTimeout(timer);
  }
}

function suspendIfBackground(overlay) {
  // Let focus settle when the editor is opening a child settings window.
  setImmediate(() => {
    if (editor !== overlay || overlay.isDestroyed() || overlay.isFocused() ||
        (inkOwner === overlay && overlay.inkMode === "record") || recordingFile ||
        spaceReleaseTimer || overlay.awaitingMic ||
        (settingsWindow && !settingsWindow.isDestroyed() && settingsWindow.isFocused())) return;
    overlay.safety.suspend();
  });
}

async function openEditor(display, snapshot, pickedStill=false) {
  const {bounds} = display;
  let overlay;
  try {
    overlay = windowFor({
      ...bounds, ...(isMac ? {type:"panel"} : {}), frame: false, resizable: false, movable: false, alwaysOnTop: true,
      skipTaskbar:true, fullscreenable:false, transparent:isMac||isWindows, enableLargerThanScreen:isMac||isWindows, acceptFirstMouse:isMac,
      backgroundColor:isMac||isWindows ? "#00000000" : "#16191f"
    });
    if(isWindows){overlay.setContentProtection(true);overlay.setBounds(bounds);}
    overlay.pickedStill = pickedStill;
    editor = overlay;
    editorDisplay = display;
    overlay.on("closed", () => {
      if (editor === overlay) {
        editor = null;
        editorDisplay = null;
      }
      endLive(overlay);
      if (!quitRequested && !editor && tray && !tray.isDestroyed() && (files.length || pinned)) {
        revealTray(display);
        refresh();
      }
    });
    overlay.safety = protectEditor(overlay, globalShortcut, () => {
      clearInterval(spaceReleaseTimer);
      spaceReleaseTimer=undefined;
      if (liveOwner===overlay) {
        releaseSource();
        inkOwner=null;
        nativeDrag?.longInput();
      }
    }, () => {
      if (liveOwner===overlay && recordingFile) {
        if (isWindows) { stopFromMain(overlay); return; }
        // Stop the native writer directly, including when the renderer hangs.
        // The recording already contains the composited ink and microphone.
        if (!recordingFile.stopping)
          void finalizeRecording(overlay, []).catch(console.error).finally(() => {
            if (!overlay.isDestroyed()) overlay.destroy();
          });
        return;
      }
      overlay.destroy();
    },isWindows ? "Control+Shift+F12" : "Control+Shift+Escape");
    overlay.webContents.setBackgroundThrottling(false);
    if (isMac) overlay.setAlwaysOnTop(true, "status");
    overlay.webContents.setIgnoreMenuShortcuts(true);
    overlay.on("blur", () => suspendIfBackground(overlay));
    overlay.on("close",event=>{
      if(recordingFile && liveOwner===overlay){
        event.preventDefault();
        stopFromMain(overlay);
      }
    });
    overlay.webContents.once("render-process-gone", () => {
      refresh("批注窗口意外退出，请重新框选。");
      if (!overlay.isDestroyed()) overlay.safety.dismiss();
    });
    // Never pin a desktop-sized editor to every Space. A user switching
    // desktops must be able to get away from an unresponsive overlay.
    if (isMac) overlay.setVisibleOnAllWorkspaces(false, {visibleOnFullScreen:true, skipTransformProcessType:true});
    await withDeadline(overlay.loadFile("index.html", {query: {kind: "editor"}}),
      5000, "批注窗口加载超时，请重新框选。");
    const destination = tray.getBounds();
    overlay.webContents.send("screen-image", {source: snapshot, target: {
      x: destination.x + destination.width / 2 - bounds.x,
      y: destination.y + destination.height / 2 - bounds.y
    }});
    const {workArea} = display;
    overlay.webContents.send("editor-geometry", {
      top:workArea.y - bounds.y, left:workArea.x - bounds.x,
      bottom:bounds.y + bounds.height - workArea.y - workArea.height,
      right:bounds.x + bounds.width - workArea.x - workArea.width
    });
    overlay.webContents.send("editor-settings", {...settings, pickedStill});
    refresh("");
    if (overlay.isDestroyed() || overlay.safety.detached || quitRequested) return;
    if(isWindows && !overlay.safety.registered)throw Error("紧急收起键 Ctrl + Shift + F12 被占用，请先关闭冲突的程序。");
    if(isMac && !overlay.safety.registered){
      throw new Error("紧急退出键 ⌃⇧Esc 被占用。请先收起另一处批注，再调起屏幕批注。");
    }
    armCheck(overlay);
    overlay.show();
    overlay.focus();
  } catch (error) {
    if (overlay && !overlay.isDestroyed()) overlay.close();
    throw error;
  }
}

function hasScreenAccess() {
  return !isMac || (nativeDrag?.hasScreenAccess?.() ?? (systemPreferences.getMediaAccessStatus("screen") === "granted"));
}

// A permission change must unlock the tray without taking a screenshot,
// requesting access, or sending the user back to System Settings.
function recheckScreenAccess() {
  if (!hasScreenAccess()) return false;
  requestedScreenPermission = false;
  if (needsScreenPermission) {
    needsScreenPermission = false;
    refresh(status === screenPermissionMessage ? "" : status);
  }
  return true;
}

// A single screenshot from the system picker never grants permission to
// start a stream. Use the chosen display, even when the mouse is elsewhere.
async function pickStill() {
  if (liveOwner || recordingFile || editor) throw Error("请先结束当前批注或录屏。");
  let choice, settled = false;
  try {
    choice = await withDeadline(new Promise((resolve, reject) => {
      pickingScreenshot = nativeDrag.pickScreenshot((error, png, displayID) => {
        settled = true;
        if (error) reject(Error("本次截图失败，请重试或在设置中检查录屏权限。"));
        else resolve(png ? {png,displayID} : null);
      });
      if (!pickingScreenshot) reject(Error("无法打开选屏窗口，请稍后重试。"));
    }), 90000, "选屏已超时，点此重试。");
  } finally {
    if (pickingScreenshot && !settled) nativeDrag.cancelPickScreenshot();
    pickingScreenshot = false;
  }
  if (quitRequested) return;
  if (!choice) {
    refresh("");
    revealTray();
    return;
  }
  const display = screen.getAllDisplays().find(d => d.id === choice.displayID);
  if (!display) throw Error("所选屏幕已断开，请重新选择。");
  const image = nativeImage.createFromBuffer(choice.png);
  if (image.isEmpty()) throw Error("无法读取本次截图，请重试。");
  await openEditor(display, image.toDataURL(), true);
}

async function capture() {
  if (capturing || quitRequested) return;
  if (editor && !editor.isDestroyed()) {
    if (editor.safety.detached || recordingFile?.stopping) {
      revealTray();
      refresh("正在保存录屏…");
    } else {
      hideTray();
      editor.safety.resume();
    }
    return;
  }
  if (dragging) {
    refresh("正在拖出文件，请松开鼠标后重试。");
    return;
  }
  capturing = true;
  let usingPicker = false;
  try {
    refresh("正在读屏…");
    const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    const { bounds, scaleFactor } = display;
    if (previewing) {
      tray.webContents.send("close-preview");
      setPreview(false);
    }
    if (screen.getDisplayMatching(tray.getBounds()).id !== display.id) tray.setBounds(trayBounds(display));
    hideTray();
    if (isMac && nativeDrag?.pickScreenshot && !hasScreenAccess()) {
      usingPicker = true;
      needsScreenPermission = false;
      await new Promise(resolve => setTimeout(resolve, 150));
      if (!quitRequested) await pickStill();
      return;
    }
    if (!hasScreenAccess() && nativeDrag?.requestScreenAccess) {
      // Only an explicit capture initiates consent. Repeated hotkeys must not
      // stack a second application dialog on top of the system's prompt.
      if (!requestedScreenPermission) {
        requestedScreenPermission = true;
        nativeDrag?.requestScreenAccess();
      }
      if (!hasScreenAccess()) {
        throw new Error(screenPermissionMessage);
      }
    }
    // Allow the compositor to remove the tray before requesting the image.
    await new Promise(resolve => setTimeout(resolve, 150));
    const sources = await withDeadline(desktopCapturer.getSources({
      types: ["screen"],
      thumbnailSize: {width: Math.round(bounds.width * scaleFactor), height: Math.round(bounds.height * scaleFactor)}
    }), 9000, "取屏超时。若系统正在询问屏幕录制权限，请授权后重试。");
    const source = sources.find(item => item.display_id === String(display.id))
      || (sources.length === 1 ? sources[0] : null);
    if (!source || source.thumbnail.isEmpty()) {
      throw new Error("读不到当前屏幕。请检查屏幕录制权限，或检查当前系统是否允许应用取屏。");
    }
    needsScreenPermission = false;
    requestedScreenPermission = false;
    if (!quitRequested) await openEditor(display, source.thumbnail.toDataURL());
  } catch (error) {
    if (quitRequested) return;
    needsScreenPermission = !usingPicker && !hasScreenAccess();
    refresh(needsScreenPermission ? screenPermissionMessage : error.message);
    if (!tray?.isDestroyed()) revealTray();
  } finally {
    capturing = false;
  }
}

app.on("open-url", (event, input) => {
  if (input !== captureURL && input !== `${captureURL}/`) return;
  event.preventDefault();
  if (readyForCapture) void capture();
  else captureRequested = true;
});

ipcMain.on("request-state", event => { if (event.sender === tray?.webContents) refresh(); });
ipcMain.on("capture", event => { if (event.sender === tray?.webContents) void capture(); });
async function openScreenSettings() {
  if (!isMac) return;
  try {
    await shell.openExternal("x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture");
  } catch {
    try {
      await shell.openExternal("x-apple.systempreferences:com.apple.settings.PrivacySecurity.extension");
    } catch {
      await shell.openPath("/System/Applications/System Settings.app");
    }
  }
}
ipcMain.on("open-screen-settings", event => {
  if (event.sender === tray?.webContents && needsScreenPermission && !recheckScreenAccess()) void showSettings();
});
ipcMain.on("cancel", event => { if (event.sender === editor?.webContents) editor.close(); });

function shortcutValue(value, rightChord, enter = false) {
  const modifiers = ["Control", "Alt", "Shift", "Meta"];
  if (rightChord && value === defaults.switchKey) return value;
  if (typeof value !== "string") return null;
  const parts = value.split("+");
  const key = parts.pop();
  if ((!/^(?:Key[A-Z]|Digit[0-9]|F(?:[1-9]|1[0-2]))$/.test(key) && !(enter && key === "Enter")) || !parts.length ||
      parts.some(part => !modifiers.includes(part)) || new Set(parts).size !== parts.length) return null;
  return [...modifiers.filter(modifier => parts.includes(modifier)), key].join("+");
}

function settingsValues(candidate) {
  const openKey = shortcutValue(candidate.openKey, false);
  const switchKey = shortcutValue(candidate.switchKey, true);
  const recordStart = shortcutValue(candidate.recordStart, false, true);
  const recordStop = shortcutValue(candidate.recordStop, false, true);
  const recordPause = candidate.recordPause ? shortcutValue(candidate.recordPause, false, true) : "";
  const bindings = [openKey, switchKey, recordStart, recordStop, ...(recordPause ? [recordPause] : [])];
  if(isWindows && bindings.includes("Control+Shift+F12"))throw Error("Ctrl + Shift + F12 是紧急收起键，请换一个组合。");
  if (bindings.some(key => !key) || (candidate.recordPause && !recordPause) || new Set(bindings).size !== bindings.length) {
    throw new Error("请为各个操作设置不同的有效组合键。");
  }
  return {openKey, switchKey, recordStart, recordStop, recordPause, autoCheck:candidate.autoCheck!==false, autoClean:candidate.autoClean !== false,
    audio:candidate.audio !== false, microphone:candidate.microphone === true, transcribe:candidate.transcribe !== false,
    ...(isWindows ? {localSpeechVersion:1} : {}),
    transcriptMode:candidate.transcriptMode === "organized" ? "organized" : "full",
    toolbarEdge:candidate.toolbarLayout === 2 && ["top","bottom","left","right"].includes(candidate.toolbarEdge)
      ? candidate.toolbarEdge : "top", toolbarLayout:2};
}

function storeSettings(patch,notifyEditor=true) {
  const write = settingsWrite.then(async () => {
    const next = settingsValues({...settings, ...patch});
    const temporary = `${settingsFile}.${randomUUID()}.tmp`;
    const oldBinding = settings.openKey;
    const external=activeHelper();
    const rebind=(isMac||isWindows) && next.openKey!==oldBinding;
    if(rebind && !external && !registerOpen(next.openKey))throw Error("这个快捷键已被占用，请换一个组合。");
    let changed=false;
    try {
      await fs.writeFile(temporary,JSON.stringify(next),{flag:"wx",mode:0o600});
      await fs.rename(temporary,settingsFile);
      changed=true;
      if(rebind && external)await awaitBinding(next.openKey);
    } catch(error){
      if(rebind && !external)registerOpen(oldBinding);
      if(changed){
        await fs.writeFile(temporary,JSON.stringify(settings),{flag:"wx",mode:0o600});
        await fs.rename(temporary,settingsFile);
      }
      await fs.rm(temporary,{force:true});throw error;
    }
    settings = next;
    if (isMac || isWindows) {
      shortcut = ownsOpenKey(settings.openKey) ? displayKey(settings.openKey) : "";
      createAppMenu();
    }
    if(notifyEditor)editor?.webContents.send("editor-settings", {...settings,pickedStill:editor.pickedStill});
    refresh();
    return true;
  });
  settingsWrite = write.catch(() => {});
  return write;
}

async function showSettings(scrollToUpdate=false) {
  if (settingsWindow && !settingsWindow.isDestroyed() && settingsWindow.webContents.isCrashed()) settingsWindow.destroy();
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    if (settingsWindow.isMinimized()) settingsWindow.restore();
    if (editor?.safety?.suspended && settingsWindow.getParentWindow()) {
      settingsWindow.setParentWindow(null);
      settingsWindow.setAlwaysOnTop(false);
    }
    settingsWindow.show();
    if(scrollToUpdate) settingsWindow.webContents.send("update-focus");
    settingsWindow.focus();
    return;
  }
  const parent = editor?.safety?.suspended ? null : editor;
  const window = windowFor({...(parent?{parent,alwaysOnTop:true}:{}),width:495, height:Math.min(770,screen.getPrimaryDisplay().workArea.height-34), title:"屏幕批注设置", resizable:false,
    backgroundColor:"#fafafb"});
  settingsWindow = window;
  window.on("blur", () => { if (editor) suspendIfBackground(editor); });
  window.on("closed", () => { if (settingsWindow === window) settingsWindow = null; });
  try {
    await withDeadline(window.loadFile("index.html", {query:{kind:"settings"}}),5000,"设置窗口加载超时，请重新打开。");
    if (window.isDestroyed()) return;
    if(parent && isMac)window.setAlwaysOnTop(true,"pop-up-menu");
    window.show();
  } catch (error) {
    if (window.isDestroyed()) return;
    window.destroy();
    dialog.showErrorBox("无法打开设置", error.message);
  }
}

ipcMain.on("settings-open", event => { if ([tray?.webContents, editor?.webContents].includes(event.sender)) void showSettings(!!updateBadge()); });
ipcMain.handle("update-state",event=>{
  if(event.sender===settingsWindow?.webContents)return updates?.state();
});
ipcMain.handle("update-action",(event,action)=>{
  if(event.sender!==settingsWindow?.webContents || !updates || quitRequested)return;
  // The renderer only selects an action. File paths, channels and URLs always
  // come from the main process.
  switch(action){
    case "check": return updates.check();
    case "download": return updates.download();
    case "cancel": return updates.cancel();
    case "reveal": return updates.reveal(revealUpdate);
  }
});
ipcMain.handle("settings-get", event => {
  if (event.sender === settingsWindow?.webContents) return {...settings, fromEditor:!!editor, directory:settings.autoClean ? output : archive,
    openKeyMode:openKeyMode(), version:app.getVersion()};
});
ipcMain.handle("settings-save", (event, values) => {
  if (event.sender === settingsWindow?.webContents) return storeSettings(settingsValues(values));
});
ipcMain.handle("settings-directory", async event => {
  if (event.sender !== settingsWindow?.webContents) return;
  const error = await shell.openPath(settings.autoClean ? output : archive);
  if (error) throw new Error(error);
});
ipcMain.handle("settings-audio", (event, enabled) => {
  if (event.sender === editor?.webContents && typeof enabled === "boolean") return storeSettings({audio:enabled});
});

ipcMain.on("dock-toolbar", (event, edge) => {
  if (event.sender === editor?.webContents && ["top","bottom","left","right"].includes(edge)) {
    void storeSettings({toolbarEdge:edge,toolbarLayout:2},false).catch(console.error);
  }
});
ipcMain.handle("live-scroll-status", event =>
  event.sender === liveOwner?.webContents && Boolean((winInput||nativeDrag)?.hasScrollAccess()));
async function showInkAccess() {
  if(!isMac)return !!winInput;
  if(nativeDrag?.hasScrollAccess() || nativeDrag?.requestScrollAccess())return true;
  await shell.openExternal("x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility");
  return false;
}
ipcMain.handle("live-scroll-permission", async event => {
  if(event.sender!==liveOwner?.webContents || recordingFile)return false;
  // A waiting, full-screen transparent editor must never intercept System Settings.
  const owner=liveOwner;
  setImmediate(async()=>{
    if(owner!==liveOwner || owner.isDestroyed())return;
    owner.close();showTray();
    try{await showInkAccess();}catch(e){refresh(e.message);}
  });
  return false;
});
ipcMain.handle("access-status",event=>{
  if(event.sender!==settingsWindow?.webContents)return null;
  return {screen:recheckScreenAccess(),screenRequested:requestedScreenPermission,
    canPick:!!nativeDrag?.pickScreenshot,canReveal:!!app.isPackaged,
    ink:!!nativeDrag?.hasScrollAccess(),mic:systemPreferences.getMediaAccessStatus("microphone")==="granted",
    openKeyMode:openKeyMode(),openKey:settings.openKey};
});
ipcMain.handle("access-request",async(event,kind)=>{
  if(!isMac || event.sender!==settingsWindow?.webContents || recordingFile || editor || capturing)return false;
  if(kind==="reveal-app" && app.isPackaged){
    shell.showItemInFolder(path.resolve(app.getPath("exe"),"../../.."));
    return true;
  }
  if(kind==="ink") return showInkAccess();
  if(kind==="screen"){
    if(recheckScreenAccess())return true;
    if(!requestedScreenPermission && nativeDrag?.requestScreenAccess){
      requestedScreenPermission=true;
      nativeDrag.requestScreenAccess();
      return recheckScreenAccess();
    }
    await openScreenSettings();
  } else if(kind==="mic"){
    const state=systemPreferences.getMediaAccessStatus("microphone");
    if(state==="granted")return true;
    if(state==="not-determined")return systemPreferences.askForMediaAccess("microphone");
    await shell.openExternal("x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone");
  }
  return false;
});
function nativePromise(method, ...args) {
  return new Promise((resolve, reject) => {
    nativeDrag[method](...args, error => error ? reject(new Error(error)) : resolve());
  });
}

function endLive(window) {
  if (liveOwner !== window) return;
  clearLiveBindings();
  clearInterval(spaceReleaseTimer);
  spaceReleaseTimer = undefined;
  inkOwner = null;
  liveOwner = null;
  try { nativeDrag?.longInput(); } catch (error) { console.error(error); }
  try { nativeDrag?.stopCapture(); } catch (error) { console.error(error); }
  // Only a deliberate return to the visible still editor needs mouse input.
  if (!window.isDestroyed() && window.isVisible() && !window.safety.detached && !window.safety.suspended)
    window.setIgnoreMouseEvents(false);
  if (recordingFile) {
    closeLinks(recordingFile);
    const {staged} = recordingFile;
    if(isWindows) {
      void recordingFile.starting.then(writer=>writer.finish()).catch(console.error);
      if(!recordingFile.stopping)void recordingFile.speech?.discard();
    }
    recordingFile = null;
    // Keep any recoverable interrupted clip, never discard it on a renderer crash.
    console.warn("录制已中断，保留临时文件",path.basename(staged));
  }
}

ipcMain.handle("live-start", async event => {
  if (event.sender !== editor?.webContents || (!isWindows && !nativeDrag?.startCapture)) throw new Error("实时采集组件未加载。");
  if (editor.pickedStill) throw Error("本次只允许截图。长截图和录屏需要屏幕录制权限。");
  if (liveOwner === editor) return;
  const window = editor;
  if(isWindows && !winInput) throw Error("Windows 输入组件未能加载，请重新完整解压安装包。");
  liveOwner = window;
  if(isWindows)return;
  try { await nativePromise("startCapture", editorDisplay.id, false, material.sourceID()); }
  catch (error) { endLive(window); throw error; }
});
ipcMain.handle("long-input", (event, rect, typing, options) => {
  if(isWindows)return false;
  if (event.sender !== liveOwner?.webContents || liveOwner.safety.detached) return false;
  if (!rect) { releaseSource(); inkOwner=null; return nativeDrag?.longInput(); }
  if (!Array.isArray(rect) || rect.length !== 4 || !rect.every(Number.isFinite)) return false;
  const owner = liveOwner;
  const valid = a => Array.isArray(a) && a.length===4 && a.every(Number.isFinite);
  if (!options || !["record","long"].includes(options.mode) || !valid(options.area) ||
      !Array.isArray(options.rects) || options.rects.length>12 || !options.rects.every(valid)) return false;
  if (owner.safety.suspended) return inkOwner === owner;
  if (typing && !owner.isFocused()) owner.focus();
  if (inkOwner !== owner) {
    clearInterval(spaceReleaseTimer);
    spaceReleaseTimer=undefined;
  }
  const active = nativeDrag.longInput(owner.getNativeWindowHandle(), ...rect, typing === true, (phase, x, y, digit) => {
    if (owner !== liveOwner || owner.isDestroyed() || owner.safety.detached || owner.safety.suspended) return;
    if (owner.checkCounts) {
      const key=({0:digit?"box":"stroke",4:"click",5:"wheel",9:"toolbar"})[phase];
      if(key)owner.checkCounts[key]++;
    }
    if(phase===6)inkOwner=null;
    owner.webContents.send("long-stroke", phase, x, y, digit);
  }, Buffer.from(JSON.stringify({mode:options.mode,rects:options.rects,area:options.area,forceInk:!!options.forceInk})));
  inkOwner=active ? owner : null;
  owner.inkMode=active ? options.mode : null;
  return active;
});
ipcMain.on("live-end", event => {
  if (event.sender === liveOwner?.webContents && !recordingFile) endLive(liveOwner);
});
ipcMain.handle("live-frame", (event,serial,context) => {
  if(isWindows)return null;
  if (event.sender !== liveOwner?.webContents || recordingFile?.stopping ||
      liveOwner.safety.suspended || liveOwner.safety.detached) return null;
  const frame = nativeDrag.getFrame(liveOwner.getNativeWindowHandle(), serial, context);
  if (!frame) return null;
  if(recordingFile){
    const s=recordingFile;
    if(s.context!==frame.context || (s.browser&&!frame.browser))releaseSource(s);
    s.context=frame.context;s.browser=frame.browser;
    if(frame.elapsed>0)s.elapsed=frame.elapsed;
  }
  // Keep IPC binary. A null payload is a heartbeat with fresh timing and audio.
  const jpeg = frame.serial === serial && frame.context === context ? null : frame.jpeg;
  return {level:frame.level, elapsed:frame.elapsed, context:frame.context, serial:frame.serial, jpeg,
    tracking:frame.tracking === "[]" ? [] : JSON.parse(frame.tracking)};
});
ipcMain.on("live-targets", (event, targets) => {
  if(isWindows)return;
  if (event.sender !== liveOwner?.webContents || !Array.isArray(targets)) return;
  const valid = targets.filter(target => target && typeof target.id === "string" && target.id.length <= 40 &&
    [target.x, target.y, target.w, target.h].every(value => Number.isFinite(value) && value >= 0 && value <= 1) &&
    target.x + target.w <= 1.001 && target.y + target.h <= 1.001);
  nativeDrag.setTargets(Buffer.from(JSON.stringify(valid.slice(0, 12))));
});

function screenPoint(point) {
  const {bounds} = editorDisplay;
  const cursor = screen.getCursorScreenPoint();
  const coordinate = (axis, extent) => {
    const location = Number.isFinite(point?.[axis]) ? bounds[axis] + point[axis] * bounds[extent] : cursor[axis];
    return Math.max(bounds[axis], Math.min(bounds[axis] + bounds[extent] - 1, location));
  };
  return [coordinate("x","width"),coordinate("y","height")];
}

function relayInput(method, point, ...args) {
  if (!liveOwner || liveOwner === inkOwner || liveOwner.safety.detached || liveOwner.safety.suspended) return false;
  const input = winInput || nativeDrag;
  if (!input?.hasScrollAccess()) return "needs-access";
  const handle = liveOwner.getNativeWindowHandle();
  return input[method](handle,...screenPoint(point),...args) ? "forwarded" : "no-target";
}

ipcMain.handle("live-scroll", (event, y, x, point) => {
  if (event.sender !== liveOwner?.webContents || !Number.isFinite(y) || !Number.isFinite(x) || spaceReleaseTimer) return false;
  const limit = value => -Math.max(-1500, Math.min(1500, value));
  return relayInput("forwardScroll",point,limit(y),limit(x));
});
ipcMain.handle("live-click", (event, point) => {
  if (event.sender !== liveOwner?.webContents || !recordingFile || spaceReleaseTimer ||
      ![point?.x,point?.y].every(value => Number.isFinite(value) && value >= 0 && value <= 1)) return false;
  return relayInput("forwardClick",point);
});
ipcMain.on("live-pass-through", (event, enabled, key) => {
  const window = liveOwner;
  if (window?.safety.detached || window?.safety.suspended || inkOwner === window ||
      event.sender !== window?.webContents || typeof enabled !== "boolean") return;
  clearInterval(spaceReleaseTimer);
  spaceReleaseTimer = undefined;
  window.setIgnoreMouseEvents(enabled, {forward:true});
  if (!enabled) return;
  const leftAlt = isWindows && key==="AltLeft";
  // Keep Alt+Tab and the record-stop chord intact until an actual click.
  if (!leftAlt) window.blur();
  // An actual click in the underlying app can take focus away before keyup.
  spaceReleaseTimer = setInterval(() => {
    if (leftAlt ? winInput.isLeftAltDown() : (winInput||nativeDrag)?.isSpaceDown()) return;
    clearInterval(spaceReleaseTimer);
    spaceReleaseTimer = undefined;
    if (window !== liveOwner || inkOwner === window || window.isDestroyed() || !window.isVisible() ||
        window.safety.detached || window.safety.suspended) return;
    window.setIgnoreMouseEvents(false);
    window.focus();
    window.webContents.send("live-input-restored");
  }, 24);
});

ipcMain.handle("prepare-mic", async event => {
  if(isWindows)return false;
  if(event.sender!==liveOwner?.webContents || recordingFile)return false;
  if(systemPreferences.getMediaAccessStatus("microphone")==="granted")return true;
  const owner=liveOwner;
  owner.awaitingMic=true;
  owner.setAlwaysOnTop(false);
  try{return await systemPreferences.askForMediaAccess("microphone");}
  finally{
    owner.awaitingMic=false;
    if(owner===liveOwner && !owner.isDestroyed() && !owner.safety.detached && !owner.safety.suspended){
      owner.setAlwaysOnTop(true,"status");owner.focus();
    }
  }
});
ipcMain.handle("record-start", async (event, audio, bounds) => {
  if (event.sender !== liveOwner?.webContents || liveOwner.safety.detached || recordingFile || !Array.isArray(bounds) ||
      bounds.length !== 4 || !bounds.every(value => Number.isFinite(value) && value >= 0 && value <= 1) ||
      bounds[2] <= 0 || bounds[3] <= 0 || !audio || typeof audio.system !== "boolean") {
    throw new Error("无法开始录制。");
  }
  const options = {system:audio.system, microphone:audio.microphone === true, transcribe:audio.transcribe === true,
    organize:audio.transcriptMode === "organized"};
  if(isWindows){
    if(bounds[0]+bounds[2]>1.000001 || bounds[1]+bounds[3]>1.000001) throw Error("录屏范围无效。");
    const file = `批注-${Date.now()}-${randomUUID().slice(0,8)}.webm`;
    const staged = path.join(output, "."+file.slice(0,-5)+".partial.webm");
    const destination = path.join(settings.autoClean ? output : archive,file);
    options.transcribe=options.microphone && options.transcribe;
    const session=recordingFile={options,staged,destination,marks:new Map(),starting:windowsRecording.openMovie(staged)};
    try {
      session.writer=await session.starting;
      if(options.transcribe)session.speech=windowsSpeech.microphone(output);
      if(recordingFile!==session || session.stopping)throw Error("录制已取消。");
      recordBindings(liveOwner);
    }catch(error){
      if(recordingFile===session && !session.stopping)await abortWindows(session);
      throw error;
    }
    return;
  }
  const name = `批注-${Date.now()}-${randomUUID().slice(0, 8)}.mp4`;
  const destination = path.join(settings.autoClean ? output : archive, name);
  const staged = path.join(output, `.${name.slice(0, -4)}.partial.mp4`);
  const session = recordingFile = {staged, destination, options,marks:new Map()};
  try {
    if (options.microphone && systemPreferences.getMediaAccessStatus("microphone") !== "granted") {
      throw new Error("请在系统设置的「隐私与安全性 → 麦克风」允许屏幕批注，或关闭麦克风后继续录制。");
    }
    if (event.sender !== liveOwner?.webContents) throw new Error("录制窗口已关闭。");
    const start = nativePromise("startRecord", Buffer.from(staged), options.system, ...bounds, options.microphone);
    // Never leave microphone input running while waiting for a stalled screen
    // stream or encoder. Stop and quit also interrupt this wait immediately.
    const cancelled = new Promise((_, reject) => {
      session.cancelStart = () => reject(new Error("已取消录屏准备。"));
    });
    session.starting = withDeadline(Promise.race([start,cancelled]),15000,"录屏准备超时，请重新调起。");
    try { await session.starting; }
    catch (error) {
      if (session === recordingFile && liveOwner?.webContents === event.sender) {
        nativeDrag?.stopCapture();
        if (!liveOwner.isDestroyed()) liveOwner.safety.detach();
      }
      throw error;
    } finally { session.cancelStart = null; }
    if(!session.stopping && recordingFile===session) {
      try{session.browserLink=createBrowserLink()}catch{ /* optional Chrome connection */ }
    }
  } catch (error) {
    if (recordingFile === session && !session.stopping) {
      recordingFile = null;
      clearTimeout(session.stopTimer);
      if (liveOwner?.safety.detached && !liveOwner.isDestroyed()) liveOwner.destroy();
      if (quitRequested) setImmediate(() => app.quit());
      await fs.rm(staged, {force:true});
    }
    throw error;
  }
  if (recordingFile === session && liveOwner && !liveOwner.isDestroyed() && !liveOwner.safety.detached)
    recordBindings(liveOwner);
});
ipcMain.handle("record-pause", (event, paused) => {
  if(isWindows)return false;
  if (event.sender !== liveOwner?.webContents || !recordingFile || typeof paused !== "boolean") {
    throw new Error("当前没有录屏。");
  }
  releaseSource();
  return nativePromise("pauseRecord", paused);
});
const pngSignature=Buffer.from([137,80,78,71,13,10,26,10]);
ipcMain.on("record-marks", (event, png) => {
  if(isWindows)return;
  if (event.sender !== liveOwner?.webContents || !recordingFile || recordingFile.stopping) return;
  const prefix = "data:image/png;base64,";
  if (png==="") return nativeDrag.setMarks(Buffer.alloc(0));
  let bytes;
  if (png instanceof Uint8Array && png.byteLength <= 8_000_000) {
    bytes=Buffer.from(png.buffer,png.byteOffset,png.byteLength);
  } else if (typeof png==="string" && png.length<=11_000_000 && png.startsWith(prefix)) {
    bytes=Buffer.from(png.slice(prefix.length),"base64");
  }
  if (bytes?.length>=24 && bytes.subarray(0,8).equals(pngSignature) &&
      bytes.readUInt32BE(16)<=4096 && bytes.readUInt32BE(20)<=4096) nativeDrag.setMarks(bytes);
});
const recordingHelper = () => app.isPackaged
  ? path.join(process.resourcesPath, "recording-tools") : path.join(__dirname, "native/recording-tools");
const runRecordingHelper = args => run(recordingHelper(), args, {timeout:30 * 60 * 1000, maxBuffer:16_000_000});

async function transcribeRecording(file, source, options, draft, retainedSource, audioNotice) {
  const input = source + ".transcript-input";
  try {
    const speech = await runRecordingHelper(["transcribe", source, "mic", "zh-Hans"]);
    draft.rows = notes.attachSpeech(draft, JSON.parse(speech.stdout));
    draft.message = draft.rows.some(row => row.text) ? "" : "未识别到口述，可以手动填写说明。";
    if (options.organize) {
      const rows = draft.rows.filter(row => row.text && !row.unmatched);
      if (rows.length) {
        await fs.writeFile(input, JSON.stringify(rows.map(row => row.text)), {mode:0o600});
        try {
          const organized = JSON.parse((await runRecordingHelper(["organize", input])).stdout);
          rows.forEach((row, index) => { row.text = organized[index] || row.text; });
        } catch { draft.message = "本地文本模型不可用，已保留口述原文。"; }
      }
    }
  } catch (error) {
    draft.message = error.stderr?.trim().slice(0, 250) || "本地转写暂不可用，录屏与手动标记已保留。";
  } finally {
    await fs.rm(input, {force:true});
    if (retainedSource) await fs.rm(source, {force:true});
  }
  if (audioNotice) draft.message = [audioNotice,draft.message].filter(Boolean).join(" ");
  await saveNotes(file,draft);
}

function trackTranscript(destination, task) {
  let failure="";
  const job = task
    .catch(error=>{failure="转写说明未能写入，录屏已保留。";console.error(error)}).finally(() => {
      noteJobs.delete(destination);
      if (!files.includes(destination)) pictures.delete(destination);
      if (tray && !tray.isDestroyed()) {
        tray.webContents.send("recording-notes-updated", path.basename(destination));
        refresh(failure);
        if (files.includes(destination)) ensureTray(trayRevision);
      }
    });
  noteJobs.set(destination, job);
}

async function transcribeWindows(file,speech,draft,warning) {
  try {
    // In the portable distribution resources/app and resources/whisper are siblings.
    const bundled=path.resolve(__dirname,"../whisper");
    const engine=path.basename(__dirname)==="app" ? bundled : path.join(__dirname,"release","whisper");
    draft.rows=notes.attachSpeech(draft,await speech.transcribe(engine));
    draft.message=draft.rows.some(r=>r.text) ? "" : "未识别到口述，请检查麦克风，也可以手动填写。";
  } catch {
    draft.message="本地转写失败，请检查麦克风和安装包是否完整。录屏已保留，可手动填写。";
  }
  draft.message=[warning,draft.message].filter(Boolean).join(" ");
  await saveNotes(file,draft);
}

function stopFromMain(owner) {
  const recording = recordingFile;
  if (!recording || owner !== liveOwner) return;
  if (recording.cancelStart) {
    owner.safety.detach();
    recording.cancelStart();
    return;
  }
  requestStop(owner, recording, () => {
    if (recording === recordingFile && liveOwner === owner)
      void finalizeRecording(owner, []).catch(console.error);
  });
}
async function abortWindows(session){
  clearTimeout(session.stopTimer);
  clearLiveBindings();
  if(recordingFile===session)recordingFile=null;
  await session.speech?.discard();
  await session.writer?.finish();
  if(quitRequested)setImmediate(()=>app.quit());
}
ipcMain.handle("windows-abort",async event=>{
  if(!isWindows || event.sender!==liveOwner?.webContents || !recordingFile || recordingFile.stopping)return false;
  await abortWindows(recordingFile);
  return true;
});
ipcMain.handle("windows-pcm",(event,bytes)=>{
  if(!isWindows || event.sender!==liveOwner?.webContents || !recordingFile?.speech || recordingFile.stopping)return false;
  return recordingFile.speech.write(bytes);
});
ipcMain.handle("windows-chunk",(event,bytes)=>{
  if(!isWindows || event.sender!==liveOwner?.webContents || !recordingFile?.writer || recordingFile.stopping)return false;
  return recordingFile.writer.write(bytes);
});
ipcMain.handle("record-stop", async (event, events, duration, warning) => {
  if (event.sender !== liveOwner?.webContents || !recordingFile || recordingFile.stopping) throw new Error("当前没有可停止的录屏。");
  if(isWindows && warning)recordingFile.warning=true;
  return finalizeRecording(liveOwner, events, duration);
});
async function finalizeRecording(owner, events, duration) {
  const recording = recordingFile;
  recording.stopping = true;
  recording.cancelStart?.();
  closeLinks(recording);
  clearTimeout(recording.stopTimer);
  owner.safety.detach();
  clearLiveBindings();
  const {staged, destination, options} = recording;
  const mixed = staged + ".mix.mp4";
  const all=events.length ? events.map(e=>recording.marks.get(e.id)??e) : [...recording.marks.values()];
  const draft = notes.createNotes(all, Math.max(Number.isFinite(duration)?duration:0,recording.elapsed||0));
  recording.marks.clear();
  if (!options.microphone) draft.message = "本段录制时麦克风关闭，未录入口述。";
  else if (!options.transcribe) draft.message = "本段口述转写已关闭。";
  try {
    if (!quitRequested) { revealTray(); refresh("正在保存录屏…"); }
    if(isWindows) {
      const writer = await recording.starting;
      if(!await writer.finish(duration)) throw Error("录屏未生成数据。");
      await fs.rename(staged,destination);
      const warning=recording.warning ? "录屏意外中断，请检查已保存的片段。" : "";
      draft.message=[warning,recording.speech ? "正在本机转写麦克风口述…" : draft.message].filter(Boolean).join(" ");
      try { await saveNotes(destination,draft); }
      finally { files.push(destination); }
      if(recording.speech) {
        trackTranscript(destination,transcribeWindows(destination,recording.speech,draft,warning));
        recording.speech=null; // the background job now owns its scratch files
      }
      refresh(warning);
      return;
    }
    await recording.starting;
    await nativePromise("stopRecord");
    const warnings=nativeDrag.audioWarnings?.() || 0;
    const audioNotice=[(warnings & 1) && "麦克风音轨可能不完整，请核对口述。",
      (warnings & 2) && "系统声音可能不完整。"].filter(Boolean).join(" ");
    // Detach the session before any long running audio export.
    if (liveOwner === owner && !owner.isDestroyed()) {
      if (!owner.webContents.isCrashed()) owner.webContents.send("record-finalizing");
      nativeDrag?.stopCapture();
    }
    let retainedSource = false;
    if (options.system && options.microphone) {
      try {
        await runRecordingHelper(["mix", staged, mixed]);
        await fs.rename(mixed, destination);
        retainedSource = true;
      } catch {
        draft.message = "混音未完成，原视频和独立音轨已保留。";
      }
    }
    if (!retainedSource) await fs.rename(staged, destination);
    const transcribing = options.microphone && options.transcribe;
    // Do not publish a clickable item until its notes exist, so an early
    // tray open cannot treat the draft as a finished, editable recording.
    try {
      await saveNotes(destination, {...draft, message:[audioNotice,
        transcribing ? "正在本机转写麦克风口述…" : draft.message].filter(Boolean).join(" ")});
    } finally {
      files.push(destination);
    }
    if (transcribing) {
      trackTranscript(destination,transcribeRecording(destination, retainedSource ? staged : destination, options, draft, retainedSource,audioNotice));
    } else if (retainedSource) await fs.rm(staged, {force:true});
    refresh("");
  } catch(error) {
    const message="录屏未完整保存，请检查保存目录。";
    refresh(message);
    if (!quitRequested) revealTray();
    throw error;
  } finally {
    if (recordingFile === recording) recordingFile = null;
    // Even a frame error or a mode change may finish the movie without a
    // renderer cancel IPC. Do not leave a hidden editor owning the shortcut.
    setImmediate(() => {
      if (!owner.isDestroyed()) owner.destroy();
      if (quitRequested) app.quit();
    });
    if(isWindows)await recording.speech?.discard();
    await fs.rm(mixed, {force:true}).catch(console.error);
  }
}

function trayRecording(event, name) {
  if (event.sender !== tray?.webContents) return null;
  return files.find(file => path.basename(file) === name && path.extname(file) === videoExtension);
}
ipcMain.handle("recording-notes", async (event, name) => {
  const file = trayRecording(event, name);
  if(file){
    const pending=noteJobs.has(file);
    let value=await notes.readNotes(file);
    if(pending&&!noteJobs.has(file))value=await notes.readNotes(file);
    // Cache only the current review and one previous item for in-flight saves.
    reviewImages.delete(file);
    while(reviewImages.size>=2)reviewImages.delete(reviewImages.keys().next().value);
    reviewImages.set(file,value.rows.flatMap(row=>row.images||[]));
    pictures.set(file,notes.pictures(file,value.rows));
    return {...value,pending:noteJobs.has(file)};
  }
});
ipcMain.handle("recording-notes-save", async (event, name, rows) => {
  const file = trayRecording(event, name);
  if (!file || noteJobs.has(file)) throw new Error("等本地转写结束后再保存说明。");
  const images=reviewImages.get(file)??[];
  const full=rows.map(row=>({...row,images:(row.images??[]).map(({id})=>{
    if(!Number.isInteger(id)||!images[id])throw Error("标记图片已更新，请重新打开。");
    return images[id];
  })}));
  await saveNotes(file, {rows:full, message:"说明已保存。"});
  return true;
});
ipcMain.handle("recording-notes-copy", (event, rows) => {
  if (event.sender === tray?.webContents) clipboard.writeText(notes.markdown(notes.cleanRows(rows)));
});

ipcMain.handle("save", async (event, data) => {
  if (event.sender !== editor?.webContents || typeof data !== "string"
      || !data.startsWith("data:image/png;base64,") || data.length > 168_000_000) {
    throw new Error("截图文件无效或太大");
  }
  const name = `批注-${Date.now()}-${randomUUID().slice(0, 8)}.png`;
  const file = path.join(settings.autoClean ? output : archive, name);
  await fs.writeFile(file, Buffer.from(data.slice("data:image/png;base64,".length), "base64"), {flag: "wx", mode: 0o600});
  files.push(file);
  // The editor may have been dismissed while the disk write was in flight.
  if (!editor && !capturing && !quitRequested) { revealTray(); refresh(""); }
});
// Native Windows drags must start while the mouse button is still held.
// Accept identities only, never a renderer path or a renderer-built export list.
function windowsTrayFile(event,name) {
  if (!isWindows || event.sender !== tray?.webContents || dragging) return;
  return files.find(file => path.basename(file) === name);
}
ipcMain.on("windows-drag", (event,name,kind,index) => {
  if (!isWindows || event.sender !== tray?.webContents || dragging || !files.length) return;
  if (kind === "batch" && !previewing) {
    dragFiles(event,[...files],true,false);
    return;
  }
  const file=windowsTrayFile(event,name);
  if (!file) return;
  if (kind === "item") {
    // The WebM is already final even if its text is still being transcribed.
    startWindowsDrag(event,[file]);
  } else if (kind === "frame" && previewing && !noteJobs.has(file) && Number.isSafeInteger(index)) {
    const image=pictures.get(file)?.[index];
    if (image) startWindowsDrag(event,[image]);
  }
});
ipcMain.handle("windows-reveal", (event,name) => {
  const file=windowsTrayFile(event,name);
  if (!file || !existsSync(file)) return false;
  shell.showItemInFolder(file);
  return true;
});

function startWindowsDrag(event,delivery) {
  // Electron cannot report whether the drop was accepted. Never close the
  // tray automatically. When Auto Clean is on, closing the tray must not
  // remove a path while the receiving app is still reading it.
  let folder;
  dragging=true;
  try {
    const paths=delivery.map(source=>{
      if (!existsSync(source)) throw Error("Missing attachment");
      if (path.dirname(source) === archive) return source;
      folder ??= mkdtempSync(path.join(output,".handoff-win-"));
      const alias=path.join(folder,path.basename(source));
      linkSync(source,alias);
      return alias;
    });
    // Never read/decode the full long screenshot or video on this hot path.
    // A single file uses the ordinary file payload, just like dragging it
    // from Explorer. Only explicit bundles get multiple file entries.
    const icon=path.join(__dirname,"icons","TrayTemplate.png");
    event.sender.startDrag({file:paths[0],...(paths.length>1?{files:paths}:{}),icon});
  } catch {
    if (folder) removeHandoff(folder);
    event.sender.send("windows-drag-notice","拖出失败，请复制图片或定位文件。");
  } finally {
    dragging=false;
  }
}

async function cleanWindowsHandoffs(entries) {
  const cutoff=Date.now()-24*60*60*1000;
  for (const entry of entries) {
    if (!entry.isDirectory() || !/^\.handoff-win-[a-zA-Z0-9]{6}$/.test(entry.name)) continue;
    const dir=path.join(output,entry.name);
    try {
      const info=await fs.lstat(dir);
      if (!info.isDirectory() || info.mtimeMs>=cutoff) continue;
      const contents=await fs.readdir(dir,{withFileTypes:true});
      if (!contents.every(f=>f.isFile() && /^批注-\d+-[a-f0-9]{8}(?:-标记\d+(?:-\d+)?\.jpg|\.webm(?:\.md)?|\.png)$/.test(f.name))) continue;
      for (const file of contents) await fs.unlink(path.join(dir,file.name));
      await fs.rmdir(dir);
    } catch { /* A receiver can still be using the file. Retry at next start. */ }
  }
}
ipcMain.on("drag-batch", event => {
  if (event.sender !== tray?.webContents || !files.length || dragging || previewing) return;
  dragFiles(event, [...files], true, false);
});
ipcMain.on("drag-recording", (event,name,includeVideo)=>{
  const file=trayRecording(event,name);
  if(!file||!previewing||dragging||typeof includeVideo!=="boolean")return;
  dragFiles(event,[file],includeVideo,true);
});
function dragFiles(event,batch,includeVideo,keep){
  if (batch.some(file => noteJobs.has(file))) {
    if (isWindows) event.sender.send("windows-drag-notice","转写中，可先单独拖出视频或截图。");
    else refresh("录屏正在本地转写，完成后可一起拖出。");
    return;
  }
  const delivery = batch.flatMap(file => [...(includeVideo?[file]:[]), ...notes.companions(file).slice(0, 1).filter(existsSync),
    ...(pictures.get(file)||[]).filter(existsSync)]);
  if(!delivery.length) {
    if (isWindows) event.sender.send("windows-drag-notice","暂无可拖出的标记图片或文字。");
    return;
  }
  if (isWindows) return startWindowsDrag(event,delivery);
  const lastFile = batch.at(-1);
  const icon = nativeImage.createFromPath(path.extname(lastFile) === videoExtension ?
    path.join(__dirname, "icons", "TrayTemplate.png") : lastFile).resize({width:132});
  if (!nativeDrag) {
    if (!isMac) event.sender.startDrag({file:delivery[0],files:delivery, icon});
    else refresh("原生拖放组件未加载。");
    return;
  }

  // AppKit hands off file URLs. Tray cleanup removes its own hard link only.
  let handoff;
  try {
    handoff = mkdtempSync(path.join(output, ".handoff-"));
    const aliases = delivery.map(file => {
      const destination = path.join(handoff, path.basename(file));
      linkSync(file, destination);
      return destination;
    });
    dragging = nativeDrag.startDrag(tray.getNativeWindowHandle(), aliases, icon.toPNG(), accepted => {
      dragging = false;
      if (!accepted) {
        removeHandoff(handoff);
        return;
      }
      // Keep the video and its companion document available to the receiving chat.
      if (!pinned && !keep) {
        hideTray();
        void discard(batch);
      }
    });
    if (!dragging) removeHandoff(handoff);
  } catch {
    dragging = false;
    if (handoff) removeHandoff(handoff);
    refresh("无法拖出这批图片，请重试。");
  }
}
ipcMain.on("tray-pin", event => {
  if (event.sender !== tray?.webContents) return;
  pinned = !pinned;
  refresh();
});
ipcMain.on("tray-help", (event, visible) => {
  if (event.sender === tray?.webContents && typeof visible === "boolean") void showHelp(visible);
});
ipcMain.on("tray-close", event => {
  if (event.sender === tray?.webContents) void closeTray();
});
ipcMain.on("tray-preview", (event, enabled) => {
  if (event.sender === tray?.webContents && typeof enabled === "boolean") setPreview(enabled);
});
ipcMain.handle("tray-image", async (event, name) => {
  if (event.sender !== tray?.webContents) return "";
  const file = files.find(candidate => path.basename(candidate) === name);
  if (!file || path.extname(file) !== ".png") return "";
  return `data:image/png;base64,${(await fs.readFile(file)).toString("base64")}`;
});

async function serveRecording(request) {
  const url = new URL(request.url);
  if (url.hostname !== "saved" || !["GET", "HEAD"].includes(request.method)) return new Response(null, {status:404});
  const name = decodeURIComponent(url.pathname.slice(1));
  const file = files.find(candidate => path.basename(candidate) === name && path.extname(candidate) === videoExtension);
  if (!file) return new Response(null, {status:404});
  const stat = await fs.stat(file).catch(() => null);
  if (!stat?.size) return new Response(null, {status:404});
  const headers = {"Content-Type":isWindows ? "video/webm" : "video/mp4", "Accept-Ranges":"bytes"};
  const range = request.headers.get("range");
  let start = 0;
  let end = stat.size - 1;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (match && (match[1] || match[2])) {
      if (match[1]) {
        start = Number(match[1]);
        if (match[2]) end = Math.min(end, Number(match[2]));
      } else start = Math.max(0, stat.size - Number(match[2]));
    } else start = stat.size;
    if (start > end || !Number.isSafeInteger(start)) {
      return new Response(null, {status:416, headers:{...headers, "Content-Range":`bytes */${stat.size}`}});
    }
    headers["Content-Range"] = `bytes ${start}-${end}/${stat.size}`;
  }
  headers["Content-Length"] = String(end - start + 1);
  const body = request.method === "HEAD" ? null : Readable.toWeb(createReadStream(file, {start, end}));
  return new Response(body, {status:range ? 206 : 200, headers});
}
async function copyTrayImage(name) {
  const file = files.find(candidate => candidate.endsWith(".png") && path.basename(candidate) === name);
  if (!file) throw new Error("这张截图已移出托盘。");
  // Electron 44 accepts PNG through the asynchronous ClipboardItem API.
  // Use the saved full-resolution image, not the cropped thumbnail.
  const png = await fs.readFile(file);
  if (!files.includes(file)) throw new Error("这张截图已移出托盘。");
  await clipboard.write([new ClipboardItem({"image/png":new Blob([png],{type:"image/png"})})]);
  return true;
}
ipcMain.handle("tray-copy-image", (event, name) => {
  if (event.sender !== tray?.webContents) return false;
  return copyTrayImage(name);
});

ipcMain.on("tray-menu", (event, name) => {
  if (event.sender !== tray?.webContents || dragging) return;
  const file = files.find(candidate => path.basename(candidate) === name);
  const entries = file ? [{label:path.extname(file) === videoExtension ? "删除这段录屏" : "删除这张", click: () => void discard([file], true)}] : [];
  if (isWindows && file) entries.unshift({label:"定位文件", click:()=>{
    if (files.includes(file) && existsSync(file)) shell.showItemInFolder(file);
  }});
  if (file?.endsWith(".png")) entries.unshift({label:"复制图片", click:async () => {
    try { await copyTrayImage(path.basename(file)); }
    catch (error) { refresh(error.message); }
  }});
  entries.push({label:"继续截图或录屏", click: () => void capture()});
  if (!previewing) entries.push(...recentMenu());
  entries.push({label:"关闭托盘", click: () => void closeTray()});
  Menu.buildFromTemplate(entries).popup({window:tray});
});

function recentMenu() {
  return [{label:"找回最近的录屏", click:() => void restoreRecent(videoExtension)},
    {label:"找回最近的截图", click:() => void restoreRecent(".png")}];
}

async function restoreRecent(ext) {
  if (capturing || editor || dragging || previewing || quitRequested) return;
  const revision = trayRevision;
  let message = "";
  try {
    // Only restore the selected kind. The entire tray can be dragged at
    // once, so unrelated saved items must never be added implicitly.
    const names = (await fs.readdir(archive,{withFileTypes:true}))
      .filter(e => e.isFile() && /^批注-\d+-[a-f0-9]{8}\.(png|mp4|webm)$/.test(e.name) && e.name.endsWith(ext))
      .map(e => path.join(archive,e.name));
    const candidates = names.concat(files.filter(f => f.endsWith(ext)));
    const time = f => Number(path.basename(f).split("-")[1]);
    const file = candidates.sort((a,b) => time(b)-time(a))[0];
    if (!file) message = ext === videoExtension ? "暂无录屏" : "暂无截图";
    else {
      let images;
      if (ext === videoExtension && !pictures.has(file)) {
        try { images = notes.pictures(file,(await notes.readNotes(file)).rows); } catch {}
      }
      if (revision !== trayRevision || capturing || editor || dragging || previewing || quitRequested) return;
      if (images) pictures.set(file,images);
      files = [...files.filter(f => f !== file), file];
    }
  } catch { message = "读取失败"; }
  if (revision !== trayRevision || capturing || editor || dragging || previewing || quitRequested) return;
  revealTray(currentDisplay());
  refresh(message);
}

function forgetItems(removed) {
  files = files.filter(file => !removed.has(file));
  for (const file of removed) {thumbnails.delete(file);pictures.delete(file);reviewImages.delete(file);}
}

async function discard(selected, manual = false) {
  const autoClean = settings.autoClean;
  if (!manual) {
    // Saved files already live in the archive. Closing only removes their
    // tray entries, even if writing a transcript takes another minute.
    forgetItems(new Set(selected.filter(file => path.dirname(file) === archive)));
    selected = selected.filter(file => path.dirname(file) !== archive);
    if (!selected.length) { refresh(""); return; }
  }
  const outcomes = await Promise.allSettled(selected.map(async file => {
    await noteJobs.get(file);
    const related = [file, ...notes.companions(file), ...(pictures.get(file)||[])];
    const retained = path.dirname(file) === archive;
    if (manual || (autoClean && !retained)) return Promise.all(related.map(item => fs.rm(item, {force:true})));
    if (!retained) for (const item of related) {
      try { await fs.rename(item, path.join(archive, path.basename(item))); }
      catch (error) { if (error.code !== "ENOENT" || item === file) throw error; }
    }
  }));
  const removed = new Set(selected.filter((_, index) => {
    const outcome = outcomes[index];
    return outcome.status === "fulfilled" || outcome.reason?.code === "ENOENT";
  }));
  forgetItems(removed);
  refresh(removed.size === selected.length ? "" : "有图片无法移除，请重试。");
}

async function start() {
  if(isWindows){
    const build=Number(require("node:os").release().split(".")[2]);
    if(process.arch!=="x64"||build<19041)throw Error("需要 Windows 10 版本 2004 或更新的 64 位系统。");
    winInput = require("./windows-input.cjs").createWindowsInput({screen});
    windowsRecording.installDisplayCapture(require("electron").session.defaultSession,desktopCapturer,()=>{
      if(!liveOwner || liveOwner.isDestroyed() || liveOwner.safety.detached || !editorDisplay)return null;
      const contents=liveOwner.webContents;
      return {id:editorDisplay.id,single:screen.getAllDisplays().length===1,frame:contents.mainFrame,contents,
        microphone:recordingFile?.options.microphone,system:recordingFile?.options.system};
    });
  }
  if (isMac) {
    const addon = app.isPackaged ? path.join(process.resourcesPath, "file-drag.node") : path.join(__dirname, "native/file-drag.node");
    try { nativeDrag = require(addon); } catch (error) { console.error(error.message); }
  }
  output = path.join(app.getPath("userData"), "annotation-tray");
  settingsFile = path.join(app.getPath("userData"), "settings.json");
  try {
    const previous=JSON.parse(await fs.readFile(settingsFile, "utf8"));
    // v0.2.1 always wrote false; the user had no transcription switch yet.
    if(isWindows && !previous.localSpeechVersion) previous.transcribe=true;
    settings = settingsValues({...defaults, ...previous});
  }
  catch (error) { if (error.code !== "ENOENT") console.error(error.message); }
  archive = path.join(output, "已保留");
  await fs.mkdir(output, {recursive: true, mode: 0o700});
  await fs.mkdir(archive, {recursive:true, mode:0o700});
  protocol.handle("annotation-media", serveRecording);
  const entries = await fs.readdir(output, {withFileTypes: true});
  if(isWindows){
    void cleanWindowsHandoffs(entries);
    await windowsSpeech.recover(output,entries);
  }
  files = entries.filter(entry => entry.isFile() && /^批注-\d+-[a-f0-9]{8}\.(?:png|mp4|webm)$/.test(entry.name) && (entry.name.endsWith(".png") || entry.name.endsWith(videoExtension)))
    .map(entry => path.join(output, entry.name)).sort();
  for(const file of files.filter(f=>f.endsWith(videoExtension))){
    try {pictures.set(file,notes.pictures(file,(await notes.readNotes(file)).rows))} catch{}
  }
  for (const entry of entries) {
    if (entry.isFile() && entry.name.endsWith(videoExtension) && /^\.批注-\d+-[a-f0-9]{8}\.partial\.(mp4|webm)$/.test(entry.name)) {
      await fs.rename(path.join(output, entry.name), path.join(archive, entry.name.slice(1)));
      continue;
    }
  }
  tray = windowFor({...trayBounds(screen.getPrimaryDisplay()), frame:false, transparent:true,
    backgroundColor:"#00000000", hasShadow:false, alwaysOnTop:true, skipTaskbar:true, resizable:false,
    webPreferences:{backgroundThrottling:false},
    ...(isMac ? {type:"panel", fullscreenable:false,acceptFirstMouse:true} : {})});
  // App-targeted keyboard events can bypass the system hotkey handler.
  // Match the user's current chord in the tray only. Never snoop on other apps.
  tray.webContents.on("before-input-event", (event, key) => {
    if (key.type !== "keyDown" || key.isAutoRepeat || key.isComposing || !key.code || !shortcut) return;
    const combo = [key.control && "Control",key.meta && "Meta",key.alt && "Alt",key.shift && "Shift",key.code].filter(Boolean);
    if (combo.sort().join("+") === settings.openKey.split("+").sort().join("+")) {
      event.preventDefault();
      void capture();
    }
  });
  tray.on("hide", () => void showHelp(false));
  let lastReload = 0;
  tray.webContents.on("render-process-gone", () => {
    if (quitRequested || tray.isDestroyed() || Date.now()-lastReload < 10000) return;
    lastReload = Date.now();
    setPreview(false);
    tray.loadFile("index.html",{query:{kind:"tray"}}).then(() => {
      refresh();
      ensureTray(trayRevision);
    }).catch(console.error);
  });
  for (const event of ["display-removed","display-metrics-changed"]) {
    screen.on?.(event, () => ensureTray(trayRevision));
  }
  tray.on("moved", () => {
    if (trayWanted && !previewing && !tray.isDestroyed()) trayDisplayId = screen.getDisplayMatching(tray.getBounds()).id;
  });
  if (isMac) tray.setVisibleOnAllWorkspaces(true, {visibleOnFullScreen:true});
  await tray.loadFile("index.html", {query: {kind: "tray"}});
  if (isMac || isWindows ? !registerOpen(settings.openKey) : !globalShortcut.register(accelerator, capture)) {
    status = "快捷键被占用，请通过菜单栏或托盘启动。";
  } else if (!isMac && !isWindows) shortcut = shortcutLabel;
  if (isMac || isWindows) {
    // The system can release a hotkey on session resume or after a competing
    // app quits. Recheck only if the shortcut is actually missing.
    const retry=setInterval(()=>{
      if(!quitRequested && (!shortcut || !ownsOpenKey(settings.openKey))){
        const previously=shortcut;
        retryOpenBinding();
        if(previously!==shortcut)refresh();
      }
    },15000);
    retry.unref();
    if (app.isPackaged && process.argv.includes("--disable-login")) {
      app.setLoginItemSettings({...loginOptions, openAtLogin: false});
    }
    startUpdates();
    createAppMenu();
    tray.on("close", event => {
      if (quitting) return;
      event.preventDefault();
      void closeTray();
    });
    app.on("activate", () => {
      retryOpenBinding();
      if (needsScreenPermission) recheckScreenAccess();
      if (!captureRequested && (!editor || editor.safety?.suspended)) showTray();
    });
  } else {
    tray.on("closed", () => app.quit());
  }
  readyForCapture = true;
  if(process.argv.includes("--startup-check"))console.log("ANNOTATION_READY",JSON.stringify(launchState()));
  if(checkRequested || process.argv.includes("--check-shortcut")){
    checkRequested=false;
    await reportShortcut("cold");
    if(!captureRequested && !process.argv.includes("--capture") && !settingsRequested && !process.argv.includes("--show-settings"))return;
  }
  if (settingsRequested || process.argv.includes("--show-settings")) {
    captureRequested = settingsRequested = false;
    void showSettings();
    return;
  }
  if (captureRequested || process.argv.includes("--capture")) {
    captureRequested = false;
    void capture();
  } else if (!process.argv.includes("--background") || !shortcut) showTray();
}

let checkRequested=false;
function launchState(){
  return {pid:process.pid,version:app.getVersion(),accelerator:acceleratorFor(settings.openKey),
    registered:ownsOpenKey(settings.openKey),external:openKeyMode()==="persistent",native:isWindows ? !!winInput : typeof nativeDrag?.longInput==="function",
    screen:hasScreenAccess(),ink:Boolean((winInput||nativeDrag)?.hasScrollAccess()),mic:systemPreferences.getMediaAccessStatus("microphone"),editor:Boolean(editor),
    tray:trayState()};
}
async function reportShortcut(kind){
  // Only on explicit local diagnostics. Never capture pixels in this path.
  await fs.writeFile(path.join(shortcutHome,"launch-check.json"), JSON.stringify({...launchState(),kind}), {mode:0o600});
}
function secondLaunch(_event,args){
  if(args.includes("--check-shortcut")){
    if(readyForCapture)void reportShortcut("warm").catch(console.error);
    else checkRequested=true;
    return;
  }
  if(args.includes("--short-check"))shortCheck=true;
  const wantsCapture=args.includes(captureURL)||args.includes("--capture");
  if(!readyForCapture){
    captureRequested ||= wantsCapture;
    settingsRequested ||= args.includes("--show-settings");
    return;
  }
  retryOpenBinding();
  if(args.includes("--show-settings")){void showSettings();return;}
  if(wantsCapture)void capture();
  else if(!args.includes("--background"))showTray();
}

if (isMac && process.argv.includes("--isolated-check")) {
  app.setActivationPolicy("prohibited");
  app.whenReady().then(async()=>{
    const native=require(path.join(process.resourcesPath,"file-drag.node"));
    if(typeof native.longInput!=="function" || typeof native.startRecord!=="function")throw Error("缺少采集组件");
    const w=windowFor({show:false,focusable:false,webPreferences:{offscreen:true}});
    await w.loadFile("index.html",{query:{kind:"editor"}});
    const ready=await w.webContents.executeJavaScript('Boolean(window.tray?.longInput && document.querySelectorAll("#palette button").length===5 && !document.getElementById("editor").hidden)');
    console.log(JSON.stringify({packaged:app.isPackaged,app:app.getName(),version:app.getVersion(),ready,native:true,hidden:!w.isVisible()}));
    app.exit(ready?0:1);
  }).catch(err=>{console.error(err);app.exit(1);});
} else if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance",secondLaunch);
  app.whenReady().then(start).catch(error => {
    dialog.showErrorBox("屏幕批注启动失败", error.message);
    app.quit();
  });
}
app.on("before-quit", event => {
  if (quitting) return;
  quitRequested = true;
  if (pickingScreenshot) {
    nativeDrag.cancelPickScreenshot();
    pickingScreenshot = false;
  }
  if (recordingFile && liveOwner) {
    event.preventDefault();
    stopFromMain(liveOwner);
    return;
  }
  if (editor && !editor.isDestroyed()) editor.safety?.dismiss();
  const pendingDownload=updates?.stop();
  if (!pendingDownload && !noteJobs.size && (!files.length || dragging)) {
    quitting = true;
    return;
  }
  event.preventDefault();
  if (!exitWork) exitWork = Promise.allSettled([pendingDownload,...noteJobs.values()])
    .then(() => { if (files.length && !dragging) return discard([...files]); })
    .catch(console.error)
    .finally(() => { quitting = true; app.quit(); });
});
app.on("will-quit", () => globalShortcut.unregisterAll());
if (isMac || isWindows) app.on("window-all-closed", () => {});
