"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path"),os=require("node:os");
const {openMovie,installDisplayCapture,firstBlock}=require("../windows-recording.cjs");
const notes=require("../recording-notes.cjs");
const stream=Buffer.from("1a45dfa3801853806701ffffffffffffff1549a966872ad7b1830f42401f43b675ff","hex");
async function file(t) {
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),"win-media-"));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  return path.join(dir,"批注-11638-12345678.webm");
}
test("WebM duration is patched without caching or corrupting later chunks",async t=>{
  const name=await file(t),writer=await openMovie(name);
  await assert.rejects(openMovie(name),{code:"EEXIST"});
  assert.throws(()=>writer.write(Buffer.alloc(524289)));
  assert.throws(()=>writer.write(Buffer.alloc(8)));
  await writer.write(stream);
  const tail=Buffer.from("tail");
  await writer.write(tail);
  const size=await writer.finish(22.75);
  assert.equal(await writer.finish(),size);
  assert.throws(()=>writer.write(tail));
  const result=await fs.readFile(name);
  assert.equal(result.length,stream.length+11+tail.length);
  assert.equal(result.readDoubleBE(firstBlock(stream).durationAt),22750);
  assert.deepEqual(result.subarray(-9),Buffer.concat([stream.subarray(-5),tail]));
  assert.deepEqual(notes.companions(name),[name+".md",name+".json"]);
  await notes.writeNotes(name,{rows:[],message:"ok"});
  assert.equal((await notes.readNotes(name)).message,"ok");
});
test("no file left behind on cancelled start; unrecognized WebM layouts preserved",async t=>{
  const name=await file(t),writer=await openMovie(name);
  assert.equal(await writer.finish(),0);
  await assert.rejects(fs.stat(name),{code:"ENOENT"});
  const short=stream.subarray(0,23);
  assert.equal(firstBlock(short).data,short);
});
test("capture grants bound to current editor, physical display and explicit audio settings",async()=>{
  let display,request,check,state;
  const session={setDisplayMediaRequestHandler:f=>display=f,setPermissionRequestHandler:f=>request=f,setPermissionCheckHandler:f=>check=f};
  const contents={},frame={},screen={display_id:"41"},other={display_id:"42"};
  installDisplayCapture(session,{getSources:async()=>[other,screen]},()=>state);
  const get=(audioRequested=false,f=frame)=>new Promise(resolve=>display({frame:f,videoRequested:true,audioRequested},resolve));
  const media=(mediaTypes,wc=contents,isMainFrame=true)=>new Promise(resolve=>request(wc,"media",resolve,{mediaTypes,isMainFrame}));
  const mic=(wc=contents)=>media(["audio"],wc);
  assert.equal(await media([]),false);
  assert.equal(await get(),null);
  state={id:41,contents,frame,microphone:false,system:false};
  assert.equal(await media([]),true);
  assert.equal(await media([],{}),false);
  assert.equal(await media([],contents,false),false);
  assert.equal(await media(undefined),false);
  assert.equal(await media(["video"]),false);
  assert.equal(await get(false,{}),null);assert.equal(await get(true),null);
  assert.deepEqual(await get(),{video:screen});
  assert.equal(await mic(),false);
  state.system=state.microphone=true;
  assert.equal(await media(["audio","video"]),false);
  assert.deepEqual(await get(true),{video:screen,audio:"loopback"});
  assert.equal(await mic(),true);assert.equal(await mic({}),false);
  assert.equal(check(contents,"media","file://",{mediaType:"video"}),false);
  const switching=get(); state=null; assert.equal(await switching,null);
});
test("WebM headers split across recorder callbacks preserve duration, data and order",async t=>{
  const expected=Buffer.from(firstBlock(stream).data);
  expected.writeDoubleBE(1250,firstBlock(stream).durationAt);
  for (const lengths of [[1,1,1,1,3,6,7],[2],[3],[5],[22,1,2],[28]]) {
    const name=await file(t),writer=await openMovie(name);
    let index=0;
    for(const n of lengths) {
      await writer.write(stream.subarray(index,index+n));
      index+=n;
    }
    await writer.write(stream.subarray(index));
    assert.equal(await writer.finish(1.25),expected.length);
    assert.deepEqual(await fs.readFile(name),expected);
  }
});
test("incomplete or invalid split WebM signatures leave no recording on disk",async t=>{
  const name=await file(t),writer=await openMovie(name);
  await writer.write(stream.subarray(0,2));
  assert.throws(()=>writer.write(Buffer.alloc(2)),/WebM/);
  await assert.rejects(writer.finish(1),/WebM/);
  await assert.rejects(fs.stat(name),{code:"ENOENT"});
});
test("the first chunk is written promptly even on unusual WebM layouts",async t=>{
  const name=await file(t),writer=await openMovie(name);
  const data=Buffer.concat([stream.subarray(0,8),Buffer.alloc(65536)]);
  await writer.write(data);
  assert.equal((await fs.stat(name)).size,data.length);
  assert.equal(await writer.finish(1),data.length);
  assert.deepEqual(await fs.readFile(name),data);
});
