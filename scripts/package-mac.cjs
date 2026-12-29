const path=require("node:path"), fs=require("node:fs"), {execFileSync}=require("node:child_process"),crypto=require("node:crypto");
const desktop=path.resolve(__dirname,".."), pkg=require("../package.json");
const local=process.argv.includes("--local");
const {checkUpdate,installedApp,localSigningIdentity}=require("./mac-access.cjs");
const plan=local ? null : require("./release-files.cjs").packagePlan(desktop,pkg,"mac-arm64");
const asar=require("@electron/asar");
const runtimeRoot=process.env.ELECTRON_DIST || path.join(desktop,"node_modules/electron/dist");
const runtime=path.join(runtimeRoot,"Electron.app");
if (process.platform!=="darwin" || process.arch!=="arm64") throw Error("请在 Apple 芯片 Mac 上构建");
// Keep development signing separate from public distribution. Resolve the
// current identity before building anything and never fall back to ad hoc.
const current=local ? installedApp() : null;
const identity=local ? localSigningIdentity(current) : "-";
// A local patch can reuse the verified install's pinned Electron runtime
// when the dev dependency has no dist/. Always replace app code and native tools.
const reuse=local && !process.env.ELECTRON_DIST && !fs.existsSync(runtime);
const runtimePlist=reuse
  ? path.join(current,"Contents/Frameworks/Electron Framework.framework/Versions/A/Resources/Info.plist")
  : path.join(runtime,"Contents/Info.plist");
const installed=execFileSync("plutil",["-extract",reuse?"CFBundleVersion":"CFBundleShortVersionString","raw","-o","-",runtimePlist],{encoding:"utf8"}).trim();
if(installed!==pkg.devDependencies.electron)throw Error("Electron 版本与锁定的构建版本不符。");
const name=pkg.build.productName;
const outputDir=path.join(desktop,local?"dist":"release");
const target=path.join(outputDir,local?name+".app":plan.name);
if(fs.existsSync(target))throw Error("该版本安装包已存在，请先核对版本。");
const tmp=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"annotation-zip-"));
const app=path.join(tmp,name+".app"),resources=path.join(app,"Contents/Resources");
const run=(bin,...args)=>execFileSync(bin,args,{stdio:"inherit"});
async function build(){
 if(local)run("sh",path.join(desktop,"native/build.sh"));
 run("/usr/bin/ditto",reuse?current:runtime,app);
 const stage=path.join(tmp,"sources");fs.mkdirSync(path.join(stage,"icons"),{recursive:true});
 for(const file of pkg.build.files){
  fs.copyFileSync(path.join(desktop,file),path.join(stage,file));
 }
 const {name:appName,version,main}=pkg;
 fs.writeFileSync(path.join(stage,"package.json"),JSON.stringify({name:appName,productName:name,version,main}));
 const output=path.join(resources,"app.asar");
 await asar.createPackage(stage,output);
 const entry=JSON.parse(asar.extractFile(output,"package.json")).main;
 if(!asar.extractFile(output,entry).equals(fs.readFileSync(path.join(desktop,entry))))throw Error("入口文件缺失");

 const integrity=crypto.createHash("sha256").update(asar.getRawHeader(output).headerString).digest("hex");
 const mac=path.join(app,"Contents/MacOS");
 if(!reuse)fs.renameSync(path.join(mac,"Electron"),path.join(mac,name));
 for (const f of pkg.build.mac.extraResources)fs.copyFileSync(path.join(desktop,f.from),path.join(resources,f.to));
 fs.copyFileSync(path.join(desktop,pkg.build.mac.icon),path.join(resources,"Annotation.icns"));
 const plist=path.join(app,"Contents/Info.plist");
 const info=JSON.parse(execFileSync("plutil",["-convert","json","-o","-",plist]));
 delete info.CFBundleURLTypes;delete info.NSAppleEventsUsageDescription;
 Object.assign(info,pkg.build.mac.extendInfo,{
  CFBundleDisplayName:name,CFBundleName:name,CFBundleExecutable:name,CFBundleIdentifier:pkg.build.appId,CFBundleIconFile:"Annotation.icns",
  CFBundleShortVersionString:pkg.version, CFBundleVersion:pkg.build.buildVersion||pkg.version,LSMinimumSystemVersion:pkg.build.mac.minimumSystemVersion,LSUIElement:true,
  NSHumanReadableCopyright:"屏幕批注 · 本地构建",
  ElectronAsarIntegrity:{...info.ElectronAsarIntegrity,"Resources/app.asar":{algorithm:"SHA256",hash:integrity}}
 });
 fs.writeFileSync(plist,JSON.stringify(info));run("plutil","-convert","xml1",plist);
 // Each Electron subprocess uses its own bundle identifier.
 const frameworks=path.join(app,"Contents/Frameworks");
 for(const pkgName of fs.readdirSync(frameworks).filter(n=>n.endsWith(".app"))){
  const file=path.join(frameworks,pkgName,"Contents/Info.plist");
  const meta=JSON.parse(execFileSync("plutil",["-convert","json","-o","-",file]));
  const id=meta.CFBundleIdentifier.replace(/^com\.github\.Electron/i,pkg.build.appId);
  run("plutil","-replace","CFBundleIdentifier","-string",id,file);
 }
 run("codesign","--force",...(reuse?[]:["--deep"]),"--sign",identity,"--timestamp=none",app);
 run("codesign","--verify","--deep","--strict",app);
 if(local){
   checkUpdate(current,app);
   fs.mkdirSync(outputDir,{recursive:true});
   fs.cpSync(app,target,{recursive:true,force:false,errorOnExist:true,verbatimSymlinks:true});
   checkUpdate(current,target);
   console.log("本机候选包通过签名核对，尚未安装。",target);
   return;
 }
 const folder=path.join(tmp,plan.title);
 fs.mkdirSync(folder);
 fs.renameSync(app,path.join(folder,name+".app"));
 for(const script of ["启用退出后快捷键.command","停用退出后快捷键.command"]){
   const dest=path.join(folder,script);
   fs.copyFileSync(path.join(desktop,"native",script),dest);
   fs.chmodSync(dest,0o755);
 }
 fs.mkdirSync(path.join(folder,"docs"),{recursive:true});
 for(const file of plan.files)fs.copyFileSync(path.join(desktop,file),path.join(folder,file));
 const ext=path.join(folder,"网页联动");
 fs.mkdirSync(ext);
 for (const file of ["manifest.json","worker.js","page-pause.js"]) {
   fs.copyFileSync(path.join(desktop,"网页联动",file),path.join(ext,file));
 }
 const notices=path.join(folder,"Electron许可");
 fs.mkdirSync(notices);
 for(const file of ["LICENSE","LICENSES.chromium.html"])fs.copyFileSync(path.join(runtimeRoot,file),path.join(notices,file));
 const zip=path.join(tmp,"build.zip");
 run("/usr/bin/ditto","-c","-k","--norsrc","--keepParent",folder,zip);
 fs.mkdirSync(outputDir,{recursive:true});
 fs.copyFileSync(zip,target,fs.constants.COPYFILE_EXCL);
 console.log(target,crypto.createHash("sha256").update(fs.readFileSync(target)).digest("hex"));
}
build().catch(err=>{console.error(err);process.exitCode=1})
 .finally(()=>fs.rmSync(tmp,{recursive:true,force:true}));
