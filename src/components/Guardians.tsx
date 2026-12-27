import {useId,useEffect,useState,type ReactNode} from 'react';
import {useStudy} from '../context/StudyContext';
import {balance} from '../utils/rewards';
import {ids,guards,guardians,visibleGuards,type Guardian,type GuardAction} from '../utils/guardians';

function useGuardTime(){
  const {state}=useStudy(), g=guards(state);
  const [now,set]=useState(Date.now);
  const active=ids.some(i=>!g.owned[i]&&(g.trial[i]??0)>now);
  useEffect(()=>{
    if(!active)return;
    const refresh=()=>set(Date.now());
    refresh();
    const timer=setInterval(refresh,500);
    document.addEventListener('visibilitychange',refresh);
    return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',refresh)};
  },[active]);
  return Math.max(now,Date.now());
}
export function GuardianArt({id}:{id:Guardian}){
  return <svg viewBox={id?'894 0 880 887':'0 0 891 887'} width="100%" height="100%" overflow="hidden" role="img" aria-label={guardians[id]}>
    <image href="./guardians.png" width="1774" height="887"/>
  </svg>;
}
export function ProtectedTeam({children}:{children:ReactNode}){
  const {state}=useStudy(),now=useGuardTime();
  const active=visibleGuards(guards(state),now),dual=active.length===2;
  const key='veil'+useId().replace(/[^a-z0-9]/gi,'');
  if(!active.length)return <>{children}</>;
  return <svg width="100%" height="100%" viewBox="0 0 720 710">
    <defs>
      <linearGradient id={key} x1="0%" x2="0%" y1="0%" y2="100%">
        <stop offset="0.61" stopColor="white"/>
        <stop offset="1" stopColor="white" stopOpacity="0"/>
      </linearGradient>
      <mask id={key+'m'} maskUnits="userSpaceOnUse" x="0" y="0" width="720" height="710">
        <rect width="720" height={dual?442:540} fill={'url(#'+key+')'}/>
      </mask>
    </defs>
    <g mask={'url(#'+key+'m)'}>
      {active.map(i=><svg key={i} width={dual?402:530} height={dual?402:530} x={dual?i*318:95} y={dual?40:10}>
        <GuardianArt id={i}/>
      </svg>)}
    </g>
    <svg x={dual?143:137} y={dual?289:295} width={dual?434:446} height="410" style={{filter:'drop-shadow(0 3px 9px #050925)'}}>{children}</svg>
  </svg>;
}
export function Guardians(){
  const {state,guard}=useStudy(),g=guards(state),now=useGuardTime();
  const [error,fail]=useState(false);
  function act(i:Guardian,action:GuardAction){
    if(action==='buy'&&!confirm('使用 100 顆星與一張滿分資格，兌換'+guardians[i]+'及一次加抽？'))return;
    if(action==='trial'&&!confirm('每尊只能試用一次，現在開始計時 5 分鐘？'))return;
    fail(!guard(i,action));
    if(action!=='toggle')document.querySelector('[aria-label="放大欣賞"]')?.scrollIntoView?.({block:'center'});
  }
  const button='rounded-lg px-3 py-2 text-sm font-bold bg-amber-200 text-slate-950 disabled:opacity-50';
  return <section className="p-4 rounded-2xl bg-gradient-to-br from-[#302949] to-[#091327] border border-amber-200/30 space-y-3">
    <h3 className="text-xl font-black text-amber-200">守護神殿</h3>
    <p className="text-sm">從本次更新起，連續 3 次完整測驗都得 100 分，可獲得一張資格。每尊需一張資格和 100 顆星，兌換後到轉盤免費加抽一次。兩尊可一起出場。</p>
    <p className="text-xs text-indigo-200">純自評與提前只結算部分題目的測驗不計。每尊可試用外觀 5 分鐘一次，離開頁面仍會計時。</p>
    <p className="text-amber-100 font-bold">連續滿分 {g.streak} / 3　資格 {g.passes} 張　★ {balance(state)}</p>
    <div className="grid grid-cols-2 gap-3">{ids.map(i=>{
      const seconds=Math.max(0,Math.ceil(((g.trial[i]??0)-now)/1000));
      return <div key={i} className="rounded-xl overflow-hidden bg-white/5 text-center pb-3">
        <div className="aspect-square"><GuardianArt id={i}/></div>
        <h4 className="font-bold my-2">{guardians[i]}</h4>
        <div className="flex gap-2 justify-center flex-wrap">{g.owned[i]?
          <button className={button} onClick={()=>act(i,'toggle')}>{g.hidden[i]?'召喚守護神':'守護中 · 休息'}</button>:<>
          <button className="rounded-lg px-2 text-sm py-2 border border-white/30" disabled={!!g.trial[i]} onClick={()=>act(i,'trial')}>
            {seconds?'試用 '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'):g.trial[i]?'已試用':'試用 5 分鐘'}</button>
          <button className={button} disabled={!g.passes||balance(state)<100} onClick={()=>act(i,'buy')}>★ 100 兌換</button></>}</div>
      </div>
    })}</div>
    {error&&<p role="alert">未能儲存，請重新確認星星與兌換資格。</p>}
  </section>;
}
