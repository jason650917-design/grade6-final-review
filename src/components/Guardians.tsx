import {GuardianArt,models,traits} from './Mecha';
import {useId,useEffect,useState,type ReactNode} from 'react';
import {useStudy} from '../context/StudyContext';
import {balance} from '../utils/rewards';
import {palettes,ids,guards,guardians,visibleGuards,type Guardian,type GuardAction} from '../utils/guardians';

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
export function ProtectedTeam({children}:{children:ReactNode}){
  const {state}=useStudy(),now=useGuardTime();
  const key='platform'+useId().replace(/\W/g,'');
  const g=guards(state),active=visibleGuards(g,now),dual=active.length===2;
  if(!active.length)return <>{children}</>;
  return <svg width="100%" height="100%" viewBox="0 0 720 714">
    <defs>
      <radialGradient id={key}><stop stopColor="#5471b3"/><stop offset=".65" stopColor="#24334d"/><stop offset="1" stopColor="#060b21" stopOpacity="0"/></radialGradient>
      <radialGradient id={key+'light'}><stop stopColor="#ffe8bc" stopOpacity=".74"/><stop offset="1" stopColor="#86eaff" stopOpacity="0"/></radialGradient>
    </defs>
    <ellipse cx="360" cy="575" rx="384" ry="130" fill={'url(#'+key+')'}/>
    {[332,319,265].map((r,n)=><ellipse key={r} cx="360" cy="566" rx={r} ry={r*.305} fill="none" stroke="#ffe6b1" opacity=".48" strokeWidth={n===1?4:1.5} strokeDasharray={n===1?'2 10':undefined}/>)}
    {active.map((i,n)=>{
      const size=dual?461:546;
      const x=360-size/2+(dual?(n?139:-139):i===0?-24:i===1?22:i===4?-21:0);
      return <svg key={i+'-'+active.join('')+'-'+g.paint?.[i]} x={x} y={dual?48:0} width={size} height={size*1.192} overflow="visible">
        <GuardianArt id={i} paint={g.paint?.[i]} play team/>
      </svg>;
    })}
    <ellipse cx="360" cy="485" rx="221" ry="208" fill={'url(#'+key+'light)'}/>
    <svg x="139" y="280" width="442" height="407" style={{filter:'drop-shadow(0 5px 7px #050925)'}}>
      {children}
    </svg>
  </svg>;
}

