import React from 'react';
import {AppState, Pressable, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent} from 'react-native';
import Svg, {Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop} from 'react-native-svg';
import {Text} from './AvaText';
import AvaConnectionOrb,{type ConnectionOrbProps} from './AvaConnectionOrb';
import type {ActiveLayoutPalette} from './AvaTheme';

export type Rate = {up: number; down: number; at: number; session: string};
const emptyHistory: Rate[] = [];

export function useHomeRates(enabled: boolean, read?: () => Promise<Rate|null>) {
  const [history, setHistory] = React.useState<Rate[]>(emptyHistory);
  React.useEffect(() => {
    setHistory(emptyHistory);
    if (!enabled || !read) return;
    let active = true;
    let timeout: ReturnType<typeof setTimeout>;
    let lastAt = 0;
    let session = '';
    async function tick() {
      if (!active) return;
      if (AppState.currentState === 'active') {
        const sample = await read!().catch(() => null);
        if (!active) return;
        if (!sample || ![sample.at,sample.up,sample.down].every(v => Number.isFinite(v) && v >= 0)) {
          session = ''; lastAt = 0; setHistory(emptyHistory);
        }
        else if (sample.at !== lastAt || sample.session !== session) {
          const reset = sample.session !== session || sample.at < lastAt || sample.at - lastAt > 5500;
          lastAt = sample.at; session = sample.session;
          setHistory(old => [...(reset ? [] : old.slice(-23)), sample]);
        }
      }
      if (active) timeout = setTimeout(tick, 1500);
    }
    void tick();
    return () => {active = false; clearTimeout(timeout);};
  }, [enabled, read]);
  return enabled ? history : emptyHistory;
}

export function ScreenHalo({palette:p}: {palette:ActiveLayoutPalette}) {
  // Keep Neon and Atlas chrome quiet without radial color blobs.
  // Glass keeps a gentle tonal depth veil behind translucent panels.
  if (!p.isGlass) return null;
  return <View style={StyleSheet.absoluteFill} pointerEvents="none" importantForAccessibility="no-hide-descendants">
    <Svg width="100%" height="100%">
      <Defs><LinearGradient id="avaGlassDepth" x1="0%" y1="0%" x2="100%" y2="100%">
        <Stop offset="0" stopColor={p.accent} stopOpacity={.06}/>
        <Stop offset=".55" stopColor={p.page} stopOpacity={0}/>
        <Stop offset="1" stopColor={p.raised} stopOpacity={.14}/>
      </LinearGradient></Defs><Rect width="100%" height="100%" fill="url(#avaGlassDepth)"/>
    </Svg>
  </View>;
}

export function PowerRing(props:ConnectionOrbProps) {
  const {palette:p,connected,disabled,label,onPress}=props;
  const {width,height}=useWindowDimensions();
  const ringSize=Math.round(Math.min(198,Math.max(142,Math.min(width*.49,height*.26))));
  const dark = p.isDark ?? p.isNeon;
  const color = connected ? p.success : p.accent;
  if(dark)return <AvaConnectionOrb {...props}/>;
  return <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label}
    accessibilityState={{disabled}} style={({pressed})=>[base.power,{width:ringSize,height:ringSize},(pressed || disabled)&&{opacity:disabled ? 0.82 : 0.7}]}>
    <Svg viewBox="0 0 196 196" width="100%" height="100%" accessible={false}>
      <Defs>
        <RadialGradient id="avaRingBloom">
          <Stop offset="0" stopColor={color} stopOpacity={0}/>
          <Stop offset=".54" stopColor={color} stopOpacity={.04}/>
          <Stop offset=".70" stopColor={color} stopOpacity={connected ? .46 : .34}/>
          <Stop offset=".83" stopColor={color} stopOpacity={connected ? .25 : .17}/>
          <Stop offset="1" stopColor={color} stopOpacity={0}/>
        </RadialGradient>
        <RadialGradient id="avaRingGlass" cx="47%" cy="35%" r="70%">
          <Stop offset="0" stopColor={color} stopOpacity={connected ? .22 : .14}/>
          <Stop offset=".64" stopColor={p.panelAlt} stopOpacity={.92}/>
          <Stop offset="1" stopColor={p.page}/>
        </RadialGradient>
        <LinearGradient id="avaRingStroke" x1="0%" y1="0%" x2="95%" y2="100%">
          <Stop offset="0" stopColor={color}/>
          <Stop offset=".26" stopColor={dark?'#e4fffa':p.accent}/>
          <Stop offset=".54" stopColor={color}/>
          <Stop offset="1" stopColor={color} stopOpacity={dark ? .50 : .65}/>
        </LinearGradient>
        <LinearGradient id="avaMeshLight" x1="15%" y1="0%" x2="100%" y2="96%">
          <Stop offset="0" stopColor={dark?'#d8fff7':color}/>
          <Stop offset=".52" stopColor={color}/>
          <Stop offset="1" stopColor={color} stopOpacity={.75}/>
        </LinearGradient>
      </Defs>
      {dark&&<>
        <Circle cx="98" cy="98" r="97" fill="url(#avaRingBloom)"/>
        <Circle cx="98" cy="98" r="89" fill="none" stroke={color} strokeOpacity={.12}/>
        <Circle cx="98" cy="98" r="82" fill="none" stroke={color} strokeOpacity={.29} strokeDasharray="1 5" strokeLinecap="round"/>
        <Circle cx="98" cy="98" r="69" fill="none" stroke={color} strokeWidth={18} strokeOpacity={connected ? .13 : .09}/>
        <Circle cx="98" cy="98" r="69" fill="none" stroke={color} strokeWidth={10} strokeOpacity={connected ? .33 : .24}/>
      </>}
      <Circle cx="98" cy="98" r="75" fill="none" stroke={color} strokeOpacity={dark ? .22 : .34}/>
      <Circle cx="98" cy="98" r="68" fill={dark?'url(#avaRingGlass)':p.accentSoft} stroke="url(#avaRingStroke)" strokeWidth={connected?3:2.4}/>
      {dark&&<>
        <Circle cx="98" cy="98" r="61" fill="none" stroke={color} strokeOpacity={.26}/>
        <Path d="M37 67 A68 68 0 0 1 77 33 M157 132 A68 68 0 0 1 123 161" fill="none"
          stroke={color} strokeOpacity={.45} strokeWidth={7} strokeLinecap="round"/>
        <Path d="M37 67 A68 68 0 0 1 77 33 M157 132 A68 68 0 0 1 123 161" fill="none"
          stroke="#edfffa" strokeOpacity={connected ? .91 : .76} strokeWidth={1.4} strokeLinecap="round"/>
      </>}
      <MeshGlyph color={color} panel={p.page} connected={connected} neon={dark}/>
    </Svg>
  </Pressable>;
}

