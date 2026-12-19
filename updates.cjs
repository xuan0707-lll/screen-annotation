"use strict";
const fs=require("node:fs/promises");
const {createReadStream}=require("node:fs");
const {createHash,randomUUID}=require("node:crypto");
const path=require("node:path");

const repo = "xuan0707-lll/screen-annotation";
const releasesURL = "https://github.com/" + repo + "/releases";
const api = "https://api.github.com/repos/" + repo + "/releases?per_page=100";
const stable = /^(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})$/;

function compare(a,b) {
  const x=a.split(".").map(Number), y=b.split(".").map(Number);
  return x[0]-y[0] || x[1]-y[1] || x[2]-y[2];
}

function assetHost(url) {
  try {
    const u=new URL(url);
    return !u.username && !u.password && ["https://release-assets.githubusercontent.com","https://objects.githubusercontent.com"].includes(u.origin);
  } catch {return false;}
}

function fileName(version,target) {
  return "Screen-Annotation-v"+version+"-"+target+".zip";
}

const maxSize=1024*1024*1024;
class UpdateError extends Error {}
function artifact(version,target,asset,summary,fromPage=false) {
  const name=fileName(version,target);
  const url=releasesURL+"/download/v"+version+"/"+name;
  if(asset.browser_download_url!==url || !/^sha256:[a-f0-9]{64}$/.test(asset.digest) ||
    asset.state!=="uploaded" || (!fromPage && (!Number.isSafeInteger(asset.size) || asset.size<1 || asset.size>maxSize))) {
    throw new UpdateError("无法验证新版安装包，请稍后重试。");
  }
  return {version,name,url,hash:asset.digest.slice(7),size:asset.size,summary:title(summary,version)};
}

function title(text,version) {
  return String(text||"").replace("屏幕批注","").replace("v"+version,"")
    .replace(/^[\s·|｜\-–—]+/,"").replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g," ").trim().slice(0,96);
}

// Public GitHub API quotas are shared by everyone behind the same IP. If the
// API is unavailable, read only GitHub's release headers and attachment rows.
// No Markdown, links or scripts from a release body are opened or executed.
async function readText(session,url,signal) {
  const response=await session.fetch(url,{signal,credentials:"omit",redirect:"error",cache:"no-store"});
  if(!response.ok) throw Error("Release service "+response.status);
  const decoder=new TextDecoder();
  let result="",length=0;
  for await(const chunk of response.body){
    length+=chunk.length;
    if(length>4*1024*1024) throw Error("Response too large");
    result+=decoder.decode(chunk,{stream:true});
  }
  return result+decoder.decode();
}

async function publishedPage(session,target,signal) {
  const page=await readText(session,releasesURL,signal);
  const releases=[];
  for (const section of page.split('<section id="release-v').slice(1)) {
    const version=section.split('"',1)[0];
    if (!stable.test(version)) continue;
    const head=section.split(/<\/section>|<include-fragment|<div class="[^"]*markdown-body/i,1)[0];
    const text=head.split('href="/'+repo+'/releases/tag/v'+version+'"')[1];
    if (!text || /pre[-‑ ]?release|>\s*Draft\s*</i.test(head)) continue;
    const summary=text.match(/^[^>]*>([^<]+)<\/a>/)?.[1]?.replaceAll("&amp;","&");
    releases.push({version,summary});
  }
  for (const {version,summary} of releases.sort((a,b)=>compare(b.version,a.version)).slice(0,10)) {
    const attachments=await readText(session,releasesURL+"/expanded_assets/v"+version,signal);
    const url=releasesURL+"/download/v"+version+"/"+fileName(version,target);
    const rows=attachments.match(/<li\b[^>]*>[\s\S]*?<\/li>/g);
    if (!rows) throw Error("Missing release assets");
    const row=rows.find(text=>text.includes('href="'+new URL(url).pathname+'"'));
    if(!row)continue;
    const digest=row.match(/>(sha256:[a-f0-9]{64})</)?.[1];
    return artifact(version,target,{browser_download_url:url,digest,state:"uploaded"},summary,true);
  }
}

async function latest(session,target) {
  let list;
  try {
    list=JSON.parse(await readText(session,api,AbortSignal.timeout(10000)));
    if(!Array.isArray(list)) throw Error("Invalid release data");
  } catch {
    return publishedPage(session,target,AbortSignal.timeout(22000));
  }
  const releases=list.filter(r=>r.draft===false && r.prerelease===false && r.tag_name?.startsWith("v") &&
      stable.test(r.tag_name.slice(1))).sort((a,b)=>compare(b.tag_name.slice(1),a.tag_name.slice(1)));
  for(const release of releases) {
    const version=release.tag_name.slice(1), name=fileName(version,target);
    const asset=release.assets.find(item=>item.name===name);
    if(asset) return artifact(version,target,asset,release.name);
  }
}


