import {useEffect, useState, useRef} from 'react';
import {LockKeyhole} from 'lucide-react';
import {useStudy} from '../context/StudyContext';
import {pinKey,unlock,validPrizes,validCoupons,type FamilyAction} from '../utils/family';
import {balance,gifts} from '../utils/rewards';
import {limits,policy,restaurant,isMeal,type Policy} from '../utils/legend';
import {isRetry,prizes,settings} from '../utils/wheel';

const field='min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-base text-slate-900';
const primary='rounded-xl bg-indigo-700 px-4 py-2 text-white font-bold disabled:opacity-40';
const secondary='rounded-xl bg-indigo-50 px-3 py-2 text-indigo-900 font-bold text-sm';
const icons=['🎁','🎡','🧩','🎨','⚽','📚','🎬','🍧','🚲','🎮','🧸','🎵'];
const colors=['#FDE68A','#F0ABFC','#86EFAC','#93C5FD','#FCA5A5','#A5B4FC'];

export function FamilyPanel(){
  const [open,setOpen]=useState(false);
  const [authorized,setAuthorized]=useState(false);
  function close(){setAuthorized(false);setOpen(false)}
  useEffect(()=>{
    if(!authorized)return;
    let timer:number;
    const lock=()=>{setAuthorized(false);setOpen(false)};
    const refresh=()=>{clearTimeout(timer);timer=window.setTimeout(lock,120000)};
    const visibility=()=>{if(document.hidden)lock()};
    const storage=(e:StorageEvent)=>{if(e.key===pinKey || e.key===null)lock()};
    refresh();
    window.addEventListener('pointerdown',refresh);
    window.addEventListener('keydown',refresh);
    window.addEventListener('storage',storage);
    document.addEventListener('visibilitychange',visibility);
    return ()=>{
      clearTimeout(timer);
      window.removeEventListener('pointerdown',refresh);
      window.removeEventListener('keydown',refresh);
      window.removeEventListener('storage',storage);
      document.removeEventListener('visibilitychange',visibility);
    };
  },[authorized]);
  return <section className="rounded-2xl border border-indigo-200 bg-white p-4 space-y-3">
    <div className="flex gap-2 items-center justify-between flex-wrap">
      <span className="flex gap-2 items-center font-bold text-indigo-950"><LockKeyhole size={17}/>家長專區</span>
      <button type="button" className={secondary} onClick={()=>open?close():setOpen(true)}>
        {open?(authorized?'完成並上鎖':'取消'):'贈送星星與獎勵設定'}
      </button>
    </div>
    {open && (authorized?<Editor/>:<Gate key="gate" allow={()=>setAuthorized(true)}/>)}
  </section>;
}

function Gate({allow}:{allow:()=>void}){
  const mounted=useRef(false);
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false}},[]);
  const [setup]=useState(()=>{try{return localStorage.getItem(pinKey)===null}catch{return false}});
  const [pin,setPin]=useState('');
  const [again,setAgain]=useState('');
  const [error,setError]=useState('');
  const [busy,wait]=useState(false);
  return <form className="flex flex-col gap-3 sm:max-w-md text-sm" onSubmit={async e=>{
    e.preventDefault();
    if(busy)return;
    if(!/^\d{6}$/.test(pin))return setError('請輸入 6 位數字。');
    if(setup && again!==pin)return setError('兩次 PIN 不一致。');
    wait(true);
    try{
      if(await unlock(pin,setup) && mounted.current)allow();
      else setError('PIN 不正確或設定已變更，請重新輸入。');
    }catch{setError('無法驗證，請確認瀏覽器允許儲存資料並使用正式網址。')}
    finally{wait(false);setPin('');setAgain('')}
  }}>
    <p>{setup?'首次使用請由家長設定 6 位數 PIN。這台裝置的同一瀏覽器內，兩個帳號共用此 PIN，請妥善保管。':'請輸入這台裝置的家長 PIN。'}</p>
    <input className={field} aria-label="家長 PIN" type="password" inputMode="numeric" maxLength={6} placeholder="家長 PIN（6 位數字）" value={pin} autoComplete={setup?'new-password':'current-password'} onChange={e=>setPin(e.target.value)}/>
    {setup&&<input className={field} aria-label="確認家長 PIN" type="password" inputMode="numeric" maxLength={6} autoComplete="new-password" placeholder="再次輸入 PIN" value={again} onChange={e=>setAgain(e.target.value)}/>}
    {error&&<p role="alert" className="text-rose-700">{error}</p>}
    <button disabled={busy} className={primary}>{busy?'驗證中…':setup?'設定 PIN 並進入':'解鎖家長專區'}</button>
  </form>;
}

