// The remote page has its own ephemeral session, no preload and no access
// to annotation IPC. Open only URLs or local video files chosen by the user.

const {randomUUID}=require('node:crypto');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const pagePause=require('./page-pause.js');
let source, chooser, lease;
function sourceID(){
  return source && !source.isDestroyed() && source.isVisible() && !source.isMinimized()
    ? Number(source.getMediaSourceId().split(':')[1])||0 : 0;
}
function run(target,id,on){
  return target.webContents.executeJavaScript('('+pagePause.toString()+')('+JSON.stringify(id)+','+on+')',true);
}
function release(){
  if(!lease)return;
  const {win,id,timer}=lease;
  lease=null;clearInterval(timer);
  if(!win.isDestroyed())void run(win,id,false).catch(()=>{});
}
async function pause(context,point){
  if(!context||context!==sourceID())return false;
  const pos=source.getContentBounds();
  if(point && (point.x<pos.x||point.x>=pos.x+pos.width||point.y<pos.y||point.y>=pos.y+pos.height))return false;
  if(lease)return true;
  const win=source,id=randomUUID();
  const record=lease={id,win,at:Date.now(),timer:setInterval(()=>{
    if(lease!==record)return;
    if(win.isDestroyed()||sourceID()!==context||Date.now()-record.at>60000)return release();
    void run(win,id,true).catch(release);
  },2200)};
  try{
    const result=await run(win,id,true);
    if(lease!==record)return false;
    if(!result?.ok){release();return false}
    return true;
  }catch{if(lease===record)release();return false}
}
function isolated(options){
  const win=new (require('electron').BrowserWindow)({...options,webPreferences:{
    partition:'annotate-'+randomUUID(),sandbox:true,contextIsolation:true,nodeIntegration:false,
    webSecurity:true,webviewTag:false,backgroundThrottling:false,disableDialogs:true
  }});
  const wc=win.webContents;
  wc.setWindowOpenHandler(()=>({action:'deny'}));
  wc.session.setPermissionRequestHandler((_wc,_permission,done)=>done(false));
  wc.session.setPermissionCheckHandler(()=>false);
  wc.session.on('will-download',e=>e.preventDefault());
  wc.on('will-attach-webview',e=>e.preventDefault());
  wc.on('will-redirect',(e,url)=>{if(!/^https?:\/\//i.test(url))e.preventDefault()});
  return win;
}
function show(url){
  if(source&&!source.isDestroyed())source.destroy();
  const win=source=isolated({width:1100,height:740,minWidth:420,minHeight:300,title:'录屏素材',show:false});
  win.webContents.on('will-navigate',(e,u)=>{if(!/^https?:\/\//i.test(u))e.preventDefault();release()});
  win.on('closed',()=>{if(lease?.win===win)release();if(source===win)source=null});
  win.on('minimize',release);
  win.webContents.on('page-title-updated',e=>e.preventDefault());
  win.setTitle('录屏素材    ·    按全局调起键开始批注');
  win.show();
  const opening=url.startsWith('file:')?win.loadFile(path.join(__dirname,'video-source.html'),{query:{src:url}}):win.loadURL(url);
  opening.catch(()=>{if(!win.isDestroyed()){win.close();require('electron').dialog.showErrorBox('无法打开素材','请检查网页地址或视频格式，再试一次。')}});
}
function choose(){
  if(chooser&&!chooser.isDestroyed())return chooser.focus();
  const win=chooser=isolated({width:510,height:265,resizable:false,title:'录屏素材',show:false});
  win.webContents.on('will-navigate',async(e,url)=>{
    e.preventDefault();
    const u=new URL(url);
    if(u.protocol!=='file:')return;
    let dest;
    if(u.searchParams.get('file')==='1'){
      const result=await require('electron').dialog.showOpenDialog(win,{properties:['openFile'],filters:[{name:'视频',extensions:['mp4','mov','m4v','webm']}]});
      if(result.canceled||!result.filePaths.length||win.isDestroyed())return;
      const file=result.filePaths[0];
      if(!/\.(mp4|mov|m4v|webm)$/i.test(file))return;
      dest=pathToFileURL(file).href;
    }else if(u.searchParams.has('url')){
      try{
        const typed=new URL(u.searchParams.get('url'));
        if(!/^https?:$/.test(typed.protocol)||typed.username||typed.password)return;
        dest=typed.href;
      }catch{return}
    }
    if(dest)setImmediate(()=>{if(!win.isDestroyed()){win.destroy();show(dest)}})
  });
  win.loadFile(path.join(__dirname,'source.html')).then(()=>win.show()).catch(()=>win.destroy());
}
module.exports={choose,sourceID,pause,release};
