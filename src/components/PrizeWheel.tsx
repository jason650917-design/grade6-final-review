import {eligibility,restaurant,isMeal} from '../utils/legend';
import {verifyTeacherPin} from '../utils/githubSync';
import {extraSpins} from '../utils/guardians';
import { balance, STAR_SPIN_COST } from '../utils/rewards';
import { useEffect, useState, useRef } from 'react';
import { useStudy } from '../context/StudyContext';
import { isRetry, chances, prizes, wheelFor, xpChances, XP_STEP, type SpinSource, type Draw } from '../utils/wheel';
import { getLevelInfo } from '../utils/gamification';

const findPrize=(d:Draw)=>d.result ?? prizes.find(p=>p.id===d.prize) ?? {label:'過往獎項',icon:'🎁'};
const dateLabel = (time:number) => new Date(time).toLocaleString('zh-TW',{dateStyle:'short',timeStyle:'short'});

export function groupDraws(records:Draw[]){
  const groups=new Map<string,Draw[]>();
  for (const d of records.slice().reverse()){
    const status=d.prize==='next'?'miss':d.bonusStars?'bonus':d.usedAt?'used':d.requestedAt?'pending':'available';
    const key=status+':'+findPrize(d).label.trim().replace(/\s+/g,'');
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key)!.push(d);
  }
  return Array.from(groups.values());
}

