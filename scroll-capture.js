"use strict";

// All distances are in capture canvas pixels. Never derive a distance from the
// wheel: acceleration, inertial scrolling and a nested scroll view all break it.
class ScrollCapture {
  constructor() { this.reset(); }

  reset() {
    this.previous = this.anchor = this.failed = this.movingRect = this.issue = null;
    this.offset = this.top = this.bottom = this.header = this.footer = 0;
    this.calibrated = false;
    this.parts = [];
    this.samples = [];
    this.workspace = {};
    this.first = this.tail = this.history = this.sampler = null;
  }

  static movingColumns(before, after) {
    const {width, height, data} = after;
    const counts = new Uint32Array(width);
    for (let i = 0; i < data.length; i++)
      if (Math.abs(data[i] - before.data[i]) > 6) counts[i % width]++;
    const active = [];
    for (let x = 0; x < width; x++)
      if (counts[x] >= Math.max(2, height * .008)) active.push(x);
    return active;
  }

  // Compare only pixels that changed. Fixed sidebars and empty backgrounds
  // should neither vote for zero displacement nor validate a guessed match.
  // Compare both directions, so a newly blank patch isn't itself a match.
  static estimate(before, after, direction = 0, work = {}) {
    const {width:w, height:h, data:b} = after;
    const a = before.data;
    work.changeCount = 0;
    if (before.width !== w || before.height !== h) return {issue:"overlap"};
    // Keep these pixel indices only until the next synchronous match. The
    // saved-page search can borrow the same storage after estimate returns.
    if (!work.changes || work.changes.length < w*h) work.changes = new Int32Array(w*h);
    const changes = work.changes;
    let count = 0, top = h, end = 0, left = w, right = 0;
    const minPixels = Math.max(2, Math.round(w * .012));
    for (let y = 0; y < h; y++) {
      const start = count;
      for (let i = y*w; i < (y+1)*w; i++) {
        if (Math.abs(a[i]-b[i]) < 7) continue;
        changes[count++] = i;
      }
      if (count-start < minPixels) { count = start; continue; }
      top = Math.min(top,y);
      end = y+1;
      left = Math.min(left, changes[start] % w);
      right = Math.max(right, changes[count-1] % w + 1);
    }
    work.changeCount = count;
    if (count < Math.max(12,w*h*.00035) || right-left < 3 || end-top < 4 ||
        (end-top < h*.08 && right-left < w*.15))
      return {shift:0};
    const height = end-top;
    const limit = Math.min(Math.floor(h*.80), Math.floor(height*.79));
    const low = top*w, high = end*w;
    const size = Math.min(256,count);
    const points = work.points ??= new Int32Array(256);
    const prefix = work.prefix ??= new Int32Array(257);
    for (let i=0; i<size; i++) {
      const p = points[i] = changes[Math.floor((i+.5)*count/size)];
      prefix[i+1] = prefix[i] + Math.min(48,Math.abs(a[p]-b[p]));
    }
    const shortlist = [];
    // Both directions use exactly the same points and denominator. Points
    // are sorted, so only the two ends of the overlap move as |d| grows.
    // No per-pixel bounds checks or repeated scale calculations are needed.
    let from=0,to=size;
    const minimum = Math.max(10,size*.20);
    const difference = work.difference ??= Uint8Array.from({length:511},(_,i)=>Math.min(48,Math.abs(i-255)));
    // Direction is a hint for ordering only. A repeated list must not be
    // disambiguated from a wheel delta, including when the trackpad rebounds.
    for (let d=1; d<=limit; d++) {
      const delta = d*w;
      while (from<size && points[from]<low+delta) from++;
      while (to>0 && points[to-1]>=high-delta) to--;
      if (to+size-from < minimum) break;
      const scale = prefix[to]+prefix[size]-prefix[from];
      let down=0, up=0;
      for (let i=0;i<to;i++) {
        const p=points[i], q=p+delta;
        down += difference[255+a[q]-b[p]];
        up += difference[255+b[q]-a[p]];
      }
      for (let i=from;i<size;i++) {
        const p=points[i], q=p-delta;
        down += difference[255+b[q]-a[p]];
        up += difference[255+a[q]-b[p]];
      }
      const first = direction < 0 ? -d : d;
      const score1 = (direction < 0 ? up : down)/scale;
      const score2 = (direction < 0 ? down : up)/scale;
      if (score1 < .68) shortlist.push({shift:first, score:score1});
      if (score2 < .68) shortlist.push({shift:-first, score:score2});
    }
    if (!shortlist.length) return {issue:"overlap"};
    shortlist.sort((a,b)=>a.score-b.score);
    shortlist.length = Math.min(18,shortlist.length);
    // Changed pixels alone are ambiguous on the leading edge of a thick
    // glyph. Require its surrounding rows to move by the same distance, even
    // when the letters look identical inside the stroke.
    if (!work.evidence || work.evidence.length<w*h*2) work.evidence = new Int32Array(w*h*2);
    const evidence = work.evidence;
    let edges = 0;
    for (let y = top + 1; y < end; y++) {
      for (let x = left; x < right; x++) {
        const i = y*w+x;
        if (Math.abs(a[i]-a[i-w]) > 8 || Math.abs(b[i]-b[i-w]) > 8) {
          evidence[edges++] = i-w;
          evidence[edges++] = i;
        }
      }
    }
    const step = Math.max(1, Math.floor(count / 12000));
    const edgeStep = Math.max(1, Math.floor(edges / 6500)) | 1;
    const lastPoint = Math.floor((count-1)/step)*step;
    let bestScore=Infinity;
    for (const item of shortlist) {
      const d = item.shift*w;
      // Keep the exact original sample grid when walking backwards. Only
      // its prefix and suffix overlap, just as in the coarse pass above.
      const delta = Math.abs(d);
      const u=d>0 ? a : b, v=d>0 ? b : a;
      let error=0, scale=0, used=0;
      for (let k=0;k<count;k+=step) {
        const p=changes[k];
        if (p+delta>=high) break;
        error+=difference[255+u[p+delta]-v[p]];
        scale+=difference[255+a[p]-b[p]];
        used++;
      }
      for (let k=lastPoint;k>=0;k-=step) {
        const p=changes[k];
        if (p-delta<low) break;
        error+=difference[255+v[p-delta]-u[p]];
        scale+=difference[255+a[p]-b[p]];
        used++;
      }
      item.score=used < Math.max(10,count/step*.20) ? Infinity : error/scale;
      // Edge penalties are nonnegative. Once outside even the ambiguity
      // tolerance of the best complete match, a candidate cannot matter.
      if (item.score>bestScore*1.10+.005) continue;
      let diff = 0, n = 0;
      for (let k=0;k<edges;k+=edgeStep) {
        const i=evidence[k];
        if (i+d>=low && i+d<high) { diff += difference[255+a[i+d]-b[i]]; n++; }
        if (i-d>=low && i-d<high) { diff += difference[255+b[i-d]-a[i]]; n++; }
      }
      if (n>=20) item.score+=diff/(n*48);
      bestScore=Math.min(bestScore,item.score);
    }
    shortlist.sort((a,b)=>a.score-b.score);
    let best = shortlist[0];
    if (best.score > .52) return {issue:"overlap"};
    // When nearly every row is alike, a handful of letters or row numbers
    // are more useful than an aggregate score. Compare both hypotheses on
    // exactly the same interior pixels, excluding compression noise at edges.
    const distinguish = (u,v) => {
      const inset = Math.max(2,Math.ceil(height*.025));
      const start=top+inset-Math.min(0,u,v);
      const stop=end-inset-Math.max(0,u,v);
      let forU=0, forV=0;
      for(let y=start; y<stop; y++) {
        for(let x=left; x<right; x++) {
          const p=y*w+x, aa=a[p+u*w], ab=a[p+v*w];
          if(Math.abs(aa-ab)<24) continue;
          const d=Math.abs(aa-b[p])-Math.abs(ab-b[p]);
          if(d < -12) forU++;
          if(d > 12) forV++;
        }
      }
      if(forU>=10 && forU>forV*3) return 1;
      if(forV>=10 && forV>forU*3) return -1;
      return 0;
    };
    const cutoff = best.score*1.10+.005;
    for (const other of shortlist) {
      if (other.score>cutoff || Math.abs(other.shift-best.shift)<=2) continue;
      const verdict = distinguish(best.shift,other.shift);
      if (!verdict) return {issue:"ambiguous"};
      if (verdict<0) best=other;
    }
    return {shift:best.shift, score:best.score, top, end, left, right};
  }

