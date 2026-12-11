export const languageChoices = [
  {id:'en',label:'English'}, {id:'fa',label:'فارسی'}, {id:'tr',label:'Türkçe'},
  {id:'lrc',label:'لری خرم‌آبادی'}, {id:'ckb',label:'کوردیی موکریانی'},
  {id:'ru',label:'Русский'}, {id:'zh-Hans',label:'简体中文'},
] as const;
export type AppLanguage = (typeof languageChoices)[number]['id'];
export const defaultAppLanguage: AppLanguage = 'en';
export const isAppLanguage = (value:unknown):value is AppLanguage => languageChoices.some(choice=>choice.id===value);
export const isRtlLanguage = (language:AppLanguage) => language==='fa'||language==='lrc'||language==='ckb';
type Extra = Exclude<AppLanguage,'en'|'fa'>;
const translations: Record<string, Partial<Record<Extra,string>>> = {};
export function ui(language:AppLanguage,fa:string,en:string,extra?:Partial<Record<Extra,string>>):string {
  return language==='fa' ? fa : language==='en' ? en : extra?.[language] ?? translations[en]?.[language] ?? en;
}
export function formatLocale(language:AppLanguage):string {
  return language==='lrc'||language==='ckb' ? 'fa-IR' : language;
}
