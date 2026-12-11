export type TrafficPoint = {at:number;stamp:number|null;rx:number|null;tx:number|null};
export type TrafficSeries = ReadonlyMap<string,readonly TrafficPoint[]>;
export const spanMs=5*60_000;
const maxPoints=62;
export function finiteMetric(value:unknown):number|null {
  if(typeof value !== 'number' && !(typeof value==='string' && value.trim()))return null;
  const n=Number(value);
  return Number.isFinite(n)&&n>=0?n:null;
}
export function collectTraffic(current:TrafficSeries, rows:readonly Record<string,any>[], now:number):TrafficSeries {
  const cutoff=now-spanMs;
  const result=new Map<string,readonly TrafficPoint[]>();
  let changed=false;
  for(const [id,points] of current){
    const valid=points.filter(p=>p.at>=cutoff&&p.at<=now);
    if(valid.length)result.set(id,valid.length===points.length?points:valid);
    if(valid.length!==points.length) changed=true;
  }
  for(const row of rows){
    if(!row||typeof row!=='object'||row.reachable===false||('resources' in row&&!row.resources))continue;
    const id=typeof row?.id==='string'&&row.id?row.id:'local';
    const entry=row?.resources||row;
    const rx=finiteMetric(entry?.download_bytes_per_sec);
    const tx=finiteMetric(entry?.upload_bytes_per_sec);
    if(rx===null&&tx===null)continue;
    const stamp=finiteMetric(entry?.checked_at);
    const points=result.get(id)||[];
    const last=points[points.length-1];
    if(last && (last.at>=now || (stamp!==null && stamp===last.stamp)))continue;
    result.set(id,[...points,{at:now,stamp,rx,tx}].slice(-maxPoints));
    changed=true;
  }
  return changed?result:current;
}

// Compare repeated records on the same server, never collapse both ends of a tunnel.
export function distinctTrafficRows<T extends Record<string,any>>(rows:readonly T[],server:(row:T)=>string):T[]{
  const out:T[]=[];
  const seen=new Map<string,number>();
  for(const row of rows){
    if(!row.traffic)continue;
    if(typeof row.id!=='string'||!row.id){out.push(row);continue;}
    const key=JSON.stringify([server(row),row.id]);
    const old=seen.get(key);
    if(old===undefined){seen.set(key,out.length);out.push(row);}
    else if((finiteMetric(row.traffic.checked_at)??0)>=(finiteMetric(out[old].traffic.checked_at)??0))out[old]=row;
  }
  return out;
}

export function buildRatePath(points:readonly TrafficPoint[],direction:'rx'|'tx',from:number,to:number,scale:number):string {
  let prev:number|null=null;
  return points.map(p=>{
    const v=p[direction];
    if(v===null){prev=null;return '';}
    const op=prev===null||p.at-prev>16_000?'M':'L';
    prev=p.at;
    return op+((p.at-from)/(to-from)*300+10).toFixed(2)+' '+(94-82*(v/scale)).toFixed(2);
  }).join(' ');
}
