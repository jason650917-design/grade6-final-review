import {badges,earned as hasMedal,keys,names} from "../utils/party";
import { useEffect, useState } from 'react';
import { CheckCircle2, Trophy } from 'lucide-react';
import { useStudy } from '../context/StudyContext';
import { getLevelInfo, getTodayDateString } from '../utils/gamification';
import { levelStars, progress, tasks } from '../utils/missions';

export function MissionBoard({start}:{start?:(mode:'practice'|'mock'|'mistake')=>void}) {
  const {state,activeMistakeCount}=useStudy();
  const [day,setDay]=useState(()=>getTodayDateString());
  useEffect(()=>{
    const sync=()=>setDay(getTodayDateString());
    const tick=window.setInterval(sync,30000);
    window.addEventListener('focus',sync);
    return ()=>{window.clearInterval(tick);window.removeEventListener('focus',sync)};
  },[]);
  const p=progress(state,day);
  const list=tasks(state,p);
  const lv=getLevelInfo(state.xp);
  const earned=Object.values(p.paid).reduce((sum,v)=>sum+v,0);
  const history=state.bonusHistory??[];
  return <section className="rounded-3xl border border-indigo-200 bg-white p-4 sm:p-6 space-y-4">
    <div className="flex flex-wrap gap-2 items-center justify-between">
      <h3 className="text-lg font-black flex items-center gap-2"><Trophy className="text-indigo-600" size={21}/>每日任務</h3>
      <strong className="text-sm rounded-full bg-amber-100 text-amber-900 px-3 py-1">今日任務已得 ★ {earned}</strong>
    </div>
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
      {list.map(t=>{
        const done=!!p.paid[t.id];
        const mode=t.id==='mock'?'mock':t.id==='repair'?'mistake':'practice';
        const disabled=t.id==='repair'&&!activeMistakeCount;
        return <div key={t.id} className={'flex flex-col gap-2 p-3 rounded-2xl '+(done?'bg-emerald-50':'bg-indigo-50')}>
          <div className="flex flex-wrap gap-1 items-center justify-between text-xs">
            <b className="text-amber-900">★ +{t.stars}</b>
            {done&&<b className="text-emerald-800 inline-flex gap-1"><CheckCircle2 size={14}/>已入帳</b>}
          </div>
          <b className="text-sm grow">{t.title}</b>
          <span className="text-xs text-indigo-800">{hasMedal(state,t.id)?"已獲得":"首次完成可得"}「{badges[t.id]}」徽章 · {names.spirit[keys.indexOf(t.id)]}精靈</span>
          <div className="h-2 bg-white rounded-full overflow-hidden">
            <div style={{width:Math.min(100,100*t.value/t.target)+'%'}} className={'h-full '+(done?'bg-emerald-500':'bg-indigo-500')}/>
          </div>
          <p className="text-xs font-bold text-slate-600">{t.id==='mock'?'今日最高 '+t.value+' 分':t.value+' / '+t.target+' 題'}</p>
          {start&&!done&&<button type="button" className="rounded-lg p-2 text-xs font-bold text-white bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-600" disabled={disabled} onClick={()=>start(mode)}>
            {disabled?'目前沒有錯題':mode==='mock'?'開始模考':mode==='mistake'?'訂正錯題':'開始練習'}
          </button>}
        </div>;
      })}
    </div>
    <p className="text-xs leading-relaxed text-slate-600">每日每項限領一次，自動入帳。每項任務同題只算一次，略過空白作答與自評題。模考至少 10 道自動判分題，以這些題目的正確率計分，空白算錯。個人題數目標每 5 題加 1 星，不滿 5 題進位，最多 6 星。</p>
    <div className="flex flex-wrap gap-1 justify-between p-3 rounded-xl text-sm bg-indigo-950 text-white">
      <b>再得 {lv.nextLevelXp-lv.currentXp} XP 升到 Lv.{lv.level+1}</b>
      <b className="text-amber-200">★ +{levelStars(lv.level+1)}　另送 1 次抽獎</b>
    </div>
    <details>
      <summary className="font-bold cursor-pointer text-sm text-indigo-800">升級規則與獎勵紀錄</summary>
      <p className="text-sm my-2">從新版起，每升一級，按該級所需的 XP 每 200 點送 1 星，不足 200 點進位。跨級時逐級相加。每累積 2,000 XP 的額外抽獎照常保留。</p>
      {!history.length&&<p className="text-sm text-slate-600">完成任務或升級後，這裡會顯示最近 100 筆獎勵。</p>}
      <div className="max-h-56 overflow-y-auto">{history.map((entry,i)=><p key={i} className="text-sm border-t border-slate-100 py-2">{entry.day}　{entry.label}　<b>★ +{entry.stars}</b></p>)}</div>
    </details>
  </section>;
}
