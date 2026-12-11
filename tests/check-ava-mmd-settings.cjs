/* Exercise the app's Ava Service entry points without contacting a live account. */
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const dir=path.resolve(__dirname,'..'),token='a'.repeat(43);
const mmd='https://panel.example.net:8765/ava/mmd/sub/'+token;
const pasar='https://panel.example.net:8765/ava/sub/'+token;
const invoice={id:"synthetic-id",days:30,gb:1,total_toman:0,status:"pending",expires_at:"2026-12-30T00:00:00Z"};
const writes=[],history=[];let billing=false;
let state=[],index=0,loads=[],imports=[],queries=[],importError=null;
const React={createElement(type,props,...children){return {type,props:props||{},children:children.flat(Infinity)};},Fragment:'Fragment',
 useState(initial){const i=index++;if(!(i in state))state[i]=initial;return [state[i],x=>{state[i]=x;}];},
 useRef(val){const i=index++;return state[i]??={current:val};},useEffect(){}};
const rn={Keyboard:{dismiss(){}},StyleSheet:{create:x=>x},Pressable:'Pressable',View:'View',
 NativeModules:{AvaXray:{queryAvaService:async url=>{queries.push(url);return JSON.stringify(
     {status:'active',used_bytes:0,limit_bytes:10,expires_at:null,renewal:null,
      ...(url===mmd?{expiry_unlimited:false,first_connection_days:30}:{}) ,
      ...(billing?{billing:{invoice,history:[],next_before:'next-synthetic'}}:{})});},
 queryAvaHistory:async (...args)=>{history.push(args);return JSON.stringify({status:'active',expires_at:null,billing:{invoice,history:[],next_before:null}});},
 createAvaInvoice:async (...args)=>{writes.push(args);return JSON.stringify({invoice});},
 uploadAvaReceipt:async (...args)=>{writes.push(args);return JSON.stringify({invoice});}}}};
const dependencies={react:React,'react-native':rn,'./AvaRenewalPanel':()=>{},
 './XrayQrPreview':{nativeQr:{scan:async()=>mmd,scanImage:async()=>mmd}},
 './AvaText':{Text:'Text',TextInput:'TextInput',ControlLabel:'ControlLabel'},
 './AppLanguage':{formatLocale:l=>l,isRtlLanguage:()=>false},'./AvaTheme':{getLayoutTokens:()=>({})}};
function load(name){
 const output=ts.transpileModule(fs.readFileSync(path.join(dir,name),'utf8'),{compilerOptions:{
  module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true,target:ts.ScriptTarget.ES2022,
 }}).outputText;
 const exports={};
 vm.runInNewContext(output,{exports,require:id=>{assert.ok(dependencies[id],id);return dependencies[id];}},{filename:name});
 return exports;
}
const api=dependencies['./AvaServiceAccount']=load('AvaServiceAccount.ts');
const Settings=load('AvaServiceSettings.tsx').default;
function render(){index=0;return Settings({visible:true,language:'en',layoutTheme:'neon',saved:[{id:'mmd',label:'Saved MMD'}],
 loadSaved:async id=>{loads.push(id);return mmd;},importLink:async(...a)=>{imports.push(a);return importError?{ok:false,error:importError}:{ok:true};}});}
function* walk(node){if(!node||typeof node!=='object')return;yield node;for(const child of node.children)yield* walk(child);}
const button=(tree,label)=>[...walk(tree)].find(e=>e.type==='Pressable'&&e.children.some(c=>c?.children?.includes(label)));
const settle=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
 assert.ok(api.isAvaIssuedLink(mmd)&&api.isAvaMmdLink(mmd)&&!api.isAvaServiceLink(mmd));
 assert.ok(api.isAvaIssuedLink(pasar)&&!api.isAvaMmdLink(pasar));
 assert.ok(!api.isAvaIssuedLink(mmd+'/configs/1')&&!api.isAvaIssuedLink(mmd+'?q=1')&&!api.isAvaIssuedLink(mmd.replace('https','http')));
 button(render(),'Ava Service').props.onPress();
 [...walk(render())].find(e=>e.type==='TextInput').props.onChangeText(mmd);
 button(render(),'Import configurations').props.onPress();await settle();
 assert.deepEqual(imports,[[mmd,undefined]]);assert.deepEqual(queries,[mmd]);
 assert.ok([...walk(render())].some(e=>e.type==='Text'&&e.children.includes('Expires: 30 days from first connection')));
 button(render(),'Scan QR with camera').props.onPress();await settle();
 assert.deepEqual(imports.at(-1),[mmd,undefined,true]);
 button(render(),'Choose a saved subscription').props.onPress();
 button(render(),'Saved MMD').props.onPress();await settle();
 assert.deepEqual(loads,['mmd']);assert.deepEqual(imports.at(-1),[mmd,'mmd']);
 [...walk(render())].find(e=>e.type==='TextInput').props.onChangeText(pasar);
 button(render(),'Check service status').props.onPress();await settle();
 assert.deepEqual(queries,[mmd,mmd,pasar]);
 assert.equal(imports.length,3);
 importError='Could not reach the subscription endpoint';
 [...walk(render())].find(e=>e.type==='TextInput').props.onChangeText(mmd);
 button(render(),'Import configurations').props.onPress();await settle();
 assert.ok([...walk(render())].some(e=>e.type==='Text'&&e.children.includes(importError)));
 assert.deepEqual(queries,[mmd,mmd,pasar,mmd]);
 assert.ok([...walk(render())].some(e=>e.type==='Text'&&e.children.includes('Expires: 30 days from first connection')));
 assert.ok(![...walk(render())].some(e=>e.type===dependencies['./AvaRenewalPanel']));
 billing=true;
 button(render(),'Import configurations').props.onPress();await settle();
 assert.ok([...walk(render())].some(e=>e.type===dependencies['./AvaRenewalPanel']&&e.props.url===mmd));
 assert.equal((await api.queryAvaAccount(mmd,'next-synthetic')).billing.history.nextBefore,null);
 await api.createAvaInvoice(mmd,30,1);
 await api.sendAvaReceipt(mmd,invoice.id,'/9j/synthetic');
 await api.createAvaInvoice(pasar,30,1);
 const raw='https://panel.example.net:8765/sub/'+token;
 await assert.rejects(api.createAvaInvoice(raw,30,1));
 await assert.rejects(api.sendAvaReceipt(raw,invoice.id,'/9j/synthetic'));
 await assert.rejects(api.queryAvaAccount(raw,'next-synthetic'));
 assert.deepEqual(history,[[mmd,'next-synthetic']]);
 assert.deepEqual(writes,[[mmd,30,1],[mmd,invoice.id,'/9j/synthetic'],[pasar,30,1]]);
 console.log('Ava Service MMD import, optional renewal panel, invoice, receipt, history; direct MMD rejected, PasarGuard retained.');
})().catch(error=>{console.error(error);process.exitCode=1;});
