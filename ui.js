const $ = id => document.getElementById(id);
const kind = new URLSearchParams(location.search).get("kind");
if (kind === "tray") startTray();
else if (kind === "help") {
  if (window.tray.isWindows) $("tray-drag-help").textContent = "可单拖、拖整批或复制图片后粘贴。";
  $("tray-help").hidden = false;
}
else if (kind === "settings") startSettings();
else startEditor();

function startTray() {
  const root = $("tray"), stack = $("stack"), preview = $("preview");
  const help = $("help"), windows = window.tray.isWindows;
  let helpTimer;
  let items = [];
  let selected = null;
  let pendingImage = 0;
  root.hidden = false;
  function hideHelp() {
    clearTimeout(helpTimer);
    window.tray.help(false);
  }
  help.onpointerenter = () => { helpTimer = setTimeout(() => window.tray.help(true), 380); };
  help.onpointerleave = help.onblur = hideHelp;
  help.onclick = () => {
    clearTimeout(helpTimer);
    window.tray.help(true);
  };
  $("pin").onclick = () => window.tray.pin();
  $("settings-button").onclick = () => window.tray.openSettings();
  $("capture-again").onclick = $("empty").onclick = () => { hideHelp(); window.tray.capture(); };
  $("tray-warning").onclick = () => window.tray.openScreenSettings();
  $("dismiss").onclick = () => void closePreview();
  $("previous").onclick = () => browse(-1);
  $("forward").onclick = () => browse(1);
  window.tray.closePreview(() => void closePreview(true));

  const panel = $("transcript-panel"), segments = $("transcript-segments"), player = $("full-video");
  const frameView = $("review-frame"), drag = $("review-drag"), format = $("review-format");
  let review, loadId = 0, stateTimer;
  function showSaved(text, transient = true) {
    const holder = $("review-save-state");
    clearTimeout(stateTimer);
    holder.textContent = text;
    holder.hidden = !text;
    if (text && transient) stateTimer = setTimeout(() => {holder.hidden = true;}, 2200);
  }
  // Track motion even if the pointer leaves the thumbnail. A plain click
  // must still open the preview. Only one native drag can start per gesture.
  function windowsFileDrag(node, start) {
    node.draggable=false;
    node.classList.add("file-source");
    let down, suppressClick=false;
    node.onpointerdown = e => {
      if(e.button!==0 || !e.isPrimary || node.disabled)return;
      suppressClick=false;
      node.setPointerCapture(e.pointerId);
      down={id:e.pointerId,x:e.clientX,y:e.clientY};
    };
    node.onpointermove = e => {
      if(!down || down.id!==e.pointerId || !(e.buttons&1))return;
      if(Math.hypot(e.clientX-down.x,e.clientY-down.y)<5)return;
      down=null;
      suppressClick=true;
      if(node.hasPointerCapture(e.pointerId))node.releasePointerCapture(e.pointerId);
      e.preventDefault();
      start();
    };
    node.onlostpointercapture=node.onpointerup=node.onpointercancel=()=>{down=null;};
    node.addEventListener("click",e=>{
      if(suppressClick && e.detail>0){e.preventDefault();e.stopImmediatePropagation();}
      suppressClick=false;
    },true);
  }
  if (windows) {
    let noticeTimer;
    const notice = message => {
      if (!preview.hidden) return showSaved(message);
      const holder = $("win-tray-notice");
      holder.textContent = message;
      holder.hidden = false;
      clearTimeout(noticeTimer);
      noticeTimer = setTimeout(() => { holder.hidden = true; }, 2700);
    };
    window.tray.windowsDragNotice(notice);
    $("win-copy-last").onclick = async () => {
      const latest = items.at(-1);
      if (!latest || latest.video) return;
      try {
        if (await window.tray.copyImage(latest.name)) notice("已复制，到对话框按 Ctrl + V 粘贴");
        else notice("请右键缩略图，选择「定位文件」。");
      } catch { notice("复制失败，请右键缩略图定位文件。"); }
    };
    windowsFileDrag($("win-drag-all"),()=>window.tray.windowsDrag(null,"batch"));
    $("win-drag-all").onclick = () => notice("按住「拖整批」拖出全部素材和说明。");
    $("win-reveal").onclick = async () => {
      const name = selected;
      try {
        if (!name || !await window.tray.windowsReveal(name)) throw Error();
        if (selected===name) await closePreview();
      } catch { notice("文件无法定位，请检查保存目录。"); }
    };
    $("full-image").title = "拖出图片，或点下方「复制图片」";
    for(const source of [$("full-image"),$("win-drag-video")]){
      windowsFileDrag(source,()=>{if(selected)window.tray.windowsDrag(selected,"item");});
    }
    $("win-drag-video").onclick = () => notice("按住按钮拖出视频，或点「定位文件」。");
  }
  const hasFrame = url => typeof url === "string" && /^data:image\/(?:jpeg|png|webp);base64,/.test(url);
  const isMarker = row => !row.unmatched && row.label !== "补充说明";
  function stamp(seconds) {
    const total = Math.floor(Math.max(0, Number(seconds) || 0));
    const pad = n => String(n).padStart(2,"0");
    return (total >= 3600 ? Math.floor(total/3600) + ":" : "") + pad(Math.floor(total/60)%60) + ":" + pad(total%60);
  }
  function setStatus(message = "", error = false) {
    $("transcript-status").textContent = message;
    $("transcript-status").parentElement.classList.toggle("has-error", error);
  }
  function enableActions() {
    const ready = review && !review.pending;
    const hasRows = !!review?.rows.length;
    $("transcript-copy").disabled = !ready || !hasRows;
    $("transcript-add").disabled = !ready;
    $("review-undo").hidden = !review?.undo;
    for (const option of format.querySelectorAll("input")) {
      option.disabled = !ready || (!hasRows && option.value === "notes");
    }
    // Deleting the last note must not silently attach the complete recording.
    drag.disabled = !ready || review.saved !== review.revision || (!hasRows && !format.querySelector("[value=all]").checked);
  }
  format.onchange = enableActions;

  // Queue a single write at a time. A late save never replaces edits made while
  // the previous version was on its way to disk, nor updates another preview.
  function saveNotes(state) {
    clearTimeout(state.timer);
    if (state.writing) return state.writing;
    if (state.revision === state.saved) return Promise.resolve(true);
    state.writing = (async () => {
      try {
        while (state.saved < state.revision) {
          const revision = state.revision;
          // Keep the original per-load image IDs through merges, deletion and undo.
          const rows = state.rows.map(row => ({...row, images:row.images.map(({id}) => ({id}))}));
          await window.tray.saveRecordingNotes(state.name, rows);
          state.saved = revision;
        }
        if (review === state) {
          $("transcript-save").hidden = true;
          setStatus();
          showSaved("已自动保存");
        }
        return true;
      } catch {
        if (review === state) {
          $("transcript-save").hidden = false;
          showSaved("");
          setStatus("未能保存，编辑内容还在。", true);
        }
        return false;
      } finally {
        state.writing = null;
        if (review === state) enableActions();
      }
    })();
    return state.writing;
  }
  function changed(structural = false) {
    const state = review;
    if (!structural) state.undo = null;
    state.revision++;
    clearTimeout(state.timer);
    $("transcript-save").hidden = true;
    setStatus();
    showSaved("正在保存…",false);
    enableActions();
    state.timer = setTimeout(() => void saveNotes(state), structural ? 0 : 400);
  }
  $("transcript-save").onclick = () => void saveNotes(review);
  // The macOS drag monitor must attach at mouse-down, never after a pending
  // save finishes. The button stays disabled until the images and text agree.
  function deliver() {
    if (!drag.disabled && review) window.tray.dragRecording(review.name, format.querySelector("[value=all]").checked);
  }
  drag.onpointerdown = e => { if (window.tray.isMac && e.button === 0) deliver(); };
  drag.ondragstart = e => {
    e.preventDefault();
    if (!window.tray.isMac) deliver();
  };
  if(windows)windowsFileDrag(drag,deliver);
  drag.onclick = () => showSaved("按住「拖给 AI」，拖到对话框后松开。");

  function zoomFrame(large) {
    const img = $("review-image");
    frameView.classList.toggle("original-size", large);
    $("review-zoom").textContent = large ? "适应窗口" : "查看原图";
    img.parentElement.scrollTop = img.parentElement.scrollLeft = 0;
  }
  $("review-zoom").onclick = $("review-image").onclick = () => zoomFrame(!frameView.classList.contains("original-size"));
  $("review-frame-close").onclick = () => frameView.close();
  frameView.onclose = () => { if (!frameView.open) $("review-image").removeAttribute("src"); };
  function showFrame(label, image) {
    player.pause();
    $("review-frame-title").textContent = label + " · " + stamp(image.time);
    $("review-image").src = hasFrame(image.full) ? image.full : image.thumb;
    zoomFrame(false);
    frameView.showModal();
  }

  function changeRows(index, count, replacement) {
    // Keep immutable references to the image data, not extra copies of it.
    review.undo = review.rows.map(row => ({...row}));
    review.rows.splice(index, count, ...(replacement ? [replacement] : []));
    renderNotes();
    changed(true);
    const target = segments.children[replacement ? index : Math.max(0, index-1)];
    target?.scrollIntoView({block:"nearest"});
    return target;
  }
  $("review-undo").onclick = () => {
    if (!review?.undo) return;
    review.rows = review.undo;
    review.undo = null;
    renderNotes();
    changed(true);
  };
  function mergeWithPrevious(index) {
    const before = review.rows[index-1], current = review.rows[index];
    changeRows(index-1, 2, {
      ...before, start:Math.min(before.start, current.start), end:Math.max(before.end, current.end),
      images:[...(before.images || []), ...(current.images || [])],
      text:[before.text,current.text].filter(Boolean).join("\n")
    });
  }

  function action(label, className, onClick) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.textContent = label;
    button.onclick = onClick;
    return button;
  }
  function appendRow(row, index, label) {
    const item = document.createElement("article");
    item.className = "transcript-segment";
    item.setAttribute("aria-label", label);
    const head = document.createElement("header");
    const photos = document.createElement("div");
    photos.className = "segment-photos";
    for (const image of row.images || []) {
      if (!hasFrame(image.thumb) && !hasFrame(image.full)) continue;
      const frame = action("", "segment-frame", () => showFrame(label, image));
      frame.title = "查看完整标记画面 · " + stamp(image.time);
      if (windows) {
        frame.title += " · 拖出这张标记图";
        windowsFileDrag(frame,()=>{
          if (!review || review.pending || review.saved !== review.revision) {
            showSaved("正在整理标记，请稍后再拖。");
            return;
          }
          // Before the first save, use the original order on disk. A merge,
          // deletion or save can change the position of every following JPG.
          const id = review.saved ? review.rows.flatMap(r=>r.images).indexOf(image) : image.id;
          if (id>=0) window.tray.windowsDrag(review.name,"frame",id);
        });
      }
      const thumbnail = document.createElement("img");
      thumbnail.alt = label + " · " + stamp(image.time) + " 的截图";
      thumbnail.draggable = false;
      thumbnail.loading = "lazy";
      thumbnail.src = hasFrame(image.thumb) ? image.thumb : image.full;
      frame.append(thumbnail);
      photos.append(frame);
    }
    if (photos.children.length === 1) head.append(photos);

    const meta = document.createElement("div");
    meta.className = "segment-meta";
    const title = document.createElement("strong");
    title.textContent = label;
    const seek = action("", "segment-time", () => { player.currentTime = row.start; });
    const setTime = () => {
      const range = stamp(row.start) + (stamp(row.end) !== stamp(row.start) ? " – " + stamp(row.end) : "");
      seek.textContent = range;
      seek.title = "跳到 " + stamp(row.start);
      seek.setAttribute("aria-label", label + "，跳到 " + stamp(row.start));
    };
    setTime();
    meta.append(title, seek);
    head.append(meta);

    const input = document.createElement("textarea");
    input.rows = 1;
    input.setAttribute("aria-label", label + " 的讲解");
    input.value = row.text || "";
    input.placeholder = review.pending ? "正在转写…" : "点击补充讲解…";
    input.readOnly = review.pending;
    input.oninput = () => { row.text = input.value; changed(); };
    const details = document.createElement("div");
    details.className = "segment-options";
    details.hidden = true;
    const more = action("•••", "segment-more", () => {
      const open = details.hidden;
      for (const other of segments.querySelectorAll(".segment-options")) other.hidden = true;
      for (const button of segments.querySelectorAll(".segment-more")) button.setAttribute("aria-expanded", "false");
      details.hidden = !open;
      more.setAttribute("aria-expanded", String(open));
      if (open) details.scrollIntoView({block:"nearest"});
    });
    more.title = "调整时间、合并或删除";
    more.setAttribute("aria-expanded", "false");
    more.setAttribute("aria-label", label + " 的更多操作");
    more.hidden = review.pending;
    head.append(more);

    const makeTime = (field, caption) => {
      const control = document.createElement("input");
      control.type = "number";
      control.min = "0";
      control.step = "0.01";
      control.value = Number(row[field]).toFixed(2);
      control.setAttribute("aria-label", caption);
      control.onchange = () => {
        const value = control.valueAsNumber;
        if (!Number.isFinite(value)) { control.value = row[field].toFixed(2); return; }
        row[field] = Math.max(0, Math.min(value, player.duration || 86400));
        row.end = Math.max(row.start, row.end);
        from.value = row.start.toFixed(2);
        to.value = row.end.toFixed(2);
        setTime();
        activeSegment();
        changed();
      };
      return control;
    };
    const from = makeTime("start","开始秒数"), to = makeTime("end","结束秒数");
    const time = document.createElement("div");
    time.append("时间",from,"–",to,"秒");
    details.append(time);
    if (index > 0 && isMarker(row) && isMarker(review.rows[index-1])) {
      details.append(action("与上一条合并", "segment-merge", () => mergeWithPrevious(index)));
    }
    details.append(action("删除这条", "segment-delete", () => changeRows(index,1)));
    item.append(head);
    if (photos.children.length > 1) item.append(photos);
    item.append(input,details);
    segments.append(item);
  }

  function activeSegment() {
    if (!review) return;
    const now = player.currentTime;
    const index = review.rows.findIndex(row => row.start <= now && now < row.end);
    const old = segments.querySelector("[aria-current]");
    const next = segments.children[index];
    if (old === next) return;
    old?.removeAttribute("aria-current");
    next?.setAttribute("aria-current","true");
    if (!player.paused && !segments.matches(":hover,:focus-within")) next?.scrollIntoView({block:"nearest"});
  }
  player.ontimeupdate = activeSegment;

  function renderNotes() {
    let marker = 0;
    const top = segments.scrollTop;
    segments.replaceChildren();
    review.rows.forEach((row,index) => {
      if (isMarker(row)) row.label = "标记 " + (++marker);
      appendRow(row,index,row.label || "口述说明");
    });
    if (!review.rows.length) {
      const empty = document.createElement("p");
      empty.className = "review-empty";
      empty.textContent = review.pending ? "正在整理讲解…" : "录屏里没有标记。点击上方的 ＋ 可在当前时间补充说明。";
      segments.append(empty);
    }
    activeSegment();
    segments.scrollTop = top;
    enableActions();
  }

  async function loadNotes(name, request) {
    const attempt = ++loadId;
    try {
      const value = await window.tray.recordingNotes(name);
      if (request !== pendingImage || attempt !== loadId) return;
      if (!Array.isArray(value?.rows)) throw new Error();
      let id = 0;
      // Assign image IDs in source order before sorting a legacy preface to the top.
      const rows = value.rows.map(row => ({...row,
        images:Array.isArray(row.images) ? row.images.map(image => ({...image,id:id++})) : []
      })).sort((a,b) => a.start-b.start);
      review = {name, rows, pending:!!value.pending, revision:0, saved:0};
      setStatus(value.message || (review.pending ? "正在转写讲解，完成后可以编辑。" : ""));
      renderNotes();
    } catch {
      if (request === pendingImage && attempt === loadId) setStatus("无法读取讲解，请重新打开录屏。",true);
    }
  }
  window.tray.notesUpdated(name => {
    if (name === selected && (!review || review.pending)) void loadNotes(name, pendingImage);
  });
  $("transcript-add").onclick = () => {
    const time = player.currentTime;
    const index = review.rows.findIndex(row => row.start > time);
    const item = changeRows(index < 0 ? review.rows.length : index, 0,
      {start:time, end:time, text:"", label:"补充说明", images:[]});
    item?.querySelector("textarea").focus();
  };
  $("transcript-copy").onclick = async () => {
    const state = review;
    try {
      await window.tray.copyRecordingNotes(state.name, state.rows.map(({images,...text}) => text));
      if (state === review) showSaved("已复制全部讲解文字");
    } catch {
      if (state === review) setStatus("复制失败，请重试。",true);
    }
  };
  function clearNotes() {
    if (frameView.open) frameView.close();
    review = null;
    panel.hidden = true;
    preview.classList.remove("has-transcript");
    segments.replaceChildren();
    $("transcript-save").hidden = true;
    setStatus();
    showSaved("");
    format.querySelector("[value=notes]").checked = true;
  }

  const imageView = $("image-viewport"), fullImage = $("full-image");
  let zoom = 1, fit = 1;
  function scaleImage(next, point) {
    if (!fullImage.naturalWidth) return;
    const box = imageView.getBoundingClientRect();
    const x = point ? point.clientX - box.left : box.width / 2;
    const y = point ? point.clientY - box.top : box.height / 2;
    const before = fullImage.getBoundingClientRect();
    const imageX = (box.left + x - before.left) / Math.max(1,before.width);
    const imageY = (box.top + y - before.top) / Math.max(1,before.height);
    zoom = Math.min(Math.max(next,Math.min(fit,0.12)),Math.max(fit, 4));
    fullImage.style.width = Math.round(fullImage.naturalWidth * zoom) + "px";
    fullImage.style.height = Math.round(fullImage.naturalHeight * zoom) + "px";
    const after = fullImage.getBoundingClientRect();
    imageView.scrollLeft += after.left + imageX * after.width - box.left - x;
    imageView.scrollTop += after.top + imageY * after.height - box.top - y;
  }
  function fitImage() {
    if (!fullImage.naturalWidth || !imageView.clientWidth || !imageView.clientHeight) return;
    const tall = fullImage.naturalHeight > fullImage.naturalWidth;
    fit = Math.min(1,imageView.clientWidth / fullImage.naturalWidth,
      tall ? 1 : imageView.clientHeight / fullImage.naturalHeight);
    scaleImage(fit);
    imageView.scrollTop = imageView.scrollLeft = 0;
  }
  fullImage.onload = fitImage;
  $("zoom-in").onclick = () => scaleImage(zoom * 1.25);
  $("zoom-out").onclick = () => scaleImage(zoom / 1.25);
  $("zoom-reset").onclick = fitImage;
  imageView.addEventListener("wheel", event => {
    if (!event.ctrlKey || !fullImage.naturalWidth) return;
    event.preventDefault();
    scaleImage(zoom * Math.exp(-event.deltaY * .012),event);
  }, {passive:false});
  addEventListener("resize", () => { if (!preview.hidden && !imageView.hidden && zoom === fit) fitImage(); });

  async function copyPreviewImage() {
    if (!selected || imageView.hidden) return;
    const name = selected;
    try {
      if (await window.tray.copyImage(name) && selected === name) {
        $("copy-image").textContent = "已复制";
        if (windows) showSaved("到对话框按 Ctrl + V 粘贴");
      }
    } catch (error) {
      if (selected === name) $("copy-image").textContent = "复制失败";
      console.error(error.message);
    }
  }
  $("copy-image").onclick = copyPreviewImage;

  async function closePreview(forced = false) {
    if (review && review.saved !== review.revision) {
      const state = review, saved = saveNotes(state);
      if (!forced && (!await saved || state !== review || state.saved !== state.revision)) return;
    }
    pendingImage++;
    selected = null;
    clearNotes();
    $("full-image").removeAttribute("src");
    $("full-video").removeAttribute("src");
    $("full-video").load();
    preview.hidden = true;
    root.classList.remove("is-preview");
    window.tray.preview(false);
  }

  async function openPreview(name) {
    if (review && review.saved !== review.revision) {
      const state = review;
      if (!await saveNotes(state) || state !== review || state.saved !== state.revision) return;
    }
    const index = items.findIndex(item => item.name === name);
    if (index === -1) return;
    selected = name;
    const request = ++pendingImage;
    preview.hidden = false;
    root.classList.add("is-preview");
    clearNotes();
    $("full-image").removeAttribute("src");
    $("full-video").removeAttribute("src");
    $("full-video").load();
    const video = items[index].video;
    $("full-video").hidden = !video;
    imageView.hidden = video;
    if (windows) {
      $("win-drag-video").hidden = !video;
      $("win-reveal").hidden = false;
    }
    $("image-zoom").hidden = video;
    $("copy-image").textContent = "复制图片";
    $("full-image").alt = `批注图片 ${index + 1}`;
    $("page").textContent = `${index + 1} / ${items.length}`;
    $("previous").disabled = index === 0;
    $("forward").disabled = index === items.length - 1;
    window.tray.preview(true);
    if (video) {
      panel.hidden = false;
      preview.classList.add("has-transcript");
      enableActions();
      setStatus("正在读取标记…");
      $("full-video").src = `annotation-media://saved/${encodeURIComponent(name)}`;
      void loadNotes(name, request);
      return;
    }
    try {
      const image = await window.tray.fullImage(name);
      if (request === pendingImage && image) $("full-image").src = image;
    } catch {
      if (request === pendingImage) $("full-image").alt = "无法打开这张图片";
    }
  }

  function browse(offset) {
    const index = items.findIndex(item => item.name === selected);
    const item = items[index + offset];
    if (item) void openPreview(item.name);
  }

  addEventListener("keydown", event => {
    if (frameView.open || event.isComposing) return;
    if (review && event.key === "Escape") {
      const expanded = segments.querySelector(".segment-more[aria-expanded=true]");
      if (expanded) { expanded.click(); expanded.focus(); }
      else void closePreview();
      return;
    }
    if(event.isComposing || event.target.matches("textarea,input,select,video"))return;
    if (event.key === "Escape") {
      if (selected) closePreview();
      else window.tray.close();
    } else if (selected && !imageView.hidden && (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "c") {
      event.preventDefault();
      void copyPreviewImage();
    } else if (selected && ["ArrowLeft", "ArrowRight"].includes(event.key)) {
      event.preventDefault();
      browse(event.key === "ArrowLeft" ? -1 : 1);
    }
  });
  root.oncontextmenu = event => {
    if (event.target.closest("#transcript-panel,#review-frame")) return;
    event.preventDefault();
    window.tray.context(event.target.closest(".thumbnail")?.dataset.name || selected);
  };
  window.tray.state(({items:next, message, pinned, needsScreenPermission, shortcut, updateVersion}) => {
    $("update-badge").hidden=!updateVersion;
    const settingsHint=updateVersion ? "有新版本 v"+updateVersion+"，打开设置查看" : "设置";
    $("settings-button").title=settingsHint;
    $("settings-button").setAttribute("aria-label",settingsHint);
    const oldIndex = items.findIndex(item => item.name === selected);
    const changed = next.length !== items.length || next.some((item, index) => item.name !== items[index].name || item.pending!==items[index].pending);
    items = next;
    if (changed) {
      const visible = items.slice(-2);
      stack.replaceChildren(...visible.map((item, index) => {
        const thumb = document.createElement("button");
        thumb.type = "button";
        thumb.className = "thumbnail";
        thumb.draggable = true;
        thumb.dataset.name = item.name;
        thumb.setAttribute("aria-label", `查看${item.video ? "录屏" : "批注图片"} ${items.length - visible.length + index + 1}`);
        const image = document.createElement("img");
        image.alt = "";
        image.draggable = false;
        if (item.thumbnail) { image.src = item.thumbnail; thumb.append(image); }
        if (item.video) {
          thumb.classList.add("is-video");
          const play = document.createElement("span");
          play.textContent = item.pending?"转写中…":"▶ 录屏";
          if(item.pending)play.classList.add("pending");
          play.setAttribute("aria-hidden", "true");
          thumb.append(play);
        } else if (!item.thumbnail) thumb.textContent = "截图";
        thumb.onpointerdown = event => {
          if (window.tray.isMac && event.button === 0 && !items.some(i=>i.pending)) window.tray.drag();
        };
        if (windows) thumb.title = item.video ? "拖出这一段视频，点击查看标记和说明" : "拖出这一张截图，右键可复制或定位文件";
        if(windows)windowsFileDrag(thumb,()=>window.tray.windowsDrag(item.name,"item"));
        else thumb.ondragstart = event => {
          event.preventDefault();
          if (!window.tray.isMac) window.tray.drag();
        };
        thumb.onclick = () => void openPreview(item.name);
        return thumb;
      }));
    }
    if (selected && changed && !items.some(item=>item.name===selected)) {
      if (!items.length) closePreview();
      else void openPreview(items.some(item => item.name === selected) ? selected
        : items[Math.max(0, Math.min(oldIndex, items.length - 1))].name);
    }
    $("count").textContent = message?.startsWith("正在保存") ? "正在保存" :
      (items.length > 1 ? `${items.length} 项` : (items.length ? (items[0].video ? "录屏已保存" : "截图已保存") : (shortcut||"点加号")));
    if (windows) {
      $("win-copy-last").hidden = !items.length || items.at(-1).video;
      $("win-drag-all").hidden = items.length<2;
      if (changed) $("win-tray-notice").hidden = true;
    }
    $("count").title=message||"";
    if(message && !needsScreenPermission && !items.length && !message.startsWith("正在读屏")){
      $("empty").title=message;
      $("empty").textContent=message.includes("正在保存")?"保存中…":message.includes("快捷键被占用")?"快捷键冲突，点此截图":message.slice(0,29);
      $("empty").classList.add("has-status");
    }else{
      if($("empty").classList.contains("has-status")){
        $("empty").classList.remove("has-status");
        $("empty").innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#plus"/></svg>';
      }
    }
    $("pin").setAttribute("aria-pressed", String(pinned));
    $("pin").title = pinned ? "取消固定" : "固定托盘，拖完也保留";
    root.setAttribute("aria-label", message || (shortcut ? `截图批注 ${shortcut}` : "截图批注"));
    $("capture-again").hidden = items.length === 0 || needsScreenPermission;
    $("capture-again").title = "继续截图或录屏" + (shortcut ? "  "+shortcut : "");
    $("empty").hidden = items.length > 0 || needsScreenPermission;
    $("tray-warning").hidden = !needsScreenPermission;
    $("tray-warning").textContent = "重新检测录屏权限";
    if(items.length && message && !needsScreenPermission && !message.startsWith("正在")){
      $("count").textContent=message.includes("占用")?"按键冲突":message.slice(0,5);
    }
  });
}

