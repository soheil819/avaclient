import React from 'react';
import {AccessibilityInfo,Animated,Easing,Platform,Pressable,requireNativeComponent,StyleSheet,useWindowDimensions,View,type ViewProps} from 'react-native';
import Svg,{Circle,ClipPath,Defs,Ellipse,G,LinearGradient,Path,RadialGradient,Rect,Stop} from 'react-native-svg';
import type {ActiveLayoutPalette} from './AvaTheme';

const earthLand=require('./assets/ava-orb-land.json') as string[];
const orbitProgress=Array.from({length:41},(_,i)=>i/40);
const satellites=[
  {phase:-2.40,tilt:-.065,rx:103,ry:19,offset:-34,front:-1,period:24400,tint:'#9be4f3'},
  {phase:.31,tilt:.04,rx:104,ry:22,offset:12,front:1,period:29200,tint:'#9caff8'},
  {phase:1.22,tilt:-.055,rx:101,ry:16,offset:40,front:1,period:34200,tint:'#8ce7ce'},
].map(({phase,tilt,rx,ry,offset,front,period,tint})=>({
  period,tint,points:orbitProgress.map(progress=>{
    const a=phase+progress*2*Math.PI;
    const sin=Math.sin(a),u=Math.cos(a)*rx,v=sin*ry;
    const depth=(1+front*sin)/2;
    // Switch visual layers near the tips, well outside the planet's limb.
    const facing=Math.max(0,Math.min(1,.5+(depth-.5)*8));
    return {x:u*Math.cos(tilt)-v*Math.sin(tilt),y:offset+u*Math.sin(tilt)+v*Math.cos(tilt),depth,facing};
  }),
}));
type Satellite=typeof satellites[number];

function useSatelliteMotion(design:Satellite,lit:boolean,connecting:boolean,reduce:boolean){
  const progress=React.useRef(new Animated.Value(0)).current;
  React.useEffect(()=>{
    // Reduced motion and the disconnected state keep all satellites still.
    progress.setValue(0);
    if(reduce||!lit)return;
    const movement=Animated.loop(Animated.timing(progress,{toValue:1,duration:design.period*(connecting?.75:1),
      easing:Easing.linear,useNativeDriver:true,isInteraction:false}));
    movement.start();
    return()=>movement.stop();
  },[progress,reduce,lit,connecting,design]);
  return progress;
}

function OrbSatellite({design,diameter,lit,progress,layer,index,palette}:{
  design:Satellite;diameter:number;lit:boolean;progress:Animated.Value;layer:'front'|'back';index:number;palette:ActiveLayoutPalette;
}){
  const unit=diameter/240,size=29*unit;
  const hv=palette.homeVisual;
  const tint=hv.orbSatelliteTints[index]??palette.accent;
  const stylesAt=React.useMemo(()=>{
    const along=(f:(p:typeof design.points[number])=>number)=>
      progress.interpolate({inputRange:orbitProgress,outputRange:design.points.map(f)});
    return {
      opacity:along(p=>((lit?.60:.33)+p.depth*(lit?.40:.32))*(layer==='front'?p.facing:1-p.facing)),
      transform:[{translateX:along(p=>p.x*unit)},{translateY:along(p=>p.y*unit)},{scale:along(p=>.79+.25*p.depth)}],
    };
  },[progress,lit,unit,design,layer]);
  return <Animated.View testID={'ava-orb-satellite-'+layer+'-'+index} style={[styles.satellite,{
    width:size,height:size,left:(diameter-size)/2,top:(diameter-size)/2,
  },stylesAt]}>
    <Svg viewBox="0 0 30 30" width="100%" height="100%">
      <G rotation={index===1?12:-12} originX={15} originY={15}>
        <Path d="M9 15h12 M15 20v4" stroke={tint} strokeWidth={1.15} strokeOpacity={.84}/>
        <Rect x={2} y={11} width={8} height={8} rx={1.1} fill={hv.orbSatellitePanel} stroke={tint} strokeWidth={.9}/>
        <Rect x={20} y={11} width={8} height={8} rx={1.1} fill={hv.orbSatellitePanel} stroke={tint} strokeWidth={.9}/>
        <Path d="M6 11v8 M24 11v8 M2 15h8 M20 15h8" stroke={tint} strokeOpacity={.61} strokeWidth={.65}/>
        <Rect x={11.5} y={9.8} width={7} height={11.2} rx={1.7} fill={hv.orbSatelliteBody} stroke={tint} strokeWidth={1.1}/>
        <Path d="M13.5 13h3 M12 24a5 5 0 0 0 6 0" fill="none" stroke={tint} strokeWidth={1} strokeLinecap="round"/>
        <Circle cx={15} cy={17} r={1.1} fill={lit?hv.orbPowerIcon:tint}/>
      </G>
    </Svg>
  </Animated.View>;
}

