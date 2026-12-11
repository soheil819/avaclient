import {NativeModules} from 'react-native';

const invoiceStatuses=['awaiting_receipt','pending','applying','review','approved','rejected','expired'] as const;
export type InvoiceStatus=typeof invoiceStatuses[number];
export type AvaInvoice={id:string;days:number;gb:number;total_toman:number;card:string|null;holder:string|null;
  status:InvoiceStatus;expires_at:string;rejection_reason:string|null;review_reason:string|null};
export type AvaHistoryRow={id:string;status:InvoiceStatus|'unknown';created_at:string;days:number|null;gb:number|null;
  total_toman:number|null;rejection_reason:string|null};
export type AvaHistoryPage={rows:AvaHistoryRow[];nextBefore:string|null};
export type AvaAccount={status:string;used_bytes:number|null;limit_bytes:number|null;expires_at:string|null;renewal:string|null;
  expiry_unlimited?:boolean;first_connection_days?:number|null;
  billing?:{invoice:AvaInvoice|null;history?:AvaHistoryPage}};
const service=NativeModules.AvaXray as {
  queryAvaService?:(url:string)=>Promise<string>;
  queryAvaHistory?:(url:string,before:string)=>Promise<string>;
  createAvaInvoice?:(url:string,days:number,gb:number)=>Promise<string>;
  uploadAvaReceipt?:(url:string,id:string,image:string)=>Promise<string>;
}|undefined;
const picker=NativeModules.AvaReceiptPicker as {pick?:()=>Promise<string|null>}|undefined;
export const isAvaServiceLink=(s:string)=>/^https:\/\/[^/@?#\s]+\/ava\/sub\/[A-Za-z0-9_-]{43}$/.test(s);
// MMD uses a separate customer endpoint and the mixed-subscription importer.
export const isAvaMmdLink=(s:string)=>/^https:\/\/[^/@?#\s]+\/ava\/mmd\/sub\/[A-Za-z0-9_-]{43}$/.test(s);
export type AvaImportResult={ok:true}|{ok:false;error:string};
export const isAvaIssuedLink=(s:string)=>isAvaServiceLink(s)||isAvaMmdLink(s);

const int=(n:unknown,max:number):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0&&n<=max;
const safeText=(x:unknown,max:number)=>
  typeof x==='string'&&x.length<=max&&!/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/.test(x)?x:null;
export function parseAvaInvoice(data:unknown):AvaInvoice {
  if(!data||typeof data!=='object')throw Error('Invalid invoice response');
  const a=data as Record<string,unknown>;
  if(typeof a.id!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(a.id)||
     !int(a.days,366)||!int(a.gb,10000)||a.days+a.gb===0||!int(a.total_toman,1e12)||
     typeof a.expires_at!=='string'||a.expires_at.length>64||!Number.isFinite(Date.parse(a.expires_at))||
     !invoiceStatuses.includes(a.status as InvoiceStatus))throw Error('Invalid invoice response');
  const card=typeof a.card==='string'&&/^\d{16}$/.test(a.card)?a.card:null;
  const holder=safeText(a.holder,120);
  if(a.status==='awaiting_receipt'&&a.total_toman>0&&(!card||!holder?.trim()))throw Error('Invalid invoice payment details');
  return {id:a.id,days:a.days,gb:a.gb,total_toman:a.total_toman,expires_at:a.expires_at,status:a.status as InvoiceStatus,
    card,holder,rejection_reason:safeText(a.rejection_reason,800),review_reason:safeText(a.review_reason,800)};
}
const isCursor=(x:unknown):x is string=>typeof x==='string'&&/^[A-Za-z0-9._~-]{1,160}$/.test(x);
export function parseAvaHistory(rows:unknown,next:unknown):AvaHistoryPage|undefined{
  if(!Array.isArray(rows)||rows.length>100||!(next===null||isCursor(next)))return undefined;
  const items:AvaHistoryRow[]=[];
  for(const entry of rows){
    if(!entry||typeof entry!=='object'||typeof entry.id!=='string'||!entry.id||!safeText(entry.id,128)||
        typeof entry.created_at!=='string'||entry.created_at.length>64||!Number.isFinite(Date.parse(entry.created_at)))return undefined;
    items.push({id:entry.id,created_at:entry.created_at,
      status:invoiceStatuses.includes(entry.status as InvoiceStatus)?entry.status:'unknown',
      days:int(entry.days,366)?entry.days:null,gb:int(entry.gb,10000)?entry.gb:null,
      total_toman:int(entry.total_toman,1e12)?entry.total_toman:null,rejection_reason:safeText(entry.rejection_reason,800)});
  }
  return {rows:items,nextBefore:next};
}
export function mergeAvaHistory(existing:AvaHistoryRow[],page:AvaHistoryRow[]):AvaHistoryRow[]{
  const rows=new Map(existing.map(row=>[row.id,row]));
  for(const row of page)rows.set(row.id,row);
  return [...rows.values()].sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at));
}
/** Display name from the owner-scoped customer API, never inferred from link/credentials. */
export async function queryAvaSubscriptionUsername(url:string):Promise<string|null>{
  if(!isAvaIssuedLink(url)||!service?.queryAvaService)return null;
  const response=JSON.parse(await service.queryAvaService(url));
  return safeText(response?.username,128)?.trim()||null;
}
export async function queryAvaAccount(url:string,before?:string):Promise<AvaAccount> {
  if(!isAvaIssuedLink(url)||!service?.queryAvaService)throw Error('Invalid Ava Service link');
  if(before!==undefined&&(!service.queryAvaHistory||!isCursor(before)))throw Error('Invalid Ava history cursor');
  const a=JSON.parse(before===undefined?await service.queryAvaService(url):await service.queryAvaHistory!(url,before));
  if(!a||typeof a!=='object'||typeof a.status!=='string'||(a.expires_at!==null&&typeof a.expires_at!=='string'))throw Error();
  const amount=(n:unknown)=>typeof n==='number'&&Number.isFinite(n)&&n>=0?n:null;
  const billing=a.billing&&typeof a.billing==='object'&&Object.prototype.hasOwnProperty.call(a.billing,'invoice')
    ?{invoice:a.billing.invoice===null?null:parseAvaInvoice(a.billing.invoice),history:parseAvaHistory(a.billing.history,a.billing.next_before)}:undefined;
  return {status:a.status,used_bytes:amount(a.used_bytes),limit_bytes:amount(a.limit_bytes),
    expires_at:a.expires_at,expiry_unlimited:typeof a.expiry_unlimited==='boolean'?a.expiry_unlimited:undefined,
    first_connection_days:int(a.first_connection_days,105000000)?a.first_connection_days:null,renewal:typeof a.renewal==='string'?a.renewal:null,billing};
}
export function normalizeAvaQuantity(raw:string,max:number):number|null{
  const value=raw.trim().replace(/[۰-۹]/g,d=>String(d.charCodeAt(0)-1776)).replace(/[٠-٩]/g,d=>String(d.charCodeAt(0)-1632));
  if(!value)return 0;
  if(!/^\d{1,5}$/.test(value))return null;
  const n=Number(value);
  return int(n,max)?n:null;
}
function parseWriteResult(raw:string):AvaInvoice{
  try{return parseAvaInvoice(JSON.parse(raw)?.invoice);}
  catch{throw Object.assign(Error('Unconfirmed Ava request'),{code:'E_AVA_UNCERTAIN'});}
}
export const isUnconfirmedAvaWrite=(e:unknown)=>(e as {code?:string})?.code==='E_AVA_UNCERTAIN';
export async function createAvaInvoice(url:string,days:number,gb:number):Promise<AvaInvoice>{
  if(!isAvaIssuedLink(url)||!service?.createAvaInvoice||!int(days,366)||!int(gb,10000)||days+gb===0)throw Error();
  return parseWriteResult(await service.createAvaInvoice(url,days,gb));
}
export async function chooseAvaReceipt():Promise<string|null>{
  if(!picker?.pick)throw Error();
  return picker.pick();
}
export async function sendAvaReceipt(url:string,id:string,image:string):Promise<AvaInvoice>{
  if(!isAvaIssuedLink(url)||!service?.uploadAvaReceipt)throw Error();
  return parseWriteResult(await service.uploadAvaReceipt(url,id,image));
}

export function remainingAvaAccount(a:AvaAccount,now=Date.now()) {
  const expiry=a.expires_at ? Date.parse(a.expires_at) : NaN;
  return {
    days:Number.isFinite(expiry)?Math.max(0,Math.ceil((expiry-now)/86400000)):null,
    unlimited:a.limit_bytes===0,
    bytes:a.limit_bytes===null||a.limit_bytes===0||a.used_bytes===null?null:Math.max(0,a.limit_bytes-a.used_bytes),
  };
}