function startEditor() {
  const editor = $("editor");
  const canvas = $("screen");
  // Windows hit-tests layered windows by alpha. Keep the transparent live
  // canvas receptive to pointer-down, including over selectable page text.
  // A CSS background is never exported with the canvas pixels.
  if (window.tray.isWindows) canvas.style.backgroundColor = "#00000001";
  const ctx = canvas.getContext("2d");
  const input = $("comment");
  const colors = [
    {key:"1", name:"红色", value:"#e23736"},
    {key:"2", name:"蓝色", value:"#146bdb"},
    {key:"3", name:"紫色", value:"#8c43ce"},
    {key:"4", name:"绿色", value:"#078044"},
    {key:"5", name:"黄色", value:"#f4bc13"}
  ];
  const defaultHint = "";
  const textSize = 24;
  const lineHeight = 31;
  const marks = [];
  const history = [];
  const held = new Set();
  const digitOf = event => /^(?:Digit|Numpad)([1-5])$/.exec(event.code)?.[1] ?? event.key;
  const image = new Image();
  let active = colors[0], gesture, pendingText, hintTimer, messageTimer, saving, receipt, erasing = false;
  let shape = "line";
  const shapes = [...document.querySelectorAll("[data-shape]")];
  let inputReady=false;
  function selectShape(next) {
    shape = next;
    if(inputReady)live.inputLayoutChanged();
    for (const button of shapes) button.setAttribute("aria-pressed", String(button.dataset.shape === shape));
  }
  for (const button of shapes) button.onclick = () => { setEraser(false); selectShape(button.dataset.shape); live.armTool(); };
  selectShape(shape);
  editor.hidden = false;

  function setEraser(enabled) {
    erasing = enabled;
    if(inputReady)live.inputLayoutChanged();
    clearTimeout(hintTimer);
    $("eraser").setAttribute("aria-pressed", String(enabled));
    canvas.classList.toggle("is-erasing", enabled);
    if (enabled) {live.session.release();liveMessage("点击或拖过要擦除的标注");}
  }

  function selectColor(color, announce = true) {
    setEraser(false);
    active = color;
    for (const swatch of $("palette").children) swatch.setAttribute("aria-pressed", String(swatch.dataset.key === color.key));
    if (pendingText) {
      pendingText.color = color.value;
      input.style.color = color.value;
    }
    if (announce) {
      clearTimeout(hintTimer);
      liveMessage(`当前颜色 · ${color.name}`);

    }
  }
  for (const color of colors) {
    const swatch = document.createElement("button");
    swatch.type = "button";
    swatch.className = "swatch";
    swatch.dataset.key = color.key;
    swatch.style.setProperty("--swatch", color.value);
    swatch.title = `${color.key} ${color.name}`;
    swatch.setAttribute("aria-label", swatch.title);
    swatch.onpointerdown = event => event.preventDefault();
    swatch.onclick = () => selectColor(color);
    $("palette").append(swatch);
  }
  selectColor(active, false);

  function metrics() {
    const scale = Math.min(innerWidth / canvas.width, innerHeight / canvas.height);
    return {scale, left:(innerWidth - canvas.width * scale) / 2, top:(innerHeight - canvas.height * scale) / 2};
  }
  function point(event) {
    const {scale, left, top} = metrics();
    return {
      x: Math.min(canvas.width, Math.max(0, (event.clientX - left) / scale)),
      y: Math.min(canvas.height, Math.max(0, (event.clientY - top) / scale)) + live.offset()
    };
  }

  function drawMark(mark, scale, ctx) {
    if (mark.hidden || mark.lost) return;
    if(mark.alpha!==undefined){
      ctx.save();ctx.globalAlpha*=mark.alpha;
      drawMark({...mark,alpha:undefined},scale,ctx);
      ctx.restore();return;
    }
    ctx.strokeStyle = mark.color;
    ctx.fillStyle = mark.color;
    ctx.lineWidth = 3 / scale;
    ctx.lineJoin = ctx.lineCap = "round";
    ctx.shadowColor = "#0005";
    ctx.shadowBlur = 2 / scale;
    if (mark.kind === "pin") {
      ctx.beginPath();
      ctx.arc(mark.start.x,mark.start.y,5/scale,0,Math.PI*2);
      ctx.stroke();
    } else if (mark.kind === "text") {
      ctx.font = `600 ${textSize / scale}px -apple-system, sans-serif`;
      ctx.textBaseline = "top";
      const lines = mark.value.split("\n");
      lines.forEach((line, index) => {
        const y = mark.start.y + index * lineHeight / scale;
        ctx.strokeStyle = "#1119";
        ctx.lineWidth = 1.6 / scale;
        ctx.strokeText(line, mark.start.x, y);
        ctx.fillText(line, mark.start.x, y);
      });
    } else if (mark.kind === "box") {
      ctx.strokeRect(mark.start.x, mark.start.y, mark.end.x - mark.start.x, mark.end.y - mark.start.y);
      if (mark.label) {
        ctx.font = `600 ${textSize / scale}px -apple-system, sans-serif`;
        ctx.textBaseline = "bottom";
        const y = Math.min(mark.start.y, mark.end.y) - 5 / scale;
        ctx.strokeStyle = "#111b";
        ctx.strokeText(mark.label, Math.min(mark.start.x, mark.end.x), y);
        ctx.fillText(mark.label, Math.min(mark.start.x, mark.end.x), y);
      }
    } else if (mark.kind === "ellipse") {
      const x = (mark.start.x+mark.end.x)/2, y = (mark.start.y+mark.end.y)/2;
      ctx.beginPath();
      ctx.ellipse(x,y,Math.abs(mark.end.x-x),Math.abs(mark.end.y-y),0,0,Math.PI*2);
      ctx.stroke();
    } else if (mark.kind === "arrow") {
      const {start,end} = mark, theta = Math.atan2(end.y-start.y,end.x-start.x), tip = 14/scale;
      ctx.beginPath();
      ctx.moveTo(start.x,start.y);
      ctx.lineTo(end.x,end.y);
      for (const side of [-1,1]) {
        ctx.moveTo(end.x,end.y);
        ctx.lineTo(end.x-tip*Math.cos(theta+side*.52),end.y-tip*Math.sin(theta+side*.52));
      }
      ctx.stroke();
    } else if (mark.kind === "mosaic") {
      pixelate(ctx,mark,scale);
    } else {
      ctx.beginPath();
      ctx.moveTo(mark.start.x, mark.start.y);
      for (const position of mark.points) ctx.lineTo(position.x, position.y);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
  }

  function pixelate(context, mark, scale) {
    const pivot = context.getTransform();
    if (pivot.b || pivot.c || context.canvas.width < 1) return;
    const x = Math.max(0, Math.floor(Math.min(mark.start.x,mark.end.x)*pivot.a+pivot.e));
    const y = Math.max(0, Math.floor(Math.min(mark.start.y,mark.end.y)*pivot.d+pivot.f));
    const right = Math.min(context.canvas.width, Math.ceil(Math.max(mark.start.x,mark.end.x)*pivot.a+pivot.e));
    const bottom = Math.min(context.canvas.height, Math.ceil(Math.max(mark.start.y,mark.end.y)*pivot.d+pivot.f));
    if (right <= x || bottom <= y) return;
    const block = 15/scale;
    const small = document.createElement("canvas");
    small.width = Math.max(1,Math.floor((right-x)/block));
    small.height = Math.max(1,Math.floor((bottom-y)/block));
    small.getContext("2d").drawImage(context === ctx && live.active() ? live.sourceFrame() : context.canvas,x,y,right-x,bottom-y,0,0,small.width,small.height);
    context.save();
    context.resetTransform();
    context.shadowBlur = 0;
    context.imageSmoothingEnabled = false;
    context.drawImage(small,x,y,right-x,bottom-y);
    context.restore();
  }

  let gesturePaint=0;
  function redraw() {
    if(gesturePaint){cancelAnimationFrame(gesturePaint);gesturePaint=0}
    if (!image.naturalWidth) return;
    const {scale} = metrics();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!live.active()) ctx.drawImage(live.useFrame() ?? image, 0, 0);
    drawOverlay(ctx, 0, live.offset());
    if (gesture?.moved && gesture.kind !== "erase") {
      ctx.save();
      ctx.translate(0, -live.offset());
      drawMark(gesture, scale, ctx);
      ctx.restore();
    }
    const area = live.region();
    if (area) {
      ctx.save();
      ctx.strokeStyle = "#338bff";
      ctx.lineWidth = 2 / scale;
      ctx.setLineDash([6 / scale, 4 / scale]);
      ctx.strokeRect(area.x, area.y, area.width, area.height);
      ctx.restore();
    }
  }

  function drawOverlay(context, x, y, exported=false,page) {
    const {scale} = metrics();
    context.save();
    context.translate(-x, -y);
    for (const mark of marks) {
      if(exported ? mark.page!==page : !live.visibleMark(mark))continue;
      const adjust=live.fixedShift(mark,exported);
      if(adjust){
        context.save();context.translate(0,adjust);drawMark(mark,scale,context);context.restore();
        continue;
      }
      const tracked = mark.tracked && live.active();
      if (tracked) {
        context.save();
        context.translate(0, live.offset());
        drawMark({...mark, ...mark.tracked}, scale, context);
        context.restore();
      } else if (Number.isFinite(mark.cutoff)) {
        context.save();
        context.beginPath();
        context.rect(0,-100000,canvas.width,100000+mark.cutoff);
        context.clip();
        drawMark(mark,scale,context);
        context.restore();
      } else drawMark(mark, scale, context);
    }
    context.restore();
  }

  const recordingLayer = document.createElement("canvas");
  function exportOverlay(size, context, x, y, page) {
    if (context) return drawOverlay(context, x, y, true,page);
    const drawing=gesture?.moved && gesture.kind!=="erase";
    if (!size || (!marks.length && !drawing)) return "";
    const [width, height] = size;
    if (recordingLayer.width !== width || recordingLayer.height !== height) {
      recordingLayer.width = width;
      recordingLayer.height = height;
    }
    const recordingContext = recordingLayer.getContext("2d");
    recordingContext.clearRect(0, 0, width, height);
    recordingContext.save();
    recordingContext.scale(width / canvas.width, height / canvas.height);
    drawOverlay(recordingContext, 0, live.offset());
    if(drawing) {
      recordingContext.translate(0,-live.offset());
      drawMark(gesture,metrics().scale,recordingContext);
    }
    recordingContext.restore();
    return recordingLayer;
  }

  function normalizeMarks(amount) {
    const shifted = new Set();
    for (const mark of marks) {
      for (const position of [mark.start, mark.end, ...(mark.points ?? [])]) {
        if (!position || shifted.has(position)) continue;
        shifted.add(position);
        position.y -= amount;
      }
    }
  }

  function liveMessage(message) {
    clearTimeout(messageTimer);
    const node = $("mode");
    node.textContent = message;
    node.hidden = !message;
    if (!node.hidden) live.placeNearToolbar(node);
    messageTimer = setTimeout(() => { node.hidden = true; }, 3600);
  }

  function truncateMarks(bottom) {
    for (let i = marks.length-1; i >= 0; i--) {
      const mark = marks[i];
      if(mark.page || live.fixedShift(mark)!==0)continue;
      const coords = [mark.start,mark.end,...(mark.points ?? [])].filter(Boolean).map(p => p.y);
      if (Math.min(...coords) >= bottom) marks.splice(i,1);
      else if (Math.max(...coords) >= bottom || mark.kind === "text") mark.cutoff = Math.min(mark.cutoff ?? Infinity,bottom);
    }
    // Old eraser snapshots may contain removed lower rows. Rebuild history from retained marks.
    history.length=0;
    for(const mark of marks)history.push(()=>{const i=marks.indexOf(mark);if(i!==-1)marks.splice(i,1);});
    $("undo").disabled=!history.length;
  }

  const live = annotationLive({canvas, marks, render:redraw, overlay:exportOverlay,
    finishStill:finish, normalize:normalizeMarks, showMessage:liveMessage, commitText, truncateMarks,
    resetInk:()=>{marks.length=history.length=0;gesture=undefined;$("undo").disabled=true;live.inkChanged();},
    paint:(mark,context)=>drawMark(mark,metrics().scale,context),
    drawing:()=>!!gesture,
    forceInk:()=>shape==="text" || erasing || !!held.size});
  inputReady=true;

  function addMark(mark) {
    marks.push(mark);
    live.noteMark(mark);
    live.inkChanged();
    history.push(() => { live.forget(mark); const index = marks.indexOf(mark); if (index !== -1) marks.splice(index,1); });
    $("undo").disabled = false;
  }

  function undo() {
    if (saving || gesture || !history.length) return;
    history.pop()();live.inkChanged();
    live.syncTargets();
    $("undo").disabled = history.length === 0;
    redraw();
  }

  function segmentDistance(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const square = dx * dx + dy * dy;
    const t = square ? Math.max(0, Math.min(1, ((p.x-a.x)*dx + (p.y-a.y)*dy) / square)) : 0;
    return Math.hypot(p.x - a.x - t*dx, p.y - a.y - t*dy);
  }

  function hits(mark, p, radius, scale) {
    p={...p,y:p.y-live.fixedShift(mark)};
    if (!live.visibleMark(mark) || mark.hidden || mark.lost || (mark.cutoff ?? Infinity) < p.y) return false;
    if (mark.tracked && live.active()) {
      mark = {...mark, ...mark.tracked};
      p = {...p, y:p.y - live.offset()};
    }
    if (mark.kind === "ellipse" || mark.kind === "mosaic") {
      const {start:a,end:b} = mark;
      return p.x >= Math.min(a.x,b.x)-radius && p.x <= Math.max(a.x,b.x)+radius &&
        p.y >= Math.min(a.y,b.y)-radius && p.y <= Math.max(a.y,b.y)+radius;
    }
    if (mark.kind === "arrow") return segmentDistance(p,mark.start,mark.end) <= radius;
    if (mark.kind === "box") {
      const {start:a, end:c} = mark;
      const b = {x:c.x, y:a.y}, d = {x:a.x, y:c.y};
      return [[a,b],[b,c],[c,d],[d,a]].some(([from,to]) => segmentDistance(p,from,to) <= radius);
    }
    if (mark.kind === "text") {
      const line = Math.floor((p.y - mark.start.y) * scale / lineHeight);
      const text = mark.value.split("\n")[line];
      if (!text) return false;
      ctx.font = `600 ${textSize / scale}px -apple-system, sans-serif`;
      return p.x >= mark.start.x - radius && p.x <= mark.start.x + ctx.measureText(text).width + radius;
    }
    return mark.points?.some((end, index) => segmentDistance(p, index ? mark.points[index - 1] : mark.start, end) <= radius);
  }

  function eraseThrough(from, to) {
    const {scale} = metrics();
    const radius = 9 / scale;
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / radius));
    for (let i = 1; i <= steps; i++) {
      const p = {x: from.x + (to.x - from.x) * i / steps, y: from.y + (to.y - from.y) * i / steps};
      const index = marks.findLastIndex(mark => hits(mark, p, radius, scale));
      if (index !== -1) marks.splice(index, 1);
    }
  }

  function locateInput() {
    if (!pendingText) return;
    const {left, top, scale} = metrics();
    input.style.left = `${left + pendingText.start.x * scale}px`;
    input.style.top = `${top + (pendingText.start.y - live.offset()) * scale}px`;
    ctx.font = `600 ${textSize / scale}px -apple-system, sans-serif`;
    const textWidth = Math.max(16, ...input.value.split("\n").map(line => ctx.measureText(line).width * scale));
    input.style.width = `${Math.min(pendingText.width, Math.ceil(textWidth + 8))}px`;
    input.style.height = "31px";
    input.style.height = `${Math.min(input.scrollHeight, innerHeight - input.offsetTop)}px`;
  }

  function beginText(position) {
    const {left, top, scale} = metrics();
    const maxX = Math.min(canvas.width * scale, innerWidth - left);
    const maxY = Math.min(canvas.height * scale, innerHeight - top);
    const start = {
      x: Math.max(0, Math.min(position.x, (maxX - 44) / scale)),
      y: Math.max(0, Math.min(position.y - live.offset(), (maxY - lineHeight) / scale)) + live.offset()
    };
    pendingText = {start,beganAt:live.markTime(), color:active.value, width: Math.min(560, maxX - start.x * scale)};
    input.value = "";
    input.style.color = pendingText.color;
    input.hidden = false;
    locateInput();
    input.focus({preventScroll:true});
  }

  function commitText() {
    if (!pendingText) return;
    const {start, color, width, beganAt} = pendingText;
    const value = input.value.trimEnd();
    pendingText = undefined;
    input.hidden = true;
    input.blur();
    if (value.trim()) {
      const {scale} = metrics();
      ctx.font = `600 ${textSize / scale}px -apple-system, sans-serif`;
      const lines = [];
      for (const paragraph of value.split("\n")) {
        let line = "";
        for (const char of paragraph) {
          if (line && ctx.measureText(line + char).width * scale > width) {
            lines.push(line);
            line = "";
          }
          line += char;
        }
        lines.push(line);
      }
      addMark({kind:"text", start, color,beganAt, value:lines.join("\n")});
      redraw();
    }
    live.session.release();
  }
  input.oninput = locateInput;
  input.onblur = commitText;

  function beginGesture(event, capturePointer = true) {
    if (!image.naturalWidth || event.button !== 0 || saving || gesture || live.busy() || !live.ready()) return;
    commitText();
    const start = point(event);
    const digit=event.digit>=1 && event.digit<=5 ? colors[event.digit-1] : colors.find(item=>item.key===[...held].at(-1));
    const tapCandidate = window.tray.isWindows && live.recording() &&
      !digit && !erasing && shape !== "text" && !live.session.armed();
    if (!live.withinArea(start)) {
      // The Windows overlay still covers the desktop outside the recording
      // crop. Keep only a possible click there, never capture a mark or frame.
      if (tapCandidate) {
        gesture={id:event.pointerId,kind:"outside",tap:{x:event.clientX,y:event.clientY}};
        if (capturePointer) canvas.setPointerCapture(event.pointerId);
      }
      return;
    }
    if(!erasing||digit)live.session.start(tapCandidate);
    if (shape === "text" && !live.forceBox() && !digit && !erasing) {
      // Suppress the canvas mousedown that would immediately blur the new
      // textarea. Native strokes arrive without a DOM event.
      event.preventDefault?.();
      beginText(start);
      return;
    }
    const brush = shape === "mosaic" && live.isRecordingMode() ? "line" : shape;
    gesture = !digit && erasing && !live.acceptingArea() ? {id:event.pointerId, kind:"erase", end:start, before:[...marks]}
      : {id:event.pointerId, kind:(digit || live.forceBox()) ? "box" : brush, color:digit?.value ?? active.value, start, end:start, points:[]};
    gesture.beganAt=live.markTime();
    if (tapCandidate) gesture.tap = {x:event.clientX,y:event.clientY};
    if (capturePointer) canvas.setPointerCapture(event.pointerId);
    if (gesture.kind==="erase") {
      eraseThrough(start, start);
      redraw();
    }
  }
  canvas.onpointerdown = event => beginGesture(event);
  function paintGesture(){
    // Keep every input point but repaint recording ink at most once per
    // display frame. Pointer-up redraws synchronously at the final point.
    if(!live.recording())return redraw();
    if(!gesturePaint)gesturePaint=requestAnimationFrame(()=>{gesturePaint=0;redraw()});
  }
  function updateGesture(event) {
    if (gesture?.id !== event.pointerId) return;
    if (gesture.kind === "outside") {
      if (gesture.tap && (live.withinArea(point(event)) ||
          Math.hypot(event.clientX-gesture.tap.x,event.clientY-gesture.tap.y)>4)) delete gesture.tap;
      return;
    }
    live.inkChanged();
    const position = point(event);
    const area = live.region();
    if (area && !live.active() && !live.acceptingArea()) {
      position.x = Math.min(area.x+area.width,Math.max(area.x,position.x));
      position.y = Math.min(area.y+area.height,Math.max(area.y,position.y));
    }
    if (gesture.kind === "erase") {
      if (position.x !== gesture.end.x || position.y !== gesture.end.y) eraseThrough(gesture.end, position);
      gesture.end = position;
      paintGesture();
      return;
    }
    gesture.end = position;
    gesture.points.push(position);
    if (gesture.tap) {
      // A moving page may shift the document coordinates between down and
      // up. Classify a tap in fixed screen coordinates, in CSS pixels.
      if (Math.hypot(event.clientX-gesture.tap.x, event.clientY-gesture.tap.y)>4) {
        delete gesture.tap;
        gesture.moved=true;
        live.session.hold();
      }
    } else gesture.moved ||= Math.hypot(position.x - gesture.start.x, position.y - gesture.start.y) * metrics().scale > 4;
    paintGesture();
  }
  canvas.onpointermove = updateGesture;
  function endGesture(event) {
    if (gesture?.id !== event.pointerId) return;
    updateGesture(event);
    const completed = gesture;
    gesture = undefined;
    if (completed.tap) {
      // Pointer capture retains the canvas as the event target even when
      // the pointer was released on a control or across the crop border.
      if (live.withinArea(point(event)) === (completed.kind !== "outside") &&
          document.elementFromPoint(event.clientX,event.clientY) === canvas) {
        void live.forwardTap(event.clientX,event.clientY);
      }
    } else if (completed.kind === "outside") return;
    else if (completed.kind === "erase") {
      if (completed.before.length !== marks.length) {
        history.push(() => marks.splice(0, marks.length, ...completed.before));
        $("undo").disabled = false;
        live.syncTargets();
      }
    } else if (completed.moved) {
      if (completed.kind !== "box" || !live.onBox(completed)) addMark(completed);
    }
    else if (live.recording()) addMark({...completed,kind:"pin"});
    else if (!live.isRecordingMode() && completed.kind === "line" && !live.acceptingArea()) beginText(completed.start);
    live.session.release();live.inkChanged();
    redraw();
  }
  canvas.onpointerup = endGesture;
  canvas.onpointercancel = () => {
    if (gesture?.kind === "erase") marks.splice(0, marks.length, ...gesture.before);
    gesture = undefined;live.session.release();live.inkChanged();
    redraw();
  };
  if (window.tray.isWindows) {
    canvas.onlostpointercapture = event => {
      if (gesture?.id === event.pointerId) canvas.onpointercancel();
    };
  }

  // Native input owns the stroke through release, even when the panel has no focus.
  window.tray.longStroke((phase, x, y, digit) => {
    if(phase>=4){live.feedback(phase,x,y,digit);return;}
    if (!live.longDrawing()) return;
    const event = {button:0, pointerId:-1, digit, clientX:x*innerWidth, clientY:y*innerHeight};
    if (phase === 0) beginGesture(event,false);
    else if (phase === 1) updateGesture(event);
    else if (phase === 2) endGesture(event);
    else if (gesture?.id === -1) canvas.onpointercancel();
    else live.session.release();
  });

  async function finish(area) {
    if (saving || !image.naturalWidth || gesture) return;
    commitText();
    saving = true;
    $("save").disabled = true;
    $("error").hidden = true;
    try {
      redraw();
      let output = canvas;
      if (area) {
        output = document.createElement("canvas");
        output.width = area.width;
        output.height = area.height;
        const context = output.getContext("2d");
        context.drawImage(live.useFrame() ?? image,area.x,area.y,area.width,area.height,0,0,area.width,area.height);
        drawOverlay(context,area.x,area.y);
      }
      const png = output.toDataURL("image/png");
      await window.tray.save(png);
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
        $("toolbar").hidden = true;
        const target = receipt
          ? {x:Math.max(14, Math.min(receipt.x, innerWidth - 14)), y:Math.max(14, Math.min(receipt.y, innerHeight - 14))}
          : {x:innerWidth - 54, y:innerHeight - 45};
        const animation = canvas.animate([
          {transform:"translate(0, 0) scale(1)",opacity:1},
          {transform:`translate(${target.x - innerWidth / 2}px, ${target.y - innerHeight / 2}px) scale(.075)`,opacity:.15}
        ], {duration:240,easing:"cubic-bezier(.28,.74,.21,1)",fill:"forwards"});
        await animation.finished.catch(() => {});
      }
      window.tray.cancel();
    } catch (error) {
      $("error").textContent = error.message;
      $("error").hidden = false;
      saving = false;
      $("save").disabled = false;
    }
  }

  $("undo").onclick = undo;
  $("eraser").onclick = () => setEraser(!erasing);
  $("cancel").onclick = () => { if (!saving) void live.cancel(); };
  addEventListener("keydown", event => {
    if (event.isComposing || event.keyCode === 229 || saving) return;
    if (!pendingText && (event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === "z") {
      event.preventDefault();
      if (!event.repeat) undo();
      return;
    }
    if (event.key === "Escape") {
      if (pendingText) {
        input.value = "";
        commitText();
      } else void live.cancel();
    } else if (event.key === "Enter" && !event.shiftKey && !event.metaKey && !event.altKey && !event.ctrlKey && !event.target.closest("button")) {
      event.preventDefault();
      if (event.repeat) return;
      if (pendingText) commitText();
      else if (!event.target.matches("input")) void live.finish();
    } else if (!pendingText && !event.metaKey && !event.ctrlKey && !event.altKey) {
      const color = colors.find(item => item.key === digitOf(event));
      if (color) {
        event.preventDefault();
        if (!event.repeat) {
          live.session.hold();held.add(color.key);
          if (gesture?.kind==="outside") delete gesture.tap;
          else if(gesture && !gesture.moved && gesture.kind!=="erase"){
            delete gesture.tap;
            gesture.kind="box";gesture.color=color.value;
          }
          selectColor(color);
        }
      }
    }
  });
  addEventListener("keyup", event => {if(held.delete(digitOf(event))){live.session.keyUp();live.inputLayoutChanged()}});
  addEventListener("blur", () => {
    held.clear();
    if(window.tray.isWindows && gesture)canvas.onpointercancel();
    live.inputLayoutChanged();
  });
  addEventListener("resize", () => { locateInput(); redraw(); });
  window.tray.image(({source, target}) => {
    receipt = target;
    image.onload = () => {
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      redraw();
    };
    image.src = source;
  });
}
