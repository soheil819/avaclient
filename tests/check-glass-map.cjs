const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const ts=require('typescript');
const root=path.resolve(__dirname,'..');
function load(name,lookup){
 const exports={};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(root,name),'utf8'),{
   compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2020,esModuleInterop:true}
 }).outputText,{exports,require:lookup});
 return exports;
}
const el=(type,props,...children)=>({type,props:props||{},children});
const flat=(x)=>!x?[]:Array.isArray(x)?x.flatMap(flat):typeof x!=='object'?[]:[x,...x.children.flatMap(flat)];
const React={__esModule:true,default:{createElement:el,memo:x=>x,useRef:current=>({current}),useEffect:()=>{},useMemo:f=>f(),
 useState:v=>[typeof v==='number'||typeof v==='boolean'?v:v?.width===0?{width:400,height:730}:v,()=>{}]}};
const RN={NativeModules:{},Pressable:'Pressable',View:'View',StyleSheet:{create:x=>x,absoluteFill:{}},
 useWindowDimensions:()=>({width:411,height:780}),
 Animated:{View:'Animated',Value:class{interpolate(){return 'rotation';}}}};
const SVG={__esModule:true,default:'Svg',Circle:'Circle',Ellipse:'Ellipse',G:'G',Path:'Path',
 Defs:'Defs',Pattern:'Pattern',ClipPath:'ClipPath',LinearGradient:'LinearGradient',RadialGradient:'RadialGradient',Rect:'Rect',Stop:'Stop'};
const homeVisual={
 connectedColor:'#56fad3',connectingColor:'#17dab9',failedColor:'#ff6b78',
 orbHaloInnerConnected:'#56fad3',orbHaloInnerDisconnected:'#567278',
 orbHaloOuterConnected:'#567278',orbHaloOuterDisconnected:'#567278',
 orbBodyConnected:['#142126','#17282e','#1a3037','#1d3840','#20414a'],
 orbBodyDisconnected:['#142126','#17282e','#1a3037','#1d3840','#20414a'],
 orbBounceConnected:'#17dab9',orbBounceDisconnected:'#567278',
 orbRimStart:'#d8ffff',orbRimMid:'#17dab9',orbRimEndConnected:'#56fad3',orbRimEndDisconnected:'#567278',
 orbGridConnected:'#17dab9',orbGridDisconnected:'#567278',orbLandConnected:'#56fad3',orbLandDisconnected:'#263a32',
 orbLimb:'#d8ffff',orbShadow:'#263a32',orbPowerStartConnected:'#17dab9',orbPowerStartDisconnected:'#3e5249',
 orbPowerEnd:'#263a32',orbPowerIcon:'#e9fffb',orbPinFill:'#17dab9',orbPinCore:'#fbfff8',
 orbSatelliteTints:['#17dab9','#818cf8','#56fad3'],orbSatellitePanel:'#2b3831',orbSatelliteBody:'#394a40',
 mapLandDot:'#17dab9',mapMarker:'#56fad3',mapShade:'#101320',
};
const palette={success:'#56fad3',mapAccent:'#17dab9',muted:'#567278',page:'#101320',isNeon:true,homeVisual};
const hints=load('AvaMapHints.ts',()=>{throw Error('Pure hint helpers need no dependencies');});
for (const missing of [null,undefined]) assert.equal(hints.exitLocationPreference(missing),true);
assert.equal(hints.exitLocationPreference('1'),true);
assert.equal(hints.exitLocationPreference('0'),false);
assert.equal(hints.exitLocationPreference('invalid'),false);
assert.equal(hints.flagCountry('🇩🇪 Germany TN 2'),'DE');
assert.equal(hints.flagCountry('🇫🇮 Finland','🇫🇮 Helsinki'),'FI');
assert.equal(hints.flagCountry('🇫🇮','🇩🇪'),null);
assert.equal(hints.flagCountry('Germany TN 2'),null);
assert.equal(hints.flagCountry(hints.profileFragment('vless://synthetic@fixture.invalid:443#%F0%9F%87%A9%F0%9F%87%AA')),'DE');
assert.equal(hints.profileFragment('vless://synthetic@fixture.invalid:443#%broken'),null);
const requires=(name)=>({'react':React,'react-native':RN,'react-native-svg':SVG,'./AvaText':{Text:'Text'},
 './AppLanguage':{formatLocale:l=>l,isRtlLanguage:l=>l==='fa'},'./AvaConnectionOrb':{useReduceMotion:()=>true},'./AvaMapHints':hints,
 './assets/ava-orb-land.json':require('../assets/ava-orb-land.json'),'./assets/ava-world-110m.json':require('../assets/ava-world-110m.json')})[name];