export function useReduceMotion(){
  const [reduce,setReduce]=React.useState(true);
  React.useEffect(()=>{
    let live=true;
    void AccessibilityInfo.isReduceMotionEnabled().then(v=>{if(live)setReduce(v);}).catch(()=>undefined);
    const subscription=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduce);
    return()=>{live=false;subscription.remove();};
  },[]);
  return reduce;
}

export type ConnectionOrbProps={palette:ActiveLayoutPalette;connected:boolean;connecting?:boolean;failed?:boolean;
  located?:boolean;referenceSize?:boolean;compact?:boolean;diameterLimit?:number;disabled:boolean;label:string;onPress:()=>void};

function usePressScale(reduce:boolean){
  const scale=React.useRef(new Animated.Value(1)).current;
  return React.useMemo(()=>({
    scale,
    onPressIn:()=>{
      if(reduce)return;
      Animated.timing(scale,{toValue:.975,duration:130,easing:Easing.bezier(0.22,1,0.36,1),useNativeDriver:true}).start();
    },
    onPressOut:()=>{
      if(reduce)return;
      Animated.timing(scale,{toValue:1,duration:160,easing:Easing.bezier(0.22,1,0.36,1),useNativeDriver:true}).start();
    },
  }),[reduce,scale]);
}

export function resolveOrbVisualTokens(p:ActiveLayoutPalette,state:{connected:boolean;connecting?:boolean;failed?:boolean}){
  const hv=p.homeVisual;
  const lit=state.connected||!!state.connecting;
  const ringColor=state.failed?hv.failedColor:state.connecting?hv.connectingColor:hv.connectedColor;
  const haloInner=lit?hv.orbHaloInnerConnected:hv.orbHaloInnerDisconnected;
  const haloOuter=lit?hv.orbHaloOuterConnected:hv.orbHaloOuterDisconnected;
  const body=lit?hv.orbBodyConnected:hv.orbBodyDisconnected;
  const bounce=lit?hv.orbBounceConnected:hv.orbBounceDisconnected;
  const rimEnd=lit?hv.orbRimEndConnected:hv.orbRimEndDisconnected;
  const grid=lit?hv.orbGridConnected:hv.orbGridDisconnected;
  const land=lit?hv.orbLandConnected:hv.orbLandDisconnected;
  const powerStart=lit?hv.orbPowerStartConnected:hv.orbPowerStartDisconnected;
  return {
    ringColor,
    haloInner,
    haloOuter,
    body,
    bounce,
    rimStart:hv.orbRimStart,
    rimMid:hv.orbRimMid,
    rimEnd,
    grid,
    land,
    limb:hv.orbLimb,
    shadow:hv.orbShadow,
    powerStart,
    powerEnd:hv.orbPowerEnd,
    powerIcon:hv.orbPowerIcon,
    pinFill:hv.orbPinFill,
    pinCore:hv.orbPinCore,
    satelliteTints:hv.orbSatelliteTints,
  };
}