async function verify(file,release) {
  const stat=await fs.lstat(file);
  if (!stat.isFile() || !stat.size || stat.size>maxSize || (release.size && stat.size!==release.size)) return false;
  const hash=createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest("hex")===release.hash;
}

// A native download from an unsigned Electron app may lack origin metadata.
// Mark only the new staged archive, never change a user's existing file.
async function markOrigin(file,url) {
  if(process.platform==="darwin"){
    const run=require("node:util").promisify(require("node:child_process").execFile);
    const {stdout}=await run("/usr/bin/xattr",[file],{timeout:6000});
    if(!stdout.split("\n").includes("com.apple.quarantine")){
      const stamp=Math.floor(Date.now()/1000).toString(16);
      await run("/usr/bin/xattr",["-w","com.apple.quarantine","0081;"+stamp+";Screen Annotation;"+randomUUID(),file],{timeout:6000});
    }
  } else if(process.platform==="win32"){
    try {
      await fs.writeFile(file+":Zone.Identifier","[ZoneTransfer]\r\nZoneId=3\r\nHostUrl="+url+"\r\n",{flag:"wx"});
    } catch(error) {
      if(error.code!=="EEXIST")throw error;
    }
  }
}

// Publish only fully verified files. Linking within Downloads is atomic, keeps
// download metadata and will not overwrite an existing file or a symlink.
async function publish(part,directory,release) {
  for(let i=0;i<=100;i++) {
    const name=i ? release.name.replace(/\.zip$/, " ("+i+").zip") : release.name;
    const file=path.join(directory,name);
    try {
      await fs.link(part,file);
      return file;
    } catch(error) {
      if(error.code!=="EEXIST") throw error;
      if(await verify(file,release))return file;
    }
  }
  throw new UpdateError("下载文件夹中有太多同名文件，请先整理后重试。");
}

