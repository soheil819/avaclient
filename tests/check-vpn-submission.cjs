const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const file=path.resolve(__dirname,'../VpnSubmissionState.ts');
const exportsMap={};
vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports:exportsMap});
const {awaitingVpn}=exportsMap;
const start={target:'ikev2',at:10};
assert.equal(awaitingVpn(start,{ikev2:'disconnected'},1000),start);
assert.equal(awaitingVpn(start,{ikev2:'unknown'},14_999),start);
assert.equal(awaitingVpn(start,{ikev2:'disconnected'},15_010),null);
for(const phase of ['failed','unsupported','connected','connecting','reconnecting']){
  assert.equal(awaitingVpn(start,{ikev2:phase},100),null);
}
assert.equal(awaitingVpn(null,{ikev2:'failed'},100),null);
console.log('VPN submission: initial native delay is bounded; failed states never retain Disconnect.');
