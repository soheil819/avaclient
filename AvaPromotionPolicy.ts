export const promotionManifestUrl = 'https://raw.githubusercontent.com/soheil819/avaroute/main/ad/popup.json';
export const promotionManifestLimit = 4096;
const promotionId = /^[a-z0-9][a-z0-9_-]{0,47}$/;
const forbiddenText = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ufffd]/;

type GraphicStyle = {
  color?:string; backgroundColor?:string; borderColor?:string;
  padding?:number; gap?:number; borderWidth?:number; borderRadius?:number; fontSize?:number;
  fontWeight?:'400'|'500'|'600'|'700'|'800';
  textAlign?:'left'|'right'|'center';
  flexDirection?:'row'|'column';
  alignItems?:'flex-start'|'center'|'flex-end'|'stretch';
};
type GraphicTag='div'|'section'|'h2'|'p'|'span'|'strong'|'br';
export type GraphicNode={tag:GraphicTag; style?:GraphicStyle; children:(GraphicNode|string)[]};

function graphicStyles(css:string):Map<string,GraphicStyle>|null {
  const rules=new Map<string,GraphicStyle>();
  let rest=css.trim();
  while(rest){
    const rule=/^\.([a-z][a-z0-9-]{0,23})\s*\{([^{}]*)\}/.exec(rest);
    if(!rule||rules.size>=16||rules.has(rule[1]))return null;
    const style:GraphicStyle={};
    const seen=new Set<string>();
    for(const raw of rule[2].split(';')){
      if(!raw.trim())continue;
      const decl=/^\s*([a-z-]+)\s*:\s*([^:;]+?)\s*$/.exec(raw);
      if(!decl||seen.has(decl[1]))return null;
      const [,prop,val]=decl;
      seen.add(prop);
      switch(prop){
        case 'color':case 'background-color':case 'border-color':
          if(!/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(val))return null;
          style[prop==='color'?'color':prop==='background-color'?'backgroundColor':'borderColor']=val;break;
        case 'padding':case 'gap':case 'border-width':case 'border-radius':case 'font-size': {
          const match=/^(\d{1,2})px$/.exec(val);
          if(!match)return null;
          const n=Number(match[1]);
          const max=prop==='border-width'?4:prop==='font-size'?44:32;
          if(n>max||(prop==='font-size'&&n<11))return null;
          style[prop==='font-size'?'fontSize':prop==='border-width'?'borderWidth':prop==='border-radius'?'borderRadius':prop]=n;break;
        }
        case 'font-weight':
          if(val!=='400'&&val!=='500'&&val!=='600'&&val!=='700'&&val!=='800')return null;
          style.fontWeight=val;break;
        case 'text-align':
          if(val!=='left'&&val!=='right'&&val!=='center')return null;
          style.textAlign=val;break;
        case 'flex-direction':
          if(val!=='row'&&val!=='column')return null;
          style.flexDirection=val;break;
        case 'align-items':
          if(val!=='flex-start'&&val!=='center'&&val!=='flex-end'&&val!=='stretch')return null;
          style.alignItems=val;break;
        default:return null;
      }
    }
    rules.set(rule[1],style);
    rest=rest.slice(rule[0].length).trimStart();
  }
  return rules;
}
const isGraphicBox=(tag:GraphicTag)=>tag==='div'||tag==='section';
const entities:Record<string,string>={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:'\u00a0'};
function graphic(raw:unknown):GraphicNode[]|null {
  const value=record(raw);
  if(!value||typeof value.html!=='string'||value.html.length>1800||
    typeof value.css!=='string'||value.css.length>1200||forbiddenText.test(value.html))return null;
  const rules=graphicStyles(value.css);
  if(!rules)return null;
  const root:GraphicNode={tag:'section',children:[]};
  const stack=[root];
  let rest=value.html.trim(), nodes=0;
  while(rest){
    const parent=stack[stack.length-1];
    if(rest.startsWith('<')){
      const end=/^<\/(div|section|h2|p|span|strong)>/.exec(rest);
      if(end){
        if(stack.length===1||end[1]!==parent.tag)return null;
        stack.pop();rest=rest.slice(end[0].length);continue;
      }
      const start=/^<(div|section|h2|p|span|strong)(?: class="([a-z][a-z0-9-]{0,23})")?>|^<br\s*\/?>/.exec(rest);
      if(!start||++nodes>32||stack.length>6)return null;
      const tag=(start[1]??'br') as GraphicTag;
      if(isGraphicBox(parent.tag)){
        if(tag==='span'||tag==='strong'||tag==='br')return null;
      }else if(tag!=='span'&&tag!=='strong'&&tag!=='br')return null;
      if(start[2]&&!rules.has(start[2]))return null;
      const style=start[2]?rules.get(start[2]):undefined;
      const node:GraphicNode={tag,style,children:[]};
      parent.children.push(node);
      if(tag!=='br')stack.push(node);
      rest=rest.slice(start[0].length);
    }else{
      const segment=/^[^<]+/.exec(rest)![0];
      if(isGraphicBox(parent.tag)){
        if(segment.trim())return null;
      }else{
        parent.children.push(segment.replace(/&(amp|lt|gt|quot|apos|nbsp);/g,(_full,name:string)=>entities[name]));
      }
      rest=rest.slice(segment.length);
    }
  }
  return stack.length===1&&root.children.length>0?root.children as GraphicNode[]:null;
}
export type PromotionDraft={
  version:1; enabled:boolean; id:string; title:string; body:string;
  startsAt?:string; expiresAt?:string;
  link?:{label:string; url:string};
  graphic?:{html:string; css:string};
};

