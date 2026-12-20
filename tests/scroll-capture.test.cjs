"use strict";
// Pure in-memory canvases. No application, on-screen window or capture APIs.
const assert = require("node:assert/strict");
const {test} = require("node:test");
const path = require("node:path");
const {createCanvas,loadImage} = require("@napi-rs/canvas");
const ScrollCapture = require("../scroll-capture.js");
global.document = {createElement:kind => {assert.equal(kind,"canvas");return createCanvas(1,1);}};

function pseudo(seed) {
  return max => {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0;
    return Math.floor(seed/4294967296*max);
  };
}

function samplePage({width=680,height=420,left=142,right=63,header=52,footer=66,seed=100,style="noise",offset=0}={}) {
  const bodyWidth = width-left-right;
  const bodyHeight = height-header-footer;
  const content = createCanvas(bodyWidth,6200);
  const body = content.getContext("2d");
  const rand = pseudo(seed);
  const fixed = createCanvas(width,height);
  const chrome = fixed.getContext("2d");
  chrome.fillStyle = "#d6d7d8"; chrome.fillRect(0,0,width,height);
  for (let y=0;y<height;y+=16) {
    chrome.fillStyle = "#303336";
    if (left) chrome.fillRect(12,y+5,left-24,5);
    if (right) chrome.fillRect(width-right+8,y+6,right-17,5);
  }
  if (header) {
    chrome.fillStyle = "#20252b"; chrome.fillRect(left,0,bodyWidth,header);
    chrome.fillStyle = "#9f1142"; chrome.fillRect(left+12,6,47,13);
  }
  if (footer) {
    chrome.fillStyle = "#6685ae"; chrome.fillRect(left,height-footer,bodyWidth,footer);
    chrome.fillStyle = "#fbb234"; chrome.fillRect(left+13,height-footer+5,31,17);
  }
  if (style === "noise") {
    const image = body.createImageData(bodyWidth,6200);
    const pixels = image.data;
    for (let p=0;p<pixels.length;p+=4) {
      const v = rand(256);
      pixels[p]=pixels[p+1]=pixels[p+2]=v; pixels[p+3]=255;
    }
    body.putImageData(image,0,0);
  } else {
    body.fillStyle = "#fff"; body.fillRect(0,0,bodyWidth,6200);
    for (let y=0;y<6200;y+=32) {
      body.fillStyle = "#222";
      if (style === "text") {
        for (let j=1;j<rand(Math.floor(bodyWidth/12)-3)+3;j++) {
          const h=rand(9)+7;
          body.fillRect(j*12,y+21-h,rand(8)+3,h);
        }
      } else {
        body.fillRect(5,y+8,bodyWidth*.6,8);
        body.fillRect(8,y+17,bodyWidth*.15,3);
        if (style === "numbered") {
          for (let bit=0; bit<8;bit++)
            if ((y/32+1)&(1<<bit)) body.fillRect(bodyWidth-80+bit*8,y+8,5,7);
        }
      }
    }
  }
  const area={x:offset,y:offset,width,height};
  function frame(pos,noise=0) {
    const image=createCanvas(width+offset*2,height+offset*2), ctx=image.getContext("2d");
    ctx.drawImage(fixed,offset,offset);
    ctx.drawImage(content,0,100+pos,bodyWidth,bodyHeight,offset+left,offset+header,bodyWidth,bodyHeight);
    if (noise) {
      const pixels=ctx.getImageData(0,0,image.width,image.height);
      for (let p=0;p<pixels.data.length;p+=4) {
        const delta=rand(noise*2+1)-noise;
        for (let i=0;i<3;i++) pixels.data[p+i]+=delta;
      }
      ctx.putImageData(pixels,0,0);
    }
    return image;
  }
  function check(result,pos) {
    assert.equal(result.bottom,height+pos);
    const canvas=createCanvas(width,result.bottom);
    const ctx=canvas.getContext("2d");
    result.draw(ctx);
    const equalRect=(source,sx,sy,dx,dy,w,h,label)=>{
      if (!w || !h)return;
      const actual=ctx.getImageData(dx,dy,w,h).data;
      const wanted=source.getContext("2d").getImageData(sx,sy,w,h).data;
      let mismatches=0;
      for(let i=0;i<actual.length;i++) if(actual[i]!==wanted[i])mismatches++;
      assert.equal(mismatches,0,label);
    };
    equalRect(content,0,100,left,header,bodyWidth,bodyHeight+pos,"body seam or omitted pixels");
    equalRect(fixed,left,0,left,0,bodyWidth,header,"header");
    equalRect(fixed,left,height-footer,left,height+pos-footer,bodyWidth,footer,"footer");
    equalRect(fixed,0,0,0,0,left,height,"left sidebar");
    equalRect(fixed,width-right,0,width-right,0,right,height,"right sidebar");
    if (left && pos>0) {
      const side=ctx.getImageData(0,height,left,pos).data;
      for (let i=0;i<side.length;i+=4) assert.equal(side[i],214,"sidebar repeated");
    }
  }
  return {area,frame,check};
}

