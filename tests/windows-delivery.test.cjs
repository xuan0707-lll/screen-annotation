"use strict";

// Exercise the production IPC routes against real, throwaway files. Clipboard,
// Explorer and OLE are inert here; the hosted desktop test covers real drops.
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"), os=require("node:os"), path=require("node:path");
const {EventEmitter}=require("node:events");
const {createRequire}=require("node:module");

function setup(t,{temporary=false}={}) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"win-drop-"));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const archivePath=path.join(dir,"已保留");
  fs.mkdirSync(archivePath);
  const create=name=>{
    const file=path.join(temporary?dir:archivePath,name);
    fs.writeFileSync(file,name);
    return file;
  };
  const picture=create("批注-1-11111111.png"), movie=create("批注-2-aaaaaaaa.webm");
  const md=create(path.basename(movie)+".md"), mark=create("批注-2-aaaaaaaa-标记1.jpg");
  const received=[], notices=[], revealed=[], clipboard=[];
  const sender={startDrag:x=>received.push(x),send:(_,text)=>notices.push(text)};
  const app=Object.assign(new EventEmitter(),{getPath:()=>dir,setName(){},setPath(){},
    requestSingleInstanceLock:()=>true,whenReady:()=>new Promise(()=>{})});
  const ipcMain=Object.assign(new EventEmitter(),{handle(name,cb){this[name]=cb;}});
  const electron={app,ipcMain,protocol:{registerSchemesAsPrivileged(){}},
    nativeImage:{createFromPath:file=>({file,isEmpty:()=>false})},
    ClipboardItem:class { constructor(payload){this.payload=payload;} },
    clipboard:{write:async ([item])=>{
      const png=item.payload["image/png"];
      assert.equal(png.type,"image/png");
      clipboard.push(await png.text());
    }},
    shell:{showItemInFolder:file=>revealed.push(file)}};
  const main=path.join(__dirname,"..","main.cjs"), localRequire=createRequire(main);
  const start=new Function("require","__dirname","process","fixture",fs.readFileSync(main,"utf8")+`
    tray={webContents:fixture.sender};
    output=fixture.dir;
    archive=fixture.archivePath;
    files=[fixture.picture,fixture.movie];
    pictures.set(fixture.movie,[fixture.mark]);
    return {noteJobs,cleanWindowsHandoffs,preview:()=>previewing=true};`);
  const state=start(name=>name==="electron"?electron:localRequire(name),path.dirname(main),
    {platform:"win32",argv:[]},{sender,dir,archivePath,picture,movie,mark});
  const send=(channel,...args)=>ipcMain.emit(channel,{sender},...args);
  const drag=(file,kind="item",index)=>send("windows-drag",path.basename(file),kind,index);
  return {dir,picture,movie,md,mark,received,notices,revealed,clipboard,send,drag,ipcMain,sender,...state};
}

test("Windows: one tile sends only that file, even while a different file is transcribing",t=>{
  const h=setup(t);
  h.noteJobs.set(h.movie,Promise.resolve());
  h.drag(h.picture);
  h.drag(h.movie);
  assert.deepEqual(h.received.map(item=>item.file),[h.picture,h.movie]);
  assert(h.received.every(item=>!item.files && item.icon!==item.file && fs.existsSync(item.icon)));
  h.drag("","batch");
  assert.equal(h.received.length,2);
  assert.match(h.notices.at(-1),/转写/);
  h.noteJobs.clear();
  h.drag("","batch");
  assert.deepEqual(h.received.at(-1).files,[h.picture,h.movie,h.md,h.mark]);
});

test("Windows: single mark, notes-only and notes with video are distinct selections",t=>{
  const h=setup(t);
  h.drag(h.movie,"frame",0);
  assert.equal(h.received.length,0);
  h.preview();
  h.drag(h.movie,"frame",0);
  assert.equal(h.received[0].file,h.mark);
  h.send("drag-recording",path.basename(h.movie),false);
  assert.deepEqual(h.received[1].files,[h.md,h.mark]);
  h.send("drag-recording",path.basename(h.movie),true);
  assert.deepEqual(h.received[2].files,[h.movie,h.md,h.mark]);
  h.drag(h.movie,"frame",-1);
  h.drag(h.movie,"frame","0");
  h.drag(h.movie,"frame",9999);
  assert.equal(h.received.length,3);
});

test("Windows: the renderer cannot supply an arbitrary attachment or Explorer path",async t=>{
  const h=setup(t);
  const name=path.basename(h.picture);
  const reveal=h.ipcMain["windows-reveal"], copy=h.ipcMain["tray-copy-image"];
  assert.equal(reveal({sender:{}},name),false);
  assert.equal(reveal({sender:h.sender},h.picture),false);
  assert.equal(reveal({sender:h.sender},name),true);
  assert.deepEqual(h.revealed,[h.picture]);
  assert.equal(await copy({sender:h.sender},name),true);
  assert.deepEqual(h.clipboard,[name]);
  h.ipcMain.emit("windows-drag",{sender:{}},name,"item");
  h.send("windows-drag",h.picture,"item");
  h.send("windows-drag",name,"unknown");
  assert.equal(h.received.length,0);
  fs.unlinkSync(h.picture);
  h.drag(h.picture);
  assert.equal(h.received.length,0);
  assert.match(h.notices.at(-1),/失败/);
  h.drag(h.movie);
  assert.equal(h.received.length,1);
});

test("Windows: delayed receiver can read an auto-clean handoff, and only stale managed links expire",async t=>{
  const h=setup(t,{temporary:true});
  h.drag("","batch");
  const aliases=h.received[0].files;
  const folder=path.dirname(aliases[0]);
  assert.equal(path.dirname(folder),h.dir);
  assert.notEqual(folder,h.dir);
  for(const original of [h.picture,h.movie,h.md,h.mark]) fs.unlinkSync(original);
  const cleanup=()=>h.cleanWindowsHandoffs(fs.readdirSync(h.dir,{withFileTypes:true}));
  await cleanup();
  for (const alias of aliases) assert.equal(fs.readFileSync(alias,"utf8"),path.basename(alias));
  const other=path.join(h.dir,".handoff-win-AAAAAA");
  fs.mkdirSync(other);
  fs.writeFileSync(path.join(other,"unrelated.txt"),"not an attachment");
  for (const entry of [folder,other]) fs.utimesSync(entry,new Date(0),new Date(0));
  await cleanup();
  assert(!fs.existsSync(folder));
  assert(fs.existsSync(path.join(other,"unrelated.txt")));
});
