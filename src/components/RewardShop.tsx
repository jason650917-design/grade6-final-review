import { useEffect, useState } from 'react';
import {verifyTeacherPin} from '../utils/githubSync';
import { useStudy } from '../context/StudyContext';
import { getLevelInfo } from '../utils/gamification';
import { balance, gifts, avatar, shopItems } from '../utils/rewards';

export function Timer({show}: {show:boolean}) {
  const [end,setEnd] = useState(0);
  const [left,setLeft] = useState(600);
  useEffect(()=>{
    if (!end) return;
    const tick = window.setInterval(()=>{
      const t = Math.max(0,Math.ceil((end-Date.now())/1000));
      setLeft(t);
      if (!t) setEnd(0);
    },500);
    return ()=>window.clearInterval(tick);
  },[end]);
  if (!show && !end && left) return null;
  return <div className="mb-3 rounded-xl bg-indigo-50 px-4 py-2 text-sm text-indigo-900">⏳ 10 分鐘專注計時　<button type="button" className="font-bold text-indigo-800" onClick={()=>{
    setLeft(600);
    setEnd(end?0:Date.now()+600000);
  }}>{end ? Math.floor(left/60)+':'+String(left%60).padStart(2,'0')+' · 重設' : left?'開始計時':'完成！再一次'}</button></div>;
}

export function RewardShop() {
  const {state,reward,effectiveTeacherPinHash} = useStudy();
  const [approval,enter]=useState('');
  const log = state.redemptions ?? [];
  const level = getLevelInfo(state.xp).level;
  const available = balance(state);
  return <section className="p-5 rounded-3xl bg-amber-50 border border-amber-200 space-y-4">
    <div className="flex flex-wrap justify-between gap-2 items-center">
      <h3 className="text-lg font-black text-amber-950">{avatar(state) || '🌱'} 星星商店</h3>
      <strong className="text-sm text-amber-900">可用 ★ {available}　已用或保留 ★ {state.stars-available}</strong>
    </div>
    <p className="text-sm text-amber-950">完成測驗滿 50、75、90 分，分別拿到 1、2、3 顆星。滿 5 題的模考全對或錯題練習答對至少 3 題，另加 1 星。兌換不扣 XP，家庭券由家長陪同確認，不能折現。</p>
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
      {shopItems(state).map(g=>{
        const owned = g.kind==='avatar' && log.some(r=>r.id===g.id);
        const pending = log.some(r=>r.id===g.id && r.status==='pending');
        const disabled = level<g.level ? '需 Lv.'+g.level : pending ? '已保留' : state.avatarId===g.id ? '使用中' :
          !owned && available<g.cost ? '還差 '+(g.cost-available)+' 星' : '';
        return <div key={g.id} className="rounded-2xl bg-white p-3 text-center flex flex-col gap-2 text-sm">
          <span className="text-3xl">{g.icon}</span><strong className="grow">{g.name}</strong>
          <span className="text-xs text-slate-600">Lv.{g.level} · {owned?'已擁有':g.cost?'★ '+g.cost:'免費'}</span>
          {g.kind==='tool' && !disabled ? <span className="font-bold text-indigo-800">已解鎖，在本頁上方</span> :
            <button type="button" disabled={!!disabled} className="rounded-xl p-2 font-bold bg-indigo-700 text-white disabled:bg-slate-100 disabled:text-slate-600"
              onClick={()=>{
                if (owned || window.confirm('用 '+g.cost+' 顆星'+(g.kind==='ticket'?'保留':'兌換')+'「'+g.name+'」？'))
                  reward({type:'select',id:g.id});
              }}>{disabled || (owned?'換上頭像':g.kind==='ticket'?'申請家庭券':'兌換頭像')}</button>}
        </div>;
      })}
    </div>
    {avatar(state) && <button className="text-sm underline" onClick={()=>reward({type:'select',id:'default'})}>恢復原本頭像</button>}
    {!!state.starGifts?.length && <details>
      <summary className="font-bold text-sm cursor-pointer">家長贈星紀錄（{state.starGifts.length}）</summary>
      {state.starGifts.slice().reverse().map((g,i)=><p key={i} className="py-2 text-sm">{new Date(g.date).toLocaleString('zh-TW')}　+{g.amount} ★　{g.note}</p>)}
    </details>}
    {log.length>0 && <details open={log.some(r=>r.status==='pending')}>
      <summary className="font-bold text-sm cursor-pointer">兌換紀錄（{log.length}）</summary>
      {log.map((r,index)=><div key={index} className="flex flex-wrap gap-3 items-center text-sm py-2 border-b border-amber-200">
        <span>{new Date(r.date).toLocaleDateString('zh-TW')}　{r.name ?? gifts.find(g=>g.id===r.id)?.name}　★ {r.cost}</span>
        {r.status==='pending' ? <>
          <input className="rounded border w-32 p-2" type="password" placeholder="家庭券家長密碼" value={approval} onChange={e=>enter(e.target.value)}/>
          <button disabled={!approval} className="text-indigo-800 underline" onClick={async()=>{enter('');if(await verifyTeacherPin(approval,effectiveTeacherPinHash))reward({type:'used',index});else alert('家長密碼錯誤。')}}>家長確認已使用</button>
          <button className="underline" onClick={()=>reward({type:'cancelled',index})}>取消並退星</button></> :
          r.status==='cancelled'?'已退星':'已兌換'}
      </div>).reverse()}
    </details>}
  </section>;
}
