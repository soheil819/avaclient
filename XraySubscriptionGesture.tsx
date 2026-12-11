import React, {useCallback,useEffect,useMemo,useRef} from 'react';
import {Animated,Easing,PanResponder,Pressable,StyleSheet,View} from 'react-native';
import Svg, {Path} from 'react-native-svg';
import {useReduceMotion} from './AvaConnectionOrb';

export type RevealSide = 'left' | 'right' | null;
type Props = {
  onConnect:()=>void; onMore:()=>void; onProbe:()=>void; onShare:()=>void; onReveal:(side:RevealSide)=>void;
  revealed:RevealSide; disabled:boolean; selected:boolean; label:string; hint:string; probeLabel:string; shareLabel:string;
  rowStyle:React.ComponentProps<typeof View>['style']; children:React.ReactNode;
  surface:string; radius:number;
};
const cell = 64;
// Keep the exposed action group and the profile card rounded independently.
const seam = 4;
const offset = (side:RevealSide) => side === 'left' ? 2*cell + seam : side === 'right' ? -(cell + seam) : 0;
const clamp = (x:number) => Math.min(offset('left'), Math.max(offset('right'),x));
const settleSide = (from:RevealSide, dx:number):RevealSide => {
  if (from === 'left') return dx < -offset('left')-32 ? 'right' : dx < -32 ? null : 'left';
  if (from === 'right') return dx > -offset('right')+32 ? 'left' : dx > 32 ? null : 'right';
  return dx >= 38 ? 'left' : dx <= -38 ? 'right' : null;
};
function DrawerIcon({probe}:{probe?:boolean}) {
  return <Svg width={24} height={24} viewBox="0 0 24 24" accessible={false}>
    <Path d={probe ? 'M4.6 19a9 9 0 1 1 14.8 0M12 14l4-5M4 13h2m6-7v2m6 5h2'
      : 'm15 4 7 6-7 6v-4c-6 0-9 2-12 6 1-7 5-11 12-11z'} fill="none" stroke="#fff" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>;
}
const styles=StyleSheet.create({
  frame:{overflow:'hidden',direction:'ltr'},
  underlay:{position:'absolute',top:0,bottom:0,flexDirection:'row',overflow:'hidden'},
  left:{left:0}, right:{right:0},
  line:{flex:1,minWidth:0,minHeight:44,justifyContent:'center',gap:5},
  button:{width:cell,alignItems:'center',justifyContent:'center'},
  pressed:{opacity:.78},
  probe:{backgroundColor:'#087942'}, share:{backgroundColor:'#5445bd'},
});

export default function XraySubscriptionGesture(props:Props) {
  const {onConnect,onMore,onProbe,onShare,onReveal,revealed,disabled,selected,label,hint,probeLabel,shareLabel,rowStyle,children,surface,radius}=props;
  const actions=useRef(props);
  actions.current=props;
  const position=useRef(new Animated.Value(0)).current;
  const reduce=useReduceMotion();
  const start=useRef<RevealSide>(null);
  const lastSwipe=useRef(-Infinity);
  const previous=useRef<RevealSide>(null);
  const animate=useCallback((side:RevealSide) => {
    const toValue=offset(side);
    if (reduce) { position.setValue(toValue); return; }
    Animated.timing(position,{toValue,duration:150,easing:Easing.out(Easing.cubic),useNativeDriver:true}).start();
  },[position,reduce]);
  useEffect(()=>{
    if(previous.current!==revealed) {
      previous.current=revealed;
      animate(revealed);
    }
  },[animate,revealed]);
  useEffect(()=>()=>position.stopAnimation(),[position]);
  const pan=useMemo(()=>PanResponder.create({
    onMoveShouldSetPanResponderCapture:(_,g)=>!actions.current.disabled && Math.abs(g.dx)>13 && Math.abs(g.dx)>1.65*Math.abs(g.dy),
    onPanResponderGrant:()=>{
      start.current=actions.current.revealed;
      position.stopAnimation();
    },
    onPanResponderMove:(_,g)=>position.setValue(clamp(offset(start.current)+g.dx)),
    onPanResponderRelease:(_,g)=>{
      lastSwipe.current=Date.now();
      const p=actions.current;
      const next=p.disabled || Math.abs(g.dx)<1.25*Math.abs(g.dy) ? p.revealed : settleSide(start.current,g.dx);
      animate(next);
      if(next!==p.revealed) p.onReveal(next);
    },
    onPanResponderTerminate:()=>{lastSwipe.current=Date.now();animate(actions.current.revealed);},
    onPanResponderTerminationRequest:()=>false,
  }),[animate,position]);
  const tap=()=>{
    if(Date.now()-lastSwipe.current<=220) return;
    if(revealed) onReveal(null); else onConnect();
  };
  return <View style={[styles.frame,{borderRadius:radius}]} {...pan.panHandlers}>
    <View pointerEvents={revealed==='left'?'auto':'none'}
      importantForAccessibility={revealed==='left'?'auto':'no-hide-descendants'} accessibilityElementsHidden={revealed!=='left'}
      style={[styles.underlay,styles.left,{borderRadius:radius}]}>
      <Pressable accessibilityRole="button" accessibilityLabel={probeLabel} disabled={disabled} onPress={onProbe}
        style={({pressed})=>[styles.button,styles.probe,pressed&&styles.pressed]}><DrawerIcon probe /></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={shareLabel} disabled={disabled} onPress={onShare}
        style={({pressed})=>[styles.button,styles.share,pressed&&styles.pressed]}><DrawerIcon /></Pressable>
    </View>
    <View pointerEvents={revealed==='right'?'auto':'none'}
      importantForAccessibility={revealed==='right'?'auto':'no-hide-descendants'} accessibilityElementsHidden={revealed!=='right'}
      style={[styles.underlay,styles.right,{borderRadius:radius}]}>
      <Pressable accessibilityRole="button" accessibilityLabel={shareLabel} disabled={disabled} onPress={onShare}
        style={({pressed})=>[styles.button,styles.share,pressed&&styles.pressed]}><DrawerIcon /></Pressable>
    </View>
    <Animated.View style={[rowStyle,{backgroundColor:surface,transform:[{translateX:position}]}]}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint}
        accessibilityState={{selected,disabled,expanded:revealed!==null}} disabled={disabled}
        accessibilityActions={[{name:'probe',label:probeLabel},{name:'share',label:shareLabel}]}
        onAccessibilityAction={event=>{if(disabled) return; if(event.nativeEvent.actionName==='probe') onProbe();
          else if(event.nativeEvent.actionName==='share') onShare();}}
        onLongPress={()=>{if(Date.now()-lastSwipe.current>220)onMore();}} onPress={tap} style={styles.line}>{children}</Pressable>
    </Animated.View>
  </View>;
}
