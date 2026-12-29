"use strict";

function startSettings() {
  const get = id => document.getElementById(id);
  const message = get("settings-message");
  const defaults = {
    openKey: "Control+KeyS", switchKey: "AltRight+MetaRight",
    recordStart: "Meta+Enter", recordStop: "Alt+Meta+Enter", recordPause: ""
  };
  const keyLabels = {Control:"Control", Alt:"Option", AltRight:"右 Option", Meta:"Command",
    MetaRight:"右 Command", Shift:"Shift", Enter:"回车"};
  const windows = window.tray.isWindows;
  if (windows) {
    Object.assign(defaults,{switchKey:"AltRight+ControlRight",recordStart:"Control+Enter",recordStop:"Control+Alt+Enter"});
    Object.assign(keyLabels,{Control:"Ctrl",ControlRight:"右 Ctrl",Alt:"Alt",AltRight:"右 Alt",Meta:"Win"});
    get("transcript-mode").closest(".setting-row").hidden=true;
    get("auto-clean").labels[0].textContent="关闭托盘或退出后清理临时原件";
  }
  const shortcutLabel = key => !key ? "未设置" : key.split("+")
    .map(code => keyLabels[code] ?? code.replace(/^Key|^Digit/, "")).join(" + ");
  const bindings = [["open-shortcut","openKey"], ["switch-shortcut","switchKey"],
    ["record-start-shortcut","recordStart"], ["record-stop-shortcut","recordStop"], ["record-pause-shortcut","recordPause"]];
  const flags = [["auto-check","autoCheck"],["keep-audio","audio"], ["keep-mic","microphone"], ["auto-transcribe","transcribe"], ["auto-clean","autoClean"]];
  const save = get("save-settings");
  let settings, saving = false;
  get("settings-page").hidden = false;

  function announce(text, error = false) {
    message.dataset.error = String(error);
    message.textContent = text;
  }
  function showKeys() {
    for (const [id, field] of bindings) get(id).value = shortcutLabel(settings[field]);
  }
  function validate() {
    const used = new Map();
    let duplicate = false;
    for (const [id, field] of bindings) {
      const name = settings[field];
      const input = get(id);
      const previous = name && used.get(name);
      input.removeAttribute("aria-invalid");
      if (previous) {
        input.setAttribute("aria-invalid","true");
        previous.setAttribute("aria-invalid","true");
        duplicate = true;
      } else if (name) used.set(name,input);
    }
    save.disabled = duplicate || saving;
    announce(duplicate ? "标红的两个操作用了同一组快捷键，请改其中一个。" : "",duplicate);
  }
  function showLaunchMode(mode,code) {
    const key=shortcutLabel(code);
    const hints = {
      persistent: `退出主程序后，仍可按 ${key} 调起。`,
      app: windows ? (code==="Control+KeyS" ? "运行时 Ctrl + S 会调起批注，占用其他应用的保存键。可在上方更换。紧急收起用 Ctrl + Shift + F12。" : "关闭托盘仍可调起，退出程序后需重新打开。紧急收起用 Ctrl + Shift + F12。") : "仅在程序运行时有效。需常驻时，请运行「启用退出后快捷键」。",
      inactive: "后台助手未运行，退出后快捷键会失效。请检查系统的登录项与扩展。",
      other: "快捷键指向另一份应用。请核对安装位置，重新启用助手。",
      unavailable: windows ? "快捷键未注册，请从任务栏通知区域打开或换一个组合键。" : "快捷键未注册，请从菜单栏打开或换一个组合键。"
    };
    const note=get("shortcut-note");
    note.textContent=hints[mode] || "在上方设置全局调起键。";
    note.dataset.warning=String(["inactive","other","unavailable"].includes(mode));
  }
  function retentionInfo() {
    const clean=get("auto-clean").checked;
    const note=get("retention-note");
    note.dataset.warning=String(clean);
    if (windows) {
      note.textContent = clean
        ? "清理后无法从托盘找回临时原件。为方便接收应用读取，拖动临时文件时会保留文件链接，满 24 小时后下次启动时清理。"
        : "素材会保留在本机。若对话框不接受拖放，可以复制截图后按 Ctrl + V 粘贴，或在预览中点「定位文件」。";
      return;
    }
    note.textContent=clean ? "清理后托盘无法找回临时原件，已拖出的附件仍可能占用空间。"
      : "素材会保留在本机。右键点托盘可以找回最近的录屏或截图。";
  }
  function micInfo() {
    const mic = get("keep-mic").checked, transcribe = get("auto-transcribe").checked;
    const note = get("mic-note");
    if(windows){
      note.dataset.warning = String(!mic && transcribe);
      note.textContent = !mic ? "录制前请打开麦克风，才能录下讲解。"
        : transcribe ? "录完后由内置的 Whisper 在本机转写中文讲解，按标记分段。只识别麦克风输入。"
        : "讲解声音会录进 WebM，回看时可手动补充文字。";
      return;
    }
    note.dataset.warning = String(!mic && transcribe);
    get("transcript-mode").disabled = !transcribe;
    note.textContent = !mic ? (transcribe ? "麦克风已关闭。录屏时要转写讲解，请先打开麦克风。" : "录制前可以单独开启麦克风。")
      : !transcribe ? "成片会保留讲解声音，不会自动生成文字。"
      : get("transcript-mode").value === "organized" ? "按标记分段后在本机整理，模型不可用时保留转写原文。" : "只转写麦克风讲解，每个标记开始一段。录完点托盘里的视频可改文字。";
  }
  let lastScreenAccess;
  async function refreshAccess(report=false){
    const area=get("access");
    if(!settings || settings.fromEditor || !window.tray.isMac){area.hidden=true;return;}
    try{
      const access=await window.tray.accessStatus();
      if(!access)return;
      if (access.openKeyMode) showLaunchMode(access.openKeyMode,access.openKey);
      area.hidden=false;
      get("pick-hint").hidden=access.screen || !access.canPick;
      get("access-help").hidden=access.screen && access.ink;
      get("reveal-app").hidden=!access.canReveal;
      for(const button of area.querySelectorAll("[data-access]")){
        const k=button.dataset.access,granted=access[k];
        button.disabled=granted;
        const action=k==="screen" && access.screenRequested ? "设置" : "去允许";
        button.textContent=button.dataset.name+(granted?" ✓":" · "+action);
      }
      if(report || (lastScreenAccess!==undefined && lastScreenAccess!==access.screen))
        announce(access.screen ? "已检测到录屏权限，可以截图。" :
        (access.canPick ? "尚无录屏权限，普通截图可用系统选择器。" : "录屏权限尚未生效，请查看上方的权限说明。"),!access.screen);
      lastScreenAccess=access.screen;
    }catch{
      area.hidden=false;
      announce("权限检测未完成，请稍后重新检测。",true);
    }
  }
  get("recheck-access").onclick=()=>refreshAccess(true);
  get("reveal-app").onclick=()=>window.tray.accessRequest("reveal-app").catch(()=>announce("无法定位当前应用。",true));
  get("access").onclick=async e=>{
    const key=e.target.dataset.access;
    if(!key)return;
    try {await window.tray.accessRequest(key);await refreshAccess(key==="screen");}
    catch{announce("请在系统设置的隐私与安全性中选择屏幕批注。",true);}
  };
  addEventListener("focus",()=>refreshAccess());
  function display() {
    showLaunchMode(settings.openKeyMode,settings.openKey);
    if (!get("settings-version").textContent) get("settings-version").textContent="屏幕批注 v"+settings.version;
    void refreshAccess();
    showKeys();
    for (const [id, key] of flags) get(id).checked = settings[key];
    get("transcript-mode").value = settings.transcriptMode;
    get("save-directory").textContent = settings.directory;
    retentionInfo();
    micInfo();
    validate();
  }
  get("settings-page").inert = true;
  for (const [id, field] of bindings) {
    const input = get(id);
    let atFocus;
    const held = new Set();
    input.onfocus = () => { atFocus = settings[field]; };
    input.onkeydown = event => {
      if (event.key === "Tab" || !settings) return;
      event.preventDefault();
      if (event.repeat) return;
      held.add(event.code);
      if (event.code === "Escape") {
        settings[field] = atFocus;
        input.blur();
      } else if (field === "recordPause" && event.code === "Backspace") {
        settings[field] = "";
      } else if (field === "switchKey" && defaults.switchKey.split("+").every(code => held.has(code))) {
        settings[field] = defaults.switchKey;
      } else if ((/^(?:Key[A-Z]|Digit[0-9]|F(?:[1-9]|1[0-2]))$/.test(event.code) || (field.startsWith("record") && event.code === "Enter")) &&
                 (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey)) {
        const parts = [];
        if (event.ctrlKey) parts.push("Control");
        if (event.altKey) parts.push("Alt");
        if (event.shiftKey) parts.push("Shift");
        if (event.metaKey) parts.push("Meta");
        settings[field] = [...parts, event.code].join("+");
      } else return;
      input.value = shortcutLabel(settings[field]);
      validate();
    };
    input.onkeyup = event => held.delete(event.code);
    input.onblur = () => held.clear();
  }
  for (const el of document.querySelectorAll("#settings-page select,#settings-page input[type=checkbox]")) {
    el.onchange = () => { retentionInfo(); micInfo(); validate(); };
  }
  get("open-directory").onclick = async () => {
    try { await window.tray.openDirectory(); }
    catch (error) { announce(error.message,true); }
  };
  get("reset-shortcuts").onclick = () => {
    Object.assign(settings, defaults);
    showKeys();
    validate();
  };
  save.onclick = async () => {
    if (!settings || save.disabled) return;
    saving = save.disabled = true;
    get("settings-page").inert = true;
    try {
      for (const [id, key] of flags) settings[key] = get(id).checked;
      settings.transcriptMode = get("transcript-mode").value;
      await window.tray.saveSettings(settings);
      // The active directory depends on the newly persisted auto-clean choice.
      settings = await window.tray.getSettings();
      display();
      announce("设置已保存");
    } catch (error) {
      announce(error.message.replace(/^Error invoking remote method [^:]+: (Error: )?/, ""),true);
    } finally {
      saving = save.disabled = get("settings-page").inert = false;
    }
  };
  const panel=get("updates"), action=get("update-action"), again=get("update-again");
  const size=bytes=>(bytes/1048576).toFixed(1)+" MB";
  const platform=windows ? "Windows x64" : "Mac · Apple 芯片";
  const verb={
    idle:["检查更新","check"],current:["检查更新","check"],checking:["检查中…"],
    available:["下载更新","download"],downloading:["取消下载","cancel"],verifying:["校验中…"],
    ready:["显示文件","reveal"],error:["重试","check"],failed:["重新下载","download"]
  };
  function renderUpdate(info) {
    if(!info || !verb[info.phase])return;
    const {phase,version,received,summary}=info;
    const progress=get("update-progress");
    const title={
      idle:"屏幕批注",current:"已是最新版本",checking:"正在检查更新…",
      available:"发现新版本 v"+version,downloading:"正在下载 v"+version,
      verifying:"正在校验安装包…",ready:"v"+version+" 已下载并校验",
      error:"检查更新失败",failed:"未能完成下载"
    }[phase];
    panel.hidden=false;
    panel.dataset.phase=phase;
    if(get("update-title").textContent!==title)get("update-title").textContent=title;
    get("settings-version").textContent=platform+"   ·   当前 v"+info.current;
    action.textContent=verb[phase][0];
    action.disabled=!verb[phase][1];
    action.classList.toggle("primary",["available","ready","failed"].includes(phase));
    again.hidden=!["available","ready","failed"].includes(phase);
    let detail=info.message || "";
    progress.hidden=phase!=="downloading";
    if (phase==="available") {
      detail=[summary,info.size?size(info.size):""].filter(Boolean).join("  ·  ");
    } else if (phase==="downloading") {
      if (info.size) {
        const percent=Math.min(99,Math.round(received*100/info.size));
        progress.value=percent;
        detail=percent+"%　"+size(received)+" / "+size(info.size);
      } else {
        progress.removeAttribute("value");
        detail=received ? "已下载 "+size(received) : "正在连接下载服务器…";
      }
    } else if (phase==="ready") {
      const before=settings?.autoClean ? "先保存托盘里的临时素材。" : "";
      detail=before+"退出屏幕批注并解压 ZIP 后，"+(windows ? "打开文件夹里的 Screen-Annotation.exe。"
        : "将新版拖到原安装位置并替换。更新后 macOS 可能要求重新授权，普通截图可先用系统选择器。");
    }
    get("update-info").hidden=!detail;
    get("update-detail").textContent=detail;
  }
  function requestUpdate(command){
    if(!command)return;
    window.tray.updateAction(command).catch(()=>announce("更新操作未完成，请重试。",true));
  }
  action.onclick=()=>requestUpdate(verb[panel.dataset.phase]?.[1]);
  again.onclick=()=>requestUpdate("check");
  window.tray.focusUpdate(()=>{panel.parentElement.scrollTop=0; action.focus({preventScroll:true});});
  window.tray.onUpdate(renderUpdate);
  window.tray.updateState().then(renderUpdate).catch(()=>announce("暂时无法获取版本信息。",true));
  window.tray.getSettings().then(value => {
    settings = value;
    display();
    get("settings-page").inert = false;
  }).catch(error => { announce(error.message,true); });
}