  static match(before, after, expected = 0) {
    return ScrollCapture.estimate(before,after,expected).shift ?? null;
  }

  sample(frame, area, width, height, data = new Uint8Array(width*height)) {
    const samples = this.sampler ??= document.createElement("canvas");
    if (samples.width !== width) samples.width = width;
    if (samples.height !== height) samples.height = height;
    const ctx = samples.getContext("2d", {willReadFrequently:true});
    ctx.drawImage(frame, area.x, area.y, area.width, area.height, 0, 0, width, height);
    const rgba = ctx.getImageData(0, 0, width, height).data;
    for (let i=0,p=0; i<data.length; i++,p+=4)
      data[i] = (rgba[p]*3 + rgba[p+1]*6 + rgba[p+2])/10;
    return {data,width,height};
  }

  // A counter, caret or video outside the document changes without moving
  // with its text. Look for edges that reappear at the measured displacement
  // across several vertical bands. A matching divider is still required to
  // exclude either side; narrow or mostly blank first paragraphs stay intact.
  static movingSpan(first,last,match,detail=null) {
    const {width:w,data:a}=first, b=last.data;
    const {top,end,shift}=match;
    const start=top+Math.max(0,-shift), stop=end-Math.max(0,shift)-1;
    const delta=shift*w;
    if(stop-start<12) return null;
    let left=w,right=0,columns=0;
    for(let x=0;x<w;x++) {
      let bands=0, samples=0, previousBand=-1;
      for(let y=start;y<stop;y++) {
        const p=y*w+x, q=p+delta;
        const edge=b[p]-b[p+w];
        if(Math.abs(edge)<9 || Math.abs(edge-(a[q]-a[q+w]))>Math.max(9,Math.abs(edge)*.4)) continue;
        if(Math.abs(a[q]-b[p])>20 || Math.abs(a[q+w]-b[p+w])>20) continue;
        if(Math.max(Math.abs(a[p]-b[p]), Math.abs(a[q]-b[q]),
                    Math.abs(a[p+w]-b[p+w]), Math.abs(a[q+w]-b[q+w]))<9) continue;
        const band=Math.floor(12*(y-start)/(stop-start));
        if(band!==previousBand) {bands++; previousBand=band;}
        samples++;
      }
      // Even a short callout moving in one band rules out a fixed widget.
      if (detail && samples>=4) {
        detail[0]=Math.min(detail[0],x/w);
        detail[1]=Math.max(detail[1],(x+1)/w);
      }
      if(bands>=3 && samples>=4) {
        left=Math.min(left,x);
        right=x+1;
        columns++;
      }
    }
    return columns>=2 ? [left/w,right/w] : null;
  }