const Orb=load('AvaConnectionOrb.tsx',requires).default;
const params=(connected,located,connecting=false)=>({palette,connected,located,connecting,disabled:connecting,label:'VPN',onPress(){}});
const render=(...args)=>{const orb=Orb(params(...args));return flat(orb.type(orb.props));};
const AndroidOrb=load('AvaConnectionOrb.tsx',name=>name==='react-native'
 ? {...RN,Platform:{OS:'android'},requireNativeComponent:n=>n}
 : requires(name)).default;
const nativeComponent=AndroidOrb(params(true,true));
const nativeTree=flat(nativeComponent.type(nativeComponent.props));
const surface=nativeTree.find(n=>n.type==='AvaEarthOrb');
assert.equal(surface.props.active,true);
assert.equal(surface.props.located,true);
assert.equal(surface.props.motionEnabled,false);
assert.equal(nativeTree.find(n=>n.type==='Pressable').props.accessibilityRole,'button');
const samples=fs.readFileSync(path.join(root,'android/app/src/main/assets/ava-globe-samples.bin'));
assert(samples.length>6000&&samples.length%2===0);
assert(samples.every((v,i)=>i%2?v<90:v<180));
assert(render(false,false).some(x=>x.type==='Path'&&x.props.d.includes('M120 106')));
assert(!render(false,true).some(x=>x.type==='Path'&&x.props.d.startsWith('M120 64')));
assert(render(true,true).some(x=>x.type==='Path'&&x.props.d.startsWith('M120 64')));
assert(!render(true,false).some(x=>x.type==='Path'&&x.props.d.startsWith('M120 64')));
assert.equal(render(false,false,true).find(x=>x.type==='Pressable').props.accessibilityState.busy,true);
const map=load('AvaHomeMap.tsx',requires);
const world=flat(map.HomeMap({palette,country:null}));
const germany=flat(map.HomeMap({palette,country:'DE'}));
assert(world.some(x=>x.type==='Pattern'));
assert(world.some(x=>x.type==='Path'&&x.props.fill==='url(#avaLandDots)'));
assert.notEqual(germany.find(x=>x.type==='Svg').props.viewBox,world.find(x=>x.type==='Svg').props.viewBox);
const viewBox=world.find(x=>x.type==='Svg').props.viewBox.split(' ').map(Number);
assert(Math.abs(viewBox[0]+viewBox[2]/2-hints.RASHT_MAP_CENTER[0])<0.00001);
assert(Math.abs(viewBox[1]+viewBox[3]/2-hints.RASHT_MAP_CENTER[1])<0.00001);
assert.equal(map.mappableCountry('EU'),null);
const estimate=flat(map.HomeMap({palette,country:'DE',approximate:true}));
assert(estimate.some(x=>x.type==='Circle'&&x.props.strokeDasharray==='1 1'));
assert(!estimate.some(x=>x.type==='Circle'&&x.props.fill==='url(#avaMapPinHalo)'));
assert(germany.some(x=>x.type==='Circle'&&x.props.r===2.25));
assert(!world.some(x=>x.type==='Circle'&&x.props.r===2.25));
const countryRow=flat(map.HomeMapCountry({palette,language:'fa',country:'DE',unknown:'نامشخص'}));
assert.equal(countryRow.find(node=>node.props.testID==='ava-map-country').children[0],'آلمان');
const muted=map.MutedCountryFlag({country:'DE'});
assert.equal(muted.children[0],'🇩🇪');
assert.equal(muted.props.accessible,false);
assert(muted.props.style.opacity<.5);
assert.equal(map.MutedCountryFlag({country:null}),null);
for(const on of [false,true]){
 const tree=render(on,on);
 const orb=tree.find(node=>node.type==='Circle'&&node.props.fill==='url(#glassBody)');
 assert(orb);
 const power=tree.find(node=>node.type==='Circle'&&node.props.fill==='url(#glassPower)');
 assert.equal(power.props.cx,orb.props.cx);
 assert.equal(power.props.cy,orb.props.cy);
 const land=tree.filter(node=>node.props.testID?.startsWith('ava-orb-earth-'));
 assert.equal(land.length,3);
 assert(land.every(node=>node.props.d.length>100));
 assert(!tree.some(node=>node.props.d?.startsWith('M17 120 A103 46')));
 const back=tree.filter(node=>node.type?.name==='OrbSatellite'&&node.props.layer==='back');
 const front=tree.filter(node=>node.type?.name==='OrbSatellite'&&node.props.layer==='front');
 assert.equal(back.length,3);
 assert.equal(front.length,3);
 assert.equal(new Set(front.map(node=>node.props.design.period)).size,3);
 const limb=tree.find(node=>node.props.testID==='ava-orb-limb');
 for(const [i,{props:{design:{points},progress}}] of front.entries()){
   assert.equal(progress,back[i].props.progress);
   assert(tree.indexOf(back[i])<tree.indexOf(limb)&&tree.indexOf(front[i])>tree.indexOf(limb));
   assert(Math.hypot(points[0].x-points.at(-1).x,points[0].y-points.at(-1).y)<1e-8);
   assert(Math.max(...points.map(p=>p.y))-Math.min(...points.map(p=>p.y))<49);
   assert(points.some(p=>p.facing===0&&Math.hypot(p.x,p.y)<66));
   assert(points.some(p=>p.facing===1&&Math.hypot(p.x,p.y)<66));
   assert(points.filter(p=>p.facing>0&&p.facing<1).every(p=>Math.abs(p.x)>89));
 }


}
const {neonTrafficPaths}=load('AvaNeonDashboard.tsx',requires);
assert.equal(neonTrafficPaths([]).down.line,'');
assert.equal(neonTrafficPaths([{up:0,down:5}]).down.line,'');
const curves=neonTrafficPaths([{up:1,down:0},{up:4,down:10},{up:6,down:5}]);
assert.match(curves.down.line,/^M4.00 41.00 C[0-9. ]+81.00 7.00 C[0-9. ]+158.00 24.00$/);
assert.equal(curves.down.last.y,24);
assert.equal(curves.up.last.y,20.6);
assert.match(curves.down.area,/ L158 43H4Z$/);
const finite=neonTrafficPaths([{down:NaN,up:0},{down:Infinity,up:-1}]);
assert(!/NaN|Infinity/.test(finite.down.line));
assert.equal(finite.down.last.y,41);
assert.equal((neonTrafficPaths(Array.from({length:50},()=>({up:1,down:2}))).down.line.match(/ C/g)||[]).length,31);
const theme=load('AvaTheme.ts',requires);
const Dashboard=load('AvaNeonDashboard.tsx',name=>name==='react-native'
  ? {...RN,Switch:'Switch',useWindowDimensions:()=>({width:411,height:780,fontScale:1})}
  : name==='react-native-safe-area-context'?{useSafeAreaInsets:()=>({top:24,bottom:24})}
  : name==='./AvaHomeMap'?map:requires(name)).default;