// The caller supplies a dedicated, non-persistent Electron session. Use its
// native downloader so the OS retains the normal origin information.
function createUpdates({platform,arch,current,session,directory,cache,now=Date.now,notify=()=>{}}) {
  const target=platform==="darwin" && arch==="arm64" ? "mac-arm64"
    : platform==="win32" && arch==="x64" ? "win-x64" : null;
  const day=24*60*60*1000;
  let status={phase:"idle"}, checked=0, retryAfter=0;
  const busy=()=>["checking","downloading","verifying"].includes(status.phase);
  const state=()=>({...status,current,target,checked,notify:status.phase==="available" || status.phase==="failed"});
  function set(value) {
    status=value;
    notify(state());
  }
  function result(item) {
    return compare(item.version,current)>0 ? {...item,phase:"available"} : {phase:"current"};
  }
  async function poll({enabled,busy:inUse}) {
    if (!enabled || inUse || busy() || now()<retryAfter) return;
    if (status.phase==="idle" && cache) {
      try {
        const data=JSON.parse(await fs.readFile(cache,"utf8"));
        if(status.phase!=="idle")return;
        if(data.target===target && data.current===current && Number.isSafeInteger(data.checked) &&
          data.checked<=now() && now()-data.checked<day && stable.test(data.version)) {
          const item=artifact(data.version,target,{state:"uploaded",size:data.size,digest:"sha256:"+data.hash,
            browser_download_url:releasesURL+"/download/v"+data.version+"/"+fileName(data.version,target)},data.summary,data.size==null);
          checked=data.checked;
          set(result(item));
        }
      } catch { /* Missing/outdated cache. The release service remains authoritative. */ }
    }
    if(!checked || now()-checked>=day || checked>now())await check(true);
  }
  async function check(background=false) {
    if(busy())return;
    const previous=status;
    set({phase:"checking"});
    try {
      if (!target || !stable.test(current)) throw new UpdateError("当前系统或版本暂不支持应用内更新。");
      const item=await latest(session,target);
      if (!item) throw new UpdateError("没找到适合这台电脑的正式版。");
      checked=now();
      retryAfter=0;
      if (cache) {
        const {version,size,hash,summary}=item;
        const data=JSON.stringify({current,target,version,size,hash,summary,checked});
        await fs.writeFile(cache,data,{mode:0o600}).catch(()=>{});
      }
      set(previous.phase==="ready" && previous.hash===item.hash && previous.name===item.name ? previous : result(item));
    } catch (error) {
      retryAfter=now()+60*60*1000;
      if(background && previous.version){set(previous);return;}
      set({phase:"error",message:error instanceof UpdateError ? error.message : "暂时无法检查更新，请检查网络后重试。"});
    }
  }
  // Keep credentials and redirects isolated from the user's browsing session.
  session.webRequest?.onBeforeRequest((details,reply)=>{
    const url=details.url;
    const allowed=url===api || url===releasesURL || url.startsWith(releasesURL+"/expanded_assets/v")
      || (status.phase==="downloading" && (url===status.url || assetHost(url)));
    reply({cancel:!allowed});
  });
  let receive, job, active;
  const cancel=()=>{ if(status.phase==="downloading")active?.abort(); };
  session.on?.("will-download",(event,item)=>{
    if(!receive) return event.preventDefault();
    receive(event,item);
  });
  function transfer(release,file,signal) {
    return new Promise((resolve,reject)=>{
      let downloading,finished=false;
      const timer=setTimeout(stop,45000);
      function finish(error) {
        if(finished)return;
        finished=true;
        receive=undefined;
        clearTimeout(timer);
        signal.removeEventListener("abort",stop);
        if(error)reject(error);
        else resolve();
      }
      function stop() {
        try { downloading?.cancel(); } finally { finish(Error("Interrupted")); }
      }
      signal.addEventListener("abort",stop,{once:true});
      receive=(event,item)=>{
        receive=undefined;
        const chain=item.getURLChain();
        const size=item.getTotalBytes();
        if(chain[0]!==release.url || !chain.slice(1).every(assetHost) ||
           size>maxSize || (size>0 && release.size && size!==release.size)){
          event.preventDefault();
          finish(new UpdateError("安装包来源或大小不符，已停止下载。"));
          return;
        }
        downloading=item;
        try { item.setSavePath(file); } catch(error) { event.preventDefault();finish(error);return; }
        item.on("updated",()=>{
          if(finished)return;
          if(item.getReceivedBytes()>(release.size||maxSize))return stop();
          timer.refresh();
          set({...release,phase:"downloading",received:item.getReceivedBytes(),size:item.getTotalBytes()>0?item.getTotalBytes():release.size});
        });
        item.once("done",(_,result)=>finish(result==="completed" ? null : Error("Interrupted")));
      };
      try { session.downloadURL(release.url); } catch(error){finish(error);}
    });
  }
  function download() {
    if(job)return job;
    if(!["available","failed"].includes(status.phase))return;
    const {message,...release}=status;
    active=new AbortController();
    job=save(release,active.signal).finally(()=>{job=null;active=null;});
    return job;
  }
  async function save(release,signal) {
    set({...release,phase:"downloading",received:0});
    let folder;
    try {
      // Inspect the known archive only after an explicit Download action.
      const existing=path.join(directory,release.name);
      const reuse=await verify(existing,release).catch(()=>false);
      signal.throwIfAborted();
      if(reuse) {
        set({...release,phase:"ready",file:existing});
        return;
      }
      folder=await fs.mkdtemp(path.join(directory,".screen-annotation-"));
      const part=path.join(folder,release.name);
      signal.throwIfAborted();
      await transfer(release,part,signal);
      signal.throwIfAborted();
      set({...release,phase:"verifying"});
      if(!await verify(part,release)) throw new UpdateError("安装包校验失败，已停止更新。");
      await markOrigin(part,release.url);
      const file=await publish(part,directory,release);
      set({...release,phase:"ready",file});
    } catch(error) {
      const message=error instanceof UpdateError ? error.message : error.code==="ENOSPC" ? "磁盘空间不足，请清理后重试。"
        : error.code ? "无法保存到下载文件夹，请检查权限和可用空间。" : "下载中断，请检查网络后重试。";
      set(signal.aborted ? {...release,phase:"available"} : {...release,phase:"failed",message});
    } finally {
      if(folder)await fs.rm(folder,{recursive:true,force:true,maxRetries:3}).catch(()=>{});
    }
  }
  async function reveal(openFolder) {
    if(status.phase!=="ready")return;
    const ready=status;
    try {
      if(!await verify(ready.file,ready))throw Error("Archive changed");
      if(status===ready)openFolder(ready.file);
    } catch {
      const {file,...release}=ready;
      if(status===ready)set({...release,phase:"failed",message:"安装包已移动或内容有变，请重新下载。"});
    }
  }
  return {state,check,poll,download,cancel,reveal,stop:()=>{cancel();return job;}};
}

module.exports={createUpdates};
