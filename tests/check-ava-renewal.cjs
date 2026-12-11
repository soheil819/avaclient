/* Offline fixture for the actual renewal component with mocked RN host controls.
   No device, service or card is contacted. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const ts=require('typescript');
const sourceRoot=path.resolve(__dirname,'..');
const url='https://test.invalid/ava/sub/'+'a'.repeat(43);
const paid={id:'fixture-bill-1',days:30,gb:20,total_toman:60000,card:'0000000000000000',
  holder:'Synthetic account',status:'awaiting_receipt',expires_at:'2099-12-01T10:00:00Z',rejection_reason:null};
const jpeg='/9j/2Q==';
let invoice=null, supported=true, request=[], calls=[], quoteFailure='unapplied', receiptFailure='applied';
const latestHistory={id:'fixture-history',created_at:'2026-03-10T12:00:00Z',status:'approved',days:30,gb:20,total_toman:200000};
const olderHistory={id:'legacy-12',created_at:'2026-02-10T12:00:00Z',status:'rejected',days:null,gb:null,total_toman:null,
  rejection_reason:'Older synthetic rejection',card:'1111111111111111',receipt:'not history data'};
const accountResult=(rows,cursor)=>JSON.stringify({status:'active',used_bytes:0,limit_bytes:12000,expires_at:null,renewal:null,
  ...(supported?{billing:{invoice,history:rows,next_before:cursor}}:{})});
const uncertain=()=>Object.assign(Error('Synthetic transport failure'),{code:'E_AVA_UNCERTAIN'});

const native={AvaXray:{
  queryAvaService:async target=>{
    assert.equal(target,url);
    calls.push('get');
    return accountResult([latestHistory],'older1');
  },
  queryAvaHistory:async(target,cursor)=>{
    assert.deepEqual([target,cursor],[url,'older1']);
    calls.push('older');
    return accountResult([olderHistory],null);
  },
  createAvaInvoice:async(target,days,gb)=>{
    assert.deepEqual([target,days,gb],[url,30,20]);request.push('invoice');calls.push('post-invoice');
    const fail=quoteFailure;quoteFailure=null;
    if(fail==='unapplied')throw uncertain();
    invoice=paid;
    if(fail==='applied')throw uncertain();
    return JSON.stringify({invoice});
  },
  uploadAvaReceipt:async(target,id,image)=>{
    assert.deepEqual([target,id,image],[url,paid.id,jpeg]);request.push('receipt');
    calls.push('post-receipt');invoice={...invoice,status:'pending',card:null,holder:null};
    if(receiptFailure==='applied'){receiptFailure=null;throw uncertain();}
    return JSON.stringify({invoice});
  },
},AvaReceiptPicker:{pick:async()=>jpeg}};

const hooks=[];
let cursor=0,effects=[];
const changed=(a,b)=>a?.length!==b?.length||a?.some((v,i)=>!Object.is(v,b[i]));
const fakeReact={
  createElement(type,props,...children){return {type,props:props||{},children:children.flat(Infinity)};},
  Fragment:'Fragment',
  useState(init){
    const i=cursor++;
    if(!hooks[i])hooks[i]={value:typeof init==='function'?init():init};
    return [hooks[i].value,v=>{hooks[i].value=typeof v==='function'?v(hooks[i].value):v;}];
  },
  useRef(value){const i=cursor++;return hooks[i]??=( {current:value} );},
  useEffect(effect,deps){
    const i=cursor++;
    if(!hooks[i]||changed(hooks[i].deps,deps)){
      const previous=hooks[i];hooks[i]={deps};
      effects.push(()=>{previous?.cleanup?.();hooks[i].cleanup=effect();});
    }
  },
};
const stubNative={NativeModules:native,AppState:{currentState:'active',addEventListener:()=>({remove(){}})},
  Keyboard:{dismiss(){}},StyleSheet:{create:x=>x},Image:'Image',Modal:'Modal',Pressable:'Pressable',ScrollView:'ScrollView',View:'View'};
const imports={
  react:fakeReact,'react-native':stubNative,'react-native-safe-area-context':{SafeAreaView:'SafeAreaView'},
  './AvaText':{ControlLabel:'ControlLabel',Text:'Text',TextInput:'TextInput'}, './AppLanguage':{formatLocale:l=>l,isRtlLanguage:l=>l==='fa'},
};
function module(file){
  const output=ts.transpileModule(fs.readFileSync(path.join(sourceRoot,file),'utf8'),{compilerOptions:{
    module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true,target:ts.ScriptTarget.ES2022,
  }}).outputText;
  const exports={};
  vm.runInNewContext(output,{exports,require:id=>{assert.ok(imports[id],id);return imports[id];},setInterval:()=>1,clearInterval(){}},{filename:file});
  return exports;
}
const account=module('AvaServiceAccount.ts');
imports['./AvaServiceAccount']=account;
const panel=module('AvaRenewalPanel.tsx').default;
const render=(language='en')=>{
  cursor=0;effects=[];
  const root=panel({url,language,palette:{controlRadius:8}});
  for(const effect of effects)effect();
  return root;
};
const controls=(node,type)=>{
  if(!node||typeof node!=='object')return [];
  if(node.type==='Modal'&&!node.props.visible)return [];
  return [...(node.type===type?[node]:[]),...node.children.flatMap(n=>controls(n,type))];
};
const words=node=>{
  if(typeof node==='string'||typeof node==='number')return String(node);
  return node?.children?.map(words).filter(Boolean).join(' ')||'';
};
const press=(root,label)=>{
  const button=controls(root,'Pressable').find(n=>words(n)===label);
  assert.ok(button&&!button.props.disabled,label);
  button.props.onPress();
};
const tick=()=>new Promise(resolve=>setImmediate(resolve));

(async()=>{
 assert.equal(account.normalizeAvaQuantity('۳۶۶',366),366);
 assert.equal(account.normalizeAvaQuantity('٠١٠٠٠',10000),1000);
 assert.equal(account.normalizeAvaQuantity('1e3',10000),null);
 assert.equal(account.normalizeAvaQuantity('367',366),null);
 assert.equal(account.parseAvaInvoice({...paid,status:'pending',card:null,holder:null,total_toman:0}).total_toman,0);
 assert.throws(()=>account.parseAvaInvoice({...paid,card:'javascript:123'}));
 assert.throws(()=>account.parseAvaInvoice({...paid,total_toman:60000.1}));
 assert.throws(()=>account.parseAvaInvoice({...paid,expires_at:'bogus'}));
 let root=render();
 press(root,'Request renewal');await tick();
 root=render();
 const fields=controls(root,'TextInput');
 assert.equal(fields.length,2);
 fields[0].props.onChangeText('۳۰');fields[1].props.onChangeText('۲۰');
 assert.ok(words(root).includes('Renewal history'));
 press(root,'Load older renewals');await tick();root=render();
 assert.ok(words(root).includes('Older synthetic rejection'));
 assert.ok(!words(root).includes('1111111111111111'));
 assert.ok(!words(root).includes('Load older renewals'));
 press(render(),'Get invoice');await tick();root=render();
 assert.ok(words(root).includes('The result is not confirmed'));
 assert.deepEqual(calls.slice(-2),['post-invoice','get'],'uncertain write is reconciled, not retried');
 assert.ok(controls(root,'Pressable').find(n=>words(n)==='Get invoice').props.disabled);
 assert.deepEqual(controls(root,'TextInput').map(n=>n.props.value),['۳۰','۲۰'],'draft stays intact');
 press(root,'Refresh status');await tick();root=render();
 assert.ok(words(root).includes('Older synthetic rejection'));
 assert.ok(!words(root).includes('Load older renewals'),'completed paging survives first-page refresh');
 quoteFailure='applied';
 press(root,'Get invoice');await tick();root=render();
 assert.ok(words(root).includes('Waiting for receipt'));
 assert.ok(words(root).includes('0000000000000000'));
 press(root,'Choose receipt photo');await tick();root=render();
 assert.equal(controls(root,'Image')[0].props.source.uri,'data:image/jpeg;base64,'+jpeg);
 press(root,'Refresh status');await tick();root=render();
 assert.equal(controls(root,'Image').length,1,'same awaiting invoice preserves receipt preview');
 invoice={...paid,id:'fixture-bill-2'};
 press(root,'Refresh status');await tick();root=render();
 assert.equal(controls(root,'Image').length,0,'changed invoice removes stale receipt preview');
 invoice=paid;
 press(root,'Refresh status');await tick();
 press(render(),'Choose receipt photo');await tick();
 press(render(),'Submit receipt for review');await tick();root=render();
 assert.ok(words(root).includes('Waiting for approval'));
 assert.deepEqual(calls.slice(-3),['post-receipt','get','get'],'receipt success is reconciled; POST is not repeated');
 assert.equal(controls(root,'Image').length,0);
 assert.ok(!words(root).includes('0000000000000000'));
 invoice={...invoice,status:'review',review_reason:'Ownership changed. Do not send another payment.'};
 press(root,'Refresh status');await tick();root=render();
 assert.ok(words(root).includes('Do not send another payment.'));
 invoice={...invoice,status:'rejected',rejection_reason:'Receipt could not be matched.'};
 press(root,'Refresh status');await tick();root=render();
 assert.ok(words(root).includes('Reason for rejection'));
 assert.ok(words(root).includes('Receipt could not be matched.'));
 assert.ok(words(render('fa')).includes('دلیل رد درخواست'));
 press(root,'Request a new invoice');root=render();
 assert.ok(words(root).includes('Older synthetic rejection'),'history persists into draft form');
 press(root,'Close');
 press(render(),'Request renewal');await tick();root=render();
 assert.ok(words(root).includes('Older synthetic rejection'),'loaded rows persist after reopening same service');
 press(root,'Close');
 supported=false;
 press(render(),'Request renewal');await tick();root=render();
 assert.ok(words(root).includes('Paid renewals aren’t available'));
 assert.equal(controls(root,'TextInput').length,0);
 assert.deepEqual(request,['invoice','invoice','receipt']);
 console.log('Offline renewal scenario passed: invoice and receipt reconciliation, paging, history retention, rejection, and receipt isolation');
})().catch(err=>{console.error(err);process.exitCode=1;});