const atlas=theme.getLayoutTokens('atlas','teal');
const neon=theme.getLayoutTokens('neon','teal');
const glass=theme.getLayoutTokens('glass','teal');
const nativeSource=fs.readFileSync(path.join(root,'android/app/src/main/java/com/avatun/mobile/AvaEarthOrb.kt'),'utf8');
assert.match(nativeSource,/@ReactProp\(name = "atlasAccent"\)/);
assert.match(nativeSource,/atlas = color\?\.let\(::AtlasEarthColors\)/);
assert(nativeSource.indexOf('drawFlightLayer(canvas,t,false)') < nativeSource.indexOf('gradientCircle(canvas,radius,if(active)'));
assert(nativeSource.indexOf('gradientCircle(canvas,radius,if(active)') < nativeSource.indexOf('drawFlightLayer(canvas,t,true)'));
const rgb=hex=>[1,3,5].map(i=>Number.parseInt(hex.slice(i,i+2),16));
const luma=channels=>channels.map(n=>n/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4)
  .reduce((a,c,i)=>a+c*[.2126,.7152,.0722][i],0);
for(const scheme of theme.colorSchemes){
 const p=theme.getLayoutTokens('atlas',scheme.id);
 const nativeProps=AndroidOrb({...params(true,false),palette:p});
 const atlasSurface=flat(nativeProps.type(nativeProps.props)).find(n=>n.type==='AvaEarthOrb');
 assert.equal(atlasSurface.props.atlasAccent,p.accent);
 const graphite=rgb('#263a32'), glyph=luma(rgb('#fbfff8'));
 const brightestPower=graphite.map((n,i)=>Math.trunc(n+(rgb(p.accent)[i]-n)*.72));
 assert((glyph+.05)/(luma(brightestPower)+.05)>4.5);
}
assert.equal(surface.props.atlasAccent,undefined);