function scroll(page,cap,pos,{direction=0,noise=0,collect=true}={}) {
  const old=cap.offset;
  const ok=cap.update(page.frame(pos,noise),page.area,direction,collect);
  assert.equal(ok,true,`failed ${old} → ${pos} (${cap.issue})`);
  assert.equal(cap.offset,pos,`wrong shift ${old} → ${pos}`);
}

test("full screen: both sidebars and fixed header/footer appear once, all body pixels match",()=>{
  const page=samplePage();
  const cap=new ScrollCapture();
  for(const pos of [0,1,2,12,41,117,233,362,532,706,727,705,460,521,530]) {
    scroll(page,cap,pos);
    page.check(cap,pos);
  }
});
test("capture region uses local coordinates, rollback is confirmed against saved content",()=>{
  const page=samplePage({offset:31,left:0,right:0,header:0,footer:0});
  const cap=new ScrollCapture();
  for(const pos of [0,9,103,285,521,802,881,800,680,555,620]) scroll(page,cap,pos);
  page.check(cap,620);
});
test("a small rebound does not discard content and a real reversal does",()=>{
  const page=samplePage();
  const cap=new ScrollCapture();
  for(const pos of [0,72,120,118,113,116]) scroll(page,cap,pos);
  page.check(cap,120);
  scroll(page,cap,78);
  page.check(cap,78);
  scroll(page,cap,123);
  page.check(cap,123);
});
test("unmatched frames preserve the image and recovery works at a distant saved position",()=>{
  const page=samplePage();
  const cap=new ScrollCapture();
  for(const pos of [0,82,150,260,381,507,691,840]) scroll(page,cap,pos);
  const bad=page.frame(2200);
  for(let i=0;i<2;i++) {
    assert.equal(cap.update(bad,page.area,1,true),false);
    assert.equal(cap.issue,"overlap");
    page.check(cap,840);
  }
  scroll(page,cap,73);
  scroll(page,cap,148);
  page.check(cap,148);
});
test("ambiguous list does not silently extend or truncate",()=>{
  const page=samplePage({style:"repeated"});
  const cap=new ScrollCapture();
  scroll(page,cap,0);
  assert.equal(cap.update(page.frame(14),page.area,1,true),false);
  assert.equal(cap.issue,"ambiguous");
  page.check(cap,0);
});
test("repeated rows with distinguishing numbers still align",()=>{
  const page=samplePage({style:"numbered"});
  const cap=new ScrollCapture();
  for(const pos of [0,5,35,98,152,84,135]) scroll(page,cap,pos);
});
test("sparse text, one-pixel steps, reverse, false direction and mild noise",()=>{
  const page=samplePage({style:"text",width:1132,left:248,right:120,height:700});
  const cap=new ScrollCapture();
  for(const pos of [0,1,2,3,12,40,65,103,238,313,210,110,183]) scroll(page,cap,pos,{direction:-1,noise:2});
});
test("recording retains no frame strips and recovers from an unrelated scene",()=>{
  const page=samplePage(), cap=new ScrollCapture();
  for(const pos of [0,43,104,21,-20,0]) scroll(page,cap,pos,{collect:false});
  assert.equal(cap.update(page.frame(2300),page.area,0,false),false);
  assert.equal(cap.update(page.frame(2333),page.area,0,false),true);
  assert.equal(cap.offset,33);
  assert.equal(cap.parts.length,0);
  assert.equal(cap.history,null);
});
test("initial rubber band movement and reset",()=>{
  const page=samplePage(), cap=new ScrollCapture();
  for(const pos of [0,-5,-1,0,34,63]) scroll(page,cap,pos);
  page.check(cap,63);
  cap.reset();
  assert.equal(cap.offset,0);
  assert.equal(cap.parts.length,0);
  assert.equal(cap.issue,null);
});

test("quiet horizontal margins do not clip later, wider paragraphs or fixed footer",()=>{
  for (const style of ["text","numbered"]) {
    const page=samplePage({style,width:1132,height:700,left:248,right:120,header:52,footer:66});
    const cap=new ScrollCapture();
    for(const pos of [0,1,2,5,13,57,160,200,450,375,433]) scroll(page,cap,pos);
    page.check(cap,433);
  }
});

