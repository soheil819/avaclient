const assert=require('node:assert/strict'), ts=require('typescript'), fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../AvaServiceAccount.ts'),'utf8');
const sandbox={exports:{},require(name){assert.equal(name,'react-native');return {
 NativeModules:{AvaXray:{queryAvaService:async url=>{calls.push(url);return JSON.stringify(reply);}}}
};}};
const calls=[];let reply={username:' demo-fixture ',password:'never-return-this'};
vm.runInNewContext(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,sandbox);
const get=sandbox.exports.queryAvaSubscriptionUsername;
(async()=>{
 const ava='https://ava.example.invalid/ava/sub/'+'a'.repeat(43);
 const mmd='https://ava.example.invalid/ava/mmd/sub/'+'b'.repeat(43);
 assert.equal(await get(ava),'demo-fixture');
 assert.equal(await get(mmd),'demo-fixture');
 assert.equal(await get('https://mmd.example.invalid/sub/raw-id'),null);
 assert.deepEqual(calls,[ava,mmd]);
 reply={username:'one\u202etwo'};
 assert.equal(await get(mmd),null);
 reply={};
 assert.equal(await get(ava),null);
 console.log('Username is read only from Ava-issued customer APIs; older responses, invalid names and ordinary subscriptions are ignored.');
})().catch(err=>{console.error(err);process.exitCode=1;});