const dashboardRender=palette=>flat(Dashboard({palette,rtl:true,status:'متصل',meta:'آلمان',metaCountry:'DE',
  serverLabel:'سرور',serverName:'Fixture',connected:true,connecting:false,located:true,blocked:false,
  powerLabel:'قطع',pickLabel:'انتخاب کانفیگ',onPower(){},onChoose(){},probeLabel:'تأخیر',downLabel:'دانلود',
  upLabel:'آپلود',history:[{up:1,down:2},{up:2,down:3}],locale:'fa',viewportHeight:668,topInset:130}));
const workspace=fs.readFileSync(path.join(root,'VpnWorkspace.tsx'),'utf8');
assert.match(workspace,/const dashboardHome=screen==='home';/);
assert.match(workspace,/referenceMode=\{dashboardHome\}/);
assert(workspace.indexOf('ava-dashboard-top-account') < workspace.indexOf('<AvaNeonDashboard'));
assert.match(workspace,/topInset=.*dashboardPreludeHeight/);
for (const p of [atlas,neon,glass]){
 const tree=dashboardRender(p);
 const get=id=>tree.find(node=>node.props.testID===id);
 assert.equal(get('ava-neon-dashboard').props.style[1].minHeight,528);
 assert(get('ava-neon-traffic'));
 assert.equal(tree.find(node=>node.props.referenceSize).props.diameterLimit,258);
 const small=flat(Dashboard({...{palette:p,history:[],locale:'fa'},viewportHeight:590,topInset:170}));
 assert.equal(small.find(node=>node.props.referenceSize).props.diameterLimit,140);
 assert(get('ava-neon-server-card'));
 assert.equal(get('ava-neon-choose-config').props.accessibilityRole,'button');
 assert.equal(get('ava-neon-power-toggle').props.value,true);
 const server=Object.assign({},...get('ava-neon-server-card').props.style);
 assert.equal(server.backgroundColor,p.homeVisual.serverSurface);
 const renderedMap=flat(map.HomeMap({palette:p,country:'DE',referenceMode:true}));
 const dots=renderedMap.find(node=>node.type==='Pattern').children[0];
 assert.equal(dots.props.fill,p.homeVisual.mapLandDot);
 const shade=renderedMap.find(node=>node.type==='LinearGradient').children[0];
 assert.equal(shade.props.stopColor,p.homeVisual.mapShade);
}
// Verify Glass opaque fallback on dashboard and RTL vs LTR mirroring
const glassOpaqueTree=flat(Dashboard({palette:glass,rtl:false,opaqueFallback:true,status:'Connected',meta:'Germany',metaCountry:'DE',
  serverLabel:'Server',serverName:'Fixture',connected:true,connecting:false,located:true,blocked:false,
  powerLabel:'Disconnect',pickLabel:'Choose profile',onPower(){},onChoose(){},probeLabel:'Latency',downLabel:'Download',
  upLabel:'Upload',history:[{up:1,down:2},{up:2,down:3}],locale:'en',viewportHeight:668,topInset:130}));
const glassOpaqueServer=Object.assign({},...glassOpaqueTree.find(n=>n.props.testID==='ava-neon-server-card').props.style);
assert.equal(glassOpaqueServer.backgroundColor,glass.glass.opaqueCardAlt);
assert.equal(glassOpaqueServer.flexDirection,'row');
const glassRtlTree=dashboardRender(glass);
const glassRtlServer=Object.assign({},...glassRtlTree.find(n=>n.props.testID==='ava-neon-server-card').props.style);
assert.equal(glassRtlServer.flexDirection,'row-reverse');
const glassOrbProps=AndroidOrb({...params(true,false),palette:glass});
const glassNativeOrb=flat(glassOrbProps.type(glassOrbProps.props)).find(n=>n.type==='AvaEarthOrb');
assert.equal(glassNativeOrb.props.neonAccent,glass.accent);
assert.equal(glassNativeOrb.props.atlasAccent,undefined);
console.log('Atlas/Neon/Glass shared dashboard, opaque fallback, RTL/LTR mirroring, map palette, centered glass control, satellite occlusion and traffic interpolation verified.');