  // A Retina preview can blur a low-contrast separator over several pixels.
  // Use a wide contrast check plus a centre gradient. Compare both frames,
  // rejecting changing edges within the document rather than cropping them.
  static persistentBoundary(first,last,from,to,dir,top,bottom) {
    const {width:w,height:h,data:a}=first,b=last.data;
    const radius=Math.min(5,Math.max(1,Math.round(w/460)));
    const y0=Math.max(0,Math.floor(top)), y1=Math.min(h,Math.ceil(bottom));
    let best=to, peak=0;
    for(let x=from;dir*(x-to)<0;x+=dir) {
      if(peak && Math.abs(x-best)>radius*2) break;
      if(x<radius || x+radius>w) continue;
      let support=0, slope=0;
      for(let y=y0;y<y1;y++) {
        const i=y*w+x;
        const p=i-radius, q=i+radius-1;
        const da=a[q]-a[p],db=b[q]-b[p];
        const sa=a[i]-a[i-1],sb=b[i]-b[i-1];
        // A one-pixel rule can have the same background on both sides.
        const thin=Math.min(Math.abs(sa),Math.abs(sb))>=5 && sa*sb>0 &&
          Math.abs(a[i]-b[i])<5 && Math.abs(a[i-1]-b[i-1])<5;
        if(!thin && (Math.min(Math.abs(da),Math.abs(db))<6 || da*db<=0)) continue;
        if(Math.abs(a[p]-b[p])>5 || Math.abs(a[q]-b[q])>5) continue;
        support++;
        slope+=Math.min(Math.abs(sa),Math.abs(sb));
      }
      if(support>=(y1-y0)*.60 && slope>Math.max(peak,support*.65)) {
        peak=slope;
        best=x;
      }
    }
    return best;
  }