const meshNodes = [[98,98],[77,78],[121,76],[75,120],[124,119]] as const;
const meshLinks = 'M77 78 98 98 121 76 M75 120 98 98 124 119';
const meshRim = 'M77 78 121 76 M77 78 75 120 M121 76 124 119 M75 120 124 119';
function MeshGlyph({color,panel,connected,neon}:{color:string;panel:string;connected:boolean;neon:boolean}) {
  const ink=neon?'url(#avaMeshLight)':color;
  return <>
    {neon&&connected&&<Path d={meshLinks} fill="none" stroke={color} strokeWidth={8} strokeOpacity={.27} strokeLinecap="round"/>}
    <Path d={meshRim} fill="none" stroke={color} strokeOpacity={connected ? .42 : .22} strokeWidth={1.2}
      strokeDasharray={connected?undefined:'1 4'} strokeLinecap="round"/>
    <Path d={meshLinks} fill="none" stroke={ink} strokeOpacity={connected ? 1 : .55} strokeWidth={connected?2.7:1.9}
      strokeDasharray={connected?undefined:'2 4'} strokeLinecap="round" strokeLinejoin="round"/>
    {meshNodes.map(([x,y],i)=>{
      const hub=i===0;
      return <React.Fragment key={i}>
        {neon&&<Circle cx={x} cy={y} r={hub?13:8} fill={color} fillOpacity={connected ? .17 : .075}/>}
        <Circle cx={x} cy={y} r={hub?7.2:4.7} fill={connected?color:panel} stroke={ink}
          strokeWidth={hub?2.1:1.8} strokeOpacity={connected||hub?1:.8} fillOpacity={connected?(hub ? .32 : .19):1}/>
        {(connected||hub)&&<Circle cx={x} cy={y} r={hub?2.4:1.45} fill={neon?'#e7fff8':color} fillOpacity={connected ? .98 : .69}/>}
      </React.Fragment>;
    })}
  </>;
}

const rateUnits = ['B/s','KB/s','MB/s','GB/s'] as const;
function formatRate(bytes: number|undefined, locale:string) {
  if (bytes === undefined) return '—';
  const unit = Math.min(3, Math.floor(Math.log10(Math.max(1,bytes))/3));
  return (bytes / 1000 ** unit).toLocaleString(locale,{maximumFractionDigits:unit ? 1 : 0})+' '+rateUnits[unit];
}

function RateArrow({kind,color,size=14}: {kind:'up'|'down';color:string;size?:number}) {
  return <Svg width={size} height={size} viewBox="0 0 16 16" accessible={false}>
    <Path d={kind==='down'?'M8 2v12m-5-5 5 5 5-5':'M8 14V2m-5 5 5-5 5 5'}
      stroke={color} fill="none" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/>
  </Svg>;
}

