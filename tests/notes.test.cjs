"use strict";

// Run with node --test tests/notes.test.cjs. No Electron, screen, audio
// hardware, network or private recordings. Only temporary text is used.
const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const vm = require("node:vm");
const notes = require("../recording-notes.cjs");
const point = (time, shape="box") => ({kind:"mark",shape,time});
const segment = (start,end,number=1) => ({kind:"range",start,end,number});
const speech = (start,end,text) => ({start,end,text});
// Windows grants access through inherited NTFS ACLs. Node synthesizes mode
// bits there, so inspect the actual inherited file access rules instead.
async function checkPermissions(file) {
  const stat=await fs.stat(file);
  assert(stat.isFile());
  if (process.platform!=="win32") return assert.equal(stat.mode & 0o077,0);
  const result=require("node:child_process").execFileSync("powershell.exe",[
    "-NoProfile","-NonInteractive","-Command",
    '$ErrorActionPreference="Stop"; $acl=[System.IO.File]::GetAccessControl($env:NOTES_FILE); $sid=[System.Security.Principal.SecurityIdentifier]; ' +
    'if ($acl.AreAccessRulesProtected -or ($acl.GetAccessRules($false,$true,$sid).Count -lt 1)) {throw "Missing inherited ACL"}; ' +
    'if ($acl.GetAccessRules($true,$false,$sid).Count) {throw "Unexpected explicit access grant"}; "inherited"'
  ],{encoding:"utf8",windowsHide:true,env:{...process.env,NOTES_FILE:file}});
  assert.equal(result.trim(),"inherited");
}
async function sample(t) {
  const dir=await fs.mkdtemp(path.join(__dirname,".notes-test-"));
  t.after(()=>fs.rm(dir,{force:true,recursive:true}));
  return path.join(dir,"示例 录屏.mp4");
}

// Exercise the same asynchronous coordinator used by the app. Load only
// this pure function, never the Electron entry point (which hooks shortcuts).
async function coordinator(runRecordingHelper) {
  const main=await fs.readFile(path.join(__dirname,"../main.cjs"),"utf8");
  const start=main.indexOf("async function transcribeRecording(");
  const stop=main.indexOf("\n}",start);
  assert(start>=0 && stop>start,"Recording coordinator moved. Update this test fixture.");
  const helper=main.indexOf("async function saveNotes(");
  assert(helper>=0 && helper<start);
  const save=main.slice(helper,main.indexOf("\n}",helper)+2);
  return vm.runInNewContext(save+"\n("+main.slice(start,stop+2)+")",{notes,fs,runRecordingHelper,pictures:new Map()});
}

test("a partial microphone track keeps its warning after the transcript arrives",async t=>{
  const file=await sample(t), draft=notes.createNotes([point(0)],6);
  const run=await coordinator(async()=>({stdout:JSON.stringify([speech(.2,3,"这句口述仍然要保留。")])}));
  await run(file,file,{organize:false},draft,false,"麦克风音轨可能不完整，请核对口述。");
  const saved=await notes.readNotes(file);
  assert.match(saved.message,/麦克风音轨可能不完整/);
  assert.equal(saved.rows[0].text,"这句口述仍然要保留。");
});