  // The first lines of a paragraph can be much narrower than those below.
  // Expand the moving region through quiet margins until a persistent divider
  // is found. A sidebar can be unruled; in that case stop at static detail.
  static documentBounds(first, last, left, right, top, bottom) {
    const w=first.width, h=first.height;
    const a=first.data, b=last.data;
    const y0=Math.max(0,Math.floor(top)), y1=Math.min(h,Math.ceil(bottom));
    const edge = (from,to,dir) => {
      let fallback=null;
      for (let x=from; x!==to; x+=dir) {
        const column=dir<0 ? x-1 : x;
        let boundary=0, fixed=0;
        for (let y=y0; y<y1; y++) {
          const i=y*w+x, c=y*w+column;
          if (Math.abs(a[i]-a[i-1])>6 && Math.abs(b[i]-b[i-1])>6) boundary++;
          if (y>y0 && Math.abs(a[c]-b[c])<5 && Math.abs(a[c]-a[c-w])>12) fixed++;
        }
        if (boundary>=(y1-y0)*.53) return x;
        if (fixed>=Math.max(3,(y1-y0)*.055) && fallback===null) fallback=x;
        // Prefer a persistent divider over that fallback. A movement of
        // exactly one line may only change the line numbers, making the
        // rest of the body look like a column of stationary text.
      }
      return fallback ?? to;
    };
    return [edge(left,0,-1),edge(right,w,1)];
  }

  // Floating widgets can animate without a divider. Only set one aside
  // when it touches the outer edge, is compact in both frames, and a wide
  // empty gutter separates it from all verified document motion.
  static edgeWidget(first,last,start,dir,top,bottom) {
    const {data:a,width:w}=first, b=last.data;
    const from=dir>0 ? w-1 : 0;
    const y0=Math.floor(top),y1=Math.ceil(bottom);
    let near=y1,far=y0, inner=null, quiet=0;
    for (let x=from;dir*(x-start)>0;x-=dir) {
      let active=false;
      for (let y=y0+1;y<y1;y++) {
        const p=y*w+x;
        if (Math.max(Math.abs(a[p]-a[p-w]),Math.abs(b[p]-b[p-w]),Math.abs(a[p]-b[p]))<=9) continue;
        active=true;
        near=Math.min(near,y);
        far=Math.max(far,y);
      }
      if (far-near>(y1-y0)*.25) return null;
      if (active) { inner=x; quiet=0; }
      else quiet++;
      if (inner===null && quiet>w*.012) return null;
      if (inner!==null && quiet>w*.045) {
        if (far-near<4 || Math.abs(inner-from)>w*.11) return null;
        return inner-dir*Math.ceil(w*.006);
      }
    }
    return null;
  }

