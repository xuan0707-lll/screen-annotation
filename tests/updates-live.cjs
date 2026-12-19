"use strict";
// Launched by the packaged EXE in a disposable, extracted copy only. The
// published ZIP keeps its original entry point, metadata and all files intact.
const {app, BrowserWindow, dialog}=require("electron");
const fs=require("node:fs");
const path=require("node:path");
const assert=require("node:assert/strict");
const {createHash}=require("node:crypto");
const {execFile}=require("node:child_process");
const {setTimeout:delay}=require("node:timers/promises");
if(process.platform!=="win32" || process.env.RUNNER_ENVIRONMENT!=="github-hosted" ||
   process.env.GITHUB_ACTIONS!=="true" || !app.isPackaged) throw Error("Only in the Windows release test VM");
const work=fs.mkdtempSync(path.join(process.env.RUNNER_TEMP,"update-"));
const folder=path.join(work,"更新测试 下载");
fs.mkdirSync(folder);
app.setPath("appData",work);
app.setPath("userData",work);
app.setPath("downloads",folder);
let step="startup";
const fail=e=>{console.error("Failure in",step,e.stack||e);app.exit(1)};
dialog.showErrorBox=(title,body)=>fail(title+" "+body);
setTimeout(()=>fail("Test timed out"),240000);
const getWindow=kind=>BrowserWindow.getAllWindows().find(win=>win.webContents.getURL().endsWith("?kind="+kind));
async function until(label,fn,ms=15000) {
  step=label;
  const end=Date.now()+ms;
  do {
    const value=await fn();
    if(value)return value;
    await delay(150);
  } while(Date.now()<end);
  throw Error("Timeout waiting for "+label);
}

async function run(){
  assert.equal(app.getVersion(),"0.2.2");
  const tray=await until("tray",()=>getWindow("tray"));
  await until("automatic version notification",()=>tray.webContents.executeJavaScript(
    'document.getElementById("update-badge")?.offsetWidth>0'),85000);
  assert.deepEqual(fs.readdirSync(folder),[],"Automatic check must not download a ZIP");
  console.log("PASS automatic tray reminder without a download");
  await tray.webContents.executeJavaScript('document.getElementById("update-badge").click()');
  const settings=await until("settings",()=>getWindow("settings"));
  const js=code=>settings.webContents.executeJavaScript(code,true);
  const click=id=>js('document.getElementById('+JSON.stringify(id)+').click()');
  const waitFor=(phase,timeout)=>until(phase,async()=>{
    const s=await js("window.tray.updateState()");
    if(["failed","error"].includes(s.phase))throw Error(s.message);
    return s.phase===phase && await js('document.getElementById("updates").dataset.phase')===phase && s;
  },timeout);
  const first=await waitFor("available");
  assert.equal(first.target,"win-x64");
  assert.equal(first.current,"0.2.2");
  await js('window.phases=[];window.tray.onUpdate(s=>phases.push(s.phase));true');
  await click("update-again");
  await until("manual recheck",()=>js('phases.includes("checking") && phases.includes("available")'),45000);
  const next=await waitFor("available");
  assert.equal(next.name,"Screen-Annotation-v"+next.version+"-win-x64.zip");
  console.log("PASS live anonymous update check",next.name);
  await click("update-action");
  const done=await waitFor("ready",120000);
  const states=await js("Array.from(new Set(phases))");
  for(const phase of ["downloading","verifying","ready"])assert(states.includes(phase));
  assert.equal(done.file,path.join(folder,next.name));
  const hash=createHash("sha256");
  for await (const chunk of fs.createReadStream(done.file))hash.update(chunk);
  assert.equal(hash.digest("hex"),next.hash);
  if(next.version==="0.2.3")assert.equal(next.hash,"05f558502fa12f0c8796b8ad4607ffba865204366724010a11eeeee743a91bfd");
  assert.match(fs.readFileSync(done.file+":Zone.Identifier","utf8"),/ZoneId=3/i);
  await until("cleanup",()=>fs.readdirSync(folder).length===1);
  console.log("PASS native download",fs.statSync(done.file).size,"bytes, SHA256",next.hash,"ZoneId=3");
  step="show the exact ZIP in Windows Explorer";
  await click("update-action");
  const script=`
    for($i=0; $i -lt 35; $i++){
      $shell = New-Object -ComObject Shell.Application
      foreach($w in $shell.Windows()){
        foreach($item in $w.Document.SelectedItems()){
          if ($item.Path -eq $env:EXPECTED_ZIP) { Write-Output 'selected'; exit 0 }
        }
      }
      Start-Sleep -Milliseconds 400
    }
    exit 1`;
  const {stdout}=await require("node:util").promisify(execFile)("powershell.exe",
    ["-NoProfile","-NonInteractive","-Command",script],
    {timeout:25000,env:{...process.env,EXPECTED_ZIP:done.file}});
  assert.equal(stdout.trim(),"selected");
  console.log("PASS Explorer selected the verified ZIP in the download folder");
  app.exit(0);
}
require("./main.cjs");
app.whenReady().then(run).catch(fail);
