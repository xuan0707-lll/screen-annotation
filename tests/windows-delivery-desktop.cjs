"use strict";

// This runs only inside the ephemeral test VM, outside the release ZIP.
// The receiver is a different process using Windows OLE file drops. It
// checks actual files, not a spy on Electron's startDrag method.
const {screen,clipboard}=require("electron");
const fs=require("node:fs");
const path=require("node:path");
const assert=require("node:assert/strict");
const {setTimeout:delay}=require("node:timers/promises");
const run=require("node:util").promisify(require("node:child_process").execFile);

module.exports=async function verifyDelivery({tray,dir}){
  assert(process.platform==="win32" && process.env.GITHUB_ACTIONS==="true" &&
    process.env.RUNNER_ENVIRONMENT==="github-hosted","Hosted Windows test only");
  const evaluate=js=>tray.webContents.executeJavaScript(js,true);
  const files=fs.readdirSync(dir).filter(n=>n.endsWith(".png")).sort();
  assert.equal(files.length,2);
  const names=await evaluate("Array.from(document.querySelectorAll('#stack .thumbnail'),e=>e.dataset.name)");
  assert.deepEqual([...names].sort(),files);
  const latest=files.at(-1);
  const widthAndHeight=fs.readFileSync(path.join(dir,latest));
  const size={width:widthAndHeight.readUInt32BE(16),height:widthAndHeight.readUInt32BE(20)};
  clipboard.clear();
  await evaluate("document.querySelector('#win-copy-last').click()");
  for(let i=0;i<50 && !await clipboard.has("image/png");i++)await delay(100);
  const item=(await clipboard.read()).find(i=>i.types.includes("image/png"));
  assert(item,"Missing PNG in clipboard");
  const png=Buffer.from(await (await item.getType("image/png")).arrayBuffer());
  const actual=require("electron").nativeImage.createFromBuffer(png);
  assert.deepEqual(actual.getSize(),size,"The clipboard needs the full image, not a preview");
  clipboard.clear();
  console.log("Full-resolution screenshot on clipboard",size.width,size.height);

  const startDrag = tray.webContents.startDrag.bind(tray.webContents);
  tray.webContents.startDrag = item=>{
    const time=Date.now();
    console.log("Native drag started",item.files?.length||1,"cursor",screen.getCursorScreenPoint());
    try{return startDrag(item);}
    finally {console.log("Native drag returned after",Date.now()-time,"ms");}
  };
  await evaluate(`{
    window.transferEvents=[];
    for(const type of ["pointerdown","pointermove","dragstart","pointerup","click","pointercancel"]){
      document.addEventListener(type,e=>{
        if(e.type!=="pointermove" || e.buttons)transferEvents.push([type,e.target.id||e.target.className,e.buttons]);
      },true);
    }
    true;
  }`);
  for (const single of [true,false]) {
    const selector=single ? '#stack .thumbnail[data-name="'+latest+'"]' : '#win-drag-all';
    const offset=await evaluate(`(()=>{
      const t=document.querySelector(${JSON.stringify(selector)});
      const r=t.getBoundingClientRect();
      const x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2);
      if (!r.width || !r.height || !t.contains(document.elementFromPoint(x,y))) throw Error("Drag target covered");
      return {x,y};
    })()`);
    const b=tray.getContentBounds();
    const start=screen.dipToScreenPoint({x:b.x+offset.x,y:b.y+offset.y});
    console.log("Checking drag",selector,start);
    const {stdout}=await run("powershell.exe",["-NoProfile","-NonInteractive","-STA","-Command",
      fs.readFileSync(path.join(__dirname,"windows-drop.ps1"),"utf8")],
      {env:{...process.env,TRAY_X:String(start.x),TRAY_Y:String(start.y)},windowsHide:false,timeout:20000}).catch(async e=>{
      console.log("Mouse events",JSON.stringify(await evaluate("window.transferEvents.slice(-12)")));
      throw Error(e.stderr||e.message);
    });
    const got=JSON.parse(Buffer.from(stdout.trim().split(/\r?\n/).at(-1),"base64").toString("utf8"));
    assert.deepEqual(got.map(s=>path.basename(s)).sort(),single?[latest]:files);
    for (const file of got) {
      assert(path.isAbsolute(file));
      assert(fs.readFileSync(file).equals(fs.readFileSync(path.join(dir,path.basename(file)))));
    }
    console.log("Independent Windows receiver read",got.length,"PNG(s)",single?"from one tile":"from batch");
  }
  tray.webContents.startDrag=startDrag;
};