  // Detect chrome on the two axes separately. Sample full *horizontal*
  // resolution only during calibration. On every other frame the matcher
  // uses full vertical resolution for single-pixel movement.
  calibrate(frame, area, current, match) {
    const {width:w,height:h} = area;
    let left = 0, right = w;
    const detail=[1,0];
    const span=ScrollCapture.movingSpan(this.anchor,current,match,detail);
    // A blinking caret or status badge beyond the scrolling text must not
    // move the join into a fixed footer. Trim only isolated outlier rows.
    let {top,end}=match;
    if (span && this.parts.length) {
      const sw=current.width, a=this.anchor.data,b=current.data;
      const from=Math.floor(span[0]*sw),to=Math.ceil(span[1]*sw);
      const wide=y=>{
        let hits=0;
        for(let p=y*sw+from;p<y*sw+to;p++) if(Math.abs(a[p]-b[p])>=7) hits++;
        return hits>=Math.max(4,(to-from)*.08);
      };
      let first=top,last=end;
      while(first<last && !wide(first)) first++;
      while(last>first && !wide(last-1)) last--;
      if(last-first>(end-top)*.6) {
        if(first-top>h*.04) top=first;
        if(end-last>h*.04) end=last;
      }
    }
    const bounds=(first,last,l,r,y0,y1)=>{
      let [x0,x1]=ScrollCapture.documentBounds(first,last,l,r,y0,y1);
      if (span) {
        const xLeft=Math.floor(first.width*span[0]), xRight=Math.ceil(first.width*span[1]);
        x0=ScrollCapture.persistentBoundary(first,last,xLeft,x0,-1,y0,y1);
        x1=ScrollCapture.persistentBoundary(first,last,xRight,x1,1,y0,y1);
        if (this.parts.length && x0<first.width*.11)
          x0=Math.max(x0,ScrollCapture.edgeWidget(first,last,first.width*detail[0],-1,y0,y1) ?? x0);
        if (this.parts.length && x1>first.width*.89)
          x1=Math.min(x1,ScrollCapture.edgeWidget(first,last,first.width*detail[1],1,y0,y1) ?? x1);
      }
      return [x0,x1];
    };
    if (this.parts.length) {
      const rows = Math.min(128,h);
      const first = this.sample(this.parts[0].strip,{x:0,y:0,width:w,height:h},w,rows);
      const last = this.sample(frame,area,w,rows);
      const columns = ScrollCapture.movingColumns(first,last);
      if (columns.length >= 3) {
        [left,right]=bounds(first,last,columns[0],columns.at(-1)+1,
          top*rows/h,end*rows/h);
      }
    } else {
      const [l,r]=bounds(this.anchor,current,match.left,match.right,top,end);
      left = Math.floor(l*w/current.width);
      right = Math.ceil(r*w/current.width);
    }
    // Blank margins can mimic fixed bars. The join goes inside the moving
    // content, away from either edge, so footer controls are copied only once.
    const header = top > h*.025 ? top : 0;
    const footer = h-end > h*.025 ? h-end : 0;
    const body = h-header-footer;
    this.header = header;
    this.footer = footer;
    this.movingRect = {x:left,y:header,width:right-left,height:body};
    this.seam = h-footer-Math.max(1,Math.round(body*.08));
    this.calibrated = true;
  }

