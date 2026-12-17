"use strict";

// Only the isolated microphone branch writes here. The WebM may also contain
// system audio and is deliberately never passed to the speech recognizer.
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const {randomUUID} = require("node:crypto");
const {promisify} = require("node:util");
const exec = promisify(require("node:child_process").execFile);
const {existsSync} = require("node:fs");
const MODEL = "ggml-base-q5_1.bin";
const RATE = 16000;
const scratchName = /^\.whisper-[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/;
const audio = "mic.wav", result = "speech.json";

async function clean(dir) {
  for (const name of [audio, result]) await fs.rm(path.join(dir,name),{force:true,maxRetries:3});
  await fs.rmdir(dir).catch(e=>{if(e.code!=="ENOENT" && e.code!=="ENOTEMPTY")throw e;});
}

// A crash or power loss can interrupt finally. Only remove known files in
// application-owned scratch folders, never user recordings or arbitrary trees.
async function recover(root, entries) {
  for(const entry of entries) {
    if (entry.isDirectory() && !entry.isSymbolicLink() && scratchName.test(entry.name)) {
      await clean(path.join(root,entry.name)).catch(e=>console.warn("语音缓存清理失败",e.code));
    }
  }
}

function wavHeader(length) {
  const h=Buffer.alloc(44);
  h.write("RIFF"); h.writeUInt32LE(36+length,4); h.write("WAVEfmt ",8);
  h.writeUInt32LE(16,16); h.writeUInt16LE(1,20); h.writeUInt16LE(1,22);
  h.writeUInt32LE(RATE,24); h.writeUInt32LE(RATE*2,28);
  h.writeUInt16LE(2,32); h.writeUInt16LE(16,34);
  h.write("data",36); h.writeUInt32LE(length,40);
  return h;
}
async function writeAt(file,data,pos) {
  for(let offset=0; offset<data.length;) {
    const {bytesWritten}=await file.write(data,offset,data.length-offset,pos+offset);
    if (!bytesWritten) throw Error("语音临时文件写入失败。");
    offset+=bytesWritten;
  }
}

// The CLI timestamps tokens in milliseconds. Keep the original segment text
// intact (including UTF-8 characters spanning several tokens) when uncertain.
function linesFromJson(json, shift=0) {
  if(!Array.isArray(json.transcription))throw Error("缺少转写结果。");
  const lines=[];
  for(const part of json.transcription) {
    if (typeof part.text !== "string" || !part.text.trim()) continue;
    const tokens=(part.tokens||[]).filter(t=>t.id<50257 && t.text);
    const valid=tokens.length && tokens.map(t=>t.text).join("")===part.text &&
      tokens.every(t=>Number.isFinite(t.offsets?.from) && Number.isFinite(t.offsets?.to));
    for(const t of valid ? tokens : [part]) {
      const text=t.text.trim();
      if(!text || !Number.isFinite(t.offsets?.from) || !Number.isFinite(t.offsets?.to))continue;
      const start=shift+Math.max(0,t.offsets.from)/1000;
      const end=Math.max(start,shift+t.offsets.to/1000);
      const last=lines.at(-1);
      // Keep successive subword pieces of a Latin word together.
      if (last && /[a-z0-9]$/i.test(last.text) && /^[a-z0-9]/i.test(t.text)) {
        last.text+=text;
        last.end=end;
      } else lines.push({text,start,end});
    }
  }
  return lines;
}

function accelerated(dir) {
  if (process.platform!=="win32" || !existsSync(path.join(dir,"whisper-cli-avx2.exe")))return false;
  try {
    const feature=require("koffi").load("kernel32.dll").func("int __stdcall IsProcessorFeaturePresent(unsigned int)");
    return !!feature(40); // PF_AVX2_INSTRUCTIONS_AVAILABLE
  } catch { return false; }
}
async function recognize(dir,engine) {
  const model=path.join(engine,MODEL);
  const args=["-m",model,"-l","zh","-t",String(Math.max(1,Math.min(6,os.availableParallelism()-1))),
    "-bs","4","--prompt","屏幕批注，按钮和图片。","-nf","-np","-ojf","-of","speech","-f",audio];
  const run=exe=>exec(path.join(engine,exe),args,
    {cwd:dir,windowsHide:true,timeout:30*60*1000,maxBuffer:16*1024*1024});
  if(accelerated(engine)) {
    try { await run("whisper-cli-avx2.exe"); }
    catch(e) {
      if(e.killed)throw e;
      await fs.rm(path.join(dir,result),{force:true});
      await run("whisper-cli.exe");
    }
  } else await run("whisper-cli.exe");
  return JSON.parse(await fs.readFile(path.join(dir,result),"utf8"));
}

// Serialize model processes. Queued recordings keep their own WAV on disk,
// without holding a second copy of the model in RAM.
let queue=Promise.resolve();
function microphone(root) {
  const dir=path.join(root,".whisper-"+randomUUID());
  let handle, writing, closed, failed=false, created=false, size=0, skipped=0;
  async function append(bytes) {
    if(!created) {
      await fs.mkdir(dir,{mode:0o700});
      created=true;
      handle=await fs.open(path.join(dir,audio),"wx",0o600);
    }
    const data=Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    // Skip leading silence, preserving its time offset for mark matching.
    // A silent microphone must never yield a fabricated Whisper caption.
    let i=0;
    if (!size) {
      while(i<data.length && Math.abs(data.readInt16LE(i))<64)i+=2;
      if(i<data.length)i=Math.max(0,i-1600);
      skipped+=i;
    }
    if(i<data.length) {
      await writeAt(handle,data.subarray(i),44+size);
      size+=data.length-i;
    }
  }
  function write(bytes) {
    if(closed || failed || writing || !(bytes instanceof Uint8Array) || !bytes.length ||
        bytes.length%2 || bytes.length>131072 || size+bytes.length>0xffffffff-36) {
      failed=true;
      return false;
    }
    return writing=append(bytes).then(()=>true,()=>{failed=true;return false;}).finally(()=>{writing=null;});
  }
  function close() {
    return closed??=(async()=>{
      try {
        await writing;
        if (handle && !failed) await writeAt(handle,wavHeader(size),0);
      } catch { failed=true; }
      finally { await handle?.close().catch(()=>{failed=true;}); }
    })();
  }
  async function discard() {
    await close();
    if(created)await clean(dir).catch(e=>console.warn("语音缓存清理失败",e.code));
  }
  async function transcribe(engine,read=recognize) {
    try {
      await close();
      if(failed || !created)throw Error("未取得完整的麦克风讲解。");
      if(size<RATE/2)return [];
      const job=queue.then(()=>read(dir,engine));
      queue=job.then(()=>{},()=>{});
      return linesFromJson(await job,skipped/(2*RATE));
    } finally {await discard();}
  }
  return {write,discard,transcribe};
}
module.exports={microphone,linesFromJson,recover,recognize};