function OrbStateRing({diameter,palette,connected,connecting,failed,reduce}:{
  diameter:number;palette:ActiveLayoutPalette;connected:boolean;connecting:boolean;failed:boolean;reduce:boolean;
}){
  const spin=React.useRef(new Animated.Value(0)).current;
  React.useEffect(()=>{
    spin.setValue(0);
    if(reduce||!connecting)return;
    const loop=Animated.loop(Animated.timing(spin,{toValue:1,duration:1350,easing:Easing.linear,useNativeDriver:true,isInteraction:false}));
    loop.start();
    return()=>loop.stop();
  },[connecting,reduce,spin]);
  if(!connecting&&!connected&&!failed)return null;
  const ringColor=resolveOrbVisualTokens(palette,{connected,connecting,failed}).ringColor;
  const rotate=spin.interpolate({inputRange:[0,1],outputRange:['0deg','360deg']});
  const dark=palette.isDark??palette.isNeon;
  return <View pointerEvents="none" style={StyleSheet.absoluteFill} importantForAccessibility="no-hide-descendants">
    {connecting?<Animated.View style={[StyleSheet.absoluteFill,!reduce&&{transform:[{rotate}]}]}>
      <Svg viewBox="0 0 240 240" width={diameter} height={diameter}>
        <Circle cx={120} cy={120} r={104} fill="none" stroke={ringColor} strokeOpacity={.18} strokeWidth={1.6}/>
        <Circle cx={120} cy={120} r={104} fill="none" stroke={ringColor} strokeWidth={2.4}
          strokeDasharray={reduce?'10 8':'74 580'} strokeLinecap="round"/>
      </Svg>
    </Animated.View>:<Svg viewBox="0 0 240 240" width={diameter} height={diameter}>
      <Circle cx={120} cy={120} r={104} fill="none" stroke={ringColor}
        strokeOpacity={failed?(dark?.65:.72):(dark?.34:.42)}
        strokeWidth={failed?2:1.5} strokeDasharray={failed?'6 6':undefined}/>
    </Svg>}
  </View>;
}

