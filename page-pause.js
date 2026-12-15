// Runs only in a page explicitly opened/connected for annotation. It never
// exports page content. Release only media and animations paused by this lease.
function pagePause(token,hold) {
  const key=Symbol.for("screen.annotation.clock.1");
  let state=window[key];
  if(!hold){if(state?.token===token)state.release();return false;}
  if(state?.token===token){state.renew();return state.result;}
  if(state?.token)state.release();
  if(!state) {
    const raf=window.requestAnimationFrame.bind(window), cancel=window.cancelAnimationFrame.bind(window);
    const pending=new Map();
    let delta=0, start=0, next=-700000000, watchdog;
    const media=[], animations=[];
    const run=(id,entry,t)=>{
      if(!pending.has(id)) return;
      entry.id=null;
      if(state.token) return;
      pending.delete(id);
      entry.fn(t-delta);
    };
    function schedule(fn) {
      if(typeof fn!=="function")return raf(fn);
      const id=next--, entry={fn,id:null};
      pending.set(id,entry);
      if(!state.token) entry.id=raf(t=>run(id,entry,t));
      return id;
    }
    function unschedule(id) {
      const entry=pending.get(id);
      if(!entry)return cancel(id);
      if(entry.id!==null)cancel(entry.id);
      pending.delete(id);
    }
    state=window[key]={
      token:null,
      renew(){clearTimeout(watchdog);watchdog=setTimeout(()=>state.release(),6500);},
      begin(value){
        start=performance.now();
        state.token=value;state.renew();
        const visible=node=>{const b=node.getBoundingClientRect();return b.width>2&&b.height>2&&b.bottom>0&&b.top<innerHeight&&b.right>0&&b.left<innerWidth};
        const videos=[...document.querySelectorAll("video")].filter(v=>visible(v)&&!v.srcObject&&v.readyState>=2);
        for(const v of videos) {
          if(v.paused||v.ended)continue;
          media.push([v,v.currentSrc]);v.pause();
        }
        for(const a of document.getAnimations?.()||[]){
          if(a.playState==="running" && !a.pending) {try{a.pause();animations.push(a)}catch{}}
        }
        const canvas=[...document.querySelectorAll('canvas')].some(visible);
        if(canvas && window.requestAnimationFrame!==schedule) {
          window.requestAnimationFrame=schedule;
          window.cancelAnimationFrame=unschedule;
        }
        const check=()=>({ok:state.token===value&&(videos.length>0&&videos.every(v=>v.paused)||
          animations.length>0&&animations.every(a=>a.playState==='paused')||canvas&&pending.size>0),
          video:videos.length, animation:canvas&&pending.size>0});
        if(!canvas)return check();
        return new Promise(resolve=>{
          const timer=setTimeout(()=>resolve(check()),220);
          raf(()=>raf(()=>{clearTimeout(timer);resolve(check())}));
        });
      },
      release(){
        if(!state.token)return;
        state.token=null;
        clearTimeout(watchdog);
        if(window.requestAnimationFrame===schedule)delta+=Math.max(0,performance.now()-start);
        for(const [id,entry] of pending)if(entry.id===null)entry.id=raf(t=>run(id,entry,t));
        for(const a of animations.splice(0))try{if(a.playState==="paused")a.play()}catch{}
        for(const [v,src] of media.splice(0))if(v.isConnected&&v.currentSrc===src&&v.paused&&!v.ended){
          try{v.play().catch(()=>{});}catch{}
        }
      }
    };
    window.addEventListener("pagehide",()=>state.release());
    document.addEventListener("visibilitychange",()=>{if(document.hidden)state.release()});
  }
  try{return state.result=state.begin(token)}
  catch{state.release();return {ok:false}}
}
if(typeof module!=="undefined")module.exports=pagePause;
