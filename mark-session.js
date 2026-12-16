"use strict";
// This HUD is DOM only. Neither the exported ink nor the original screen
// crop contains its pixels. Only successful marks create requirement nodes.
function markSession({panel,copyPreview,paint,area,offset,safe,toolbar,layout,active}) {
  const $=s=>panel.querySelector(s);
  const list=$("ol"), handle=$("#mark-grip"),toggle=$("#mark-toggle"), state=$("#mark-state");
  let entries=[],drag,position,armed=false,down=false,lease=0,holding=false,expiry,firstFrame;
  let page=0;
  function place(){
    if(panel.hidden)return;
    const b=safe(), t=toolbar.getBoundingClientRect();
    const left=(b.left||0)+12,top=(b.top||0)+12;
    const right=innerWidth-(b.right||0)-12-panel.offsetWidth;
    const bottom=innerHeight-(b.bottom||0)-12-panel.offsetHeight;
    let x=position?.x??right,y=position?.y??top;
    if(!position&&x<t.right&&y<t.bottom){
      if(t.height>t.width)x=t.left-panel.offsetWidth-10;
      else y=t.bottom+10;
    }
    x=Math.max(left,Math.min(x,right));y=Math.max(top,Math.min(y,bottom));
    if(x<t.right&&x+panel.offsetWidth>t.left&&y<t.bottom&&y+panel.offsetHeight>t.top){
      if(t.width>t.height)y=t.top>innerHeight/2?t.top-panel.offsetHeight-9:t.bottom+9;
      else x=t.left>innerWidth/2?t.left-panel.offsetWidth-9:t.right+9;
    }
    panel.style.left=x+"px";panel.style.top=y+"px";
  }
  function renderList(){
    const count=entries.length;
    panel.hidden=!count&&!holding;
    $("#mark-count").textContent=count+"";
    const capacity=Math.max(1,Math.min(5,Math.floor((innerHeight-(safe().bottom||0)-(safe().top||0)-200)/69)));
    const from=Math.max(0,count-capacity-page);
    list.replaceChildren(...entries.slice(from,from+capacity).map((e,index)=>{
      const li=document.createElement("li"),image=new Image(),n=document.createElement("b");
      n.textContent=from+index+1;image.src=e.thumb;image.alt="标记 "+n.textContent;
      li.append(image,n);return li;
    }));
    $("#mark-nav").hidden=count<=capacity;
    $("#mark-prev").disabled=from===0;$("#mark-next").disabled=page===0;
    toggle.textContent=list.hidden?"＋":"−";
    toggle.title=list.hidden?"展开标记":"收起标记";
    panel.classList.toggle("compact",list.hidden);
    place();layout();
  }
  toggle.onclick=()=>{list.hidden=!list.hidden;renderList()};
  $("#mark-next").onclick=()=>{page=Math.max(0,page-1);renderList()};
  $("#mark-prev").onclick=()=>{page=Math.min(entries.length-1,page+1);renderList()};
  function control(phase,target,x,y){
    if(phase===8&&target===handle){
      const box=panel.getBoundingClientRect();drag={x:x-box.left,y:y-box.top};return true;
    }
    if(drag&&(phase===9||phase===12)){
      position={x:x-drag.x,y:y-drag.y};place();
      if(phase===9){drag=null;layout()}return true;
    }
    return false;
  }
  if (window.tray.isWindows) {
    handle.style.touchAction="none";
    handle.onpointerdown=e=>{
      if(e.button!==0 || !e.isPrimary)return;
      handle.setPointerCapture(e.pointerId);
      control(8,handle,e.clientX,e.clientY);
    };
    handle.onpointermove=e=>{
      if(handle.hasPointerCapture(e.pointerId))control(12,handle,e.clientX,e.clientY);
    };
    handle.onpointerup=e=>{
      if(handle.hasPointerCapture(e.pointerId))control(9,handle,e.clientX,e.clientY);
    };
    handle.onlostpointercapture=()=>{drag=null};
  }
  function release(){
    firstFrame=null;armed=down=false;
    if(!holding)return;
    holding=false;lease++;clearTimeout(expiry);
    void window.tray.holdSource(false).catch(()=>{});
    state.hidden=true;renderList();
  }
  function hold(tool=false){
    if(!active())return;
    if(tool){armed=true;layout()}
    if(holding)return;
    holding=true;
    const key=++lease;
    expiry=setTimeout(()=>{if(key===lease)release()},59000);
    void window.tray.holdSource(true).then(ok=>{
      if(key!==lease)return;
      if(ok){state.hidden=false;renderList()}
    }).catch(()=>{});
  }
  function start(deferHold=false){
    if(!active())return;
    // On Windows, an unarmed down could still become a normal video click.
    // Preserve the frame now and defer pausing until we see an actual stroke.
    if(!deferHold)hold();
    down=true;
    // Freeze only the evidence for this requirement, never replace the live
    // desktop. In an unconnected app the evidence belongs to pen-down time.
    const a=area();
    const c=document.createElement("canvas");
    const ratio=Math.min(1,2560/Math.max(a.width,a.height));
    c.width=Math.max(1,Math.round(a.width*ratio));c.height=Math.max(1,Math.round(a.height*ratio));
    copyPreview(c.getContext("2d"));
    firstFrame=c;
  }
  function capture(mark,event){
    const a=area(), shift=offset();
    if(!firstFrame)start();
    const full=firstFrame;
    if(!full)return;
    const g=full.getContext("2d");
    // Allow the capture stream to catch up with a real pause. In unsupported
    // windows keep the pen-down frame, even if the scene has since changed.
    if(!state.hidden)copyPreview(g);
    const sx=full.width/a.width,sy=full.height/a.height;
    g.save();g.scale(sx,sy);g.translate(-a.x,-a.y-shift);
    paint(mark,g);g.restore();
    let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
    for(const p of [mark.start,mark.end,...(mark.points||[])]){
      if(!p)continue;
      const x=(p.x-a.x)*sx,y=(p.y-a.y-shift)*sy;
      l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
    }
    if(mark.kind==="text"){r+=Math.min(full.width*.6,mark.value.length*24*sx);b+=38*sy*mark.value.split("\n").length}
    const w=Math.min(full.width,Math.max(122*sx,(r-l)*1.3+32,(b-t)*1.1));
    const h=Math.min(full.height,Math.max(94*sy,(b-t)*1.3+32,w*.68));
    const x=Math.max(0,Math.min(full.width-w,(l+r-w)/2));
    const y=Math.max(0,Math.min(full.height-h,(t+b-h)/2));
    const thumb=document.createElement("canvas"),factor=Math.min(1,360/Math.max(w,h));
    thumb.width=Math.max(1,Math.round(w*factor));thumb.height=Math.max(1,Math.round(h*factor));
    thumb.getContext("2d").drawImage(full,x,y,w,h,0,0,thumb.width,thumb.height);
    const small=thumb.toDataURL("image/jpeg",.88);
    const image={thumb:small,full:full.toDataURL("image/jpeg",.93),time:event.time};
    // Transfer full frames once, never in every stop, undo, or edit payload.
    window.tray.markEvent(event.id,{...event,image});
    entries.push({id:event.id,thumb:small});page=0;renderList();
  }
  function remove(id){
    const i=entries.findIndex(e=>e.id===id);
    if(i<0)return;
    entries.splice(i,1);page=Math.min(page,Math.max(0,entries.length-1));
    window.tray.markEvent(id,null);renderList();
  }
  return {hold,start,release,control,place,capture,remove,resize:renderList,armed:()=>armed,
    keyUp(){if(!down&&!armed)release()},
    reset(){release();entries=[];page=0;list.hidden=false;renderList()}};
}
