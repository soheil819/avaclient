/* The Ava-issued link still imports profiles and reads account status; renewal UI is removed. */
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const dir=path.resolve(__dirname,'..'),token='a'.repeat(43);
const mmd='https://panel.example.net:8765/ava/mmd/sub/'+token;
let state=[],index=0,loads=[],imports=[],queries=[];
const React={createElement(type,props,...children){return {type,props:props||{},children:children.flat(Infinity)};},Fragment:'Fragment',
 useState(initial){const i=index++;if(!(i in state))state[i]=initial;return [state[i],x=>{state[i]=x;}];},
 useRef(val){const i=index++;return state[i]??={current:val};},useEffect(){}};
const rn={Keyboard:{dismiss(){}},StyleSheet:{create:x=>x},Pressable:'Pressable',View:'View',
 NativeModules:{AvaXray:{queryAvaService:async url=>{queries.push(url);return JSON.stringify(
   {status:'active',used_bytes:4,limit_bytes:10,expires_at:null,expiry_unlimited:false,first_connection_days:30});}}}};
const dependencies={react:React,'react-native':rn,'./XrayQrPreview':{nativeQr:{scan:async()=>mmd,scanImage:async()=>mmd}},
 'react-native-svg':{default:'Svg',Path:'Path'},
 './AvaText':{Text:'Text',TextInput:'TextInput',ControlLabel:'ControlLabel'},
 './AppLanguage':{formatLocale:l=>l,isRtlLanguage:()=>false},'./AvaTheme':{getLayoutTokens:()=>({})}};
function load(name){
 const output=ts.transpileModule(fs.readFileSync(path.join(dir,name),'utf8'),{compilerOptions:{
  module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true,target:ts.ScriptTarget.ES2022}}).outputText;
 const exports={};vm.runInNewContext(output,{exports,require:id=>{assert.ok(dependencies[id],id);return dependencies[id];}},{filename:name});return exports;
}
const api=dependencies['./AvaServiceAccount']=load('AvaServiceAccount.ts');
const Settings=load('AvaServiceSettings.tsx').default;
function render(){index=0;return Settings({visible:true,language:'en',layoutTheme:'neon',saved:[{id:'mmd',label:'Saved MMD'}],
 loadSaved:async id=>{loads.push(id);return mmd;},importLink:async(...a)=>{imports.push(a);return {ok:true};}});}
function* walk(node){if(!node||typeof node!=='object')return;yield node;for(const child of node.children)yield* walk(child);}
const button=(tree,label)=>[...walk(tree)].find(e=>e.type==='Pressable'&&e.children.some(c=>c?.children?.includes(label)));
const settle=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
 assert.ok(api.isAvaIssuedLink(mmd)&&api.isAvaMmdLink(mmd));
 button(render(),'Ava Service').props.onPress();
 [...walk(render())].find(e=>e.type==='TextInput').props.onChangeText(mmd);
 button(render(),'Import configurations').props.onPress();await settle();
 assert.deepEqual(imports,[[mmd,undefined]]);assert.deepEqual(queries,[mmd]);
 assert.ok([...walk(render())].some(e=>e.type==='Text'&&e.children.includes('Expires: 30 days from first connection')));
 assert.ok(![...walk(render())].some(e=>/renewal|receipt|invoice/i.test(e.children?.join?.(' ')||'')));
 button(render(),'Choose a saved subscription').props.onPress();button(render(),'Saved MMD').props.onPress();await settle();
 assert.deepEqual(loads,['mmd']);assert.deepEqual(imports.at(-1),[mmd,'mmd']);
 console.log('Ava Service profile import and account status remain; renewal and receipt UI is absent.');
})().catch(error=>{console.error(error);process.exitCode=1;});
