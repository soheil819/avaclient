import React from 'react';
import {AppState,Image,Keyboard,Modal,Pressable,ScrollView,StyleSheet,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {ControlLabel,Text,TextInput} from './AvaText';
import {useReduceMotion} from './AvaConnectionOrb';
import {formatLocale,isRtlLanguage,type AppLanguage} from './AppLanguage';
import type {ActiveLayoutPalette} from './AvaTheme';
import {chooseAvaReceipt,createAvaInvoice,normalizeAvaQuantity,queryAvaAccount,sendAvaReceipt,isUnconfirmedAvaWrite,mergeAvaHistory,
  type AvaInvoice,type AvaHistoryPage,type InvoiceStatus} from './AvaServiceAccount';

type Key='open'|'close'|'refresh'|'loading'|'unsupported'|'days'|'gb'|'quote'|'invalid'|'invoice'|'total'|'toman'|'expires'
 |'manual'|'holder'|'card'|'pick'|'replace'|'remove'|'preview'|'send'|'free'|'reason'|'new'|'error'|'conflict'
 |'expiredAdvice'|'imageError'|'busyError'|'receiptSize'|'unconfirmed'
 |'history'|'historyEmpty'|'historyUnavailable'|'older'|'unknownStatus';
type Dictionary=Record<Key,string>;
const en:Dictionary={
 open:'Request renewal',close:'Close',refresh:'Refresh status',loading:'Checking…',unsupported:'Paid renewals aren’t available for this service yet.',
 days:'Additional days',gb:'Additional data (GB)',quote:'Get invoice',invalid:'Enter up to 366 days or 10,000 GB. At least one must be greater than zero.',
 invoice:'Renewal invoice',total:'Total',toman:'toman',expires:'Pay and submit by',
 manual:'Transfer the exact amount yourself, then attach the receipt for this transfer. This app does not make payments.',
 holder:'Cardholder',card:'Destination card',pick:'Choose receipt photo',replace:'Choose another photo',remove:'Remove photo',preview:'Receipt preview',
 send:'Submit receipt for review',free:'No payment or receipt is needed.',reason:'Reason for rejection',new:'Request a new invoice',
 error:'The service did not respond. Refresh before trying again.',conflict:'This operation is not available now. Refresh first; if it persists, ask your service provider to check their price and card details before paying.',
 expiredAdvice:'If you already transferred money, contact your service manager before making another transfer.',
 imageError:'Could not read the photo. Choose a clear receipt image.',busyError:'The service is busy. Wait a moment and refresh.',
 receiptSize:'The receipt is too large or invalid. Choose another image.',
 unconfirmed:'The result is not confirmed. Refresh the status before trying again; do not make a second transfer.',
 history:'Renewal history',historyEmpty:'No renewals recorded yet.',historyUnavailable:'Renewal history is not available from this server yet.',
 older:'Load older renewals',unknownStatus:'Unknown status',
};
const fa:Dictionary={
 open:'درخواست تمدید',close:'بستن',refresh:'تازه‌سازی وضعیت',loading:'در حال بررسی…',unsupported:'تمدید با فاکتور هنوز برای این سرویس فعال نیست.',
 days:'روز اضافه',gb:'حجم اضافه (گیگابایت)',quote:'دریافت فاکتور',invalid:'حداکثر ۳۶۶ روز یا ۱۰٬۰۰۰ گیگ وارد کن. دست‌کم یکی باید بیشتر از صفر باشه.',
 invoice:'فاکتور تمدید',total:'مبلغ کل',toman:'تومان',expires:'مهلت پرداخت و ارسال رسید',
 manual:'مبلغ دقیق رو خودت به کارت زیر واریز کن و عکس رسید همان پرداخت رو بفرست. برنامه پرداختی انجام نمی‌ده.',
 holder:'صاحب کارت',card:'کارت مقصد',pick:'انتخاب عکس رسید',replace:'انتخاب عکس دیگر',remove:'حذف عکس',preview:'پیش‌نمایش رسید',
 send:'ارسال رسید برای بررسی',free:'نیازی به پرداخت یا ارسال رسید نیست.',reason:'دلیل رد درخواست',new:'دریافت فاکتور جدید',
 error:'سرویس پاسخ نداد. قبل از تلاش دوباره وضعیت رو تازه کن.',conflict:'این عملیات فعلاً ممکن نیست. وضعیت رو تازه کن؛ اگر درست نشد، قبل از واریز از مدیر سرویس بخواه تعرفه و کارت مقصد رو بررسی کنه.',
 expiredAdvice:'اگر قبلاً واریز کردی، قبل از پرداخت دوباره با مدیر سرویس هماهنگ کن.',
 imageError:'عکس باز نشد. یک تصویر واضح از رسید انتخاب کن.',busyError:'سرویس مشغوله. کمی صبر کن و وضعیت رو تازه کن.',
 receiptSize:'رسید بزرگ یا نامعتبره. یک عکس دیگه انتخاب کن.',
 unconfirmed:'نتیجهٔ درخواست مشخص نیست. قبل از تلاش دوباره وضعیت رو تازه کن و دوباره واریز نکن.',
 history:'تاریخچهٔ تمدیدها',historyEmpty:'هنوز تمدیدی ثبت نشده.',historyUnavailable:'تاریخچهٔ تمدیدها هنوز از این سرور در دسترس نیست.',
 older:'نمایش تمدیدهای قدیمی‌تر',unknownStatus:'وضعیت نامشخص',
};
const translations:Partial<Record<AppLanguage,Partial<Dictionary>>>={
 tr:{history:'Yenileme geçmişi',historyEmpty:'Henüz yenileme kaydı yok.',historyUnavailable:'Bu sunucu henüz yenileme geçmişi sunmuyor.',older:'Eski yenilemeleri göster',unknownStatus:'Bilinmeyen durum',open:'Yenileme iste',close:'Kapat',refresh:'Durumu yenile',days:'Ek gün',gb:'Ek veri (GB)',quote:'Fatura al',invoice:'Yenileme faturası',total:'Toplam',holder:'Kart sahibi',card:'Alıcı kart',pick:'Dekont fotoğrafı seç',preview:'Dekont önizleme',send:'Dekontu incelemeye gönder',reason:'Reddetme nedeni'},
 lrc:{history:'پیشینهٔ تمدیدا',historyEmpty:'هنی تمدیدی ثبت نَبیه.',historyUnavailable:'پیشینه دَس‌رس نیه.',older:'تمدیدای قدیمی‌تر',unknownStatus:'وضعیت نامعلوم',open:'درخواست تمدید',close:'بَستن',refresh:'تازه‌کردن وضعیت',quote:'گرفتن فاکتور',pick:'انتخاب عکس رسید',send:'فرستادن رسید',reason:'دلیل رد'},
 ckb:{history:'مێژووی نوێکردنەوە',historyEmpty:'هێشتا نوێکردنەوە تۆمار نەکراوە.',historyUnavailable:'مێژووی نوێکردنەوە لەبەردەست نییە.',older:'نوێکردنەوە کۆنترەکان',unknownStatus:'دۆخی نەزانراو',open:'داوای نوێکردنەوە',close:'داخستن',refresh:'نوێکردنەوەی دۆخ',days:'ڕۆژی زیادە',gb:'حەجمی زیادە (GB)',quote:'وەرگرتنی فاکتور',pick:'هەڵبژاردنی وێنەی پسووڵە',send:'ناردنی پسووڵە',reason:'هۆکاری ڕەتکردنەوە'},
 ru:{history:'История продлений',historyEmpty:'Продлений ещё нет.',historyUnavailable:'История продлений пока недоступна на этом сервере.',older:'Показать более ранние продления',unknownStatus:'Неизвестный статус',open:'Запросить продление',close:'Закрыть',refresh:'Обновить статус',days:'Дополнительные дни',gb:'Дополнительный трафик (ГБ)',quote:'Получить счёт',invoice:'Счёт на продление',total:'Итого',holder:'Держатель карты',card:'Карта получателя',pick:'Выбрать фото квитанции',preview:'Предпросмотр квитанции',send:'Отправить квитанцию на проверку',reason:'Причина отказа'},
 'zh-Hans':{history:'续期记录',historyEmpty:'暂无续期记录。',historyUnavailable:'此服务器暂不支持续期记录。',older:'加载更早的续期记录',unknownStatus:'未知状态',open:'申请续期',close:'关闭',refresh:'刷新状态',days:'增加天数',gb:'增加流量（GB）',quote:'获取账单',invoice:'续期账单',total:'总额',holder:'持卡人',card:'收款卡号',pick:'选择转账凭证',preview:'凭证预览',send:'提交凭证审核',reason:'拒绝原因'},
};
const statuses:Record<InvoiceStatus,[string,string]> = {
 awaiting_receipt:['در انتظار رسید','Waiting for receipt'],pending:['در انتظار تأیید','Waiting for approval'],
 applying:['در حال اعمال تمدید','Applying renewal'],review:['نیازمند بررسی مدیر','Under manager review'],
 approved:['تمدید تأیید شد','Renewal approved'],rejected:['درخواست رد شد','Request rejected'],expired:['مهلت فاکتور تمام شد','Invoice expired'],
};
const translatedStatus:Partial<Record<AppLanguage,Record<InvoiceStatus,string>>>={
 tr:{awaiting_receipt:'Dekont bekleniyor',pending:'Onay bekleniyor',applying:'Yenileniyor',review:'İnceleniyor',approved:'Yenileme onaylandı',rejected:'İstek reddedildi',expired:'Faturanın süresi doldu'},
 lrc:{awaiting_receipt:'چشم‌به‌راهِ رسید',pending:'چشم‌به‌راهِ تأیید',applying:'داره تمدید می‌شه',review:'داره بررسی می‌شه',approved:'تمدید تأیید بیه',rejected:'درخواست رد بیه',expired:'وخت فاکتور تموم بیه'},
 ckb:{awaiting_receipt:'چاوەڕوانی پسووڵە',pending:'چاوەڕوانی پەسەندکردن',applying:'لە نوێکردنەوەدایە',review:'لە پشکنین دایە',approved:'نوێکردنەوە پەسەند کرا',rejected:'داواکاری ڕەت کرایەوە',expired:'کاتی فاکتور بەسەرچوو'},
 ru:{awaiting_receipt:'Ожидается квитанция',pending:'Ожидает подтверждения',applying:'Продление применяется',review:'На проверке',approved:'Продление одобрено',rejected:'Запрос отклонён',expired:'Срок счета истёк'},
 'zh-Hans':{awaiting_receipt:'等待上传凭证',pending:'等待批准',applying:'正在续期',review:'审核中',approved:'续期已批准',rejected:'申请被拒绝',expired:'账单已过期'},
};
const finalStates=new Set<InvoiceStatus>(['approved','rejected','expired']);
type Props={url:string;language:AppLanguage;palette:ActiveLayoutPalette};
export default function AvaRenewalPanel({url,language,palette}:Props){
  const [open,setOpen]=React.useState(false),[busy,setBusy]=React.useState(false),[error,setError]=React.useState<Key|null>(null);
  const [days,setDays]=React.useState(''),[gb,setGb]=React.useState(''),[picked,setReceipt]=React.useState<{id:string;image:string}|null>(null);
  const [invoice,setInvoice]=React.useState<AvaInvoice|null>(null),[available,setAvailable]=React.useState<boolean|null>(null);
  const [creating,setCreating]=React.useState(false),[clock,setClock]=React.useState(Date.now);
  const [history,setHistory]=React.useState<(AvaHistoryPage&{scope:string;paged:boolean})|null>(null);
  const [needsRefresh,setNeedsRefresh]=React.useState(false),[historyKnown,setHistoryKnown]=React.useState<boolean|null>(null);
  const page=history?.scope===url?history:null;
  const epoch=React.useRef(0), locked=React.useRef(false), isOpen=React.useRef(false);
  const pendingWrite=React.useRef<((result:AvaInvoice)=>boolean)|null>(null);
  const faLike=language==='fa'||language==='lrc'||language==='ckb';
  const t=(key:Key)=>translations[language]?.[key]??(faLike?fa[key]:en[key]);
  const rtl=isRtlLanguage(language), align=rtl?'right':'left';
  const color={color:palette.ink,textAlign:align} as const;
  const control={backgroundColor:palette.panelAlt,borderColor:palette.line,borderRadius:palette.controlRadius};
  const format=(n:number)=>new Intl.NumberFormat(formatLocale(language)).format(n);
  const status=invoice?.status==='awaiting_receipt'&&clock>=Date.parse(invoice.expires_at)?'expired':invoice?.status;
  React.useEffect(()=>{if(status==='expired')setReceipt(null);},[status]);
  const receipt=picked&&picked.id===invoice?.id&&status==='awaiting_receipt'?picked.image:null;
  const financial=!creating&&status==='awaiting_receipt'&&invoice&&invoice.total_toman>0;
  const createForm=available===true&&(!invoice||creating);
  const reduce=useReduceMotion();
  const action=(label:string,onPress:()=>void,disabled=false,primary=false)=><Pressable accessibilityRole="button"
    accessibilityState={{disabled}} onPress={onPress} disabled={disabled}
    style={({pressed})=>[styles.button,control,primary&&{backgroundColor:palette.accentSoft,borderColor:palette.accent},pressed&&!disabled&&styles.pressed,disabled&&styles.disabled]}>
    <ControlLabel style={{color:primary?palette.accent:palette.ink,fontWeight:primary?'800':'600'}}>{label}</ControlLabel>
  </Pressable>;
  const reset=()=>{
    epoch.current++;locked.current=false;isOpen.current=false;pendingWrite.current=null;setOpen(false);setBusy(false);setReceipt(null);
    setCreating(false);setAvailable(null);setInvoice(null);setError(null);setNeedsRefresh(false);setDays('');setGb('');Keyboard.dismiss();
  };
  React.useEffect(()=>()=>{epoch.current++;locked.current=false;isOpen.current=false;},[url]);
  const code=(e:unknown):Key=>{
    const c=(e as {code?:string})?.code;
    return c==='E_AVA_CONFLICT'?'conflict':c==='E_AVA_BUSY'?'busyError':c==='E_AVA_RECEIPT_SIZE'?'receiptSize':
      c==='E_AVA_INPUT'?'invalid':isUnconfirmedAvaWrite(e)?'unconfirmed':'error';
  };
  async function perform(fn:(live:()=>boolean)=>Promise<void>,failure?:(e:unknown)=>Key){
    if(locked.current||!isOpen.current)return;
    const turn=epoch.current;
    const live=()=>isOpen.current&&epoch.current===turn;
    locked.current=true;setBusy(true);setError(null);
    try{await fn(live);}
    catch(e){if(live())setError((failure??code)(e));}
    finally{if(live()){locked.current=false;setBusy(false);}}
  }
  function mergeHistory(incoming:AvaHistoryPage,before?:string){
    setHistory(prior=>{
      const current=prior?.scope===url?prior:null;
      const overlaps=current&&incoming.rows.some(row=>current.rows.some(old=>old.id===row.id));
      const keepCursor=before===undefined&&current?.paged&&overlaps;
      return {scope:url,rows:mergeAvaHistory(current?.rows??[],incoming.rows),
        nextBefore:keepCursor?current.nextBefore:incoming.nextBefore,
        paged:!!before||!!keepCursor};
    });
  }
  async function refresh(){await perform(async live=>{
    const a=await queryAvaAccount(url);
    if(!live())return;
    setNeedsRefresh(false);setAvailable(!!a.billing);setClock(Date.now());
    const next=a.billing?.invoice??null;
    if(next&&(!finalStates.has(next.status)||pendingWrite.current?.(next)))setCreating(false);
    pendingWrite.current=null;
    setInvoice(next);
    setReceipt(before=>next?.status==='awaiting_receipt'&&before?.id===next.id?before:null);
    const history=a.billing?.history;
    setHistoryKnown(!!history);
    if(history)mergeHistory(history);
  });}
  async function older(before:string){await perform(async live=>{
    const data=(await queryAvaAccount(url,before)).billing?.history;
    if(!live())return;
    if(!data||data.nextBefore===before)throw Error('History page unavailable');
    mergeHistory(data,before);
  });}
  async function reconcile(write:()=>Promise<AvaInvoice>,matches:(invoice:AvaInvoice)=>boolean,live:()=>boolean){
    try{return await write();}
    catch(error){
      if(!isUnconfirmedAvaWrite(error)||!live())throw error;
      try{
        const {billing}=await queryAvaAccount(url);
        if(live()&&billing?.history)mergeHistory(billing.history);
        if(billing?.invoice&&matches(billing.invoice))return billing.invoice;
      }catch{/* Never retry the write after an unconfirmed response. */}
      if(live()){pendingWrite.current=matches;setNeedsRefresh(true);}
      throw error;
    }
  }
  function show(){
    isOpen.current=true;setOpen(true);void refresh();
  }
  React.useEffect(()=>{
    if(!open)return;
    const timer=setInterval(()=>setClock(Date.now()),5000);
    const poll=setInterval(()=>{if(AppState.currentState==='active')void refresh();},30000);
    const listener=AppState.addEventListener('change',next=>{if(next==='active')void refresh();});
    return()=>{clearInterval(timer);clearInterval(poll);listener.remove();};
  },[open,url]);
  async function generate(){
    if(needsRefresh)return;
    const d=normalizeAvaQuantity(days,366),g=normalizeAvaQuantity(gb,10000);
    if(d===null||g===null||!(d||g)){setError('invalid');return;}
    Keyboard.dismiss();
    let wrote=false;
    await perform(async live=>{
      const result=await reconcile(()=>createAvaInvoice(url,d,g),
        next=>next.id!==invoice?.id&&next.days===d&&next.gb===g&&next.status!=='expired',live);
      if(!live())return;
      setInvoice(result);setClock(Date.now());setReceipt(null);setCreating(false);wrote=true;
    });
    if(wrote)void refresh();
  }
  async function pick(){
    if(!invoice||Date.now()>=Date.parse(invoice.expires_at))return;
    const id=invoice.id;
    await perform(async live=>{
    const image=await chooseAvaReceipt();
    if(live()&&image!==null)setReceipt({id,image});
  },()=> 'imageError');}
  async function submit(){
    if(needsRefresh||!receipt||!invoice||status!=='awaiting_receipt'||Date.now()>=Date.parse(invoice.expires_at))return;
    let wrote=false;
    await perform(async live=>{
      const result=await reconcile(()=>sendAvaReceipt(url,invoice.id,receipt),
        next=>next.id===invoice.id&&next.status!=='awaiting_receipt'&&next.status!=='expired',live);
      if(live()){setInvoice(result);setClock(Date.now());setReceipt(null);wrote=true;}
    });
    if(wrote)void refresh();
  }
  const statusLabel=(value:InvoiceStatus|'unknown')=>value==='unknown'?t('unknownStatus'):
    translatedStatus[language]?.[value]??statuses[value][faLike?0:1];
  const nowStatus=status?statusLabel(status):'';
  return <>
    {action(t('open'),show,false,true)}
    <Modal visible={open} animationType={reduce?'none':'slide'} onRequestClose={reset} presentationStyle="fullScreen">
      <SafeAreaView style={[styles.screen,{backgroundColor:palette.page}]}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          <View style={[styles.heading,{flexDirection:rtl?'row-reverse':'row'}]}>
            <Text accessibilityRole="header" style={[styles.title,color]}>{t('open')}</Text>
            {action(t('close'),reset)}
          </View>
          {available===false&&<Text accessibilityLiveRegion="polite" style={color}>{t('unsupported')}</Text>}
          {busy&&<Text accessibilityLiveRegion="polite" style={color}>{t('loading')}</Text>}
          {!!error&&<Text accessibilityLiveRegion="polite" style={[color,{color:palette.danger}]}>{t(error)}</Text>}
          {invoice&&!creating&&<View style={[styles.box,control]}>
            <Text accessibilityRole="header" style={[styles.title,color]}>{t('invoice')}</Text>
            <Text accessibilityLiveRegion="polite" style={[color,{fontWeight:'800',color:status==='rejected'?palette.danger:status==='approved'?palette.success:palette.ink}]}>{nowStatus}</Text>
            <Text style={color}>{t('days')}: {format(invoice.days)} · {t('gb')}: {format(invoice.gb)}</Text>
            <Text style={[color,{fontSize:18,fontWeight:'800'}]}>{t('total')}: {format(invoice.total_toman)} {t('toman')}</Text>
            {invoice.total_toman===0&&<Text style={color}>{t('free')}</Text>}
            {status==='rejected'&&!!invoice.rejection_reason&&<Text selectable style={color}>{t('reason')}: {invoice.rejection_reason}</Text>}
            {status==='review'&&!!invoice.review_reason&&<Text selectable style={color}>{invoice.review_reason}</Text>}
            {status==='expired'&&invoice.total_toman>0&&<Text style={color}>{t('expiredAdvice')}</Text>}
            {financial&&<>
              <Text style={color}>{t('expires')}: {new Date(invoice.expires_at).toLocaleString(formatLocale(language))}</Text>
              <Text style={color}>{t('manual')}</Text>
              <Text selectable style={color}>{t('holder')}: {invoice.holder}</Text>
              <Text style={color}>{t('card')}</Text>
              <Text selectable style={[color,styles.cardNumber]}>{invoice.card}</Text>
              {receipt&&<View>
                <Text style={color}>{t('preview')}</Text>
                <Image accessibilityLabel={t('preview')} source={{uri:'data:image/jpeg;base64,'+receipt}} style={styles.receipt} resizeMode="contain"/>
              </View>}
              {action(receipt?t('replace'):t('pick'),()=>void pick(),busy)}
              {receipt&&action(t('remove'),()=>setReceipt(null),busy)}
              {receipt&&action(t('send'),()=>void submit(),busy||needsRefresh,true)}
            </>}
            {status&&finalStates.has(status)&&action(t('new'),()=>{setCreating(true);setDays('');setGb('');setError(null);},busy,true)}
          </View>}
          {createForm&&<View style={styles.form}>
            <View style={styles.field}>
              <Text style={color}>{t('days')}</Text>
              <TextInput value={days} onChangeText={setDays} editable={!busy} maxLength={3} keyboardType="number-pad"
                accessibilityLabel={t('days')} placeholder="0" placeholderTextColor={palette.muted} style={[styles.input,control,color]}/>
            </View>
            <View style={styles.field}>
              <Text style={color}>{t('gb')}</Text>
              <TextInput value={gb} onChangeText={setGb} editable={!busy} maxLength={5} keyboardType="number-pad"
                accessibilityLabel={t('gb')} placeholder="0" placeholderTextColor={palette.muted} style={[styles.input,control,color]}/>
            </View>
            {action(t('quote'),()=>void generate(),busy||needsRefresh,true)}
          </View>}
          {action(t('refresh'),()=>void refresh(),busy)}
          {(page||available===true&&historyKnown===false)&&<View style={[styles.box,control]} testID="ava-renewal-history">
            <Text accessibilityRole="header" style={[styles.title,color]}>{t('history')}</Text>
            {page?.rows.length===0&&<Text style={color}>{t('historyEmpty')}</Text>}
            {!page&&<Text style={color}>{t('historyUnavailable')}</Text>}
            {page?.rows.map(item=>{
              const date=new Date(item.created_at).toLocaleString(formatLocale(language));
              const badge=item.status==='approved'?{color:palette.success,backgroundColor:palette.panelAlt}:
                item.status==='rejected'?{color:palette.danger,backgroundColor:palette.dangerSoft}:
                {color:palette.ink,backgroundColor:palette.panel};
              return <View key={item.id} testID="ava-renewal-history-row" style={[styles.historyRow,{backgroundColor:palette.panel,borderColor:palette.line}]}>
                <View style={[styles.heading,{flexDirection:rtl?'row-reverse':'row'}]}>
                  <Text style={{color:palette.muted,textAlign:align}}>{date}</Text>
                  <Text style={[styles.badge,badge]}>{statusLabel(item.status)}</Text>
                </View>
                {item.days!==null&&<Text style={color}>{t('days')}: {format(item.days)}</Text>}
                {item.gb!==null&&<Text style={color}>{t('gb')}: {format(item.gb)}</Text>}
                {item.total_toman!==null&&<Text style={color}>{t('total')}: {format(item.total_toman)} {t('toman')}</Text>}
                {item.status==='rejected'&&!!item.rejection_reason&&<Text style={color}>{t('reason')}: {item.rejection_reason}</Text>}
              </View>;
            })}
            {page?.nextBefore&&action(t('older'),()=>void older(page.nextBefore!),busy)}
          </View>}

        </ScrollView>
      </SafeAreaView>
    </Modal>
  </>;
}

const styles=StyleSheet.create({
 screen:{flex:1},
 content:{width:'100%',maxWidth:620,alignSelf:'center',padding:16,gap:12},
 heading:{alignItems:'center',justifyContent:'space-between',gap:12,flexWrap:'wrap'},
 title:{fontSize:20,fontWeight:'800',flexShrink:1},
 box:{padding:12,borderWidth:1,gap:10},
 historyRow:{gap:5,padding:10,borderWidth:1,borderRadius:8},
 badge:{fontWeight:'800',fontSize:12,paddingHorizontal:7,paddingVertical:2,borderRadius:8},
 form:{gap:10},
 field:{gap:3},
 input:{minHeight:46,borderWidth:1,paddingHorizontal:12},
 button:{minHeight:44,borderWidth:1,justifyContent:'center',alignItems:'center',paddingHorizontal:10,paddingVertical:5},
 pressed:{opacity:.78},
 disabled:{opacity:.55},
 cardNumber:{fontSize:21,writingDirection:'ltr',textAlign:'center',fontVariant:['tabular-nums']},
 receipt:{height:216,width:'100%'},
});
