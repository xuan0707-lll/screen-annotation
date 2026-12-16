"use strict";

// Attach to a single editor. The main process can always drop the input
// surface without waiting for a renderer IPC or a video export to complete.
function protectEditor(window, shortcuts, release, finalize, escapeKey = "Control+Shift+Escape") {
  let detached = false, suspended = false, finalized = false;
  // A blurred still/selection window must stop covering another app. Keep
  // its unsaved canvas alive and reopen it only on an explicit request.
  function suspend() {
    if (detached || suspended || window.isDestroyed() || !window.isVisible()) return;
    suspended = true;
    window.hide();
  }
  function resume() {
    if (detached || window.isDestroyed()) return false;
    suspended = false;
    window.show();
    window.focus();
    return true;
  }
  function detach() {
    if (detached || window.isDestroyed()) return;
    detached = true;
    // Hide first. A late response to the microphone permission prompt must
    // never restore this window on top of another application.
    for (const action of [() => window.hide(), () => window.setAlwaysOnTop(false),
      () => window.setIgnoreMouseEvents(true), release]) {
      try { action(); } catch (error) { console.error(error); }
    }
  }
  function dismiss() {
    if (finalized || window.isDestroyed()) return;
    finalized = true;
    detach();
    finalize();
  }
  let registered = false;
  try { registered = shortcuts.register(escapeKey, dismiss); }
  catch (error) { console.error(error); }
  window.once("closed", () => {
    if (registered) shortcuts.unregister(escapeKey);
  });
  window.on("unresponsive", dismiss);
  window.webContents.on("before-input-event", (event, input) => {
    if (input.type !== "keyDown" || input.isAutoRepeat || input.isComposing) return;
    if ((input.code === (escapeKey.endsWith("F12") ? "F12" : "Escape") && input.control && input.shift && !input.alt && !input.meta) ||
        (input.code === "KeyW" && input.meta && !input.control && !input.alt && !input.shift)) {
      event.preventDefault();
      dismiss();
    }
  });
  return {dismiss, detach, suspend, resume, registered,
    get detached(){ return detached; }, get suspended(){ return suspended; }};
}

// Give a healthy renderer the first chance to persist its notes. An ignored
// command, hung renderer or missing webContents must not strand the writer.
function requestStop(owner, recording, fallback, delay = 1500) {
  if (recording.stopping || recording.stopTimer) return;
  owner.safety.detach();
  const rescue = () => {
    clearTimeout(recording.stopTimer);
    if (!recording.stopping) fallback();
  };
  recording.stopTimer = setTimeout(rescue, delay);
  if (owner.isDestroyed() || owner.webContents.isCrashed()) return rescue();
  try { owner.webContents.send("record-command","stop"); }
  catch { rescue(); }
}
module.exports = {protectEditor, requestStop};