  // Re-register against saved content, not wheel distance. Search previously
  // captured windows when a fast gesture skipped a frame, or on a reversal.
  // Only distinctive high-contrast points count. Ignore chrome at both ends.
  locateSaved(current, expected = null) {
    const {width:w,height:h,data} = current;
    const rect = this.movingRect;
    const ratio = w/this.parts[0].strip.width;
    const left = Math.max(1,Math.ceil(rect.x*ratio));
    const right = Math.min(w-1,Math.floor((rect.x+rect.width)*ratio));
    const points = this.workspace.changes;
    let count = 0;
    const inset = Math.ceil(rect.height*.055);
    for (let y=rect.y+inset; y<rect.y+rect.height-inset; y++) {
      for (let x=left; x<right; x++) {
        const i = y*w+x;
        if (Math.abs(data[i]-data[i+1]) > 12 || Math.abs(data[i]-data[i-w]) > 12) points[count++]=i;
      }
    }
    if (count < 24) return null;
    const limit = this.bottom-h;
    const candidates = [];
    const evaluate = (position,n) => {
      let error = 0;
      const from = position*w;
      n = Math.min(n,count);
      for (let i=0; i<n; i++) {
        const p = points[Math.floor((i+.5)*count/n)];
        error += Math.min(48,Math.abs(data[p]-this.history[from+p]));
      }
      return error/n;
    };
    const start = expected === null ? 0 : Math.max(0,expected-4);
    const stop = expected === null ? limit : Math.min(limit,expected+4);
    for (let pos=start; pos<=stop; pos++) {
      const score = evaluate(pos,120);
      if (expected!==null || score <= 12) candidates.push({pos,score});
    }
    candidates.sort((a,b)=>a.score-b.score);
    candidates.length = Math.min(candidates.length,16);
    for (const candidate of candidates) candidate.score = evaluate(candidate.pos,5000);
    candidates.sort((a,b)=>a.score-b.score);
    const best = candidates[0];
    if (!best || candidates.some(c => Math.abs(c.pos-best.pos)>2 && c.score < best.score*1.15+.35)) return null;
    // Half-size previews change edge intensities at odd-pixel offsets. A
    // noisier match must agree exactly with independent inter-frame motion
    // and beat even its immediate neighbours. Never relax a global search.
    if (best.score>9 && (best.pos!==expected || best.score>14 || candidates.length<3 ||
        candidates[1].score<best.score*1.35+1)) return null;
    return best.pos;
  }

  // A cursor can disappear at one end of a page and reappear at the other.
  // Its combined bounding box then looks like a full scroll. Only excuse a
  // failed match when the changes fit in tiny patches and the document still
  // has stationary detail. Multiple simultaneous widgets require much
  // stronger proof than one pointer moving between two positions.
  stationaryPatches(current, width, reference=this.anchor) {
    const {changes,changeCount}=this.workspace;
    const {data:b,width:w,height:h}=current, a=reference.data;
    if (!changeCount || changeCount>w*h*.015) return false;
    const boxes=[];
    for (let k=0;k<changeCount;k++) {
      const x=changes[k]%w, y=Math.floor(changes[k]/w);
      let box=boxes.find(r=>Math.max(r.right,x)-Math.min(r.left,x)<w*.22 && y-r.top<h*.13);
      if (!box) {
        if (boxes.length===6) return false;
        boxes.push(box={left:x,right:x,top:y});
      }
      box.left=Math.min(box.left,x);
      box.right=Math.max(box.right,x);
      box.bottom=y;
    }
    if (boxes.reduce((n,r)=>n+(r.right-r.left+1)*(r.bottom-r.top+1),0)>w*h*.022) return false;
    const rect=this.movingRect;
    const left=rect ? Math.ceil(rect.x*w/width) : Math.floor(w*.18);
    const right=rect ? Math.floor((rect.x+rect.width)*w/width) : Math.ceil(w*.82);
    const y0=rect?.y ?? 0, body=rect?.height ?? h;
    const multiple=boxes.length>2;
    const required=multiple ? Math.max(24,Math.ceil((right-left)*body/800)) : 5;
    let stable=0;
    for (let band=1;band<=6;band++) {
      let edges=0, disturbed=0;
      const end=y0+Math.floor(body*(band+1)/8);
      for (let y=y0+Math.ceil(body*band/8);y<end && (multiple || edges<required);y++) {
        for (let p=y*w+left;p<y*w+right;p++) {
          if (Math.abs(a[p]-a[p-w])<=20) continue;
          if (Math.abs(a[p]-b[p])<6 && Math.abs(a[p-w]-b[p-w])<6) edges++;
          else disturbed++;
        }
      }
      if (edges>=required && (!multiple || disturbed*19<=edges)) stable++;
      if (stable>=(multiple ? 4 : 3)) return true;
    }
    return false;
  }

