"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {build}=require("../package.json");
const {checkUpdate,checkAccess}=require("../scripts/mac-access.cjs");
function mock({oldRule='cdhash H"aa"',newRule='cdhash H"bb"',id=build.appId,invalid=false,oneWay=false}={}) {
  return (file,args)=>{
    if(file==="/usr/bin/plutil")return id;
    const app=args.at(-1);
    if(args[0]==="-d")return (app==="old"?"# ":"")+"designated => "+(app==="old"?oldRule:newRule);
    if(invalid && args.includes("--deep"))throw Error("bad signature");
    if(args.includes("-R") && args.at(-2)!=="="+(app==="old"?oldRule:newRule) &&
       !(oneWay && app==="new"))throw Error("different identity");
    return "";
  };
}
test("本机更新拦截同名同版本但临时签名变化的候选包",()=>{
  assert.throws(()=>checkUpdate("old","new",mock()),/禁止直接覆盖/);
  assert.throws(()=>checkUpdate("old","new",mock({oneWay:true})),/禁止直接覆盖/);
  assert.throws(()=>checkUpdate("old","new",mock({id:"wrong.app"})),/标识/);
  assert.throws(()=>checkUpdate("old","new",mock({invalid:true})),/bad signature/);
  const rule='identifier "'+build.appId+'" and anchor apple generic';
  checkUpdate("old","new",mock({oldRule:rule,newRule:rule}));
});
test("更新后保留先前可用的授权和快捷键，允许用户原本未开的可选项",()=>{
  const ok={native:true,registered:true,screen:true,ink:true,mic:"granted",external:true,accelerator:"Control+S"};
  checkAccess(ok,{...ok});
  checkAccess({...ok,ink:false,mic:"denied"},{...ok,ink:false,mic:"denied"});
  for(const change of [{native:false},{screen:false},{registered:false},{ink:false},{mic:"not-determined"},
    {external:false},{accelerator:"Command+S"}])assert.throws(()=>checkAccess(ok,{...ok,...change}),/恢复可用版本/);
});

test("本机打包沿用原开发签名，临时签名、无证书或证书不唯一时停止",()=>{
  const {localSigningIdentity}=require("../scripts/mac-access.cjs");
  assert.throws(()=>localSigningIdentity("old",mock()),/临时签名/);
  const identity="Apple Development: Local Tester (EXAMPLE123)";
  const hash="A".repeat(40);
  const cert='  1) '+hash+' "'+identity+'"\n';
  function signed(list){
    return (file,args)=>{
      if(file==="/usr/bin/security")return list;
      if(args[0]==="-dv")return "Authority="+identity+"\nTeamIdentifier=EXAMPLE123";
      return mock({oldRule:"anchor apple generic"})(file,args);
    };
  }
  assert.equal(localSigningIdentity("old",signed(cert)),hash);
  assert.throws(()=>localSigningIdentity("old",signed("")),/证书/);
  assert.throws(()=>localSigningIdentity("old",signed(cert+cert)),/证书/);
});
