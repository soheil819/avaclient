import React from 'react';
import {Pressable,StyleSheet,View} from 'react-native';
import Svg,{Path} from 'react-native-svg';
import {Text} from './AvaText';
import {resolveCardSurface, type ActiveLayoutPalette} from './AvaTheme';

export type HeaderGlyph = 'back'|'close'|'settings'|'language';
const paths: Record<HeaderGlyph,string> = {
  back:'m14.5 6-6 6 6 6',
  close:'m6 6 12 12M18 6 6 18',
  settings:'M4 7h16M4 17h16m-11-3v6m6-16v6',
  language:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM2 12h20m-10-10a15 15 0 0 1 0 20 15 15 0 0 1 0-20Z',
};

export default function HeaderControl({label,accessibilityLabel,onPress,palette,icon,iconOnly=false,rtl=false,disabled=false}: {
  label:string;accessibilityLabel?:string;onPress:()=>void;palette:ActiveLayoutPalette;icon?:HeaderGlyph;iconOnly?:boolean;rtl?:boolean;disabled?:boolean;
}) {
  const surface = resolveCardSurface(palette, {alt: true});
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel??label}
    accessibilityState={{disabled}} disabled={disabled} onPress={onPress}
    style={({pressed})=>[styles.touch,{borderColor:surface.borderColor,backgroundColor:pressed?palette.raised:surface.backgroundColor,borderRadius:palette.controlRadius},iconOnly&&styles.square,disabled&&styles.dim]}>
    <View pointerEvents="none" style={[styles.content,rtl&&styles.rtl]}>
      {icon&&<Svg accessible={false} width={18} height={18} viewBox="0 0 24 24">
        <Path d={icon==='back'&&rtl?'m9.5 6 6 6-6 6':paths[icon]} fill="none" stroke={palette.ink} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"/>
      </Svg>}
      {!iconOnly&&<Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={.85}
        style={[styles.label,{color:palette.ink}]}>{label}</Text>}
    </View>
  </Pressable>;
}

const styles=StyleSheet.create({
  touch:{minWidth:44,minHeight:44,flexShrink:0,borderWidth:1,paddingHorizontal:12,paddingVertical:6,justifyContent:'center',alignItems:'center'},
  square:{width:44,paddingHorizontal:0},
  content:{direction:'ltr',flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6},
  rtl:{flexDirection:'row-reverse'},
  label:{includeFontPadding:false,fontSize:13,lineHeight:20,fontWeight:'600',textAlign:'center'},
  dim:{opacity:.55},
});