export type Promotion = {
  id:string; title:string; body:string;
  link?:{label:string; url:string};
  graphic?:GraphicNode[];
};

function record(raw:unknown):Record<string,unknown>|null {
  return raw!==null&&typeof raw==='object'&&!Array.isArray(raw)?raw as Record<string,unknown>:null;
}
function text(raw:unknown,limit:number,multiline=false):string|null {
  if(typeof raw!=='string'||raw.length>limit||forbiddenText.test(raw)||(!multiline&&raw.includes('\n')))return null;
  return raw.trim()||null;
}
function instant(raw:unknown):number|null {
  if(typeof raw!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(raw))return null;
  const ms=Date.parse(raw);
  return Number.isFinite(ms)&&new Date(ms).toISOString()===raw.replace(/Z$/,'.000Z')?ms:null;
}
export function parsePromotion(raw:string, now=Date.now()):Promotion|null {
  if(raw.length>promotionManifestLimit)return null;
  try {
    const item=record(JSON.parse(raw));
    if(!item||item.version!==1||item.enabled!==true||
       typeof item.id!=='string'||!promotionId.test(item.id))return null;
    const title=text(item.title,100);
    const body=text(item.body,600,true);
    if(!title||!body)return null;
    const start=item.startsAt===undefined?-Infinity:instant(item.startsAt);
    const end=item.expiresAt===undefined?Infinity:instant(item.expiresAt);
    if(start===null||end===null||start>=end||now<start||now>=end)return null;
    const result:Promotion={id:item.id,title,body};
    if(item.link!==undefined) {
      const link=record(item.link);
      const label=text(link?.label,42);
      const url=link?.url;
      // The app opens plain HTTPS page URLs only after an explicit tap. There
      // is no remote image, WebView, analytics endpoint or network prefetch.
      if(!label||typeof url!=='string'||url.length>260||
        !/^https:\/\/(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}(?:\/[a-z0-9._~\/-]*)?$/i.test(url))return null;
      result.link={label,url};
    }
    if(item.graphic!==undefined){
      const artwork=graphic(item.graphic);
      if(!artwork)return null;
      result.graphic=artwork;
    }
    return result;
  }catch{return null;}
}

export function readDismissedPromotions(raw:string|null):string[] {
  if(!raw||raw.length>2048)return [];
  try {
    const ids:unknown=JSON.parse(raw);
    return Array.isArray(ids)?ids.filter((id):id is string=>typeof id==='string'&&promotionId.test(id)).slice(-32):[];
  }catch{return [];}
}

// Stream only a small document. Content-Length may be absent or misleading.
export async function readPromotionResponse(response:Pick<Response,'ok'|'url'|'headers'|'body'>,now=Date.now()):Promise<Promotion|null> {
  if(!response.ok||response.url!==promotionManifestUrl||!response.body)return null;
  const declared=response.headers.get('content-length');
  if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>promotionManifestLimit))return null;
  const reader=response.body.getReader();
  const result=new Uint8Array(promotionManifestLimit);
  let length=0,complete=false;
  try {
    for(;;) {
      const next=await reader.read();
      if(next.done){complete=true;break;}
      if(next.value.byteLength>result.length-length)return null;
      result.set(next.value,length);
      length+=next.value.byteLength;
    }
    return parsePromotion(new TextDecoder('utf-8').decode(result.subarray(0,length)),now);
  }catch{return null;}
  finally{
    if(!complete)void reader.cancel().catch(()=>undefined);
    reader.releaseLock();
  }
}
