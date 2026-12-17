"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const os=require("node:os");
const path=require("node:path");
const speech=require("../windows-transcription.cjs");
const notes=require("../recording-notes.cjs");

async function scratch(t) {
  const folder=await fs.mkdtemp(path.join(os.tmpdir(),"批注 audio-"));
  t.after(()=>fs.rm(folder,{recursive:true,force:true,maxRetries:3}));
  return folder;
}
const audio=Buffer.alloc(32000,4);
const response={transcription:[{offsets:{from:0,to:900},text:"按钮往左移",tokens:[
  {id:50364,text:"[_BEG_]"},
  {id:42,text:"按钮",offsets:{from:100,to:220}},
  {id:43,text:"往左移",offsets:{from:500,to:900}}
]}]};

test("Independent mono 16 kHz WAV, token timestamps, leading silence and image boundaries",async t=>{
  const root=await scratch(t),mic=speech.microphone(root);
  assert(await mic.write(Buffer.alloc(32000)));
  assert(await mic.write(audio));
  const lines=await mic.transcribe(null,async dir=>{
    const wav=await fs.readFile(path.join(dir,"mic.wav"));
    assert.equal(wav.length,32044);
    assert.equal(wav.toString("ascii",0,4),"RIFF");
    assert.equal(wav.readUInt32LE(4),wav.length-8);
    assert.equal(wav.readUInt16LE(22),1);
    assert.equal(wav.readUInt32LE(24),16000);
    assert.equal(wav.readUInt16LE(34),16);
    assert.equal(wav.readUInt32LE(40),audio.length);
    assert.deepEqual(wav.subarray(44),audio);
    return response;
  });
  const draft=notes.createNotes([{kind:"mark",time:1},{kind:"mark",time:1.45}],2);
  assert.deepEqual(notes.attachSpeech(draft,lines).map(r=>r.text),["按钮","往左移"]);
  assert.deepEqual(await fs.readdir(root),[]);
});
test("Silent input cannot fabricate text; incomplete speech never publishes a partial transcript",async t=>{
  const root=await scratch(t),mic=speech.microphone(root);
  await mic.write(Buffer.alloc(64000));
  assert.deepEqual(await mic.transcribe(null,()=>assert.fail()),[]);
  for (const input of [null,Buffer.alloc(0),Buffer.alloc(3),Buffer.alloc(131074)]) {
    const m=speech.microphone(root);
    assert(await m.write(audio));
    assert.equal(m.write(input),false);
    await assert.rejects(m.transcribe(null,()=>assert.fail()),/麦克风/);
  }
  assert.deepEqual(await fs.readdir(root),[]);
});
test("Failure, cancellation and restart clean only app scratch audio and JSON",async t=>{
  const root=await scratch(t),mic=speech.microphone(root);
  await mic.write(audio);
  await assert.rejects(mic.transcribe(null,async dir=>{
    await fs.writeFile(path.join(dir,"speech.json"),"bad");
    throw Error("CLI unavailable");
  }),/CLI unavailable/);
  assert.deepEqual(await fs.readdir(root),[]);
  const m=speech.microphone(root);
  const job=m.write(audio);
  await m.discard(); await job;
  assert.deepEqual(await fs.readdir(root),[]);
  const abandoned=path.join(root,".whisper-12345678-1234-1234-1234-123456789012");
  await fs.mkdir(abandoned);
  await fs.writeFile(path.join(abandoned,"mic.wav"),audio);
  await fs.writeFile(path.join(abandoned,"keep.webm"),"unrelated");
  await speech.recover(root,await fs.readdir(root,{withFileTypes:true}));
  assert.deepEqual(await fs.readdir(abandoned),["keep.webm"]);
});
test("Fallback to whole segment if token metadata is incomplete",()=>{
  const part={...response.transcription[0],tokens:[]};
  assert.deepEqual(speech.linesFromJson({transcription:[part]}),[{text:part.text,start:0,end:.9}]);
  assert.throws(()=>speech.linesFromJson({}));
});
test("Real Whisper CPU inference on spoken Mandarin with Unicode file paths",{
  skip:!process.env.TEST_WHISPER_DIR,timeout:180000
},async t=>{
  const root=await scratch(t),mic=speech.microphone(root);
  const wav=await fs.readFile(process.env.SPEECH_SAMPLE_FILE);
  const pcm=wav.subarray(wav.indexOf("data")+8);
  await mic.write(Buffer.alloc(24000));
  for(let i=0;i<pcm.length;i+=8192)assert(await mic.write(pcm.subarray(i,i+8192)));
  const lines=await mic.transcribe(process.env.TEST_WHISPER_DIR);
  const rows=notes.attachSpeech(notes.createNotes([{kind:"mark",time:0.4}],7),lines);
  console.log("Mandarin sample, marked text:",rows[0].text);
  assert.match(rows[0].text,/语音识别|語音識別/);
  assert.deepEqual(await fs.readdir(root),[]);
});