function Editor(){
  const {state,wheel,manageFamily,profiles,activeProfileId}=useStudy();
  const [tab,select]=useState(0);
  const [amount,change]=useState('');
  const [note,reason]=useState('');
  const [draft,setDraft]=useState<{rows:typeof prizes;revision:number}>();
  const [saving,wait]=useState(false);
  const rows=draft?.rows??settings(wheel.items??state.prizeList);
  const meal=rows.find(restaurant);
  const config=meal?.policy??policy;
  const conflict=draft&&draft.revision!==wheel.revision;
  function edit(next:typeof prizes){setDraft({rows:next,revision:draft?.revision??wheel.revision})}
  async function saveWheel(){
    if(saving||conflict)return;
    wait(true);
    const ok=await wheel.save(rows,draft?.revision??wheel.revision);
    if(ok)setDraft(undefined);
    notify(ok?'已更新全家共用的轉盤獎項與機率。':'未儲存，請確認連線及其他裝置是否已更新，再重新載入。');
    wait(false);
  }
  const [coupons,update]=useState(state.familyCoupons??[]);
  const [message,notify]=useState('');
  const name=profiles.find(p=>p.id===activeProfileId)?.name??state.studentName;
  const total=rows.reduce((sum,p)=>sum+(p.weight||0),0);
  const valid=validPrizes(rows)&&(!meal||meal.weight<=1);
  const okCoupons=validCoupons(coupons)&&!coupons.some(c=>gifts.some(g=>g.name===c.name.trim()));
  const n=Number(amount);
  const canGive=/^[1-9]\d*$/.test(amount)&&Number.isSafeInteger(state.stars+n);
  function save(action:Exclude<FamilyAction,{type:'prizes'}>,success:string){
    const ok=manageFamily(action);
    notify(ok?success:'儲存失敗，請檢查其他分頁和儲存空間，重新載入後再試。');
    return ok;
  }
  return <div className="space-y-4 text-sm">
    <div className="rounded-xl p-3 bg-indigo-50 text-indigo-950">
      <strong className="text-base">{name}　可用 ★ {balance(state)}</strong>
      <p className="mt-1">轉盤設定全家共用，贈星與家庭券只變更目前帳號。切換帳號、離開此頁或閒置兩分鐘會上鎖。請先儲存變更。</p>
    </div>
    <div className="flex flex-wrap gap-2">{['贈送星星','轉盤獎項與機率','商店家庭券'].map((label,i)=>
      <button key={i} aria-pressed={tab===i} className={tab===i?primary:secondary} onClick={()=>{select(i);notify('')}}>{label}</button>)}</div>
    {tab===0 && <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {[10,30,50,100].map(v=><button className={secondary} key={v} onClick={()=>{change(String(v));notify('')}}>{v} 顆</button>)}
        <input aria-label="贈送數量" className={field+' w-36'} placeholder="自訂數量" inputMode="numeric" value={amount} onChange={e=>{change(e.target.value);notify('')}}/>
      </div>
      <input aria-label="贈星原因" className={field+' w-full'} maxLength={60} value={note} placeholder="鼓勵的話或原因（選填）" onChange={e=>reason(e.target.value)}/>
      <button disabled={!canGive} className={primary} onClick={()=>{
        if(!window.confirm('確定贈送 '+name+' '+n+' 顆星？可用星星將從 '+balance(state)+' 增加到 '+(balance(state)+n)+' 顆。'))return;
        if(save({type:'gift',amount:n,note},'已贈送 '+name+' '+n+' 顆星。')){change('');reason('')}
      }}>{canGive?'確認贈送 '+n+' 顆星':'請選擇或輸入正整數'}</button>
      {(state.starGifts??[]).slice(-5).reverse().map((g,i)=><p key={i}>{new Date(g.date).toLocaleString('zh-TW')}　+{g.amount} ★　{g.note}</p>)}
    </div>}
    {tab===1&&<div className="space-y-3">
      <p className="font-bold">{wheel.cloud?'儲存後，使用同一家長帳號的裝置會同步更新。':'儲存後，此瀏覽器的所有孩子會共用這份設定。跨裝置請使用私人雲端版。'}</p>
      <p>各種抽獎共用機率，設為 0% 可暫停。「再抽一次」自動送 9 顆星，「下次再抽」未中獎。已抽中的獎項不變。</p>
      {!wheel.ready&&<p role="alert">尚未讀取共用設定，請確認連線。</p>}
      {conflict&&<p role="alert">其他地方已更新。<button className={secondary} onClick={()=>{setDraft(undefined);notify('')}}>捨棄草稿並讀取最新設定</button></p>}
      <fieldset disabled={saving||!wheel.ready} className="min-w-0 space-y-3">
      <p>{name} · 共抽 {state.draws?.filter(d=>d.source!=='legend').length??0} 次，餐廳券 {state.draws?.filter(isMeal).length??0} 張（含成就）。</p>
      {meal&&<details className="bg-amber-50 p-3 rounded-xl"><summary className="font-bold cursor-pointer">餐廳券挑戰條件 · 轉盤限 1% 或暫停</summary>
        <p>每人每段冷卻期一張。預設每抽中券率 1% × 30% ＝ 0.3%。挑戰失敗改送 9 星，未達標算下次再抽。</p>
        {(['days','count','accuracy','cooldown','odds'] as (keyof Policy)[]).map((k,i)=><label className="flex items-center justify-between py-1" key={k}>
          {['連續學習天數（1–7）','近 7 天新題數','首答正確率 %','領券間隔天數','挑戰成功率 %'][i]}
          <input className={field+' w-20'} type="number" min={1} max={limits[k]} value={Number.isNaN(config[k])?'':config[k]} onChange={e=>edit(rows.map(p=>p===meal?{...p,policy:{...config,[k]:e.target.valueAsNumber}}:p))}/></label>)}
      </details>}
      {rows.map((p,i)=><div key={p.id} className="flex items-center gap-1 sm:gap-2">
        <span className="text-lg">{p.icon}</span>
        <input className={field+' flex-1 w-0'} aria-label={'獎項名稱 '+(i+1)} value={p.label} maxLength={30} placeholder="新獎項" readOnly={!p.id.startsWith('custom-')} onChange={e=>{edit(rows.map(q=>q===p?{...p,label:e.target.value}:q));notify('')}}/>
        <input className={field+' w-20'} type="number" min={0} max={restaurant(p)?1:100} step={1} inputMode="numeric" aria-label={p.label+'機率'} value={Number.isNaN(p.weight)?'':p.weight} onChange={e=>{edit(rows.map(q=>q===p?{...p,weight:e.target.valueAsNumber}:q));notify('')}}/>%
        {p.id.startsWith('custom-')&&<button className="text-rose-700" onClick={()=>{edit(rows.filter(q=>q!==p));notify('')}}>移除</button>}
      </div>)}
      <p className={valid?'text-emerald-800 font-bold':'text-rose-700 font-bold'}>合計 {total}%　{total<100?'還差 '+(100-total)+'%':total>100?'超過 '+(total-100)+'%':valid?'可儲存':'請檢查名稱、整數機率與挑戰條件，餐廳券挑戰最多 1%。'}</p>
      <div className="flex flex-wrap gap-2">
        <button className={secondary} onClick={()=>{
          const i=rows.length;
          edit([...rows,{id:'custom-'+crypto.randomUUID(),label:'',weight:0,icon:icons[i%icons.length],color:colors[i%colors.length]}]);notify('');
        }}>＋ 新增獎項</button>
        {!rows.some(p=>isRetry(p.label))&&<button className={secondary} onClick={()=>{
          edit([...rows,{id:'custom-'+crypto.randomUUID(),label:'再抽一次',weight:0,icon:'🎡',color:'#FDE68A'}]);notify('請設定機率，並將合計調整為 100%。');
        }}>＋ 再抽一次（送 9 顆星）</button>}
        <button className={secondary} onClick={()=>{if(window.confirm('還原八項預設機率並移除自訂獎項？按儲存後才生效。')){edit(prizes);notify('尚未儲存。')}}}>還原預設</button>
        <button disabled={!valid||conflict} className={primary} onClick={saveWheel}>{saving?'儲存中…':'儲存轉盤設定'}</button>
      </div></fieldset>
    </div>}
    {tab===2&&<div className="space-y-3">
      <p>新增可用星星兌換的家庭券，星價須為正整數。移除後不影響原本已保留的券。</p>
      {coupons.map((c,i)=><div key={c.id} className="flex gap-2 items-center">
        <input className={field+' flex-1 w-0'} aria-label={'家庭券名稱 '+(i+1)} placeholder="例如：週末選電影券" maxLength={30} value={c.name} onChange={e=>{update(coupons.map(t=>t===c?{...c,name:e.target.value}:t));notify('')}}/>
        ★<input className={field+' w-24'} type="number" inputMode="numeric" min={1} aria-label={'家庭券星價 '+(i+1)} value={Number.isNaN(c.cost)?'':c.cost} onChange={e=>{update(coupons.map(t=>t===c?{...c,cost:e.target.valueAsNumber}:t));notify('')}}/>
        <button className="text-rose-700" onClick={()=>{update(coupons.filter(t=>t!==c));notify('')}}>移除</button>
      </div>)}
      {!okCoupons&&<p className="text-rose-700">請填寫不重複的名稱和有效星價。</p>}
      <div className="flex flex-wrap gap-2">
        <button className={secondary} onClick={()=>{update([...coupons,{id:'coupon-'+crypto.randomUUID(),name:'',cost:10}]);notify('')}}>＋ 新增家庭券</button>
        <button disabled={!okCoupons} className={primary} onClick={()=>save({type:'coupons',items:coupons},'已更新 '+name+' 的家庭券。')}>儲存家庭券</button>
      </div>
    </div>}
    <p role="status" className="font-bold text-indigo-800">{message}</p>
  </div>;
}
