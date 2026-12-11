const regionalA=0x1f1e6;

/** Emoji regional-indicator pairs only; a contradictory name is not a location. */
export function flagCountry(...labels:(string|null|undefined)[]):string|null {
  const hints=new Set<string>();
  for(const label of labels){
    if(!label)continue;
    for(const flag of label.matchAll(/[\u{1F1E6}-\u{1F1FF}]{2}/gu)){
      const symbols=Array.from(flag[0]);
      hints.add(symbols.map(symbol=>String.fromCharCode(65+symbol.codePointAt(0)!-regionalA)).join(''));
    }
  }
  return hints.size===1?[...hints][0]:null;
}

/** Share URL names live in the fragment, never in the credentials or hostname. */
export function profileFragment(raw:string|null|undefined):string|null {
  if(!raw||!/^\w+:\/\//.test(raw))return null;
  const i=raw.indexOf('#');
  if(i<0||raw.length-i>2048)return null;
  try{return decodeURIComponent(raw.slice(i+1));}catch{return null;}
}

/** Projection uses the same scale as assets/ava-world-110m.json. */
export function countryFlagEmoji(country:string|null|undefined):string{
  return country&&/^[A-Z]{2}$/.test(country)
    ?String.fromCodePoint(...Array.from(country,letter=>regionalA+letter.charCodeAt(0)-65)):'';
}

export const RASHT_MAP_CENTER=[(49.58319+180)*2,(90-37.28077)*2] as const;

/** A missing preference defaults on; a saved opt-out and unknown values stay off. */
export function exitLocationPreference(saved: string | null | undefined): boolean {
  return saved === null || saved === undefined || saved === '1';
}