  update(frame, area, direction, collect) {
    const {width,height} = area;
    const sw = Math.min(width,128);
    // Never overwrite the original, last valid, or last rejected frame.
    let buffer=this.samples.find(data=>data!==this.first?.data && data!==this.anchor?.data && data!==this.failed?.data);
    if (!buffer || buffer.length!==sw*height) {
      if (buffer) this.samples.length=0;
      this.samples.push(buffer=new Uint8Array(sw*height));
    }
    const current = this.sample(frame,area,sw,height,buffer);
    const limit = Math.max(height,Math.min(24000,Math.floor(32_000_000 / width)));
    const accept = (position) => {
      this.offset = position;
      this.anchor = this.previous = current;
      this.failed = this.issue = null;
      return true;
    };
    const fail = (issue) => {
      if (collect) this.failed = current;
      else this.anchor = this.previous = current; // moving video or a scene change
      this.issue = issue;
      return false;
    };
    if (!this.anchor) {
      if (collect) {
        this.first = current;
        this.history = new Uint8Array(sw*limit);
        this.history.set(current.data);
        const strip = document.createElement("canvas");
        strip.width = width;
        strip.height = height;
        strip.getContext("2d").drawImage(frame,area.x,area.y,width,height,0,0,width,height);
        this.parts.push({position:0,strip,used:height});
        this.bottom = height;
      }
      return accept(0);
    }
    if (this.failed && this.failed.data.length === current.data.length) {
      const last = this.failed.data;
      let i=0;
      while (i<last.length && last[i]===current.data[i]) i++;
      if (i===last.length) return false;
    }
    const match = ScrollCapture.estimate(this.anchor,current,direction,this.workspace);
    if (collect && match.issue && this.stationaryPatches(current,width)) {
      // Do not bake a transient pointer into the next match or add a strip.
      this.failed = this.issue = null;
      return true;
    }
    // A cursor or a hover badge crossing two identical text rows can
    // match the row pitch, even though the document did not move. Never
    // let such a patch choose the fixed bars for the rest of the session.
    // Restrict this to local changes, so a narrow text column or a single
    // varying line number down a long list can still establish motion.
    const spanY=match.end-match.top, spanX=match.right-match.left;
    if (match.shift && (spanY < height*.12 ||
        (spanY < height*.22 && spanX < sw*.55))) {
      if (!collect) return accept(this.offset);
      // Keep the original anchor when accumulating tiny long-capture
      // changes. A later frame may supply enough overlap to resume.
      this.issue = null;
      return true;
    }
    let position = this.offset + match.shift;
    if (!collect) {
      if (match.issue) return fail(match.issue);
      const old=this.movingRect;
      // Recording may move from a small scrollable pane to a larger one.
      // A more complete span must replace the provisional calibration.
      if (match.shift && (!old || spanY>old.height*1.35 ||
            (spanY>=old.height*.92 && spanX*width/sw>old.width*1.25))) {
        this.calibrate(frame,area,current,match);
      }
      return accept(position);
    }
    const furthest = this.bottom-height;
    if (match.issue) {
      const found = this.calibrated && furthest > 0 && match.issue !== "ambiguous"
        ? this.locateSaved(current) : null;
      if (found === null) return fail(match.issue);
      position = found;
    }
    if (position===this.offset) return accept(position);
    const slack = Math.max(12,Math.round(height*.035));
    if (position < -slack) return fail("before-start");
    if (position + height > limit) return fail("limit");
    if (position <= 0) {
      if (furthest > slack) {
        // A trackpad may overshoot the very first row during a real return.
        // Confirm it against the full first screen and restore that original
        // tail, not the elastic over-scroll frame with its stretched edge.
        const initial=ScrollCapture.estimate(this.first,current,0,this.workspace);
        const original = initial.shift ?? (Math.abs(position)<=3 && this.stationaryPatches(current,width,this.first) ? 0 : null);
        if (original===null || Math.abs(original-position)>3) return fail("overlap");
        position = original;
        if (position<=0) {
          this.parts.length=1;
          this.tail=null;
          this.bottom=height;
          this.history.set(this.first.data);
        }
      }
      if (position<=0) return accept(position);
    }
    if (!this.calibrated) this.calibrate(frame,area,current,match);
    if (position < furthest-slack && position >= 0 && !match.issue) {
      const pinned = this.locateSaved(current,position);
      if (pinned === null) return fail("overlap");
      position = pinned;
    }
    if (position > furthest) {
      const added = position-furthest;
      if (added > this.seam-this.header) return fail("overlap");
      this.append(frame,area,furthest+this.seam,this.seam-added,added);
    } else if (furthest - Math.max(0,position) > slack) {
      this.truncate(Math.max(0,position)+this.seam);
    } else return accept(position);
    const saved = Math.max(0,position);
    this.bottom = saved+height;
    this.history.set(current.data.subarray(Math.min(this.seam,Math.max(0,this.seam+furthest-saved))*sw),
      (Math.min(furthest,saved)+this.seam)*sw);
    const tail = this.tail ??= document.createElement("canvas");
    if (tail.width !== width) tail.width = width;
    if (tail.height !== height-this.seam) tail.height = height-this.seam;
    tail.getContext("2d").drawImage(frame, area.x,area.y+this.seam,width,tail.height,0,0,width,tail.height);
    return accept(position);
  }

