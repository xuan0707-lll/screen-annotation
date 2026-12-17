"use strict";
(() => {
  const t=window.tray;
  if(!t?.isWindows) return;
  document.querySelector("#tray-help strong").textContent="Ctrl + Shift + F12 紧急收起";
  document.getElementById("copy-image").title="复制图片 · Ctrl+C";
  document.getElementById("undo").title="撤销 · Ctrl+Z";
  if(new URLSearchParams(location.search).get("kind")!=="editor")return;
  const media=window.createWindowsMedia({writeChunk:t.windowsChunk,windowsPcm:t.windowsPcm});
  addEventListener("pagehide",()=>media.dispose(),{once:true});
  let stopping;
  window.windowsEditor={
    ...t,
    async beginLive(){
      await t.beginLive();
      try{await media.begin();}catch(e){media.dispose();t.endLive();throw e;}
    },
    endLive(){media.dispose();t.endLive();},
    frame:(serial,context)=>media.frame(serial,context,true),
    prepareMic:async()=>true,
    async recordStart(audio,bounds) {
      stopping=null;
      await t.recordStart(audio,bounds);
      try {await media.start(audio,bounds);}
      catch(e){await t.windowsAbort();throw e;}
    },
    recordMarks:image=>media.marks(image),
    recordPause:paused=>media.pause(paused),
    recordStop(events,duration) {
      return stopping ??= (async()=>{
        let failure;
        try {await media.stop();}catch(e){failure=e;}
        finally{media.dispose();}
        await t.recordStop(events,duration,failure?.message);
        if(failure)throw failure;
      })();
    }
  };
})();
