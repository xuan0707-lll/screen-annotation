"use strict";

function annotationLive({canvas, marks, render, overlay, finishStill, normalize, showMessage, commitText, truncateMarks, resetInk, forceInk, paint, drawing}) {
  const trayBridge = window.windowsEditor || window.tray;
  const windows = Boolean(trayBridge.isWindows);
  const modeButtons = [...document.querySelectorAll("[data-mode]")].filter(node => node.tagName === "BUTTON");
  const fullButton = document.getElementById("capture-full");
  const pauseButton = document.getElementById("record-pause");
  const audioPopover = document.getElementById("audio-popover");
  const dockHandle = document.getElementById("dock-handle");
  const save = document.getElementById("save");
  const regionButton = document.getElementById("capture-region");
  const rail = document.getElementById("mark-rail");
  const toolbar = document.getElementById("toolbar");
  const sound = document.getElementById("capture-audio");
  const micButton = document.getElementById("record-mic");
  const recordToggle = document.getElementById("record-toggle");
  const back = document.getElementById("back-to-modes");
  const scrollPermission = document.getElementById("scroll-permission");
  const indicator = document.getElementById("recording-status");
  let scroll = new ScrollCapture();
  const longProgress=document.getElementById("long-progress");
  const levelMeter=document.getElementById("mic-level");
  let serial, lastContext, longContext, mediaTime = 0, stopPending=false;
  let lastLevel=0, warned=false, lastFrameClock=0, activeInk=false;
  const frame = document.createElement("canvas");
  // Recording shows the real desktop through a transparent window. Keep just
  // the latest decoded preview, not a Retina-sized CPU copy of every frame.
  let preview=null;
  function discardPreview(){
    preview?.close?.();
    preview=null;
  }
  function readFrame(){
    if(preview){
      try {
        frame.getContext("2d",{willReadFrequently:true}).drawImage(preview,0,0,frame.width,frame.height);
      } finally {discardPreview()}
    }
    return frame;
  }
  const comparison = document.createElement("canvas");
  comparison.width=56; comparison.height=36;
  function copyPreview(ctx){
    const a=selectedArea();
    const source=preview||frame;
    const sx=source.width/frame.width,sy=source.height/frame.height;
    ctx.drawImage(source,a.x*sx,a.y*sy,a.width*sx,a.height*sy,0,0,ctx.canvas.width,ctx.canvas.height);
  }
  function signature() {
    const ctx=comparison.getContext("2d",{willReadFrequently:true});
    copyPreview(ctx);
    return ctx.getImageData(0,0,56,36).data;
  }
  function resembles(a,b) {
    if(!a || !b)return false;
    let changed=0,delta=0;
    for(let i=0;i<a.length;i+=4){
      const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
      if(d>20)changed++;
      delta+=d;
    }
    return delta/(a.length/4)<4 && changed/(a.length/4)<.045;
  }
  let clickView=null;
  function changeWindow() {
    // Recording marks expire after a few seconds. Keep their evidence in
    // the rail but never restore old ink when returning to a window.
    commitText();
    resetInk();
    if(targets.size){targets.clear();submitTargets()}
    session.release();
    scroll.reset();offsetBeforeArea=0;clickView=null;scrollAt=-Infinity;
    clearOverlay();
  }
  function pageChanged(now){
    if(!clickView)return false;
    if(now>clickView.until || now-scrollAt<350 || !marks.length){clickView=null;return false}
    const previous=clickView.image,current=signature();
    clickView.image=current;
    let changed=0;
    for(let i=0;i<previous.length;i+=4)if(Math.abs(previous[i]-current[i])>48)changed++;
    return changed>previous.length*.10;
  }
  let mode = "still", running = false, changing = false, recording = false, closed = false;
  let preparing=false, cancelStart=false, openingDisplay=false;
  let unmatchedSince = null, longSignature, pressedControl;
  // A mark on an unaligned frame belongs to that exact view, never to the
  // last good strip. Retain pixels only for views the user actually marks.
  let separate = false, loosePage = null;
  function checkView(aligned){
    const prior=loosePage;
    separate=!aligned && !resembles(longSignature,signature());
    if(!separate || (loosePage && !resembles(loosePage.ref,signature())))loosePage=null;
    return prior!==loosePage;
  }
  function markedView(){
    if(!loosePage){
      const a=selectedArea(), bitmap=document.createElement("canvas");
      bitmap.width=a.width;bitmap.height=a.height;
      bitmap.getContext("2d").drawImage(frame,a.x,a.y,a.width,a.height,0,0,a.width,a.height);
      loosePage={bitmap,ref:signature(),offset:offset()};
      showMessage("这一屏和长图没接上，完成时会另存一张带批注的图。");
    }
    return loosePage;
  }
  let direction = 0, directionUntil = 0, scrollAt = -Infinity, reportedLoss = false, recordingSince;
  let area, pendingRegion = false, audio = true, switchKey = windows ? "AltRight+ControlRight" : "AltRight+MetaRight";
  let targets = new Map(), nativeSize, timer, keyHeld = new Set(), chordPressed = false;
  let longStarted = false, longRangeChosen = false, regionConfirmed = false;
  let mic = false, transcribe = true, transcriptMode = "full";
  let pauseSince = null, pausedDuration = 0, recordEvents = [];
  let canForwardScroll, directLongInk;
  let wheelRemainder = {x:0, y:0};
  let hotkeys = {}, edge = "top", safe = {};
  let floatingBar, barDrag;
  const isLive = () => mode === "long" || mode === "record";
  const elapsedSeconds = () => mediaTime || Math.max(0, ((pauseSince ?? performance.now()) - recordingSince - pausedDuration) / 1000);
  const byId = id => document.getElementById(id);
  let passThrough = false, hasFrame = false, offsetBeforeArea = 0;

  const selectedArea = () => area ?? {x:0, y:0, width:canvas.width, height:canvas.height};
  const offset = () => offsetBeforeArea + scroll.offset;

  function dock(next) {
    edge = next;
    toolbar.dataset.edge = edge;
    const left = safe.left ?? 0, right = safe.right ?? 0, top = safe.top ?? 26, bottom = safe.bottom ?? 0;
    for (const [name, value] of Object.entries({left:left+9, right:right+9, top:top+9, bottom:bottom+9,
      "mid-x":(innerWidth+left-right)/2, "mid-y":(innerHeight+top-bottom)/2,
      "max-height":Math.max(100,innerHeight-top-bottom-18)})) toolbar.style.setProperty("--dock-"+name, value+"px");
    placeToolbar();
  }

  function placeToolbar() {
    if (floatingBar) {
      const {width,height}=toolbar.getBoundingClientRect();
      const x=Math.max((safe.left??0)+9,Math.min(floatingBar.x,innerWidth-(safe.right??0)-width-9));
      const y=Math.max((safe.top??26)+9,Math.min(floatingBar.y,innerHeight-(safe.bottom??0)-height-9));
      Object.assign(toolbar.style,{left:x+"px",top:y+"px",right:"auto",bottom:"auto",transform:"none"});
    }
    session.place();
    for (const node of [audioPopover,byId("mode")]) {
      if (!node.hidden) placeNearToolbar(node);
    }
  }

  // Both native Mac controls and DOM pointer capture use window-local CSS
  // pixels. Keep the grip under the pointer until release, even over the page.
  function startBarDrag(x,y,id) {
    const rect=toolbar.getBoundingClientRect();
    barDrag={id,x,y,dx:x-rect.left,dy:y-rect.top,moved:false};
  }
  function moveBar(x,y,id,release=false) {
    const drag=barDrag;
    if(!drag || drag.id!==id)return;
    if(release)barDrag=null;
    if(!drag.moved && Math.hypot(x-drag.x,y-drag.y)<3)return;
    drag.moved=true;
    if(release){
      const gaps={left:x-(safe.left??0),right:innerWidth-(safe.right??0)-x,
        top:y-(safe.top??26),bottom:innerHeight-(safe.bottom??0)-y};
      const nearest=Object.keys(gaps).sort((a,b)=>gaps[a]-gaps[b])[0];
      if(gaps[nearest]<=14){
        floatingBar=null;
        Object.assign(toolbar.style,{left:"",top:"",right:"",bottom:"",transform:""});
        dock(nearest);
        inputLayoutChanged();
        trayBridge.dockToolbar(nearest);
        return;
      }
    }
    floatingBar={x:x-drag.dx,y:y-drag.dy};
    placeToolbar();
    // Mac input routing also needs the new bounds when only position changed.
    inputLayoutChanged();
  }

  function placeNearToolbar(node) {
    const left = (safe.left ?? 0)+8, top = (safe.top ?? 26)+8;
    const right = innerWidth-(safe.right ?? 0)-8, bottom = innerHeight-(safe.bottom ?? 0)-8;
    node.style.maxWidth = Math.max(0,Math.min(350,right-left))+"px";
    node.style.maxHeight = Math.max(0,bottom-top)+"px";
    node.style.overflow = "auto";
    const {width,height} = node.getBoundingClientRect();
    let x, y;
    {
      const rect = toolbar.getBoundingClientRect();
      x = edge === "left" ? rect.right + 7 : edge === "right" ? rect.left - width - 7 : rect.left;
      y = edge === "bottom" ? rect.top - height - 7 : edge === "top" ? rect.bottom + 7 : rect.top;
      if (floatingBar) {
        x=rect.left;
        y=rect.bottom+height+7<=bottom ? rect.bottom+7 : rect.top-height-7;
      }
    }
    node.style.left = Math.max(left, Math.min(x, right-width))+"px";
    node.style.top = Math.max(top, Math.min(y, bottom-height))+"px";
  }

  const routing = () => isLive() && (longStarted || recording) && !stopPending;
  let activeLayout;
  function updateLongInput() {
    const bounds=node => {const b=node.getBoundingClientRect();return [b.left,b.top,b.width,b.height];};
    const rect=selectedArea(), scale=Math.min(innerWidth/canvas.width,innerHeight/canvas.height);
    const inputArea=[rect.x*scale+(innerWidth-canvas.width*scale)/2, rect.y*scale+(innerHeight-canvas.height*scale)/2,rect.width*scale,rect.height*scale];
    const rects=[audioPopover,rail,byId("comment")].map(bounds).filter(a=>a[2]>0 && a[3]>0);
    const bar=bounds(toolbar), typing=!byId("comment").hidden;
    const options={mode,rects,area:inputArea,forceInk:forceInk()||session.armed()};
    // A toolbar change can trigger setControls, ResizeObserver and a
    // MutationObserver in one turn. Only forward one identical layout.
    const key=mode==="record" && !typing ? JSON.stringify([bar,options]) : null;
    if(key && activeInk && activeLayout===key)return Promise.resolve(true);
    activeLayout=key;
    return trayBridge.longInput(bar,typing,options);
  }
  async function enableInk() {
    // Windows keeps pointer capture on the editor canvas. Only finished
    // clicks and wheel deltas are forwarded to another window.
    if (windows) return true;
    directLongInk=await updateLongInput();
    activeInk=directLongInk;
    if(!directLongInk) {
      await trayBridge.longInput(null);
      setControls();
      showMessage("画笔未能接通。请点「允许圈画」检查屏幕批注的辅助功能权限。");
    }
    return directLongInk;
  }
  async function releaseInk() {
    session.release();activeInk=false;pressedControl=null;barDrag=null;activeLayout=null;
    if (!windows) await trayBridge.longInput(null);
  }
  const inputLayoutChanged = () => {
    if (routing() && activeInk) void updateLongInput().then(ok=>{if(!ok&&routing()&&activeInk) inputFailure();});
  };
  const session=markSession({panel:rail,copyPreview,paint,area:selectedArea,offset,safe:()=>safe,toolbar,
    layout:inputLayoutChanged,active:()=>recording && pauseSince===null && !stopPending});
  function inputFailure(){
    activeInk=false;directLongInk=false;
    canvas.onpointercancel?.();
    setControls();
    showMessage("手势已断开，正在收起批注。");
    if(recording){
      if(!stopPending)void stopRecording().finally(()=>trayBridge.cancel());
    }else if(longStarted){
      void saveLong().finally(()=>trayBridge.cancel());
    }
  }
  const layout = new ResizeObserver(entries=>{
    if (floatingBar && entries.some(entry=>entry.target===toolbar)) placeToolbar();
    inputLayoutChanged();
  });
  const visibility = new MutationObserver(inputLayoutChanged);
  for (const node of [toolbar,byId("comment"),audioPopover,rail]){
    layout.observe(node); visibility.observe(node,{attributes:true,attributeFilter:["hidden","style"]});
  }
  function showLength(){
    const height=scroll.bottom-scroll.top;
    longProgress.textContent=scroll.issue==="limit"?"本段已满": "已截 "+height.toLocaleString()+" px";
    longProgress.title="完成后可从托盘打开长图，双指缩放查看";
    longProgress.dataset.align=reportedLoss ? "partial" : "ok";
  }

  function setControls() {
    toolbar.dataset.mode = mode;
    scrollPermission.hidden = windows || !isLive() || (directLongInk!==false && canForwardScroll!==false);
    scrollPermission.textContent = "允许圈画";
    longProgress.hidden=mode!=="long"||!longStarted;
    if(!longProgress.hidden)showLength();
    levelMeter.hidden=!(mode==="record" && recording && mic);
    toolbar.dataset.recording=String(recording);
    toolbar.dataset.paused=String(pauseSince!==null);
    toolbar.dataset.started=String(longStarted);
    byId("editor-settings-button").disabled=changing || longStarted || recording;
    const home = mode === "still";
    byId("capture-modes").hidden = !home;
    back.hidden = home || recording;
    back.disabled = changing;
    for (const button of modeButtons) {
      button.setAttribute("aria-pressed", String(button.dataset.mode === mode));
      button.disabled = changing;
    }
    fullButton.hidden = mode !== "long" || longStarted;
    fullButton.setAttribute("aria-pressed", String(longRangeChosen && !area && !pendingRegion));
    regionButton.hidden = recording || mode === "still" || mode === "region" || longStarted;
    regionButton.disabled = recording || changing;
    regionButton.setAttribute("aria-pressed", String(pendingRegion || Boolean(area)));
    micButton.hidden = sound.hidden = mode !== "record";
    micButton.disabled = recording || changing;
    micButton.textContent = mic ? (transcribe ? "麦克风开 · 转写" : "麦克风开") : "麦克风关";
    micButton.setAttribute("aria-pressed",String(mic));
    // The sound panel can stay open while the toolbar or settings change.
    byId("session-system").checked = audio;
    byId("session-mic").checked = mic;
    byId("session-transcribe").checked = transcribe;
    sound.disabled = recording || changing;
    pauseButton.hidden = !recording;
    pauseButton.disabled = changing;
    const pauseLabel = pauseSince === null ? "暂停录屏" : "继续录屏";
    pauseButton.dataset.paused = String(pauseSince !== null);
    pauseButton.title = pauseLabel;
    pauseButton.setAttribute("aria-label",pauseLabel);
    byId("record-transport").hidden = mode !== "record";
    recordToggle.dataset.recording = String(recording);
    recordToggle.title = recording ? "停止录屏" : "开始录屏";
    recordToggle.setAttribute("aria-label",recordToggle.title);
    save.hidden = mode === "record";
    byId("cancel").hidden=recording;
    save.textContent = mode === "record" ? (recording ? "停止录制" : "开始录制")
      : mode === "long" ? (longStarted ? "完成长截图" : "开始长截图")
      : mode === "region" && !regionConfirmed ? "确认选区" : "完成 ↵";
    save.disabled = changing || (isLive() && !hasFrame) ||
      (mode === "long" && !longStarted && (!longRangeChosen || pendingRegion)) ||
      (mode === "region" && !area) || (mode === "record" && pendingRegion);
    recordToggle.disabled = save.disabled;
    indicator.hidden = !recording;
    byId("annotation-controls").hidden = mode === "region" && !regionConfirmed;
    byId("shape-tools").querySelector('[data-shape="mosaic"]').hidden = mode === "record";
    inputLayoutChanged();
    if (mode !== "record") {
      audioPopover.hidden = true;
      sound.setAttribute("aria-expanded", "false");
    }
  }

  function noteScroll(amount) {
    if (!amount) return;
    direction = Math.sign(amount);
    scrollAt = performance.now();
    directionUntil = scrollAt + 650;
  }

  function useFrame() {
    return !isLive() && running && frame.width === canvas.width && frame.height === canvas.height ? frame : null;
  }

  function submitTargets() {
    if (!windows) trayBridge.targets([...targets.values()]);
  }

  function locateTargets(results) {
    let changed=false, prune=false;
    for (const result of results) {
      const mark = marks.find(item => item.target === result.id);
      if (!mark || mark.lost || !targets.has(result.id)) continue;
      if(result.lost){
        mark.lost=true;targets.delete(result.id);prune=changed=true;continue;
      }
      const x=result.x*canvas.width,y=result.y*canvas.height;
      const right=x+result.w*canvas.width,bottom=y+result.h*canvas.height;
      const old=mark.tracked;
      if(old&&old.start.x===x&&old.start.y===y&&old.end.x===right&&old.end.y===bottom)continue;
      mark.tracked={start:{x,y},end:{x:right,y:bottom}};changed=true;
    }
    if(prune)submitTargets();
    return changed;
  }
  function ageMarks(){
    let changed=false,prune=false;
    const now=elapsedSeconds();
    for(let i=marks.length-1;i>=0;i--){
      const m=marks[i];
      if(!m.markID)continue;
      const remaining=m.expires-now;
      if(remaining<=0 || m.lost){
        if(m.target && targets.delete(m.target))prune=true;
        marks.splice(i,1);changed=true;
      }else if(remaining<.36){
        const alpha=Math.ceil(remaining/.04)/9;
        if(alpha!==m.alpha){m.alpha=alpha;changed=true}
      }
    }
    if(prune)submitTargets();
    return changed;
  }

  let scheduledOverlay=0, inkVisible=false, lastInkRefresh=0;
  let inkEpoch=0, encoding=false, dirty=false;
  function invalidateOverlay(){
    clearTimeout(scheduledOverlay);
    scheduledOverlay=0;dirty=false;inkEpoch++;
  }
  function clearOverlay(){
    invalidateOverlay();
    if(inkVisible)trayBridge.recordMarks("");
    inkVisible=false;
  }
  // Never enqueue a screen-sized PNG per mouse event. There is at most
  // one encoder in flight and one request to paint the newest ink.
  async function encodeInk(layer,epoch) {
    encoding=true;
    try {
      const blob=await new Promise(resolve=>layer.toBlob(resolve,"image/png"));
      if(epoch!==inkEpoch || closed)return;
      if(!blob)throw new Error("PNG encoding failed");
      const bytes=new Uint8Array(await blob.arrayBuffer());
      if(epoch!==inkEpoch || closed)return;
      trayBridge.recordMarks(bytes);inkVisible=true;
    }catch{
      // Canvas export can fail on a memory-constrained display. Retry
      // the latest state synchronously, not an obsolete bitmap.
      if(epoch===inkEpoch && !closed)flushInk(true);
    }finally{
      encoding=false;
      if(dirty)inkChanged();
    }
  }
  function flushInk(final=false) {
    if(final)invalidateOverlay();
    scheduledOverlay=0;dirty=false;
    if(!recording || stopPending || !nativeSize || pauseSince!==null)return;
    try {
      const layer=overlay(nativeSize);
      if(!layer){clearOverlay();return}
      lastInkRefresh=performance.now();
      if (windows) {
        // The Windows recorder composites in this renderer, so no PNG
        // encoding or cross-process bitmap copy is needed.
        trayBridge.recordMarks(layer);
        inkVisible=true;
        return;
      }
      if(final){
        // Pause and stop must reach the native writer *after* the last
        // completed stroke. No outstanding blob may overwrite this frame.
        trayBridge.recordMarks(layer.toDataURL("image/png"));inkVisible=true;
      }else void encodeInk(layer,inkEpoch);
    }catch(error){
      // Even a failed canvas allocation must not prevent recording stop.
      console.warn("未能合成当前笔迹",error.message);
      invalidateOverlay();
    }
  }
  function inkChanged() {
    if(!recording || closed || stopPending || pauseSince!==null)return;
    dirty=true;
    if(encoding || scheduledOverlay)return;
    scheduledOverlay=setTimeout(flushInk,Math.max(0,32-(performance.now()-lastInkRefresh)));
  }
  let motionTimer;
  function feedback(phase,x,y,value) {
    if(phase===6){if (routing() && activeInk)inputFailure();return;}
    if(phase===10){session.hold();return;}
    if(phase===11){session.keyUp();return;}
    if(phase===8 || phase===9 || phase===12) {
      const clientX=x*innerWidth, clientY=y*innerHeight;
      const item=document.elementFromPoint(clientX,clientY)?.closest("button,summary,input,textarea");
      const target=item?.closest("#toolbar,#mark-rail,#audio-popover,#comment") ? item : null;
      if(phase===8){
        barDrag=null;
        if(target===dockHandle){
          pressedControl=null;
          startBarDrag(clientX,clientY,-1);
          return;
        }
      }else if(barDrag?.id===-1){
        moveBar(clientX,clientY,-1,phase===9);
        return;
      }
      if(session.control(phase,target,clientX,clientY)){pressedControl=null;return}
      if(phase===12)return;
      if(phase===8){ pressedControl=target;return; }
      const down=pressedControl;
      pressedControl=null;
      if(preparing && target===down && target===byId("cancel")){target.click();return}
      if(!routing() || !activeInk || changing)return;
      if(!byId("comment").hidden && target!==byId("comment"))commitText();
      if(!target || target!==down || target.disabled)return;
      if(target.matches("textarea"))target.focus();
      else target.click();
      return;
    }
    if(phase===5) {
      // Only the long-capture path always needs a strip matcher. While
      // recording, anchor it just before a real scroll involving free ink.
      const now=performance.now();
      if(recording && !stopPending && pauseSince===null && (!scroll.anchor || now-scrollAt>750) && marks.some(m=>!m.target)){
        offsetBeforeArea=offset();
        scroll.reset();
        scroll.update(readFrame(),selectedArea(),0,false);
      }
      if(longStarted){
        longProgress.dataset.motion="received";
        clearTimeout(motionTimer);
        motionTimer=setTimeout(()=>{delete longProgress.dataset.motion;},420);
      }
      if(value)noteScroll(value);
      else scrollAt=performance.now();
      if(!byId("comment").hidden)commitText();

      return;
    }
    // Native code has delivered exactly one ordinary click. Never replay it.
    if(phase===4 && recording && marks.length)clickView={image:signature(),until:performance.now()+900};
  }
  const lossMessage=()=>({
    limit:"本段已达到长度上限，请先保存，再从这里开始下一张。",
    "before-start":"已回到起点上方，向下滚回已截内容就能继续。",
    ambiguous:"这里几段内容太相似。请稍微回滚到有区别的地方，或先保存已有部分。"
  }[scroll.issue]||"没找到相同内容。请稍微回滚，或先保存已有部分。");
  function tick(next,clock) {
    if(recording && !stopPending){
      if(pauseSince===null && next.elapsed>0 && Number.isFinite(next.elapsed)) mediaTime=next.elapsed;
      const elapsed = Math.floor(elapsedSeconds());
      const label=(pauseSince === null ? "录制中 " : "已暂停 ") + Math.floor(elapsed / 60) + ":" + String(elapsed % 60).padStart(2, "0");
      if(indicator.textContent!==label)indicator.textContent=label;
      if(mic){
        const level=pauseSince===null ? next.level || 0 : 0;
        const reading=level.toFixed(2);
        if(levelMeter.style.getPropertyValue("--level")!==reading)levelMeter.style.setProperty("--level",reading);
        if(level>.045)lastLevel=clock;
        if(!warned && elapsed>5 && clock-lastLevel>5000 && pauseSince===null){
          warned=true;showMessage("暂时没收到麦克风声音，请检查输入设备。");
        }
      }
    }
    if(longStarted && unmatchedSince!==null && !reportedLoss && clock-unmatchedSince>800 && clock-scrollAt>240){
      reportedLoss=true;showMessage(lossMessage());showLength();
    }
  }
  async function poll() {
    if (closed || !running) return;
    const start=performance.now();
    try {
      if (windows && document.hidden && !recording) {
        lastFrameClock=start;
        return;
      }
      const next = await trayBridge.frame(hasFrame ? serial : undefined,lastContext);
      if(!running || closed || !isLive()){next?.bitmap?.close?.();return}
      if(!next) {
        if(document.hidden)lastFrameClock=start;
        if(!hasFrame && start-lastFrameClock>7000)throw new Error("尚未取得实时画面，请检查屏幕批注的录屏权限。");
        return;
      }
      tick(next,start);
      if(recording && !stopPending && pauseSince===null){
        const changed=locateTargets(next.tracking||[]);
        if(ageMarks() || changed){render();inkChanged()}
      }
      // Idle IPC replies keep the audio meter and clock current without decoding
      // a duplicate image. An app switch can still reuse the same frame serial.
      if(hasFrame && serial!=null && next.serial===serial && next.context===lastContext){next.bitmap?.close?.();return}
      let image;
      if (next.bitmap) {
        image=next.bitmap;
      } else if (next.jpeg?.byteLength) {
        image=await createImageBitmap(new Blob([next.jpeg],{type:"image/jpeg"}));
      } else if (next.source) {
        image=new Image();
        image.src=next.source;
        await image.decode();
      } else return;
      if (!running || closed || !isLive()) {image.close?.();return}
      const fresh=!hasFrame, contextChanged=lastContext!==next.context;
      if(recording && contextChanged && lastContext!==undefined)changeWindow();
      serial=next.serial;
      nativeSize=[image.naturalWidth ?? image.width,image.naturalHeight ?? image.height];
      if (frame.width !== canvas.width || frame.height !== canvas.height) {
        frame.width = canvas.width; frame.height = canvas.height;
      }
      discardPreview();
      preview=image;
      if(mode!=="record")readFrame();
      let repaint=fresh || contextChanged;
      hasFrame=true;
      lastContext=next.context;
      if(recording && !stopPending && pauseSince===null){
        if(pageChanged(start)){
          changeWindow();repaint=true;
        }else if(start-scrollAt<750 && marks.some(mark=>!mark.target)){
          const before=offset(), previousBounds=scroll.movingRect;
          scroll.update(readFrame(),selectedArea(),start<directionUntil?direction:0,false);
          if(before!==offset() || previousBounds!==scroll.movingRect){
            repaint=true;inkChanged();
          }
        }
      }else if(longStarted){
        const before=scroll.bottom, prevOffset=offset(), previousBounds=scroll.movingRect;
        // A transient inspector or floating utility can change the window id
        // without moving any content. Rebind only against a verified frame.
        const sameContent=lastContext===longContext || resembles(longSignature,signature());
        const match=sameContent &&
          scroll.update(frame,selectedArea(), start<directionUntil ? direction : 0,true);
        const wasSeparate=separate, countBefore=marks.length;
        if(checkView(match) || wasSeparate!==separate) repaint=true;
        if(match && scroll.bottom<before) {
          truncateMarks(selectedArea().y+offsetBeforeArea+scroll.bottom-scroll.footer);
          showMessage("已回退到当前位置，可以继续向下截。");
        }
        if(before!==scroll.bottom)showLength();
        if(match){
          if(contextChanged || prevOffset!==offset())longSignature=signature();
          longContext=lastContext;
          unmatchedSince=null;
          if(reportedLoss){reportedLoss=false;showMessage("已接上，可以继续滚动。");showLength();}
        } else if(start-scrollAt<900) unmatchedSince ??= start;

        // The visible canvas is transparent over the real desktop. A changing
        // video alone never requires a full-screen clear or an empty PNG export.
        const moved=prevOffset!==offset() || previousBounds!==scroll.movingRect;
        repaint ||= countBefore!==marks.length ||
          (marks.length>0 && (moved || marks.some(mark=>mark.kind==="mosaic")));
      }
      if(repaint)render();
      if(fresh)setControls();
    } catch (error) {
      if (!closed) {
        if (recording) {
          if (!stopPending && await stopRecording()) trayBridge.cancel();
          return;
        }
        if(longStarted && (hasLongContent() || marks.length))await saveLong();
        trayBridge.endLive();
        running = false;longStarted=false;activeInk=false;
        console.error("屏幕采集已中断",error.message);
        trayBridge.cancel();
      }
    } finally {
      // Tracking still polls independently of the JPEG preview. The idle
      // recording path only needs the clock, mic level and latest evidence.
      const interval=!hasFrame?50:mode==="record" && !marks.length?70:34;
      if (!closed && running) timer=setTimeout(poll,Math.max(4,interval-(performance.now()-start)));
    }
  }

  async function switchMode(next) {
    if (changing || recording || next === mode || stopPending) return;
    if (hotkeys.pickedStill && (next === "long" || next === "record")) {
      showMessage("本次只允许截图。请退出批注，在设置中允许屏幕录制后再用长截图或录屏。");
      return;
    }
    changing = true;
    commitText();
    setControls();
    try {
      if (mode === "long" && longStarted && (hasLongContent() || marks.length) && !await saveLong()) return;
      if (longStarted) {
        await releaseInk();
        if(marks.some(mark=>mark.page))resetInk();
        separate=false;loosePage=null;
      }
      discardPreview();clickView=null;lastContext=undefined;
      serial=undefined; reportedLoss=false;unmatchedSince=null;
      const incomingLive = next === "long" || next === "record";
      if(!incomingLive && running){
        clearTimeout(timer);
        trayBridge.endLive(); running=false; hasFrame=false;
        resetInk(); scroll.reset();offsetBeforeArea=0;
      }
      if (!running && incomingLive) {
        openingDisplay=true;
        try { await trayBridge.beginLive(); }
        finally { openingDisplay=false; }
        if(closed)return;
        running = true;lastFrameClock=performance.now();
        void checkScrollAccess();
        setTimeout(poll, 0);
      }
      const previousOffset = offset();
      if (incomingLive) {
        offsetBeforeArea = offset();
        scroll.reset();
        hasFrame = false;
      }
      area = null;
      longStarted = false;
      directLongInk = undefined;
      longRangeChosen = next==="long";
      regionConfirmed = false;
      pendingRegion = next === "region";

      if (next !== "record" && targets.size) {
        for (const mark of marks) {
          if (!mark.target) continue;
          if (mark.tracked && !mark.lost) normalizeTarget(mark);
          delete mark.target;
          delete mark.tracked;
          delete mark.lost;
        }
        targets.clear();
        submitTargets();
      }
      if (!incomingLive) {
        if (hasFrame) normalize(previousOffset);
        offsetBeforeArea = 0;
        scroll.reset();
      }
      wheelRemainder = {x:0, y:0};
      mode = next;
      document.body.classList.toggle("live-capture", isLive());
      if (mode === "long") showMessage("默认截全屏，也可以框出正文再开始。");
      if (mode === "region") showMessage("拖出要截取的区域，然后确认选区。");
      if (mode === "record") showMessage(windows ? "开始录屏后，单击操作，拖动画图。按住左 Alt 或空格可操作原窗口。" : "单击操作，按住数字 1–5 拖动可以画彩色框。");
      render();
    } catch (error) {
      showMessage(error.message);
    } finally {
      changing = false;
      setControls();
    }
  }

  function normalizeTarget(mark) {
    mark.start = {...mark.tracked.start, y:mark.tracked.start.y + offset()};
    mark.end = {...mark.tracked.end, y:mark.tracked.end.y + offset()};
  }

  function cycle() {
    const modes = hotkeys.pickedStill ? ["still", "region"] : ["still", "region", "long", "record"];
    void switchMode(modes[(modes.indexOf(mode) + 1) % modes.length]);
  }

  async function startRecording() {
    if (changing || recording || !hasFrame || pendingRegion) return;
    changing = true;
    preparing=true;cancelStart=false;
    setControls();
    try {
      audioPopover.hidden=true; sound.setAttribute("aria-expanded","false");
      if(mic && !await trayBridge.prepareMic()){
        showMessage("屏幕批注没有麦克风权限。请允许录入讲解，或点麦克风关闭后再录。");
        return;
      }
      if(cancelStart || closed)return;
      showMessage("正在准备录屏，计时后开始讲解。");
      if(!await enableInk() || cancelStart || closed)return;
      const rect = selectedArea();
      const inputs = {system:audio, microphone:mic, transcribe, transcriptMode};
      await trayBridge.recordStart(inputs, [rect.x / canvas.width, rect.y / canvas.height,
        rect.width / canvas.width, rect.height / canvas.height]);
      if(cancelStart || closed){
        // Closing while the native writer starts detaches the editor in
        // main immediately. Finish the pending request without rearming it.
        if(!closed)await trayBridge.recordStop([],0).catch(()=>{});
        return;
      }
      recordingSince = performance.now();lastLevel=recordingSince;
      warned=false;mediaTime=0;inkVisible=false;stopPending=false;
      scroll.reset();serial=undefined;scrollAt=-Infinity;clickView=null;
      pausedDuration = 0;
      pauseSince = null;
      recordEvents = [];
      resetInk(); session.reset();
      recording = true;

      indicator.textContent = "● 录制中 0:00";
      showMessage(mic ? "录制已开始，说话时可以查看麦克风电平。" : "麦克风已关闭，这次不会录入讲解。");
      render();
    } catch (error) {
      if(!recording)await releaseInk().catch(()=>trayBridge.cancel());
      showMessage(error.message);
    } finally {
      preparing=false;
      changing = false;
      setControls();
    }
  }

  async function stopRecording() {
    if(stopPending) return false;
    commitText(); flushInk(true);
    stopPending=true;
    try {
      // Native finalization also tears down the input tap. Never block
      // saving on an acknowledgement from the terminating input layer.
      void releaseInk().catch(error=>console.warn("释放画笔时出错",error.message));
      await trayBridge.recordStop(recordEvents,elapsedSeconds());
      showMessage("录屏已收进托盘。");
      return true;
    } catch (error) {
      trayBridge.cancel();
      showMessage(error.message);
      return false;
    } finally {
      recording = false;stopPending=false;session.reset();
      pauseSince = null;
      setControls();
    }
  }

  async function finish() {
    if (changing) return;
    commitText();
    if (mode === "still") return finishStill();
    if (mode === "region") {
      if (!area) return;
      if (!regionConfirmed) {
        regionConfirmed = true;
        pendingRegion = false;
        setControls();
        showMessage("已截取选区，可以开始批注。");
        render();
        return;
      }
      return finishStill(area);
    }
    if (mode === "record") {
      if (!recording) return startRecording();
      changing = true;
      setControls();
      const saved = await stopRecording();
      changing = false;
      setControls();
      if (saved) trayBridge.cancel();
      return;
    }
    if (!longStarted) {
      if (!longRangeChosen || pendingRegion || !hasFrame) return;
      changing=true;setControls();
      try { if(!await enableInk())return; }
      finally {changing=false;setControls();}
      longContext=lastContext;
      longSignature=signature();separate=false;loosePage=null;
      direction=0;directionUntil=0;scrollAt=-Infinity;reportedLoss=false;
      longStarted = true;
      unmatchedSince = null;
      scroll.reset();
      offsetBeforeArea = 0;
      scroll.update(frame, selectedArea(), 0, true);
      setControls();
      showMessage(windows ? "滚轮或双指滚动，按住 1–5 拖动画彩框。按住左 Alt 或空格可操作原窗口。" : "双指正常滑动，按住 1–5 拖动画彩框。");
      return;
    }
    changing = true;
    setControls();
    const saved = await saveLong();
    changing = false;
    setControls();
    if (saved) trayBridge.cancel();
  }

  function hasLongContent() { return scroll.bottom - scroll.top > selectedArea().height; }

  async function saveLong() {
    if (!scroll.parts.length) return false;
    try {
      const pages=new Set(marks.map(mark=>mark.page).filter(Boolean));
      const a=selectedArea();
      const extras=[];
      for(const page of pages) {
        const sheet=document.createElement("canvas");
        sheet.width=page.bitmap.width;sheet.height=page.bitmap.height;
        const ctx=sheet.getContext("2d");
        ctx.drawImage(page.bitmap,0,0);
        overlay(null,ctx,a.x,a.y+page.offset,page);
        extras.push(sheet.toDataURL("image/png"));
        sheet.width=0;
      }
      const combined = document.createElement("canvas");
      combined.width = selectedArea().width;
      combined.height = scroll.bottom - scroll.top;
      const context = combined.getContext("2d");
      scroll.draw(context);
      overlay(null, context, selectedArea().x, selectedArea().y + offsetBeforeArea + scroll.top);
      const result=combined.toDataURL("image/png");
      for(const extra of extras)await trayBridge.save(extra);
      await trayBridge.save(result);
      return true;
    } catch (error) { showMessage(error.message); return false; }
  }

  async function togglePause() {
    if (!recording || changing) return;
    changing = true;
    setControls();
    session.release();
    const paused = pauseSince === null;
    try {
      if(paused)flushInk(true);
      await trayBridge.recordPause(paused);
      if (paused) pauseSince = performance.now();
      else {
        pausedDuration += performance.now() - pauseSince;
        pauseSince = null;
        lastLevel = performance.now();
        flushInk();
      }
    } catch (error) { showMessage(error.message); }
    finally { changing = false;
      if(deferredStop){deferredStop=false;queueMicrotask(finish);} setControls(); }
  }

  function noteMark(mark) {
    mark.drawOffset=offset();
    if(longStarted && separate)mark.page=markedView();
    if (!recording || stopPending || pauseSince!==null) return;
    const id=crypto.randomUUID(),time=mark.beganAt ?? elapsedSeconds();
    mark.markID=id;mark.expires=elapsedSeconds()+3;
    const event={id,kind:"mark", time, shape:mark.kind,label:mark.value ?? ""};
    recordEvents.push(event);
    // Anchor Vision to the still frame before allowing the page to move.
    if(!windows && (mark.kind==="box"||mark.kind==="ellipse"))follow(mark);
    try{session.capture(mark,event)}catch{showMessage("已记录时间，未能生成这张标记图。")}
    finally{session.release()}
  }

  function forget(mark){
    if(!mark.markID)return;
    recordEvents=recordEvents.filter(e=>e.id!==mark.markID);
    session.remove(mark.markID);
  }
  function follow(mark){
    if(targets.size>=12)return;
    const x=Math.min(mark.start.x,mark.end.x)/canvas.width;
    const y=(Math.min(mark.start.y,mark.end.y)-offset())/canvas.height;
    const w=Math.abs(mark.end.x-mark.start.x)/canvas.width;
    const h=Math.abs(mark.end.y-mark.start.y)/canvas.height;
    if(w<.015 || h<.015 || x<0 || y<0 || x+w>1.001 || y+h>1.001)return;
    mark.target=mark.markID;
    targets.set(mark.target,{id:mark.target,x,y,w,h});
    submitTargets();
  }

  function onBox(mark) {
    if (pendingRegion) {
      const x = Math.floor(Math.min(mark.start.x, mark.end.x));
      const y = Math.floor(Math.min(mark.start.y, mark.end.y) - offset());
      const width = Math.floor(Math.abs(mark.end.x - mark.start.x));
      const height = Math.floor(Math.abs(mark.end.y - mark.start.y));
      if (width < (mode === "region" ? 4 : canvas.width * .05) || height < (mode === "region" ? 4 : canvas.height * .05)) {
        showMessage("请框选稍大一点的范围。");
        return true;
      }
      area = {x, y, width, height};
      offsetBeforeArea = offset();
      scroll.reset();
      longRangeChosen = true;
      pendingRegion = false;
      setControls();
      render();
      return true;
    }
    return false;
  }

  for (const button of modeButtons) {
    button.hidden = !windows && !trayBridge.isMac && ["long", "record"].includes(button.dataset.mode);
    button.onclick = () => void switchMode(button.dataset.mode);
  }
  save.onclick = recordToggle.onclick = () => void finish();
  back.onclick = () => void switchMode("still");
  pauseButton.onclick = () => void togglePause();
  fullButton.onclick = () => { area = null; pendingRegion = false; longRangeChosen = true; setControls(); render(); };
  regionButton.onclick = () => {
    pendingRegion = !pendingRegion;
    setControls();
    if (pendingRegion) showMessage("拖动框出要保存的区域。");
  };

  for (const [id, update] of [
    ["session-system", value => { audio = value; }],
    ["session-mic", value => { mic = value; }],
    ["session-transcribe", value => { transcribe = value; }]
  ]) byId(id).onchange = event => { update(event.target.checked); setControls(); };
  if (windows) {
    audioPopover.querySelector("p").textContent = "录完后用本机 Whisper 转写中文讲解，只识别麦克风输入。系统声音仅保留在视频里。";
  }
  micButton.onclick = () => { mic = !mic; if (mic && !windows) transcribe = true; setControls(); };
  sound.onclick = () => {
    audioPopover.hidden = !audioPopover.hidden;
    sound.setAttribute("aria-expanded", String(!audioPopover.hidden));
    if (!audioPopover.hidden) placeNearToolbar(audioPopover);
  };
  dockHandle.onpointerdown = event => {
    if(event.button!==0 || event.isPrimary===false)return;
    dockHandle.setPointerCapture(event.pointerId);
    startBarDrag(event.clientX,event.clientY,event.pointerId);
  };
  dockHandle.onpointermove = event => moveBar(event.clientX,event.clientY,event.pointerId);
  dockHandle.onpointerup = event => moveBar(event.clientX,event.clientY,event.pointerId,true);
  dockHandle.onpointercancel = dockHandle.onlostpointercapture = event => {
    if(barDrag?.id===event.pointerId)barDrag=null;
  };
  addEventListener("resize", () => {
    dock(edge);if(recording)session.resize();
  });
  trayBridge.editorGeometry(values => { safe = values; dock(edge); });
  dock(edge);
  async function checkScrollAccess() {
    try {
      canForwardScroll = await trayBridge.hasScrollAccess();
      if (!windows && routing() && !activeInk && canForwardScroll) await enableInk();
      if (isLive()) setControls();
    } catch (error) { if (isLive()) showMessage(error.message); }
  }

  addEventListener("focus", () => { if (isLive()) void checkScrollAccess(); });
  scrollPermission.onclick = async () => {
    try {
      if(routing()){
        if(await enableInk()){setControls();return;}
        showMessage("请先保存本段，再从设置检查辅助功能权限。");
        return;
      }
      if(!await trayBridge.hasScrollAccess() || directLongInk===false){
        await trayBridge.openScrollPermission();return;
      }
      directLongInk=undefined;
      await checkScrollAccess();
    } catch(error){showMessage(error.message);}
  };
  let deferredStop=false;
  trayBridge.recordCommand(key=>{
    if(preparing && key==="stop"){cancelStart=true;trayBridge.cancel();return}
    if(!recording||stopPending)return;
    if(changing){
      if(key==="stop")deferredStop=true;
      return;
    }
    if(key==="stop")void finish();
    if(key==="pause")void togglePause();
  });
  trayBridge.finalizing(()=>{
    indicator.textContent="正在保存…";running=false;clearTimeout(timer);
    invalidateOverlay();discardPreview();
  });
  byId("editor-settings-button").onclick = () => trayBridge.openSettings();

  let lastInputNotice=-Infinity;
  function inputNotice(){
    if(performance.now()-lastInputNotice<4000)return;
    lastInputNotice=performance.now();
    showMessage("这个窗口没有接收操作，按住空格可以直接操作它。");
  }
  async function forwardTap(x,y){
    if(!windows || !recording || stopPending || passThrough || pauseSince!==null)return;
    const point={x:x/innerWidth,y:y/innerHeight};
    feedback(4,point.x,point.y);
    try {
      if(await trayBridge.forwardClick(point)!=="forwarded")inputNotice();
    } catch { inputNotice(); }
  }
  async function forwardScroll(y, x, point) {
    try {
      const result = await trayBridge.scroll(y, x, point);
      if (result === "forwarded") {
        if (canForwardScroll !== true) {
          canForwardScroll = true;
          setControls();
        }
      } else if (windows) inputNotice();
      else if (result === "needs-access") {
        canForwardScroll = false;
        setControls();
        showMessage("允许直接滚动后可照常滑动。也可以按住空格临时操作原页面。");
      }
    } catch (error) { showMessage(error.message); }
  }
  trayBridge.editorSettings(settings => {
    if(!routing()){
      audio=settings.audio;
      mic = settings.microphone ?? false;
      transcribe = settings.transcribe ?? true;
      transcriptMode = settings.transcriptMode ?? "full";
    }
    hotkeys = settings;
    switchKey = settings.switchKey ?? switchKey;
    dock(settings.toolbarEdge ?? edge);
    setControls();
  });
  canvas.addEventListener("wheel", async event => {
    if (!isLive() || (routing() && !windows) || passThrough || pendingRegion || stopPending) return;
    event.preventDefault();
    event.stopPropagation();
    if (windows && (event.buttons || changing || drawing())) return;
    const multiplier = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1;
    // Chromium's pixel distance for a physical wheel notch can differ from
    // the 120 units expected by Win32. Preserve discrete ticks when available.
    const wheelUnits=(delta,ticks)=> windows && delta && Number.isFinite(ticks) &&
      ticks && ticks%120===0 && Math.abs(ticks)<=Math.abs(delta*multiplier)*3
      ? Math.sign(delta)*Math.abs(ticks) : delta*multiplier;
    wheelRemainder.y += wheelUnits(event.deltaY,event.wheelDeltaY);
    wheelRemainder.x += wheelUnits(event.deltaX,event.wheelDeltaX);
    const y = Math.trunc(wheelRemainder.y), x = Math.trunc(wheelRemainder.x);
    wheelRemainder.y -= y;
    wheelRemainder.x -= x;
    if (!y && !x) return;
    if (windows) feedback(5,0,0,y);
    else noteScroll(y);
    await forwardScroll(y, x, {x:event.clientX / innerWidth, y:event.clientY / innerHeight});
  }, {passive:false});
  addEventListener("keydown", event => {
    if (event.isComposing || (event.target.matches("input, textarea") && event.code === "Space")) return;
    keyHeld.add(event.code);
    const codes = switchKey.split("+");
    const rightChord = codes.includes("AltRight") && codes.includes(windows ? "ControlRight" : "MetaRight");
    const complete = rightChord ? codes.includes(event.code) && codes.every(code => keyHeld.has(code)) :
      codes.at(-1) === event.code && event.ctrlKey === codes.includes("Control") &&
      event.altKey === codes.includes("Alt") && event.shiftKey === codes.includes("Shift") &&
      event.metaKey === codes.includes("Meta");
    if ((trayBridge.isMac || (windows && !event.target.matches("input, textarea"))) && complete) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!chordPressed && !event.repeat) cycle();
      chordPressed = true;
    } else if (isLive() && (!routing() || windows) && !pendingRegion && !event.target.matches("input, textarea") && ["ArrowDown","ArrowUp"].includes(event.code)) {
      event.preventDefault();
      if (windows && (changing || drawing())) return;
      const delta = event.code === "ArrowDown" ? 42 : -42;
      if(windows)feedback(5,0,0,delta);
      else noteScroll(delta);
      const rect = selectedArea();
      void forwardScroll(delta, 0, {x:(rect.x+rect.width/2)/canvas.width, y:(rect.y+rect.height/2)/canvas.height});
    } else if (isLive() && (!routing() || windows) && !pendingRegion &&
        (event.code === "Space" || (windows && (recording || longStarted) && event.code === "AltLeft" &&
          !event.ctrlKey && !event.shiftKey && !event.metaKey && !event.target.matches("input, textarea")))) {
      event.preventDefault();
      if (windows && (changing || drawing())) return;
      if (!passThrough) {
        passThrough = event.code;
        noteScroll(0);
        trayBridge.passThrough(true,event.code);
        showMessage(event.code==="AltLeft" ? "松开左 Alt 继续批注" : "松开空格继续批注");
      }
    } else if (mode === "record" && !event.isComposing && !event.repeat) {
      const binding = [
        event.ctrlKey && "Control", event.altKey && "Alt", event.shiftKey && "Shift", event.metaKey && "Meta", event.code
      ].filter(Boolean).join("+");
      let action;
      if (!recording && binding === hotkeys.recordStart) action = startRecording;
      if (recording && binding === hotkeys.recordStop) action = finish;
      if (recording && binding === hotkeys.recordPause) action = togglePause;
      if (action) { event.preventDefault(); event.stopImmediatePropagation(); void action(); }
    }
  }, true);
  addEventListener("keyup", event => {
    keyHeld.delete(event.code);
    if (switchKey.includes(event.code) || event.key === "Alt" || event.key === "Meta" ||
        event.key === "Control" || event.key === "Shift") chordPressed = false;
    if (event.code === passThrough) {
      scrollAt = performance.now();
      directionUntil = 0;
      passThrough = false;
      trayBridge.passThrough(false);
    }
  });
  trayBridge.inputRestored(() => { passThrough = false; });
  addEventListener("blur", () => {
    keyHeld.clear();
    chordPressed = false;

  });
  window.addEventListener("pagehide", () => {
    session.release();closed = true;invalidateOverlay();discardPreview();
    clearTimeout(timer);
  });
  setControls();

  return {
    finish, offset, onBox, useFrame, noteMark, placeNearToolbar, forwardTap, region: () => area,
    forceBox: () => pendingRegion,
    session,forget,recording:()=>recording,
    armTool:()=>session.hold(true),
    active: isLive,
    longDrawing: () => routing() && activeInk, feedback, inkChanged,inputLayoutChanged,
    markTime: () => recording && pauseSince===null ? elapsedSeconds() : undefined,
    visibleMark: mark=>longStarted && separate ? !!loosePage && mark.page===loosePage : !mark.page,
    fixedShift: (mark,exported=false) => {
      if(mark.page)return 0;
      const bounds=scroll.movingRect;
      if(!bounds || mark.target || !isLive())return 0;
      const a=selectedArea(),original=mark.drawOffset||0;
      const x=(mark.start.x+(mark.end?.x??mark.start.x))/2-a.x;
      const y=(mark.start.y+(mark.end?.y??mark.start.y))/2-a.y-original;
      const side=x<bounds.x || x>=bounds.x+bounds.width;
      const bottom=!side && y>=bounds.y+bounds.height;
      if(side || y<bounds.y || bottom) {
        return (exported ? (bottom?scroll.bottom-a.height:0) : offset())-original;
      }
      return 0;
    },
    ready: () => !passThrough && (pendingRegion || mode === "still" || (mode === "region" && regionConfirmed) ||
      (mode === "long" && longStarted && hasFrame) || (mode === "record" && hasFrame)),
    acceptingArea: () => pendingRegion,

    sourceFrame: readFrame,
    withinArea: point => pendingRegion || !area ||
      (point.x >= area.x && point.x <= area.x+area.width &&
       point.y-offset() >= area.y && point.y-offset() <= area.y+area.height),
    isRecordingMode: () => mode === "record",
    busy: () => changing || recording && pauseSince!==null,
    cancel: async () => {
      if (windows && openingDisplay) {
        closed=true;
        trayBridge.cancel();
        return;
      }
      if(preparing){
        if(!cancelStart){cancelStart=true;trayBridge.cancel()}
        return;
      }
      if (changing) return;
      if(recording)return finish();
      trayBridge.cancel();
    },
    syncTargets: () => {
      for (const mark of marks) if (mark.target && !targets.has(mark.target)) {
        const {start, end} = mark.tracked ?? mark;
        targets.set(mark.target, {id:mark.target, x:Math.min(start.x,end.x)/canvas.width,
          y:(Math.min(start.y,end.y)-(mark.tracked ? 0 : offset()))/canvas.height,
          w:Math.abs(end.x-start.x)/canvas.width, h:Math.abs(end.y-start.y)/canvas.height});
      }
      for (const id of targets.keys()) if (!marks.some(mark => mark.target === id)) targets.delete(id);
      if (running) submitTargets();
    }
  };
}
