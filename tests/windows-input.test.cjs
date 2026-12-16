"use strict";
const assert = require("node:assert/strict");
const {test} = require("node:test");
const {createWindowsInput} = require("../windows-input.cjs");

function fixture() {
  const handle=Buffer.alloc(8);
  handle.writeBigUInt64LE(1n);
  const posts=[];
  const screen={
    getCursorScreenPoint:()=>({x:-100,y:80}),
    dipToScreenPoint:({x,y})=>({x:Math.round(x*1.5),y:Math.round(y*1.5)})
  };
  function rect(buf,x,y,w,h) {
    [x,y,x+w,y+h].forEach((n,i)=>buf.writeInt32LE(n,4*i));
    return 1;
  }
  const api={
    next:(hwnd,where)=>{assert.equal(where,2);return hwnd<6?hwnd+1:0},
    visible:hwnd=>hwnd!==2, minimized:hwnd=>hwnd===3,
    style:hwnd=>hwnd===4?32:0,
    attribute:(hwnd,id,buf)=>{assert.equal(id,14);buf.writeUInt32LE(Number(hwnd===5));return 0},
    bounds:(_,buf)=>rect(buf,-1000,0,1000,600),
    enabled:()=>true,
    toClient:(hwnd,buf)=>{
      const dx=hwnd===6?200:170,dy=hwnd===6?100:110;
      buf.writeInt32LE(buf.readInt32LE(0)+dx,0);
      buf.writeInt32LE(buf.readInt32LE(4)-dy,4);
      return 1;
    },
    clientBounds:(_,buf)=>rect(buf,0,0,100,100),
    child:(hwnd,position,flags)=>{
      assert.equal(flags,5);
      assert.equal(position,hwnd===6?(20n<<32n)+50n:(10n<<32n)+20n);
      return 7;
    },
    post:(...args)=>{posts.push(args);return 1},
    key:code=>{assert.equal(code,32);return -32768}
  };
  return {handle,api,posts,screen,input:createWindowsInput({screen},api)};
}

test("Windows: one client click below the editor, signed monitor origin at 150% DPI",()=>{
  const {input,handle,posts}=fixture();
  assert.equal(input.forwardClick(handle,-100,80),true);
  assert.deepEqual(posts,[[7,0x201,1,(10<<16)+20],[7,0x202,0,(10<<16)+20]]);
});

test("Windows: vertical and horizontal wheel messages preserve signed screen coordinates",()=>{
  const {input,handle,posts}=fixture();
  assert.equal(input.forwardScroll(handle,-100,80,-120,-48),true);
  const screenPoint=(120<<16)+(65536-150);
  assert.deepEqual(posts,[[7,0x20a,(-120<<16)>>>0,screenPoint],[7,0x20e,48<<16,screenPoint]]);
});

test("Windows: a moved cursor, invalid coordinates or a blocked area cannot click through",()=>{
  const {input,handle,api,posts}=fixture();
  assert.equal(input.forwardClick(handle,-200,80),false);
  assert.equal(input.forwardClick(Buffer.alloc(4),-100,80),false);
  assert.equal(input.forwardClick(handle,NaN,80),false);
  assert.equal(input.forwardScroll(handle,0,0,120,0),false);
  assert.equal(input.forwardScroll(handle,-100,80,0,0),false);
  assert.equal(input.forwardScroll(handle,-100,80,Number.MAX_VALUE,0),false);
  api.enabled=hwnd=>hwnd!==7;
  assert.equal(input.forwardClick(handle,-100,80),false);
  api.enabled=()=>true;
  api.toClient=()=>0;
  assert.equal(input.forwardClick(handle,-100,80),false);
  assert.equal(posts.length,0);
});

test("Windows: do not retry a rejected mouse-down or send a stray mouse-up",()=>{
  const {input,handle,api,posts}=fixture();
  api.post=(...args)=>{posts.push(args);return 0};
  assert.equal(input.forwardClick(handle,-100,80),false);
  assert.equal(posts.length,1);
  assert.equal(posts[0][1],0x201);
  assert.equal(input.isSpaceDown(),true);
  api.key=vk=>vk===0xa4?0x8000:0;
  assert.equal(input.isLeftAltDown(),true);
  assert.equal(input.isSpaceDown(),false);
  api.key=()=>1;
  assert.equal(input.isLeftAltDown(),false);
  assert.equal(input.isSpaceDown(),false);
});

if(process.platform==="win32" && process.arch==="x64") {
  test("Windows x64: resolve user32 and dwmapi exports with the packaged FFI",()=>{
    assert.equal(createWindowsInput({screen:{}}).hasScrollAccess(),true);
  });
}