function Showcase({id,close}:{id:Guardian;close:()=>void}){
  const {state,guard}=useStudy();
  const colors=palettes[id as 0|1],paint=guards(state).paint?.[id]??0;
  const [failed,setFailed]=useState(false);
  const [detail,zoom]=useState(false);
  const [take,replay]=useState(0);
  return <dialog aria-label={guardians[id]+'機體展示'} ref={el=>{if(el&&!el.open)el.showModal()}} onCancel={close}
    className="suit-dialog m-auto bg-slate-950 rounded-2xl text-white backdrop:bg-black/90">
    <div className="flex flex-col h-full">
      <div className="flex justify-between items-center gap-2 px-4 pt-3">
        <div><span className="font-mono text-xs tracking-widest text-cyan-200">{models[id]}</span>
          <h3 className="font-black text-xl">{guardians[id]}</h3></div>
        <button className="text-sm px-4 py-2 rounded-full bg-white/15" onClick={close}>關閉</button>
      </div>
      <div className={'relative flex-1 min-h-0 '+([0,2,6].includes(id)?'hangar-red':'hangar-ice')}>
        <div className="absolute inset-0"><GuardianArt key={take} id={id} paint={paint} play detail={detail}/></div>
      </div>
      <div className="text-center p-3 bg-slate-950">
        <p className="text-slate-300 text-sm mb-3">{traits[id]}</p>
        {colors&&<div className="mb-3 flex flex-wrap gap-2 items-center justify-center" role="group" aria-label="裝甲配色">
          {colors.map(([name,hex],i)=><button key={name} aria-pressed={paint===i}
            className={'rounded-full px-2 py-1.5 text-sm border '+(paint===i?'border-cyan-200 bg-sky-900':'border-slate-700')}
            onClick={()=>{if(paint!==i){setFailed(!guard(id,i));replay(n=>n+1)}}}>
            <span className="inline-block w-3 h-3 rounded-full mr-1" style={{background:hex}}/>{name}</button>)}
        </div>}
        {failed&&<p role="alert">配色未儲存，請重新整理。</p>}
        <div className="flex justify-center gap-2">
          <button className="bg-white/10 rounded-xl px-4 py-2" onClick={()=>{zoom(!detail);replay(n=>n+1)}}>{detail?'看全身':'放大細節'}</button>
          <button className="motion-reduce:hidden bg-cyan-200 text-slate-950 rounded-xl px-4 py-2 font-bold" onClick={()=>replay(n=>n+1)}>重播啟動</button>
        </div>
      </div>
    </div>
  </dialog>
}
export function Guardians(){
  const {state,guard}=useStudy(),g=guards(state),now=useGuardTime();
  const [inspect,open]=useState<Guardian>();
  const [error,fail]=useState(false);
  function act(i:Guardian,action:GuardAction){
    if(action==='buy'&&!confirm('使用 100 顆星與一張滿分資格，兌換'+guardians[i]+'及一次加抽？'))return;
    if(action==='trial'&&!confirm('每尊只能試用一次，現在開始計時 5 分鐘？'))return;
    if(!guard(i,action))return fail(true);
    fail(false);
    if(action!=='toggle'||!visibleGuards(g,now).includes(i))document.querySelector('[aria-label="放大欣賞"]')?.scrollIntoView?.({block:'center'});
  }
  const button='rounded-lg px-3 py-2 text-sm font-bold bg-amber-200 text-slate-950 disabled:opacity-50';
  return <section className="p-4 rounded-2xl bg-gradient-to-br from-[#302949] to-[#091327] border border-amber-200/30 space-y-3">
    <h3 className="text-xl font-black text-amber-200">守護神殿</h3>
    {inspect!=null&&<Showcase id={inspect} close={()=>open(undefined)}/>}
    <p className="text-sm">連續 3 次完整測驗都得 100 分，可獲得一張資格。每尊需一張資格和 100 顆星，兌換後到轉盤免費加抽一次。最近召喚的兩尊一起出場，休息時由上一尊遞補。</p>
    <p className="text-xs text-indigo-200">純自評與提前只結算部分題目的測驗不計。點圖可免費看動畫。沙薩比和獨角獸鋼彈可免費換色。每尊可試用同行 5 分鐘一次，離開頁面仍會計時。</p>
    <p className="text-amber-100 font-bold">連續滿分 {g.streak} / 3　資格 {g.passes} 張　★ {balance(state)}</p>
    {['機甲守護神','機械靈獸','神獸戰甲'].map((name,j)=><div key={name}>
    <h4 className="font-bold text-amber-100 mb-2">{name}</h4>
    <div className={j?"grid grid-cols-2 gap-3 md:grid-cols-3":"grid grid-cols-2 gap-3"}>{ids.filter(i=>j===0?i<2:j===1?i>=2&&i<=4:i>=5).map(i=>{
      const shown=visibleGuards(g,now).includes(i);
      const seconds=Math.max(0,Math.ceil(((g.trial[i]??0)-now)/1000));
      return <div key={i} className="rounded-xl overflow-hidden bg-white/5 text-center pb-3">
        <button className={'block w-full pb-3 '+([0,2,6].includes(i)?'hangar-red':'hangar-ice')} onClick={()=>open(i)} aria-label={'查看'+guardians[i]+'啟動動畫'}>
          <span className="block aspect-[5/6]"><GuardianArt id={i} paint={g.paint?.[i]}/></span>
          <span className="block font-mono tracking-widest text-xs text-slate-300">{models[i]}</span>
          <b className="block text-lg">{guardians[i]}</b>
          <span className="text-cyan-200 text-sm">放大看啟動動畫</span>
        </button>
        <div className="h-3"/>
        <div className="flex gap-2 justify-center flex-wrap">{g.owned[i]?
          <button className={button} onClick={()=>act(i,'toggle')}>{!shown?'召喚守護神':'守護中 · 休息'}</button>:<>
          {seconds>0&&<button className={button} onClick={()=>act(i,'toggle')}>{shown?'休息':'召喚守護神'}</button>}
          <button className="rounded-lg px-2 text-sm py-2 border border-white/30" disabled={!!g.trial[i]} onClick={()=>act(i,'trial')}>
            {seconds?'試用 '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'):g.trial[i]?'已試用':'試用 5 分鐘'}</button>
          <button className={button} disabled={!g.passes||balance(state)<100} onClick={()=>act(i,'buy')}>★ 100 兌換</button></>}</div>
      </div>
    })}</div></div>)}
    {error&&<p role="alert">未能儲存，請重新確認星星與兌換資格。</p>}
  </section>;
}