test("encoded previews preserve offsets at two display scales and do not invent a match",async()=>{
  for (const scale of [1,2]) {
    for (const style of ["numbered","repeated","text"]) {
      const page=samplePage({style,width:1132,height:700,left:248,right:120,header:52,footer:66});
      const cap=new ScrollCapture();
      const area={x:0,y:0,width:1132*scale,height:700*scale};
      const frame=createCanvas(area.width,area.height);
      const sequence=style==="repeated"?[0,5,13]:[0,1,2,5,13,57,160,200,450,375,433];
      for (const pos of sequence) {
        const image=await loadImage(page.frame(pos).toBuffer("image/jpeg",83));
        frame.getContext("2d").drawImage(image,0,0,area.width,area.height);
        const ok=cap.update(frame,area,0,true);
        if(style==="repeated" && pos) {
          assert.equal(ok,false);
          assert.equal(cap.offset,0);
        } else {
          assert.equal(ok,true,style+" at "+scale+"× failed at "+pos+" ("+cap.issue+")");
          assert.equal(cap.offset,pos*scale);
        }
      }
    }
  }
});
test("a small moving cursor or blinking indicator is not a scroll",()=>{
  const page=samplePage({style:"text"});
  const cap=new ScrollCapture();
  for(const y of [276,277,281,284]) {
    const canvas=page.frame(0);
    const ctx=canvas.getContext("2d");
    ctx.fillStyle="#111"; ctx.fillRect(326,y,19,19);
    cap.update(canvas,page.area,0,false);
    assert.equal(cap.offset,0);
  }
});
test("before the start is recoverable and does not invalidate existing strips",()=>{
  const page=samplePage(), cap=new ScrollCapture();
  for (const pos of [0,24,65,124]) scroll(page,cap,pos);
  assert.equal(cap.update(page.frame(-52),page.area,-1,true),false);
  assert.equal(cap.issue,"before-start");
  page.check(cap,124);
  for (const pos of [65,4,0,35]) scroll(page,cap,pos);
  page.check(cap,35);
});

test("overshooting the first row restores an undistorted first screen",()=>{
  const page=samplePage(), cap=new ScrollCapture();
  for (const pos of [0,76,158,41,-4]) scroll(page,cap,pos);
  page.check(cap,0);
  for (const pos of [0,36,127,79]) scroll(page,cap,pos);
  page.check(cap,79);
});

test("a first scroll of exactly one row does not crop other columns",()=>{
  const page=samplePage({style:"numbered",width:1132,height:700,left:248,right:120});
  const cap=new ScrollCapture();
  for (const pos of [0,32,64,96,128,192,224,256,320,288,433]) scroll(page,cap,pos);
  page.check(cap,433);
});

test("a dynamic counter and a stray pointer do not scroll a pale fixed sidebar",()=>{
  // The panel and display scale match the test app; no real screenshots needed.
  const width=2056, height=1493, left=712;
  const area={x:0,y:0,width,height};
  const content=createCanvas(width-left,height+1422);
  const text=content.getContext("2d");
  text.fillStyle="#ffffff"; text.fillRect(0,0,content.width,content.height);
  const rand=pseudo(314);
  for(let y=28;y<content.height;y+=88) {
    text.fillStyle="#3e9cb1";
    text.fillRect(78,y,38,20);
    text.fillStyle="#3f3f3f";
    const end=690+rand(625);
    for(let x=168;x<end;x+=27) text.fillRect(x,y+rand(4),13+rand(12),8+rand(19));
  }
  const frame = pos=>{
    const canvas=createCanvas(width,height), ctx=canvas.getContext("2d");
    ctx.fillStyle="#f3f3f3"; ctx.fillRect(0,0,width,height);
    ctx.fillStyle="#26374a"; ctx.fillRect(26,76,230,30);
    ctx.fillStyle="#d5e2ec"; ctx.fillRect(26,160,640,570);
    for (const y of [798,870,940]) {
      ctx.fillStyle="#315b74"; ctx.fillRect(26,y,175,20);
      ctx.fillRect(234,y,12+(y===870?pos%49:0),21);
    }
    if (!pos) { ctx.fillStyle="#234567";ctx.fillRect(0,0,48,31); }
    ctx.drawImage(content,0,pos,width-left,height,left,0,width-left,height);
    // Reproduce the shallow, slightly blurred divider after preview scaling.
    const grays=["#f4f4f4","#f5f5f5","#f6f6f6","#f9f9f9","#fcfcfc","#fefefe"];
    grays.forEach((color,i)=>{ctx.fillStyle=color;ctx.fillRect(left-3+i,0,1,height);});
    return canvas;
  };
  for (const collect of [true,false]) {
    const cap=new ScrollCapture();
    for (const pos of [0,554,1016,794,1422]) {
      scroll({frame,area},cap,pos,{collect});
      if(pos)assert(Math.abs(cap.movingRect.x-left)<=(collect?2:17),JSON.stringify(cap.movingRect));
    }
    if (!collect) {
      assert.equal(cap.parts.length,0);
      continue;
    }
    const saved=createCanvas(width,cap.bottom),ctx=saved.getContext("2d");
    cap.draw(ctx);
    const side=ctx.getImageData(0,0,left-4,height).data;
    const original=frame(0).getContext("2d").getImageData(0,0,left-4,height).data;
    assert(Buffer.from(side).equals(Buffer.from(original)),"first sidebar changed");
    const fill=ctx.getImageData(0,height,left-4,cap.bottom-height).data;
    assert(!fill.some((v,i)=>v!==(i%4===3?255:243)),"counter repeated below first screen");
    const body=ctx.getImageData(left+4,0,content.width-4,content.height).data;
    const reference=text.getImageData(4,0,content.width-4,content.height).data;
    assert(Buffer.from(body).equals(Buffer.from(reference)),"cropped, duplicated or misaligned body");
  }
});

