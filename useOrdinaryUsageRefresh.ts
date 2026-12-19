import {useEffect,useState} from 'react';
import {AppState,NativeModules} from 'react-native';

type Snapshot={url:string;header:string|null;checking:boolean;failed:boolean};
const bridge=NativeModules.AvaXray as {queryOrdinarySubscriptionUsage?:(url:string)=>Promise<string|null>}|undefined;

/** Refresh just the active subscription's counters; never change its routes or connection. */
export function useOrdinaryUsageRefresh(url:string,cachedHeader:string|null) {
  const [snapshot,setSnapshot]=useState<Snapshot|null>(null);
  useEffect(()=>{
    if(!url)return;
    let live=true,busy=false,queued=false;
    const refresh=async()=>{
      if(!live||AppState.currentState!=='active')return;
      if(busy){queued=true;return;}
      busy=true;
      setSnapshot(prior=>({url,header:prior?.url===url?prior.header:cachedHeader,checking:true,failed:false}));
      try {
        if(!bridge?.queryOrdinarySubscriptionUsage)throw new Error('Usage bridge unavailable');
        const header=await bridge.queryOrdinarySubscriptionUsage(url);
        if(live)setSnapshot({url,header,checking:false,failed:header===null});
      }catch{
        if(live)setSnapshot(prior=>({url,header:prior?.url===url?prior.header:cachedHeader,checking:false,failed:true}));
      }finally{
        busy=false;
        if(queued){queued=false;void refresh();}
      }
    };
    let previous=AppState.currentState;
    const listener=AppState.addEventListener('change',state=>{
      const entering=state==='active'&&previous!=='active';
      previous=state;
      if(entering)void refresh();
    });
    void refresh();
    return()=>{live=false;listener.remove();};
  },[url,cachedHeader]);
  return snapshot?.url===url?snapshot:{header:cachedHeader,checking:!!url,failed:false};
}
