"use strict";
importScripts("page-pause.js");

const endpoint = "http://127.0.0.1:47381/v1/clock";
let active;

function badge(session,text,title) {
  const {tabId}=session;
  void chrome.action.setBadgeText({tabId,text}).catch(()=>{});
  void chrome.action.setTitle({tabId,title}).catch(()=>{});
}
function send(session,revision,status,signal) {
  return fetch(endpoint,{
    method:"POST",body:JSON.stringify([session.id,revision,status]),
    credentials:"omit",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer",signal
  });
}
// A document ID binds the user's click to exactly one top-level document.
// Never take script text, a tab number or even the page token from a response.
async function page(session,token,hold) {
  const [result] = await chrome.scripting.executeScript({
    target:{tabId:session.tabId,documentIds:[session.documentId]},
    world:"MAIN",func:pagePause,args:[token,hold]
  });
  return result?.result?.ok === true;
}
function resume(session) {
  if (!session.held) return;
  const {token}=session.held;
  session.held=null;
  void page(session,token,false).catch(()=>{});
}
function stop(session,reason="点击连接此页，供屏幕批注暂停网页") {
  if (!session || session!==active) return;
  active=null;
  clearTimeout(session.expiry);
  resume(session);
  session.request?.abort();
  if (session.connected) void send(session,-1,"bye",AbortSignal.timeout(1000)).catch(()=>{});
  badge(session,"",reason);
}

async function hold(session,revision) {
  const epoch=session.focusEpoch;
  const [tab,win] = await Promise.all([chrome.tabs.get(session.tabId),chrome.windows.get(session.windowId)]);
  if (session!==active || epoch!==session.focusEpoch || !tab.active ||
      tab.windowId!==session.windowId || !win.focused || revision===session.interrupted) {
    return false;
  }
  if (session.held?.revision!==revision) {
    resume(session);
    session.held={revision,token:crypto.randomUUID()};
  }
  const current=session.held;
  const ok=await page(session,current.token,true);
  if (session!==active || current!==session.held || epoch!==session.focusEpoch || !ok) {
    // Focus can change while executeScript is still waiting for a video frame.
    if (current===session.held) resume(session);
    else void page(session,current.token,false).catch(()=>{});
    return false;
  }
  return true;
}

async function connect(session) {
  const [identity]=await chrome.scripting.executeScript({target:{tabId:session.tabId},func:()=>true});
  if (session!==active) return;
  if (!identity?.documentId) return stop(session,"无法连接这个页面");
  session.documentId=identity.documentId;
  let revision=-1, status="hello";
  while (session===active) {
    const request=session.request=new AbortController();
    const timeout=setTimeout(()=>request.abort(),session.held?3500:11000);
    let reply;
    try {
      const res=await send(session,revision,status,request.signal);
      if (!res.ok || !/^application\/json/.test(res.headers.get("content-type")||"") ||
          !/^[1-9]\d?$/.test(res.headers.get("content-length")||"")) return stop(session);
      reply=await res.json();
    } catch {
      if (session!==active) return;
      if (session.connected) return stop(session,"联动已断开，点击重新连接");
      // The desktop opens its listener only while recording.
      await new Promise(resolve=>setTimeout(resolve,750));
      if (session===active) await chrome.tabs.get(session.tabId);
      continue;
    } finally {
      clearTimeout(timeout);
      if (session.request===request) session.request=null;
    }
    if (session!==active) return;
    if (!Array.isArray(reply) || reply.length!==2 || !Number.isSafeInteger(reply[0]) ||
        reply[0]<revision || !["release","hold"].includes(reply[1])) return stop(session);
    revision=reply[0];
    if (!session.connected) {
      session.connected=true;
      clearTimeout(session.expiry);
      session.expiry=setTimeout(()=>stop(session,"联动已到期，点击重新连接"),3600000);
    }
    if (reply[1]==="hold") {
      const ok=await hold(session,revision);
      if (session!==active) return;
      status=ok?"held":"failed";
      badge(session,ok?"停":"连",ok?"批注中，松开鼠标后恢复":"已连接屏幕批注，再次点击断开");
    } else {
      resume(session);
      status="idle";
      badge(session,"连","已连接屏幕批注，再次点击断开");
    }
  }
}

chrome.action.onClicked.addListener(tab=>{
  const toggle=active?.tabId===tab.id;
  stop(active);
  if (toggle || !Number.isInteger(tab.id)) return;
  const session=active={id:crypto.randomUUID(),tabId:tab.id,windowId:tab.windowId,focusEpoch:0};
  if (!/^https?:\/\//i.test(tab.url || "")) return stop(session,"请在普通网页上使用");
  badge(session,"待","等待屏幕批注开始录屏，2 分钟内有效");
  session.expiry=setTimeout(()=>stop(session,"等待录屏超时，请重新连接"),120000);
  void connect(session).catch(()=>stop(session,"无法连接此页，点击重试"));
});

chrome.windows.onFocusChanged.addListener(id=>{
  // The app's initial area chooser may temporarily take focus. The page
  // stays armed but cannot pause again until Chrome actually has focus.
  if (!active || id===active.windowId) return;
  active.focusEpoch++;
  if (active.held) {
    active.interrupted=active.held.revision;
    resume(active);
    badge(active,"连","画面已恢复，再次点击断开");
  }
});
chrome.tabs.onActivated.addListener(({tabId,windowId})=>{
  if (active && windowId===active.windowId && tabId!==active.tabId) stop(active);
});
chrome.tabs.onUpdated.addListener((id,change)=>{
  if (id===active?.tabId && (change.status==="loading" || change.url)) stop(active);
});
const removed=id=>{if (id===active?.tabId) stop(active);};
chrome.tabs.onRemoved.addListener(removed);
chrome.tabs.onDetached.addListener(removed);
chrome.tabs.onReplaced.addListener((added,old)=>removed(old));
chrome.runtime.onSuspend?.addListener(()=>stop(active));
