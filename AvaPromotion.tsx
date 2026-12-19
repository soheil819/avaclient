import React,{useEffect,useRef,useState} from 'react';
import {AppState,Linking,Modal,Pressable,ScrollView,StyleSheet,View,useWindowDimensions} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {fetch as expoFetch} from 'expo/fetch';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Text} from './AvaText';
import {isRtlLanguage,type AppLanguage} from './AppLanguage';
import {resolveCardSurface,type ActiveLayoutPalette} from './AvaTheme';
import {promotionManifestUrl,readDismissedPromotions,readPromotionResponse,type GraphicNode,type Promotion} from './AvaPromotionPolicy';

const dismissalKey='avatun.dismissedPromotions.v1';
const labels:Record<AppLanguage,[notice:string,close:string]>={
  en:['Announcement','Close'],fa:['اطلاعیه','بستن'],tr:['Duyuru','Kapat'],
  lrc:['آگهی','بَسَن'],ckb:['ڕاگەیاندن','داخستن'],ru:['Объявление','Закрыть'],
  'zh-Hans':['公告','关闭'],
};

export default function AvaPromotion({enabled,language,palette}:{
  enabled:boolean;language:AppLanguage;palette:ActiveLayoutPalette;
}){
  const [promotion,setPromotion]=useState<Promotion|null>(null);
  const localDismissed=useRef(new Set<string>());
  const {height}=useWindowDimensions();
  const safe=useSafeAreaInsets();

  useEffect(()=>{
    if(!enabled)return;
    let live=true;
    let start:ReturnType<typeof setTimeout>|undefined;
    let request:AbortController|undefined;
    const clear=()=>{
      if(start!==undefined)clearTimeout(start);
      start=undefined;
      request?.abort();
      request=undefined;
    };
    const prepare=()=>{
      clear();
      setPromotion(null);
      if(AppState.currentState!=='active')return;
      start=setTimeout(()=>{
        start=undefined;
        const controller=new AbortController();
        request=controller;
        const timeout=setTimeout(()=>controller.abort(),4500);
        const load=async()=>{
          try {
            const response=await expoFetch(promotionManifestUrl,{
              credentials:'omit',redirect:'error',signal:controller.signal,
              headers:{Accept:'application/json','Cache-Control':'no-cache'},
            });
            const item=await readPromotionResponse(response);
            if(!item||localDismissed.current.has(item.id))return;
            const dismissed=readDismissedPromotions(await AsyncStorage.getItem(dismissalKey));
            if(live&&!controller.signal.aborted&&AppState.currentState==='active'&&
              !localDismissed.current.has(item.id)&&!dismissed.includes(item.id))setPromotion(item);
          }catch{/* Promotion must never interrupt the app or display an error. */}
          finally {
            clearTimeout(timeout);
            if(request===controller)request=undefined;
            controller.abort(); // Stop any unread 404, oversized or non-success body.
          }
        };
        void load();
      },1000);
    };
    prepare();
    const listener=AppState.addEventListener('change',prepare);
    return()=>{live=false;clear();listener.remove();setPromotion(null);};
  },[enabled]);

  if(!enabled||!promotion)return null;
  const dismiss=()=>{
    localDismissed.current.add(promotion.id);
    setPromotion(null);
    const update=async()=>{
      try {
        const previous=readDismissedPromotions(await AsyncStorage.getItem(dismissalKey));
        await AsyncStorage.setItem(dismissalKey,JSON.stringify([...new Set([...previous,promotion.id])].slice(-32)));
      }catch{/* In-memory dismissal remains effective for this session. */}
    };
    void update();
  };
  const visit=()=>{
    const url=promotion.link?.url;
    if(!url)return;
    dismiss();
    void Linking.openURL(url).catch(()=>undefined);
  };
  const [notice,close]=labels[language];
  const rtl=isRtlLanguage(language);
  const align=rtl?styles.rtlText:styles.ltrText;
  const draw=(node:GraphicNode|string,index:number):React.ReactNode=>{
    if(typeof node==='string')return node;
    const {color,backgroundColor,borderColor,borderRadius,borderWidth,padding,gap,
      flexDirection,alignItems,fontSize,fontWeight,textAlign}=node.style??{};
    if(node.tag==='br')return '\n';
    if(node.tag==='div'||node.tag==='section')return <View key={index}
      style={[styles.graphicBox,{backgroundColor,borderColor,borderRadius,borderWidth,padding,gap:gap??6,flexDirection,alignItems}]}>
      {node.children.map(draw)}
    </View>;
    const inline=node.tag==='span'||node.tag==='strong';
    return <Text key={index} style={[
      !inline&&align,!inline&&{color:palette.ink,fontSize:node.tag==='h2'?22:15},
      node.tag==='strong'&&{fontWeight:'700'},
      (color!==undefined?{color}:null),(backgroundColor!==undefined?{backgroundColor}:null),
      (borderColor!==undefined?{borderColor}:null),(borderRadius!==undefined?{borderRadius}:null),
      (borderWidth!==undefined?{borderWidth}:null),(padding!==undefined?{padding}:null),
      (fontSize!==undefined?{fontSize}:null),(fontWeight!==undefined?{fontWeight}:null),
      (textAlign!==undefined?{textAlign}:null),
    ]}>
      {node.children.map(draw)}
    </Text>;
  };
  return <Modal transparent animationType="fade" onRequestClose={dismiss} visible>
    <View style={[styles.scrim,{paddingTop:safe.top+16,paddingBottom:safe.bottom+16}]}>
      <View testID="ava-promotion" accessibilityViewIsModal style={[styles.card,resolveCardSurface(palette,{translucent:false}),{
        borderRadius:palette.surfaceRadius,maxHeight:Math.max(168,height-safe.top-safe.bottom-32),
      }]}>
        <ScrollView bounces={false} contentContainerStyle={styles.message}>
          <Text style={[styles.notice,align,{color:palette.accent}]}>{notice}</Text>
          <Text accessibilityRole="header" style={[styles.title,align,{color:palette.ink}]}>{promotion.title}</Text>
          {!!promotion.graphic&&<View style={styles.artwork}>{promotion.graphic.map(draw)}</View>}
          <Text style={[styles.body,align,{color:palette.ink}]}>{promotion.body}</Text>
        </ScrollView>
        <View style={[styles.actions,{borderColor:palette.line}]}>
          {!!promotion.link&&<Pressable accessibilityRole="link" onPress={visit}
            style={[styles.action,{backgroundColor:palette.accent}]}>
            <Text style={[styles.actionText,{color:palette.actionInk}]}>{promotion.link.label}</Text>
          </Pressable>}
          <Pressable testID="ava-promotion-dismiss" accessibilityRole="button" onPress={dismiss}
            style={[styles.action,{backgroundColor:palette.panelAlt}]}>
            <Text style={[styles.actionText,{color:palette.ink}]}>{close}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  </Modal>;
}
const styles=StyleSheet.create({
  scrim:{flex:1,paddingHorizontal:18,backgroundColor:'rgba(1,7,10,0.68)',justifyContent:'center',alignItems:'center'},
  card:{width:'100%',maxWidth:440,borderWidth:1,overflow:'hidden'},
  message:{padding:20,gap:8},
  ltrText:{textAlign:'left',writingDirection:'ltr'},
  rtlText:{textAlign:'right',writingDirection:'rtl'},
  notice:{fontSize:12,lineHeight:20,fontWeight:'600'},
  title:{fontSize:22,lineHeight:31,fontWeight:'700'},
  body:{fontSize:15,lineHeight:24},
  artwork:{gap:8,flexShrink:0},
  graphicBox:{gap:6,minWidth:0,maxWidth:'100%',flexShrink:1},
  actions:{borderTopWidth:StyleSheet.hairlineWidth,padding:12,gap:8},
  action:{minHeight:46,borderRadius:12,paddingHorizontal:12,paddingVertical:8,alignItems:'center',justifyContent:'center'},
  actionText:{fontSize:14,lineHeight:21,fontWeight:'600',textAlign:'center'},
});