type Readouts = {palette:ActiveLayoutPalette;sample?:Rate;locale:string; upload:string;download:string};
export function HomeServerCard({palette:p,title,latency,pingLabel,pingDisabled,onPing,sample,locale,upload,download,showRates,onChoose,chooseLabel,rtl}: Readouts & {
  title:string;latency?:string;pingLabel:string;pingDisabled:boolean;onPing:()=>void;showRates:boolean;onChoose?:()=>void;chooseLabel:string;rtl:boolean;
}) {
  const {width:screenWidth,fontScale}=useWindowDimensions();
  const narrow=screenWidth<360;
  const [size,setSize]=React.useState({width:0,height:0});
  const onLayout=React.useCallback(({nativeEvent:{layout:{width,height}}}:LayoutChangeEvent)=>
    setSize(old=>old.width===width && old.height===height ? old : {width,height}),[]);
  return <View onLayout={onLayout} style={[base.server,onChoose&&{paddingVertical:0},{borderColor:p.line, borderRadius:16, backgroundColor:p.panel, width:narrow?'80%':'70%'}]}>
    {p.isNeon && size.width>0 && size.height>0 && <View pointerEvents="none" style={StyleSheet.absoluteFill} importantForAccessibility="no-hide-descendants">
      <Svg width={size.width} height={size.height}>
        <Defs>
          <LinearGradient id="glassTone" x1="0%" y1="0%" x2="95%" y2="100%">
            <Stop offset="0" stopColor="#d2fff9" stopOpacity={.13}/><Stop offset=".48" stopColor={p.page} stopOpacity={.16}/><Stop offset="1" stopColor={p.accent} stopOpacity={.065}/>
          </LinearGradient>
          <RadialGradient id="glassRim" cx="70%" cy="100%" rx="62%" ry="62%">
            <Stop offset="0" stopColor={p.accent} stopOpacity={.18}/><Stop offset="1" stopColor={p.accent} stopOpacity={0}/>
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#glassTone)"/>
        <Rect width="100%" height="100%" fill="url(#glassRim)"/>
        <Rect x="1" y="1" width={size.width-4} height={size.height-4} rx="14" fill="none" stroke="#dcfff8" strokeOpacity={.10}/>
      </Svg>
    </View>}
    {onChoose?<Pressable testID="ava-home-choose-profile" accessibilityRole="button"
      accessibilityLabel={chooseLabel+(rtl?'، ':', ')+title} onPress={onChoose}
      style={({pressed})=>[base.serverPicker,pressed&&{opacity:.7}]}>
      <Text numberOfLines={2} style={[base.serverTitle,{color:p.ink,flexShrink:1}]}>{title}</Text>
      <Svg width={16} height={16} viewBox="0 0 24 24" accessible={false}>
        <Path d="m6 9 6 6 6-6" fill="none" stroke={p.accent} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"/>
      </Svg>
    </Pressable>:<Text numberOfLines={2} style={[base.serverTitle,{color:p.ink}]}>{title}</Text>}
    {latency !== undefined && <Pressable onPress={onPing} disabled={pingDisabled} accessibilityRole="button"
      accessibilityLabel={pingLabel} accessibilityHint={latency} accessibilityState={{disabled:pingDisabled}} hitSlop={7} style={base.latency}>
      <Text style={{color:p.muted,fontSize:13,textAlign:'center'}} accessibilityLiveRegion="polite">{latency}</Text>
    </Pressable>}
    {showRates && <View style={[base.summaryRates,fontScale>=1.55 && base.summaryStacked]}>
      {(['down','up'] as const).map(kind=>{
        const color=kind==='down'?p.accent:p.isNeon?'#eea17c':p.danger;
        const value=formatRate(sample?.[kind],locale);
        return <View key={kind} accessible accessibilityLabel={`${kind==='down'?download:upload}: ${value}`} style={[base.valueLine,base.summaryItem]}>
          <RateArrow kind={kind} color={color} size={15}/>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={.8} style={[base.summaryValue,{color:p.muted}]}>{value}</Text>
        </View>;
      })}
    </View>}
  </View>;
}

// Horizontal tangents pass through each measured point without inventing peaks
// between adjacent samples. Both paths use the same time and rate axes.
function drawTrace(history:Rate[], key:'down'|'up', max:number) {
  const end=history[history.length-1];
  if (!end) return '';
  const height = 37;
  const y=(sample:Rate)=>42-height*sample[key]/max;
  if (history.length===1) return `M0 ${y(end)}H160`;
  const start=history[0].at, span=Math.max(1,end.at-start);
  const x=(sample:Rate)=>160*(sample.at-start)/span;
  let path=`M0 ${y(history[0])}`;
  for (let i=1;i<history.length;i++) {
    const a=history[i-1],b=history[i],center=(x(a)+x(b))/2;
    path+=` C${center} ${y(a)} ${center} ${y(b)} ${x(b)} ${y(b)}`;
  }
  return path;
}

