import {isAvaMmdLink,isAvaServiceLink} from './AvaServiceAccount';
import {classifyXrayQr} from './XrayQrPayload';

export type SubscriptionProvider='ava'|'ava_mmd'|'regular';
export type QuickImport={kind:'profile';value:string}|{kind:'subscription';value:string;provider:SubscriptionProvider};

export function classifyQuickImport(input:unknown):QuickImport|null {
  const match=classifyXrayQr(input);
  if(!match)return null;
  if(match.kind==='profile')return {kind:'profile',value:match.value};
  const value=match.value;
  const provider=isAvaMmdLink(value)?'ava_mmd':isAvaServiceLink(value)?'ava':'regular';
  if(provider==='regular'&&/^https?:\/\/[^/]+\/ava\/(?:mmd\/)?sub(?:[/?]|$)/i.test(value))return null;
  return {kind:'subscription',value,provider};
}
