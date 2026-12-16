const path=require("node:path"), fs=require("node:fs"), {execFileSync}=require("node:child_process"),crypto=require("node:crypto");
const desktop=path.resolve(__dirname,".."), pkg=require("../package.json");
const asar=require("@electron/asar");
const runtimeRoot=process.env.ELECTRON_DIST || path.join(desktop,"node_modules/electron/dist");
const runtime=path.join(runtimeRoot,"Electron.app");
if (process.platform!=="darwin" || process.arch!=="arm64") throw Error("请在 Apple 芯片 Mac 上构建");
const installed=execFileSync("plutil",["-extract","CFBundleShortVersionString","raw","-o","-",path.join(runtime,"Contents/Info.plist")],{encoding:"utf8"}).trim();
if(installed!==pkg.devDependencies.electron)throw Error("Electron 版本与锁定的构建版本不符。");
const name=pkg.build.productName;
const outputDir=path.join(desktop,"release");
const title="Screen-Annotation-v"+pkg.version+"-mac-arm64";
const target=path.join(outputDir,title+".zip");
if(fs.existsSync(target))throw Error("该版本安装包已存在，请先核对版本。");
const tmp=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"annotation-zip-"));
const app=path.join(tmp,name+".app"),resources=path.join(app,"Contents/Resources");
const run=(bin,...args)=>execFileSync(bin,args,{stdio:"inherit"});
async function build(){
 run("/usr/bin/ditto",runtime,app);
 const stage=path.join(tmp,"sources");fs.mkdirSync(path.join(stage,"icons"),{recursive:true});
 for(const file of pkg.build.files.filter(f=>!f.includes("*")).concat(["icons/TrayTemplate.png","icons/TrayTemplate@2x.png"])){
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
 fs.renameSync(path.join(mac,"Electron"),path.join(mac,name));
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
 run("codesign","--force","--deep","--sign","-","--timestamp=none",app);
 run("codesign","--verify","--deep","--strict",app);
 const folder=path.join(tmp,title);
 fs.mkdirSync(folder);
 fs.renameSync(app,path.join(folder,name+".app"));
 for(const script of ["启用退出后快捷键.command","停用退出后快捷键.command"]){
   const dest=path.join(folder,script);
   fs.copyFileSync(path.join(desktop,"native",script),dest);
   fs.chmodSync(dest,0o755);
 }
 const guides=["LICENSE","README.md","README.en.md","README.de.md","CHANGELOG.md","CHANGELOG.en.md","CHANGELOG.de.md",
   "屏幕批注使用说明.html","docs/使用说明.md","docs/Guide.en.md","docs/Anleitung.de.md",
   ...["主工具条","长图采集中","录屏准备","录制中","托盘","设置","录屏讲解预览","批量截图托盘","批量截图预览","长截屏实例"].map(name=>"docs/"+name+".png")];
 fs.mkdirSync(path.join(folder,"docs"),{recursive:true});
 for(const file of guides)fs.copyFileSync(path.join(desktop,file),path.join(folder,file));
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