export function PrizeWheel() {
  const {state,spin,redeemPrize,wheelCommit,wheel,saveStudyTools,effectiveTeacherPinHash} = useStudy();
  const [pin,enter]=useState(''),[message,say]=useState('');
  const sectors=wheelFor(wheel.items??state.prizeList);
  const [now,clock]=useState(()=>Date.now());
  useEffect(()=>{const timer=setInterval(()=>clock(Date.now()),30000);return ()=>clearInterval(timer)},[]);
  const gate=eligibility(state,sectors,Math.max(now,Date.now()));
  const meal=sectors.find(restaurant);
  const [waiting,wait]=useState(false);
  const lock=useRef(false);
  async function commit(action:Parameters<typeof wheelCommit>[0]){
    if(lock.current)return false;
    lock.current=true;wait(true);
    try{return await wheelCommit(action)}finally{wait(false);lock.current=false}
  }
  const redeem=(d:Draw)=>wheel.cloud?commit({redeem:d}):redeemPrize(d);
  const gradient='conic-gradient('+sectors.map(p=>p.color+' '+p.start+'% '+p.end+'%').join(',')+')';
  const angleFor=(d:Draw)=>sectors.find(p=>p.id===(d.challenge?meal?.id:d.prize))?.angle ?? sectors[0].angle;
  const records = state.draws ?? [];
  const latest = records.at(-1);
  const available = chances(state);
  const xpLeft = xpChances(state);
  const stars = balance(state);
  const info = getLevelInfo(state.xp);
  const [angle,setAngle] = useState(latest ? 360-angleFor(latest) : -9);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState(false);
  useEffect(()=>{
    if (!busy) return;
    const timer = setTimeout(()=>setBusy(false),3150);
    return ()=>clearTimeout(timer);
  },[busy]);
  const previous=useRef(records.length);
  useEffect(()=>{
    if(records.length<=previous.current||!latest)return;
    previous.current=records.length;
    if(latest.source==='legend')return;
    setBusy(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    setAngle(a=>Math.ceil(a/360)*360+5*360-angleFor(latest));
  },[records.length]);
  function start(source:SpinSource|'legend') {
    if (busy||waiting||lock.current) return;
    if (source==='stars' && !window.confirm('確定用 '+STAR_SPIN_COST+' 顆星抽一次？扣除後剩 '+(stars-STAR_SPIN_COST)+' 顆，中獎回饋另計。')) return;
    if(wheel.cloud)void commit({source}).then(ok=>setError(!ok));
    else setError(!spin(source));
  }
  const shown = busy ? records.slice(0,-1) : records;
  const pending = shown.filter(d=>d.prize!=='next' && !d.usedAt && !d.bonusStars).length;
  return <section className="rounded-3xl bg-indigo-950 text-white p-4 sm:p-6 space-y-5" aria-label="升級抽獎">
    <div className="flex items-center justify-between gap-2 flex-wrap">
      <h3 className="font-black text-xl">星星幸運轉盤</h3>
      <span className="rounded-full px-3 py-1 text-sm font-bold bg-indigo-800">{state.studentName} · Lv.{info.level}</span>
    </div>
    <div className="grid md:grid-cols-2 items-center gap-5">
      <div className="relative mx-auto w-full max-w-72 aspect-square" aria-hidden="true">
        <div className="absolute inset-0 rounded-full border-[6px] border-indigo-400 shadow-xl overflow-hidden"
          style={{background:gradient,transform:'rotate('+angle+'deg)',transition:busy?'transform 3s cubic-bezier(.15,.72,.16,1)':'none'}}>
          <svg viewBox="0 0 300 300" className="w-full h-full">
            {sectors.map(p=><g key={p.id}>
              <path d="M150 150V0" stroke="#312e81" strokeWidth="2" transform={'rotate('+p.start*3.6+' 150 150)'}/>
              <text x="150" y="39" textAnchor="middle" fontSize={Math.min(24,p.weight*5)} transform={'rotate('+p.angle+' 150 150)'}>{p.icon}</text>
            </g>)}
          </svg>
        </div>
        <div className="absolute -top-2 left-1/2 -translate-x-1/2 border-x-[14px] border-x-transparent border-t-[30px] border-t-yellow-300 drop-shadow-md"/>
        <div className="absolute inset-[36%] rounded-full grid place-items-center text-yellow-300 bg-indigo-950 border-4 border-white text-3xl shadow-lg">★</div>
      </div>
      <div className="space-y-3">
        <p className="text-sm text-indigo-100">每升一級送一次，每累積 2,000 XP 再送一次，兩種機會可累積。也能用 9 顆星抽一次。{sectors.some(p=>p.id==='next') && '抽到「下次再抽」仍會用掉本次機會。'}</p>
        <ul className="space-y-1">{sectors.map(p=><li key={p.id} className="flex items-center gap-2 text-sm font-bold">
          <span className="rounded-lg w-7 h-7 grid place-items-center" style={{background:p.color}}>{p.icon}</span>
          {p.label}{restaurant(p)&&'挑戰'}{isRetry(p.label)&&'（自動加 9 顆星）'}<span className="ml-auto tabular-nums">{p.weight}%</span>
        </li>)}</ul>
        {meal&&<div className="rounded-2xl border border-amber-200/40 bg-white/10 p-4 space-y-2 text-sm">
          <h4 className="text-amber-200 font-bold">餐廳券挑戰 · {meal.weight}%</h4>
          <p>達標後，轉到挑戰有 {gate.config.odds}% 拿券，每抽實際中券率 {meal.weight*gate.config.odds/100}%。挑戰未中回饋 9 顆星。未達標或冷卻中，中券率為 0%，轉到此格算下次再抽。</p>
          <p>連續學習 {gate.streak} / {gate.config.days} 天 · 近 7 天新題 {gate.recent} / {gate.config.count} 題 · 首答正確率 {gate.accuracy}% / {gate.config.accuracy}%</p>
          <p className="text-amber-200">{gate.until>Date.now()?'冷卻至 '+dateLabel(gate.until):gate.eligible?'已開放挑戰':'累積學習進度中'} · 每人每 {gate.config.cooldown} 天最多一張，含成就獎勵，使用須家長確認。</p>
          <details><summary className="cursor-pointer font-bold">傳說成就 · 每個帳號限領一次</summary>
            <p>連續學習 {gate.streak}/30 天 · 不同題目 {gate.total}/1000 · 首答正確率 {gate.overall}%/90% · 不同私中模考 {gate.mocks}/10 份 · 錯題訂正 {gate.repair}%/95%</p>
          </details>
          <button disabled={!wheel.ready||waiting||busy||!gate.legend} onClick={()=>start('legend')} className="rounded-xl bg-amber-200 text-indigo-950 font-bold p-2 disabled:opacity-60">{gate.claimed?'成就券已領取':gate.legend?'領取傳說餐廳券':'傳說餐廳券尚未解鎖'}</button>
        </div>}
        {waiting&&<p role="status">正在確認雲端紀錄，請勿關閉頁面。</p>}
        {extraSpins(state)>0&&<button disabled={!wheel.ready || waiting || busy} onClick={()=>start('guardian')} className="w-full rounded-2xl bg-orange-200 p-3 text-indigo-950 font-bold">守護神加抽 · 剩 {extraSpins(state)} 次</button>}
        <button type="button" disabled={!wheel.ready || waiting || busy || !available.count} onClick={()=>start('level')}
          className="w-full bg-yellow-300 text-indigo-950 disabled:bg-indigo-800 disabled:text-indigo-100 rounded-2xl p-3 font-black hover:brightness-105">
          {busy?'轉盤旋轉中…':available.count?'升級 · 開始抽獎 · 剩 '+available.count+' 次':'升級還需 '+(info.nextLevelXp-state.xp)+' XP'}
        </button>
        <button type="button" disabled={!wheel.ready || waiting || busy || !xpLeft} onClick={()=>start('xp')}
          className="w-full bg-emerald-300 text-indigo-950 disabled:bg-indigo-800 disabled:text-indigo-100 rounded-2xl p-3 font-bold">
          {xpLeft ? 'XP 抽獎 · 剩 '+xpLeft+' 次' : '再累積 '+(XP_STEP-state.xp%XP_STEP).toLocaleString('zh-TW')+' XP 可再抽一次'}
        </button>
        <button type="button" disabled={!wheel.ready || waiting || busy || stars<STAR_SPIN_COST} onClick={()=>start('stars')}
          className="w-full bg-sky-200 text-indigo-950 disabled:bg-indigo-800 disabled:text-indigo-100 rounded-2xl p-3 font-bold">
          用 {STAR_SPIN_COST} 顆星抽獎 · 可用 {stars} 顆
        </button>
        {!wheel.ready && <p role="status">轉盤設定尚未同步，請確認連線後重新整理。暫停抽獎，不會扣星。</p>}
        {error && <p role="alert">無法儲存或尚未確認。請先重新整理，確認同步與抽獎紀錄後再操作。</p>}
        <div role="status" className="text-center text-yellow-200 font-bold">
          {!busy && latest && (latest.challenge==='locked'?'餐廳券尚未開放 · 下次再抽':latest.challenge==='retry'?'挑戰未中 · 已入帳 9 顆星':latest.source==='legend'?'傳說成就 · 餐廳券已入帳':latest.prize==='next'?'🌙 下次再抽，繼續加油！':'最近抽到 '+findPrize(latest).icon+' '+findPrize(latest).label+(latest.bonusStars?' · 已入帳 '+latest.bonusStars+' 顆星':''))}
        </div>
      </div>
    </div>
    <fieldset disabled={waiting} className="bg-white rounded-2xl p-4 text-slate-900">
      <h4 className="font-black">我的抽獎紀錄 · {pending} 份待使用</h4>
      <p className="text-sm text-slate-600">累計抽獎 {shown.filter(d=>d.source!=='legend').length} 次 · 餐廳券 {shown.filter(isMeal).length} 張（含成就）</p>
      {!shown.length && <p className="text-sm text-slate-600 mt-2">抽獎結果會保存在這台裝置的目前帳號。</p>}
      <span role="status">{message}</span>
      {groupDraws(shown).map(([d,...rest],i)=><div key={shown.length-i} className="flex items-center justify-between gap-2 flex-wrap border-t border-slate-200 pt-3 mt-3">
        <div><strong>{findPrize(d).icon} {findPrize(d).label}</strong> <b className="text-indigo-700">× {rest.length+1}</b>
          <p className="text-xs text-slate-500">{d.source==='legend'?'傳說成就':d.source==='guardian'?'守護神加抽':d.source==='stars' ? '使用 '+d.starCost+' 顆星' : d.source==='xp' ? d.milestone+' XP 獎勵' : '升級 Lv.'+d.level} · {dateLabel(d.date)}</p>{rest.length>0&&<details className="text-xs mt-1"><summary>其他 {rest.length} 筆紀錄</summary>{rest.map((a,n)=><p key={n}>{dateLabel(a.date)} · {a.source==='stars'?'星星':a.source==='xp'?'XP':a.source==='guardian'?'守護神':'升級'}{a.usedAt?' · 已使用 '+dateLabel(a.usedAt):''}</p>)}</details>}</div>
        {d.prize==='next'?<span className="text-sm">未中獎</span>:d.bonusStars?<span className="text-emerald-700 font-bold">已入帳 +{d.bonusStars} ★</span>:d.usedAt?
          <span className="text-sm text-slate-600">已使用 · {dateLabel(d.usedAt)}</span>:
          isRetry(d.result?.label)?<button disabled={waiting} onClick={async()=>setError(!await redeem(d))}>領取 9 顆星</button>:
          !d.requestedAt?<button className="bg-indigo-100 rounded-xl p-2 font-bold text-indigo-900" onClick={()=>{
            setError(!saveStudyTools({draws:state.draws?.map(a=>a===d?{...d,requestedAt:Date.now()}:a)}));
          }}>申請兌換 1 份</button>:
          <div className="flex gap-2 flex-wrap items-center text-sm">
            <b className="text-amber-800">待家長確認</b>
            <button onClick={()=>setError(!saveStudyTools({draws:state.draws?.map(a=>a===d?{...d,requestedAt:undefined}:a)}))}>撤回 1 份</button>
            <input className="border rounded p-2 w-28" placeholder="家長密碼" type="password" value={pin} onChange={e=>enter(e.target.value)}/>
            <button className="rounded-xl bg-indigo-700 text-white p-2" disabled={waiting||!pin} onClick={async()=>{
              enter('');
              if(!await verifyTeacherPin(pin,effectiveTeacherPinHash))return say('家長密碼錯誤。');
              say(await redeem(d)?'已確認使用 1 份。':'未核銷，請重整。');
            }}>確認使用 1 份</button>
          </div>}
      </div>)}
    </fieldset>
  </section>;
}