test("a divider inside a multi-column document does not cut off synchronized content",()=>{
  const page=samplePage({width:1132,height:700,left:0,right:0,header:0,footer:0});
  const split={area:page.area,frame(pos){
    const f=page.frame(pos),g=f.getContext("2d");
    g.fillStyle="#dedede";g.fillRect(360,0,60,700);
    g.fillStyle="#ffffff";g.fillRect(420,0,55,700);
    return f;
  }};
  for (const collect of [true,false]) {
    const cap=new ScrollCapture();
    for(const pos of [0,3,80,174,150,240]) scroll(split,cap,pos,{collect});
    assert.equal(cap.movingRect.x,0);
    assert.equal(cap.movingRect.width,split.area.width);
  }
});

test("motion confined to a hover patch cannot freeze ink in the top half of a page",()=>{
  const page=samplePage({width:1240,height:880,left:350,right:0,header:0,footer:0,style:"text"});
  const overlay=pos=>{
    const image=page.frame(0),g=image.getContext('2d');
    g.fillStyle="#ffffff";g.fillRect(620,390,158,115);
    const source=page.frame(pos);
    g.drawImage(source,620,390,158,115,620,390,158,115);
    return image;
  };
  for (const collect of [true,false]) {
    const cap=new ScrollCapture();
    for(const y of [0,7,15,27,48,50]){
      cap.update(overlay(y),page.area,0,collect);
      assert.equal(cap.offset,0,'local animation displaced the page');
      assert.equal(cap.movingRect,null,'local animation established a false header');
    }
    assert(cap.update(page.frame(185),page.area,0,collect));
    assert.equal(cap.offset,185);
    assert(cap.movingRect.y<80 && cap.movingRect.height>730);
  }
});

test("a compact edge callout moving with the document is not a fixed widget",()=>{
  const page=samplePage({width:1000,height:760,left:0,right:0,header:0,footer:0});
  const doc={area:page.area,frame(pos) {
    const f=page.frame(pos),g=f.getContext("2d");
    g.fillStyle="#fafafa"; g.fillRect(770,0,230,760);
    g.fillStyle="#203647";
    for (let i=0;i<5;i++) g.fillRect(930,285+12*i-pos,70,7);
    return f;
  }};
  const cap=new ScrollCapture();
  for (const pos of [0,5,62,148]) scroll(doc,cap,pos);
  assert.equal(cap.movingRect.width,1000);
});

test("a broad scroll corrects provisional recording bounds",()=>{
  const page=samplePage({width:1100,height:780,header:30,footer:23});
  const cap=new ScrollCapture();
  scroll(page,cap,0,{collect:false});
  cap.calibrated=true;
  cap.movingRect={x:340,y:390,width:355,height:180};
  scroll(page,cap,185,{collect:false});
  assert(cap.movingRect.y<=32 && cap.movingRect.height>=720);
});