function FallbackConnectionOrb({palette:p,connected,connecting=false,failed=false,located=false,referenceSize=false,compact=false,diameterLimit=Infinity,disabled,label,onPress}:ConnectionOrbProps){
  const {width,height}=useWindowDimensions();
  const diameter=referenceSize?Math.round(Math.min(diameterLimit,compact?190:240,width*.68,height*.42)):Math.round(Math.min(275,Math.max(145,Math.min(width*.70,height*.32))));
  const shimmer=React.useRef(new Animated.Value(0)).current;
  const reduce=useReduceMotion();
  const {scale,onPressIn,onPressOut}=usePressScale(reduce);
  React.useEffect(()=>{
    shimmer.setValue(0);
    if(reduce||(!connected&&!connecting))return;
    const duration=connecting?950:2600;
    const pulse=(toValue:number)=>Animated.timing(shimmer,{toValue,duration,
      easing:Easing.inOut(Easing.sin),useNativeDriver:true,isInteraction:false});
    const loop=Animated.loop(Animated.sequence([pulse(1),pulse(0)]));
    loop.start();
    return()=>{loop.stop();};
  },[connected,connecting,reduce,shimmer]);
  const lit=connected||connecting;
  const atlas=!(p.isDark??p.isNeon);
  const orb=resolveOrbVisualTokens(p,{connected,connecting,failed});
  const motions=[
    useSatelliteMotion(satellites[0],lit,connecting,reduce),
    useSatelliteMotion(satellites[1],lit,connecting,reduce),
    useSatelliteMotion(satellites[2],lit,connecting,reduce),
  ];
  const satelliteLayer=(layer:'front'|'back')=>satellites.map((design,index)=>
    <OrbSatellite key={index} design={design} diameter={diameter} lit={lit} progress={motions[index]} layer={layer} index={index} palette={p}/>);
  const haloOpacity=shimmer.interpolate({inputRange:[0,1],outputRange:lit?[.74,1]:[.40,.40]});
  return <Pressable testID="ava-connection-orb" accessibilityRole="button" accessibilityLabel={label}
    accessibilityState={{disabled,busy:connecting}} disabled={disabled} onPress={onPress}
    onPressIn={onPressIn} onPressOut={onPressOut}
    style={({pressed})=>[styles.orb,{width:diameter,height:diameter},pressed&&reduce&&styles.pressedReduce]}>
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill,{transform:[{scale}]}]} importantForAccessibility="no-hide-descendants">
      <OrbStateRing diameter={diameter} palette={p} connected={connected} connecting={connecting} failed={failed} reduce={reduce}/>
      <Animated.View style={[StyleSheet.absoluteFill,{opacity:haloOpacity}]}>
        <Svg viewBox="0 0 240 240" width="100%" height="100%">
          <Defs><RadialGradient id="glassHalo" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={orb.haloInner} stopOpacity={atlas?.08:.16}/>
            <Stop offset=".59" stopColor={orb.haloOuter} stopOpacity={atlas?.14:.34}/>
            <Stop offset=".76" stopColor={orb.haloOuter} stopOpacity={atlas?.06:.17}/>
            <Stop offset="1" stopColor={orb.haloOuter} stopOpacity={0}/>
          </RadialGradient></Defs>
          <Circle cx={120} cy={120} r={120} fill="url(#glassHalo)"/>
        </Svg>
      </Animated.View>
      {satelliteLayer('back')}
      <Svg viewBox="0 0 240 240" width="100%" height="100%">
        <Defs>
          <RadialGradient id="glassBody" cx="31%" cy="24%" r="85%">
            <Stop offset="0" stopColor={orb.body[0]} stopOpacity={atlas?.96:(lit?.83:.56)}/>
            <Stop offset=".22" stopColor={orb.body[1]} stopOpacity={atlas?.95:(lit?.77:.68)}/>
            <Stop offset=".55" stopColor={orb.body[2]} stopOpacity={atlas?.96:.88}/>
            <Stop offset=".82" stopColor={orb.body[3]} stopOpacity={.97}/>
            <Stop offset="1" stopColor={orb.body[4]} stopOpacity={.98}/>
          </RadialGradient>
          <RadialGradient id="glassBounce" cx="76%" cy="86%" r="57%">
            <Stop offset="0" stopColor={orb.bounce} stopOpacity={atlas?(lit?.22:.10):(lit?.51:.26)}/>
            <Stop offset=".48" stopColor={orb.haloOuter} stopOpacity={atlas?.08:(lit?.25:.13)}/>
            <Stop offset="1" stopColor={orb.haloOuter} stopOpacity={0}/>
          </RadialGradient>
          <LinearGradient id="glassRim" x1="6%" y1="0%" x2="95%" y2="100%">
            <Stop offset="0" stopColor={orb.rimStart} stopOpacity={lit?.93:.56}/>
            <Stop offset=".48" stopColor={orb.rimMid} stopOpacity={atlas?.55:.28}/>
            <Stop offset="1" stopColor={orb.rimEnd} stopOpacity={lit?.85:.58}/>
          </LinearGradient>
          <LinearGradient id="glassGleam" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0" stopColor={orb.rimStart} stopOpacity={0}/>
            <Stop offset=".48" stopColor={orb.rimStart} stopOpacity={lit?.83:.51}/>
            <Stop offset="1" stopColor={orb.rimStart} stopOpacity={0}/>
          </LinearGradient>
          <ClipPath id="earthClip"><Circle cx={120} cy={120} r={72}/></ClipPath>
          <RadialGradient id="earthShadow" cx="30%" cy="28%" r="79%">
            <Stop offset="0" stopColor={orb.shadow} stopOpacity={0}/>
            <Stop offset=".54" stopColor={orb.shadow} stopOpacity={atlas?.03:.07}/>
            <Stop offset="1" stopColor={orb.shadow} stopOpacity={atlas?.28:(lit?.56:.69)}/>
          </RadialGradient>
          <LinearGradient id="glassPower" x1="12%" y1="0%" x2="94%" y2="100%">
            <Stop offset="0" stopColor={orb.powerStart}/>
            <Stop offset="1" stopColor={orb.powerEnd}/>
          </LinearGradient>
        </Defs>
        <Circle cx={120} cy={120} r={73.8} fill={orb.limb} testID="ava-orb-limb"/>
        <Circle cx={120} cy={120} r={74} fill="url(#glassBody)" stroke="url(#glassRim)" strokeWidth={1.4}/>
        <Circle cx={120} cy={120} r={72.9} fill="url(#glassBounce)"/>
        <G clipPath="url(#earthClip)">
          <G rotation={-13} originX={120} originY={120}>
            {[-35,0,35].map(y=><Ellipse key={'lat'+y} cx={120} cy={120+y*.82} rx={Math.sqrt(72*72-y*y)*.98} ry={10}
              fill="none" stroke={orb.grid} strokeWidth={.48} strokeOpacity={lit?.20:.15}/>)}
            {[28,52].map(x=><Ellipse key={'lon'+x} cx={120} cy={120} rx={x} ry={72}
              fill="none" stroke={orb.grid} strokeWidth={.48} strokeOpacity={lit?.17:.14}/>)}
            {earthLand.map((path,i)=><Path key={i} testID={'ava-orb-earth-'+i} d={path}
              fill={orb.land} fillOpacity={(lit?[.27,.45,.6]:[.25,.39,.45])[i]}/>)}
          </G>
          <Circle cx={120} cy={120} r={72} fill="url(#earthShadow)"/>
        </G>
        <Path d="M60 92 C69 72 92 56 117 54" stroke="url(#glassGleam)" strokeWidth={2.25} strokeLinecap="round" fill="none"/>
        <Circle cx={120} cy={120} r={30} fill="url(#glassPower)" stroke="url(#glassRim)" strokeWidth={1.1}/>
        <Path d="M120 106v13m-9-9a13 13 0 1 0 18 0" fill="none" stroke={orb.powerIcon} strokeWidth={3} strokeLinecap="round"/>
        {connected&&located&&<G>
          <Ellipse cx={120} cy={88} rx={11} ry={5} fill={p.homeVisual.connectedColor} fillOpacity={.16}/>
          <Path d="M120 64a8.6 8.6 0 0 0-8.6 8.6c0 6 8.6 15.1 8.6 15.1s8.6-9.1 8.6-15.1A8.6 8.6 0 0 0 120 64z" fill={orb.pinFill}/>
          <Circle cx={120} cy={72.6} r={3.4} fill={orb.pinCore}/>
        </G>}
      </Svg>
      {satelliteLayer('front')}
    </Animated.View>
  </Pressable>;
}
const NativeEarth=Platform?.OS==='android'?requireNativeComponent<ViewProps&{
  active:boolean; located:boolean; motionEnabled:boolean; atlasAccent?:string; neonAccent?:string;
}>('AvaEarthOrb'):null;

