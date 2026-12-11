import type {AvaAccount} from './AvaServiceAccount';

/** Native has restricted the subscription-userinfo header to numeric fields. */
export function ordinarySubscriptionUsage(raw: string|null): AvaAccount {
  const values = new Map<string,number>();
  for (const field of (raw||'').split(';')) {
    const m=/^(upload|download|total|expire)=(\d{1,16})$/.exec(field);
    if(!m) continue;
    const value=Number(m[2]);
    if(Number.isSafeInteger(value)&&value>=0) values.set(m[1],value);
  }
  const up=values.get('upload'), down=values.get('download');
  const used=up!==undefined&&down!==undefined&&Number.isSafeInteger(up+down)?up+down:null;
  const expire=values.get('expire');
  const timestamp=expire!==undefined&&expire>0&&expire<=253402300799?expire*1000:null;
  return {status:'',renewal:null,used_bytes:used,limit_bytes:values.get('total')??null,
    expires_at:timestamp===null?null:new Date(timestamp).toISOString(),
    expiry_unlimited:expire===0};
}