test("screen marks carry time, color, shape, position and dimensions in chronological order",()=>{
  const {rows}=notes.createNotes([
    {kind:"mark",shape:"text",time:7.6,label:"菜单靠右"},
    {kind:"mark",shape:"box",colorName:"红色",time:3.78,x:.246,y:.5,width:.15,height:.211},
    segment(4.4,6.7),{kind:"unrecognized"},null
  ]);
  assert.deepEqual(rows.map(row=>[row.start,row.end]),[[3.78,3.78],[4.4,6.7],[7.6,7.6]]);
  assert.match(rows[0].label,/红色.*框选.*距左 25%.*距顶 50%.*宽 15%.*高 21%/);
  assert.match(rows[2].label,/菜单靠右/);
  assert.ok(rows.every(row=>!row.text && !row.unmatched));
});
test("unclosed range remains a single timestamp until the user supplies its end",async t=>{
  const file=await sample(t);
  const draft=notes.createNotes([segment(3.125,undefined,2)]);
  assert.match(notes.markdown(draft.rows),/0:03\.125 · 片段 2 · 终点待补/);
  assert.equal(draft.rows[0].end,3.125);
  draft.rows[0].end=6.75;
  await notes.writeNotes(file,draft);
  const result=await notes.readNotes(file);
  assert.doesNotMatch(result.rows[0].label,/终点待补/);
  const md=await fs.readFile(file+".md","utf8");
  assert.doesNotMatch(md,/终点待补/);
  assert.match(md,/0:03\.125 – 0:06\.750 · 片段 2/);
});
test("explicit time ranges beat nearby points, with the narrowest overlapping range first",()=>{
  const draft=notes.createNotes([point(4.2),segment(1,9),segment(4,5,2)]);
  const rows=notes.attachSpeech(draft,[
    speech(5,6,"展开下一项。"),speech(4.25,4.92,"停在箭头处。"),speech(1.2,3,"先看菜单，")
  ]);
  assert.deepEqual(rows.map(r=>r.text),["先看菜单，展开下一项。","停在箭头处。",""]);
});
test("a word immediately before a new arrow attaches to it instead of an old point",()=>{
  const draft=notes.createNotes([point(4.5),point(8,"arrow")]);
  const rows=notes.attachSpeech(draft,[speech(4.6,5,"看这里"),speech(7.7,7.9,"第二处")]);
  assert.deepEqual(rows.map(r=>r.text),["看这里","第二处"]);
});
test("fragmented speech keeps punctuation, Latin word spaces and distant unmarked phrases",()=>{
  const rows=notes.attachSpeech(notes.createNotes([point(2)]),[
    speech(20,21,"另一条要求"),speech(2.5,2.7,"Kit"),speech(2.71,3.2," 的界面 ，要清楚。"),
    speech(2.2,2.4,"Screen"),speech(2,2.1,"参考"),speech(16,16.3,"说"),speech(15,15.9,"补充"),
    speech(19.2,19.6,"")
  ]);
  assert.equal(rows[0].text,"参考Screen Kit 的界面，要清楚。");
  assert.deepEqual(rows.slice(1).map(r=>[r.start,r.end,r.text,r.unmatched]),[
    [15,16.3,"补充说",true],[20,21,"另一条要求",true]
  ]);
  const md=notes.markdown(rows);
  assert.match(md,/## 未关联口述[\s\S]*补充说[\s\S]*另一条要求/);
  assert.equal(md.split("## 未关联口述").length,2);
});
test("a long single-character transcript keeps the final request beyond token 2000",()=>{
  const lines=Array.from({length:2301},(_,i)=>speech(i/4,(i+1)/4,i===2300?"最后一句":"字"));
  const rows=notes.attachSpeech(notes.createNotes([]),lines);
  const all=rows.map(r=>r.text).join("");
  assert.equal(all.length,2304);
  assert.equal(all.slice(-4),"最后一句");
  assert.equal(rows.at(-1).end,575.25);
});
test("file pair round-trips three edits, a deletion and a minute rollover without touching the video",async t=>{
  const file=await sample(t);
  await fs.writeFile(file,"仅用于核对原文件未更改");
  assert.deepEqual(notes.companions(file),[file+".md",file+".json"]);
  assert.deepEqual(notes.companions(file+".png"),[]);
  assert.deepEqual((await notes.readNotes(file)).rows,[]);
  const draft=notes.createNotes([point(1),point(7,"ellipse"),point(59.9998,"arrow")]);
  draft.rows=notes.attachSpeech(draft,[speech(21,22,"不要保留这一段")]);
  await notes.writeNotes(file,draft);
  const first=await notes.readNotes(file);
  assert.equal(first.rows.length,4);
  const edits=first.rows.filter(r=>!r.unmatched).map((r,i)=>({...r,text:"已编辑 "+(i+1)}));
  edits[1].start=6.2; edits[1].end=10;
  await notes.writeNotes(file,{rows:edits,message:"已保存"});
  const saved=await notes.readNotes(file);
  assert.deepEqual(saved.rows,edits);
  const md=await fs.readFile(file+".md","utf8");
  assert.equal(md,notes.markdown(saved.rows));
  assert.match(md,/0:06\.200 – 0:10\.000/);
  assert.match(md,/1:00\.000/);
  assert.doesNotMatch(md,/未关联口述|不要保留/);
  assert.equal(await fs.readFile(file,"utf8"),"仅用于核对原文件未更改");
  for (const item of notes.companions(file)) await checkPermissions(item);
  assert.deepEqual((await fs.readdir(path.dirname(file))).sort(),[file,file+".md",file+".json"].map(f=>path.basename(f)).sort());
});
test("asynchronous coordinator starts with a readable draft and only requests the microphone track",async t=>{
  const file=await sample(t),draft=notes.createNotes([point(3)]);
  const before="正在本机转写麦克风口述…";
  await notes.writeNotes(file,{...draft,message:before});
  let release;
  const ready=new Promise(resolve=>{release=resolve});
  const requests=[];
  const run=await coordinator(async args=>{
    requests.push(Array.from(args));
    await ready;
    return {stdout:JSON.stringify([speech(3.25,4,"菜单再慢一点。")])};
  });
  const pending=run(file,file,{organize:false},draft,false);
  const initial=await notes.readNotes(file);
  assert.equal(initial.message,before);
  assert.equal(initial.rows[0].text,"");
  release();
  await pending;
  const result=await notes.readNotes(file);
  assert.deepEqual(requests,[["transcribe",file,"mic","zh-Hans"]]);
  assert.equal(result.rows[0].text,"菜单再慢一点。");
  assert.match(await fs.readFile(file+".md","utf8"),/菜单再慢一点/);
});
test("local organization handles only matched requests and preserves unrelated speech",async t=>{
  const file=await sample(t),draft=notes.createNotes([segment(1,3)]);
  const run=await coordinator(async ([method,input])=>{
    if(method==="transcribe") return {stdout:JSON.stringify([speech(1,2,"呃，菜单晚点开。"),speech(16,18,"还想要暗色。")])};
    assert.equal(method,"organize");
    assert.deepEqual(JSON.parse(await fs.readFile(input,"utf8")),["呃，菜单晚点开。"]);
    return {stdout:JSON.stringify(["延后展开菜单。"])};
  });
  await run(file,file,{organize:true},draft,false);
  const result=await notes.readNotes(file);
  assert.deepEqual(result.rows.map(r=>r.text),["延后展开菜单。","还想要暗色。"]);
  assert.equal(result.rows[1].unmatched,true);
  await assert.rejects(fs.stat(file+".transcript-input"),{code:"ENOENT"});
});
test("local model failures preserve original speech and manual time marks",async t=>{
  const file=await sample(t);
  for (const failed of ["transcribe","organize"]) {
    const draft=notes.createNotes([segment(2,8)]);
    const run=await coordinator(async ([method])=>{
      if (method===failed) throw new Error("模拟本地模型不可用");
      return {stdout:JSON.stringify([speech(3,4,"保留我的原话。")])};
    });
    await run(file,file,{organize:true},draft,false);
    const saved=await notes.readNotes(file);
    assert.match(saved.message,/不可用/);
    assert.equal(saved.rows[0].text,failed==="organize"?"保留我的原话。":"");
    assert.deepEqual([saved.rows[0].start,saved.rows[0].end],[2,8]);
  }
});

test("three simultaneous saves of one recording never corrupt another or lose the final edit",async t=>{
  const file=await sample(t);
  const sibling=path.join(path.dirname(file),"另一个视频.mp4");
  await Promise.all([1,2,3].flatMap(index=>[file,sibling].map(destination=>
    notes.writeNotes(destination,{rows:[speech(1,3,path.basename(destination)+" 第"+index+"次修改")]}))));
  for (const destination of [file,sibling]) {
    const state=await notes.readNotes(destination);
    assert.equal(state.rows[0].text,path.basename(destination)+" 第3次修改");
    assert.equal(await fs.readFile(destination+".md","utf8"),notes.markdown(state.rows));
  }
  assert.equal((await fs.readdir(path.dirname(file))).length,4);
});

test("new recordings split by mark onset even across long silences and word boundaries",()=>{
  const draft=notes.createNotes([
    point(122,"arrow"),null,segment(61,62),{...point(61),x:.2,y:.3,width:.1,height:.5},
    {kind:"click",time:87},point(NaN),point(-1),point(211)
  ],210);
  const rows=notes.attachSpeech(draft,[
    speech(122,122.25,"按钮"),speech(209,210,"换色。"),speech(60.8,61,"先看画面。"),
    speech(61,61.1,"旋转"),speech(121.95,122.1,"。"),speech(116,118,"要慢一点")
  ]);
  assert.deepEqual(rows.map(r=>[r.start,r.end,r.text,r.label,r.unmatched]),[
    [61,122,"旋转要慢一点。","标记 1",false],
    [122,210,"按钮换色。","标记 2",false],
    [0,61,"先看画面。","开场说明",true]
  ]);
  const text=notes.markdown(rows);
  assert.match(text,/开场说明[\s\S]+1:01\.000 – 2:02\.000 · 标记 1[\s\S]+2:02\.000 – 3:30\.000 · 标记 2/);
  assert.doesNotMatch(text,/距左|距顶|宽 \d+%|高 \d+%/);
});

test("no marks retain an uninterrupted voice note and silent marks still produce cards",()=>{
  const noMarks=notes.attachSpeech(notes.createNotes([],65),[speech(2,3,"开头，"),speech(60,63,"结束。")]);
  assert.equal(noMarks.length,1);
  assert.deepEqual([noMarks[0].start,noMarks[0].end,noMarks[0].label,noMarks[0].text],
    [0,65,"录屏口述","开头，结束。"]);
  const quiet=notes.attachSpeech(notes.createNotes([point(0),point(3),point(4),point(8)],9),[
    speech(0,1,"第一处"),speech(8,9,"最后一处")
  ]);
  assert.deepEqual(quiet.map(r=>r.text),["第一处","","","最后一处"]);
  assert.deepEqual(quiet.map(r=>r.end),[3,4,8,9]);
});

// Minimal marker bytes serve only to check the data URL envelope and round trip.
const jpg = (...bytes) => "data:image/jpeg;base64," +
  Buffer.from([0xff,0xd8,0xff,...bytes,0xff,0xd9]).toString("base64");
const example = n => ({thumb:jpg(1,n),full:jpg(2,3,n),time:n});

test("merged picture cards survive edits, link to matching exports and copy only text",async t=>{
  const file=path.join(path.dirname(await sample(t)),"批注-1797350000000-9c67ae26.mp4");
  const draft=notes.createNotes([1,2,3].map(n=>({...point(n),image:example(n)})),5);
  draft.rows=notes.attachSpeech(draft,[speech(1,1.5,"图标"),speech(2,2.5,"走这条线"),speech(3,3.5,"按钮")]);
  await notes.writeNotes(file,draft);
  const oldPictures=notes.pictures(file,draft.rows);
  const [first,second,third]=draft.rows;
  const merged={...first,end:second.end,text:first.text+second.text,images:[...first.images,...second.images]};
  await notes.writeNotes(file,{rows:[merged,{...third,label:"标记 2"}]});
  const {rows}=await notes.readNotes(file);
  assert.deepEqual(rows[0].images,[example(1),example(2)]);
  assert.deepEqual(rows[1].images,[example(3)]);
  const md=await fs.readFile(file+".md","utf8");
  const output=notes.imageFiles(file,rows);
  assert.deepEqual(output.map(img=>img.name),["1-1","1-2","2"].map(n=>"批注-1797350000000-9c67ae26-标记"+n+".jpg"));
  output.forEach((img,i)=>{
    assert.equal("data:image/jpeg;base64,"+img.data.toString("base64"),example(i+1).full);
    assert.ok(md.includes("]("+img.name+")"));
  });
  assert.equal(md,notes.markdown(rows,file));
  assert.doesNotMatch(md,/base64/);
  assert.doesNotMatch(notes.markdown(rows),/base64|\.jpg/);
  assert.match(notes.markdown(rows),/图标走这条线/);
  const pictures=notes.pictures(file,rows);
  assert.deepEqual(pictures,output.map(item=>path.join(path.dirname(file),item.name)));
  for (const [i,filename] of pictures.entries()) {
    assert.deepEqual(await fs.readFile(filename),output[i].data);
    await checkPermissions(filename);
  }
  for (const removed of oldPictures.filter(file=>!pictures.includes(file))) {
    await assert.rejects(fs.stat(removed),{code:"ENOENT"});
  }
});

test("invalid image payloads never become export paths and a missing image cannot renumber later ones",()=>{
  const file="../bad/带 空格](目录).mp4";
  const rows=notes.cleanRows([
    {label:"标记 1",text:"保留文字",images:[
      {full:"file:///tmp/x"},{full:"data:image/jpeg;base64,/9j/1234"},
      {full:"data:image/jpeg;base64,/9j/===="},{full:"data:image/jpeg;base64,/9j/"+"i".repeat(12*1024*1024)}
    ]},
    {label:"标记 2",images:[{...example(2),thumb:"https://example.invalid/",name:"../别的文件"}]}
  ]);
  assert.equal(rows[0].text,"保留文字");
  assert.equal(rows[0].images.length,0);
  assert.equal(rows[1].images[0].thumb,"");
  const output=notes.imageFiles(file,rows);
  assert.equal(output.length,1);
  assert.match(output[0].name,/^录屏-[0-9a-f]{16}-标记2\.jpg$/);
  assert.doesNotMatch(notes.markdown(rows,file),/别的文件|file:|路径|\/tmp/);
});