  // Batch tiny movements into strips rather than retaining one canvas per
  // trackpad packet. Only the last strip and the replaceable footer can change.
  append(frame,area,position,from,height) {
    let part = this.parts.at(-1);
    if (this.parts.length===1 || part.used+height > part.strip.height) {
      const strip = document.createElement("canvas");
      strip.width = area.width;
      strip.height = Math.max(192,height);
      part = {position,strip,used:0};
      this.parts.push(part);
    }
    part.strip.getContext("2d").drawImage(frame,area.x,area.y+from,area.width,height,0,part.used,area.width,height);
    part.used += height;
  }

  truncate(bottom) {
    while (this.parts.length>1 && this.parts.at(-1).position >= bottom) this.parts.pop();
    if (this.parts.length>1) {
      const last = this.parts.at(-1);
      last.used = bottom-last.position;
    }
  }

  draw(context) {
    if (!this.parts.length) return;
    const initial = this.parts[0].strip;
    const {width,height} = initial;
    context.drawImage(initial,0,0);
    if (!this.tail) return;
    const {x,width:w} = this.movingRect;
    // Preserve fixed sidebars at their actual size on the first screen. The
    // extra height uses quiet background, never repeated icons or sidebar text.
    for (const [start,extent] of [[0,x],[x+w,width-x-w]]) {
      if (!extent || this.bottom<=height) continue;
      const ctx = initial.getContext("2d");
      const colors = new Map();
      const sw = Math.min(96,extent);
      const small = document.createElement("canvas");
      small.width = sw; small.height = 96;
      const sampler = small.getContext("2d");
      sampler.drawImage(ctx.canvas,start,0,extent,height,0,0,sw,96);
      const rgba = sampler.getImageData(0,0,sw,96).data;
      let max = 0, fill;
      for (let p=0;p<rgba.length;p+=4) {
        const color = (rgba[p]<<16) | (rgba[p+1]<<8) | rgba[p+2];
        const n = (colors.get(color) ?? 0)+1;
        colors.set(color,n);
        if (n>max) {max=n;fill=color;}
      }
      context.fillStyle = "#"+fill.toString(16).padStart(6,"0");
      context.fillRect(start,height,extent,this.bottom-height);
    }
    for (let i=1;i<this.parts.length;i++) {
      const {position, strip, used} = this.parts[i];
      context.drawImage(strip,x,0,w,used,x,position,w,used);
    }
    context.drawImage(this.tail,x,0,w,this.tail.height,x,this.bottom-this.tail.height,w,this.tail.height);
  }
}

if (typeof module !== "undefined") module.exports = ScrollCapture;