test("stationary long capture stays drawable through button highlights and distant pointer ghosts",()=>{
  const page=samplePage({width:1240,height:880,left:0,right:0,header:0,footer:0,style:"text"});
  const frame=(patches)=>{
    const image=page.frame(0),ctx=image.getContext("2d");
    ctx.fillStyle="#003366";
    for (const box of patches) ctx.fillRect(...box);
    return image;
  };
  for (const [before,after] of [
    [[],[[400,305,231,44]]],
    [[],[[500,260,92,85]]],
    [[[932,100,34,38]],[[320,452,34,38]]],
    [[[987,105,45,50]],[[270,805,174,49]]]
  ]) {
    const cap=new ScrollCapture();
    assert(cap.update(frame(before),page.area,0,true));
    const anchor=cap.anchor;
    for (let i=0;i<2;i++) {
      assert(cap.update(frame(after),page.area,0,true));
      assert.equal(cap.issue,null);
      assert.equal(cap.failed,null);
      assert.equal(cap.anchor,anchor);
      assert.equal(cap.offset,0);
      assert.equal(cap.parts.length,1);
      assert.equal(cap.movingRect,null);
    }
    scroll(page,cap,185);
  }
  for (const boxes of [[[100,330,500,320]],[[105,60,60,30],[550,450,60,30],[986,788,60,30]]]) {
    const cap=new ScrollCapture();
    scroll(page,cap,0);
    assert.equal(cap.update(frame(boxes),page.area,0,true),false);
    assert(cap.issue);
    assert.equal(cap.offset,0);
    scroll(page,cap,185);
  }
});

test("a tiny change on a blank screen lacks enough stationary detail to excuse a mismatch",()=>{
  const cap=new ScrollCapture(), frame=createCanvas(1240,880),ctx=frame.getContext("2d");
  const area={x:0,y:0,width:1240,height:880};
  ctx.fillStyle="#fff";ctx.fillRect(0,0,1240,880);
  assert(cap.update(frame,area,0,true));
  ctx.fillStyle="#003366";ctx.fillRect(400,305,231,44);
  assert.equal(cap.update(frame,area,0,true),false);
  assert(cap.issue);
  assert.equal(cap.offset,0);
});

test("reused sample buffers preserve the first page, accepted anchor and rejected frame",()=>{
  const page=samplePage(), cap=new ScrollCapture();
  for(const pos of [0,30,64,100]) scroll(page,cap,pos);
  const {changes,evidence}=cap.workspace;
  const first=cap.first.data.slice(), anchor=cap.anchor.data.slice();
  for(const pos of [2000,2000,2600,2600]) {
    assert.equal(cap.update(page.frame(pos),page.area,1,true),false);
    assert.deepEqual(cap.first.data,first);
    assert.deepEqual(cap.anchor.data,anchor);
    assert.deepEqual(cap.failed.data,cap.sample(page.frame(pos),page.area,128,page.area.height).data);
  }
  for(const pos of [145,160,200,120,0,28]) scroll(page,cap,pos);
  page.check(cap,28);
  assert(cap.samples.length<=4);
  assert.equal(changes,cap.workspace.changes);
  assert.equal(evidence,cap.workspace.evidence);
  cap.reset();
  assert.equal(cap.samples.length,0);
  assert.equal(cap.workspace.changes,undefined);
});

// SCROLL_BENCH=1 node --test --test-name-pattern="scroll benchmark" tests/scroll-capture.test.cjs
// Time only matching or complete updates, excluding the rendering of input frames.
if (process.env.SCROLL_BENCH === "1") test("scroll benchmark",()=>{
  for (const style of ["text","numbered","noise"]) {
    const page=samplePage({width:2056,height:1493,left:712,right:0,header:52,footer:66,style,seed:239});
    const positions=[0,1,4,26,85,270,634,941,755,812,822,824,924];
    const frames=positions.map(n=>page.frame(n));
    const cap=new ScrollCapture();
    const samples=frames.map(f=>cap.sample(f,page.area,128,1493));
    for (const full of [false,true]) {
      const timings=[];
      for(let round=-2;round<(full?5:7);round++) {
        const tracker=new ScrollCapture();
        if(full) tracker.update(frames[0],page.area,0,true);
        for(let i=1;i<frames.length;i++) {
          const start=performance.now();
          const passed=full ? tracker.update(frames[i],page.area,0,true) && tracker.offset===positions[i]
            : ScrollCapture.estimate(samples[i-1],samples[i],0).shift===positions[i]-positions[i-1];
          if(round>=0) timings.push(performance.now()-start);
          assert(passed);
        }
      }
      timings.sort((a,b)=>a-b);
      const mean=timings.reduce((a,b)=>a+b,0)/timings.length;
      const p95=timings[Math.floor(timings.length*.95)];
      console.log(style,full?"update":"estimate",timings.length,"mean ms",mean.toFixed(3),"p95 ms",p95.toFixed(3));
    }
  }
});
