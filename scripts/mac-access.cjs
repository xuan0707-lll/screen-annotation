"use strict";
// Mac updates must match the identity trusted by macOS, not just the visible
// product name. This tool does not copy applications or change TCC settings.
const fs=require("node:fs");
const path=require("node:path");
const os=require("node:os");
const {spawnSync}=require("node:child_process");
const {build}=require("../package.json");

function run(file,args) {
  const r=spawnSync(file,args,{encoding:"utf8",timeout:20000});
  if(r.error)throw r.error;
  if(r.status!==0)throw Error(r.stderr.trim() || file+" failed");
  return [r.stdout,r.stderr].join("\n").trim();
}
function inspect(app,exec=run) {
  const file=path.join(app,"Contents/Info.plist");
  const id=exec("/usr/bin/plutil",["-extract","CFBundleIdentifier","raw","-o","-",file]);
  if(id!==build.appId)throw Error("应用标识不匹配，请核对安装路径。");
  exec("/usr/bin/codesign",["--verify","--deep","--strict",app]);
  const info=exec("/usr/bin/codesign",["-d","-r-",app]);
  const requirement=info.match(/^(?:# )?designated => (.+)$/m)?.[1]?.trim();
  if(!requirement)throw Error("无法核对 macOS 用来识别该应用的签名要求。");
  return requirement;
}
function checkUpdate(installed,candidate,exec=run) {
  const oldRule=inspect(installed,exec), newRule=inspect(candidate,exec);
  try {
    // Verify in both directions. Future updates must keep the same trust
    // boundary, even if the certificate or code hashes change.
    exec("/usr/bin/codesign",["--verify","--strict","-R","="+oldRule,candidate]);
    exec("/usr/bin/codesign",["--verify","--strict","-R","="+newRule,installed]);
  } catch(e) {
    throw Error("禁止直接覆盖。新版与已装版的签名身份不兼容，现有截屏等权限可能失效。请保留原版，单独安排首次签名迁移。",{cause:e});
  }
}
function checkAccess(before,after) {
  if(!after?.native || !after.registered || !after.screen)
    throw Error("原生组件、截图权限或快捷键不可用，请恢复可用版本。");
  if((before?.ink && !after.ink) || (before?.mic==="granted" && after.mic!=="granted") ||
      (before?.external && !after.external) || (before?.accelerator && before.accelerator!==after.accelerator))
    throw Error("更新后原有权限或快捷键状态发生变化，请恢复可用版本。");
}
function installedApp() {
  const found=[path.join(os.homedir(),"Applications"),"/Applications"]
    .map(dir=>path.join(dir,build.productName+".app")).filter(p=>fs.existsSync(p));
  if(found.length!==1 || fs.realpathSync(found[0])!==found[0])
    throw Error("无法确定唯一安装位置，请核对当前运行的屏幕批注。");
  return found[0];
}
function localSigningIdentity(app,exec=run) {
  const rule=inspect(app,exec);
  if(/^cdhash\b/.test(rule))
    throw Error("已装版使用临时签名，直接覆盖会丢失原授权。本机首次改用固定签名须另行安排，当前应用保持不变。");
  const signed=exec("/usr/bin/codesign",["-dv","--verbose=4",app]);
  const name=signed.match(/^Authority=(Apple Development: .+)$/m)?.[1];
  if(!name)throw Error("当前应用没有可沿用的 Apple Development 签名，不能改用其他身份。");
  const identities=exec("/usr/bin/security",["find-identity","-v","-p","codesigning"]);
  const matches=[...identities.matchAll(/^\s*\d+\) ([A-F\d]{40}) "([^"]+)"/gmi)].filter(m=>m[2]===name);
  if(matches.length!==1)throw Error("无法唯一确定原签名证书，已停止本机打包。");
  return matches[0][1];
}
function liveStatus(app) {
  const data=path.join(os.homedir(),"Library/Application Support/screen-annotation-preview");
  const file=path.join(data,"shortcut/launch-check.json");
  const exe=path.join(app,"Contents/MacOS",build.productName);
  const pid=Number(fs.readlinkSync(path.join(data,"SingletonLock")).match(/-(\d+)$/)?.[1]);
  if(!pid || run("/bin/ps",["-p",String(pid),"-o","comm="])!==exe)
    throw Error("当前运行实例与安装路径不一致。");
  const previous=fs.statSync(file,{throwIfNoEntry:false,bigint:true})?.mtimeNs;
  run(exe,["--check-shortcut","--background"]);
  const signal=new Int32Array(new SharedArrayBuffer(4));
  for(let i=0;i<50;i++){
    if(fs.statSync(file,{throwIfNoEntry:false,bigint:true})?.mtimeNs!==previous){
      let state;
      try{state=JSON.parse(fs.readFileSync(file,"utf8"))}catch{}
      if(state?.pid===pid && state.kind==="warm")return state;
    }
    Atomics.wait(signal,0,0,100);
  }
  throw Error("没有收到当前实例的新诊断，无法确认权限。");
}
if(require.main===module){
  try{
    const [mode,arg]=process.argv.slice(2);
    if(process.platform!=="darwin")throw Error("仅适用于 macOS。");
    const app=installedApp();
    if(mode==="check" && arg){
      checkUpdate(app,path.resolve(arg));
      console.log("签名身份兼容，尚未替换应用。");
    }else if(mode==="status"){
      inspect(app);
      const now=liveStatus(app);
      console.log(JSON.stringify(now));
      checkAccess(arg ? JSON.parse(fs.readFileSync(arg,"utf8")) : null,now);
    }else throw Error("用法：mac-access.cjs check <候选应用> 或 status [更新前诊断.json]");
  }catch(e){console.error(e.message);process.exitCode=1}
}
module.exports={inspect,checkUpdate,checkAccess,installedApp,localSigningIdentity};
