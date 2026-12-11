import {NativeModules} from 'react-native';
import * as Crypto from 'expo-crypto';
export const quickVpn=NativeModules.AvaAndroidSetup as undefined|{
  recordQuickVpn?(engine:string,token:string,options:string|null):void;
  publishQuickVpn?(engine:string|null):void;
};
export const quickFingerprint=(value:string)=>Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,value);
