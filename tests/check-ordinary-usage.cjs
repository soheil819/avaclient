const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const ts=require('typescript');
const exportsObject={};
vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname,'../OrdinarySubscriptionUsage.ts'),'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}
}).outputText,{exports:exportsObject});
const parse=exportsObject.ordinarySubscriptionUsage;
const full=parse('upload=10;download=20;total=100;expire=1893456000');
assert.equal(full.used_bytes,30);
assert.equal(full.limit_bytes,100);
assert.equal(full.expires_at,'2030-01-01T00:00:00.000Z');
assert.equal(parse('total=0;expire=0').expiry_unlimited,true);
assert.equal(parse('total=0;expire=0').limit_bytes,0);
assert.equal(parse(null).expiry_unlimited,false);
assert.equal(parse(null).limit_bytes,null);
assert.equal(parse('download=20;total=100').used_bytes,null);
assert.equal(parse('upload=9007199254740991;download=1').used_bytes,null);
assert.equal(parse('expire=9999999999999999;total=-1').expires_at,null);
console.log('Regular subscription usage: explicit limits, no expiry, unknown data, and overflow all checked.');
