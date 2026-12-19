"use strict";
const fs = require("node:fs/promises");

// Chromium emits a streaming WebM (unknown segment length) without Duration.
// Reserve the duration in Info before sending the first cluster to disk. Leave
// unfamiliar containers untouched. No buffering of a whole recording.
function firstBlock(input) {
  if (input.length < 4 || input.readUInt32BE(0) !== 0x1a45dfa3) throw Error("录屏数据不是有效的 WebM。");
  const segment = input.indexOf(Buffer.from("18538067", "hex"), 4);
  const info = input.indexOf(Buffer.from("1549a966", "hex"), segment + 4);
  if (segment < 0 || info < 0 || info + 5 > input.length) return {data:input};
  const size = input[info + 4];
  const end = info + 5 + (size & 127);
  const header = input.subarray(info + 5, end);
  if (!((input[segment+4] === 1 && input.subarray(segment+5,segment+12).every(b=>b===255)) ||
        input[segment+4] === 255) || size < 128 || size > 243 || end > input.length ||
      header.includes(Buffer.from("4489","hex")) ||
      !header.includes(Buffer.from("2ad7b1830f4240","hex"))) return {data:input};
  const data = Buffer.concat([input.subarray(0,end), Buffer.from("4489880000000000000000","hex"), input.subarray(end)]);
  data[info + 4] += 11;
  return {data, durationAt:end+3};
}

async function openMovie(file) {
  const handle = await fs.open(file, "wx+", 0o600);
  let wrote=0, durationAt, pending, closed, failed;
  let prefix;
  const signature=Buffer.from("1a45dfa3","hex");
  async function put(data, offset) {
    let i=0;
    while(i<data.length) {
      const {bytesWritten} = await handle.write(data,i,data.length-i,offset+i);
      if(!bytesWritten) throw Error("无法写入录屏文件，请检查剩余空间。");
      i+=bytesWritten;
    }
  }
  return {
    write(bytes) {
      if (closed || pending || failed || !(bytes instanceof Uint8Array) || !bytes.length || bytes.length>524288)
        throw Error("无效的录屏片段。");
      const input=Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength);
      // A slow first frame can put just 0x1a in the first dataavailable
      // event. IPC boundaries are not EBML boundaries. Retain only a small
      // initial prefix until Info can be patched, then stream normally.
      let block={data:input};
      if (!wrote) {
        const head=prefix ? Buffer.concat([prefix,input]) : input;
        if (head.length<signature.length) {
          if (!signature.subarray(0,head.length).equals(head)) throw Error("录屏数据不是有效的 WebM。");
          prefix=Buffer.from(head);
          return Promise.resolve(true);
        }
        block=firstBlock(head);
        if (!block.durationAt && head.length<4096) {
          prefix=Buffer.from(head);
          return Promise.resolve(true);
        }
        prefix=undefined;
        durationAt=block.durationAt;
      }
      pending=put(block.data,wrote).then(()=>{wrote+=block.data.length;return true;})
        .catch(err=>{failed=err;throw err;}).finally(()=>{pending=null;});
      return pending;
    },
    finish(seconds) {
      return closed ??= (async()=>{
        try {
          await pending;
          if (failed) throw failed;
          if (prefix) {
            const {data}=firstBlock(prefix);
            await put(data,0);
            wrote=data.length;
            prefix=undefined;
          }
          if (wrote && durationAt && Number.isFinite(seconds) && seconds>0) {
            const value=Buffer.alloc(8);
            value.writeDoubleBE(seconds*1000);
            await put(value,durationAt);
          }
          if(wrote)await handle.sync();
        } finally {
          await handle.close();
          if(!wrote)await fs.rm(file,{force:true});
        }
        return wrote;
      })();
    }
  };
}

// Both the editor and the selected physical display must still be current
// when enumeration finishes. Never grant access to the source viewer or tray.
function installDisplayCapture(session, desktopCapturer, current) {
  session.setDisplayMediaRequestHandler((request,respond)=>{
    const allows = state => request.videoRequested && state && request.frame &&
      request.frame === state.frame && (!request.audioRequested || state.system);
    const selected=current();
    if(!allows(selected)) return respond(null);
    desktopCapturer.getSources({types:["screen"],thumbnailSize:{width:0,height:0}}).then(sources=>{
      const next=current();
      if(!allows(next)||next.id!==selected.id)return respond(null);
      const video=sources.find(s=>s.display_id===String(next.id)) ||
        (sources.length===1 && next.single ? sources[0] : null);
      respond(video ? {video,...(request.audioRequested?{audio:"loopback"}:{})} : null);
    },()=>respond(null)).catch(()=>{ /* The requesting frame was destroyed. */ });
  });
  session.setPermissionCheckHandler((contents,kind,_origin,details)=>{
    const state=current();
    return !!state && contents===state.contents && (kind==="display-capture" ||
      (kind==="media" && !!state.microphone && details?.mediaType!=="video"));
  });
  session.setPermissionRequestHandler((contents,kind,callback,details)=>{
    const active=current();
    if(kind==="display-capture")return callback(!!active && contents===active.contents && details.isMainFrame!==false);
    // Electron 44 sends "media" before setDisplayMediaRequestHandler. The
    // mediaTypes list contains hardware devices only, so display capture sends
    // an empty list. Keep the display/frame checks above and never grant video.
    if(kind!=="media" || !active || contents!==active.contents || details?.isMainFrame===false ||
       !Array.isArray(details?.mediaTypes)) return callback(false);
    const devices=details.mediaTypes;
    callback(devices.length===0 || (devices.length===1 && devices[0]==="audio" && !!active.microphone));
  });
}
module.exports={firstBlock,openMovie,installDisplayCapture};