export function SpeedPanel({palette:p, history, locale, upload, download, englishLabels}: Omit<Readouts,'sample'> & {
  history:Rate[];englishLabels:boolean;
}) {
  const latest = history[history.length-1];
  const {fontScale}=useWindowDimensions();
  const [width,setWidth]=React.useState(0);
  const onLayout=React.useCallback((ev:LayoutChangeEvent)=>setWidth(ev.nativeEvent.layout.width),[]);
  const stacked=(width>0 && width<325) || fontScale>1.3;
  const chartHeight=stacked ? 54 : width>=420 ? 66 : 60;
  const max = Math.max(1,...history.flatMap(r=>[r.up,r.down]));
  const up = drawTrace(history,'up',max), down = drawTrace(history,'down',max);
  return <View onLayout={onLayout} style={[base.traffic,stacked&&base.trafficStacked]}>
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={[base.chart,stacked&&base.chartStacked]}>
      <Svg viewBox="0 0 160 52" preserveAspectRatio="none" width="100%" height={chartHeight} accessible={false}>
        <Defs>
          <LinearGradient id="avaSpeedFill" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0" stopColor={p.accent} stopOpacity={.22}/><Stop offset="1" stopColor={p.accent} stopOpacity={0}/>
          </LinearGradient>
        </Defs>
        {down ? <>
          <Path d={down+' L160 52H0Z'} fill="url(#avaSpeedFill)"/>
          <Path d={up} stroke={p.accent} strokeOpacity={.44} strokeWidth={1.35} fill="none"/>
          {p.isNeon && <Path d={down} stroke={p.accent} strokeOpacity={.17} strokeWidth={4} fill="none"/>}
          <Path d={down} stroke={p.accent} strokeWidth={1.4} fill="none"/>
        </>:<Path d="M0 42H160" fill="none" stroke={p.line} strokeWidth={1} strokeDasharray="3 4"/>}
      </Svg>
    </View>
    <View style={[base.rateRow,stacked&&base.rateRowStacked]}>
      {(['up','down'] as const).map((kind,i)=>{
        const value=formatRate(latest?.[kind],locale);
        const label=kind==='up'?upload:download;
        return <View key={kind} accessible accessibilityLabel={`${label}: ${value}`} style={[base.rate,i===1&&{borderLeftWidth:1,borderColor:p.line}]}>
          <Text style={[base.rateTitle,{color:p.muted}]}>{englishLabels ? (kind==='up'?'Upload':'Download') : label}</Text>
          <View style={base.valueLine}>
            <RateArrow kind={kind} color={p.accent}/>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={.8} style={[base.rateValue,{color:p.ink}]}>{value}</Text>
          </View>
        </View>;
      })}
    </View>
  </View>;
}

const base=StyleSheet.create({
  power:{alignSelf:'center'},
  server:{alignSelf:'center',maxWidth:304,borderWidth:1,paddingVertical:12,paddingHorizontal:12,overflow:'hidden'},
  serverPicker:{flexDirection:'row',justifyContent:'center',alignItems:'center',minHeight:46,gap:8,paddingVertical:4},
  serverTitle:{fontSize:16,fontWeight:'800',textAlign:'center'},
  latency:{minHeight:25,alignSelf:'stretch',justifyContent:'center'},
  summaryRates:{alignSelf:'stretch',flexDirection:'row',direction:'ltr',justifyContent:'center',alignItems:'center',gap:9,paddingTop:1},
  summaryItem:{flex:1},
  summaryStacked:{flexDirection:'column',alignItems:'center',gap:4},
  valueLine:{flexDirection:'row',direction:'ltr',alignItems:'center',justifyContent:'center',minWidth:0,gap:5},
  summaryValue:{fontSize:13,flexShrink:1,textAlign:'center',writingDirection:'ltr'},
  traffic:{flexDirection:'row',direction:'ltr',alignItems:'center',paddingVertical:3,gap:10},
  trafficStacked:{flexDirection:'column',alignItems:'stretch',gap:2},
  chart:{flexBasis:'47%',minWidth:0,justifyContent:'center'},
  chartStacked:{flexBasis:'auto'},
  rateRow:{flex:1,minWidth:0,flexDirection:'row',direction:'ltr',justifyContent:'space-between',alignItems:'stretch'},
  rateRowStacked:{flex:0},
  rate:{flex:1,minWidth:0,paddingHorizontal:4,alignItems:'stretch',justifyContent:'center',gap:2,minHeight:38},
  rateTitle:{fontSize:13,textAlign:'center'},
  rateValue:{fontSize:16,fontWeight:'800',textAlign:'center',flexShrink:1,writingDirection:'ltr'},
});
