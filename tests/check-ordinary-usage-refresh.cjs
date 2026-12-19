const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const ts=require('typescript');
const ex={};
let snapshot=null, deps, cleanup, listener;
const AppState={currentState:'active',addEventListener(_,f){listener=f;return {remove(){listener=null;}}}};
const pending=[];
const react={
  useState(){return [snapshot,update=>{snapshot=typeof update==='function'?update(snapshot):update;}];},
  useEffect(f,d){if(!deps||d.some((v,i)=>v!==deps[i])){cleanup?.();deps=d;cleanup=f();}},
};
const NativeModules={AvaXray:{queryOrdinarySubscriptionUsage(url){return new Promise((resolve,reject)=>pending.push({url,resolve,reject}));}}};
vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname,'../useOrdinaryUsageRefresh.ts'),'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}
}).outputText,{exports:ex,require:n=>n==='react'?react:{NativeModules,AppState}});
const render=ex.useOrdinaryUsageRefresh;
const state=s=>{AppState.currentState=s;listener?.(s);};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
  render('https://example.test/a','cached');
  assert.equal(pending.length,1,'fresh request on cold entry');
  assert.equal(snapshot.checking,true);
  assert.equal(snapshot.header,'cached');
  pending.shift().resolve('fresh');
  await tick();
  assert.equal(snapshot.header,'fresh');
  state('active');
  assert.equal(pending.length,0,'duplicate active events do not fetch');
  state('background');state('active');
  assert.equal(pending.length,1,'refresh upon returning to the app');
  pending.shift().reject(new Error('offline'));
  await tick();
  assert.equal(snapshot.header,'fresh');
  assert.equal(snapshot.failed,true,'retained values are identified as not fresh');
  state('background');state('active');
  const old=pending.shift();
  render('https://example.test/b',null);
  old.resolve('old subscription');
  await tick();
  assert.equal(snapshot.url,'https://example.test/b');
  assert.equal(snapshot.header,null);
  pending.shift().resolve(null);
  await tick();
  assert.equal(snapshot.checking,false);
  assert.equal(snapshot.failed,true);
  render('',null);
  assert.equal(pending.length,0,'no selected subscription means no request');
  console.log('Cold entry, foreground, offline fallback, profile switch and missing usage verified.');
})().catch(err=>{console.error(err);process.exitCode=1;});