function AndroidConnectionOrb({palette,connected,connecting=false,failed=false,located=false,referenceSize=false,compact=false,diameterLimit=Infinity,disabled,label,onPress}:ConnectionOrbProps){
  const {width,height}=useWindowDimensions();
  const diameter=Math.round(referenceSize
    ?Math.min(diameterLimit,compact?190:258,width*.73,height*.44)
    :Math.min(280,Math.max(145,Math.min(width*.73,height*.36))));
  const reduce=useReduceMotion();
  const {scale,onPressIn,onPressOut}=usePressScale(reduce);
  const Earth=NativeEarth!;
  const dark=palette.isDark??palette.isNeon;
  return <Pressable testID="ava-connection-orb" accessibilityRole="button" accessibilityLabel={label}
    accessibilityState={{disabled,busy:connecting}} disabled={disabled} onPress={onPress}
    onPressIn={onPressIn} onPressOut={onPressOut}
    style={({pressed})=>[styles.orb,{width:diameter,height:diameter},pressed&&reduce&&styles.pressedReduce]}>
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill,{transform:[{scale}]}]} importantForAccessibility="no-hide-descendants">
      <OrbStateRing diameter={diameter} palette={palette} connected={connected} connecting={connecting} failed={failed} reduce={reduce}/>
      <Earth style={StyleSheet.absoluteFill} active={connected||connecting} located={connected&&located} motionEnabled={!reduce}
        atlasAccent={dark?undefined:palette.accent}
        neonAccent={dark?palette.accent:undefined}/>
    </Animated.View>
  </Pressable>;
}

export default function AvaConnectionOrb(props:ConnectionOrbProps){
  return NativeEarth?<AndroidConnectionOrb {...props}/>:<FallbackConnectionOrb {...props}/>;
}

const styles=StyleSheet.create({orb:{alignSelf:'center'},satellite:{position:'absolute'},pressedReduce:{opacity:.84}});
