import {isMeal} from '../utils/legend';
import {pending,dueIds,progress} from '../utils/learning';
import {STORAGE_KEY} from '../context/StudyContext';
import type {StudyState} from '../types/study';
import {useState} from 'react';
import {useStudy} from '../context/StudyContext';
import type {Question,PlanItem,QuizLaunchConfig} from '../types/study';
import {verifyTeacherPin} from '../utils/githubSync';
import {cloud,privateUrl} from '../utils/cloud';

const field='rounded-lg border border-slate-300 p-2 min-w-0 bg-white text-slate-900';
const action='rounded-xl bg-indigo-700 text-white font-bold text-sm py-2 px-4 disabled:opacity-50';
export function AnswerFix({q}:{q:Question}){
  const {state,effectiveTeacherPinHash,rules}=useStudy();
  const fix=rules.items?.[q.id]?rules.items[q.id].fix:state.fixes?.[q.id];
  const [pin,password]=useState('');
  const [msg,say]=useState('');
  const [value,set]=useState(fix?.answer??q.answer);
  const [list,choose]=useState(fix?.answers??q.answers??[]);
  const [note,explain]=useState(fix?.explanation??'');
  async function save(restore:boolean,approve=false){
    const text=q.type==='multi'?list.join('、'):value.trim();
    if(!approve&&!restore&&(!text||!note.trim()))return say('請填寫正確答案與更正理由。');
    password('');
    try{
      if(!await verifyTeacherPin(pin,effectiveTeacherPinHash))return say('管理密碼錯誤。');
      const next=approve?fix??null:restore?null:{answer:text,answers:q.type==='multi'?list:undefined,explanation:note.trim()};
      if(!await rules.save(q.id,{fix:next,at:Date.now()}))return say('未儲存，請確認連線並重新整理。');
      if(approve)return say('已確認答案。');
      say((restore?'已還原':'已更正為「'+text+'」')+'，下次練習生效。原成績保留。');
    }catch{say('驗證或儲存失敗。')}
  }
  return <details className="text-sm rounded-xl bg-indigo-50 text-slate-900 p-3 mt-3">
    <summary className="cursor-pointer font-bold text-indigo-800">答案有誤？家長更正{fix?' · 已修訂':''}</summary>
    <div className="grid gap-2 pt-3">
      <span>題號 {q.id} · {cloud?'家庭雲端共用':'此瀏覽器兩個帳號共用'}，下次練習生效。</span>
      {q.type==='multi'?q.options?.map(o=><label key={o}><input type="checkbox" checked={list.includes(o)} onChange={e=>choose(e.target.checked?[...list,o]:list.filter(a=>a!==o))}/> {o}</label>):
      q.type==='single'||q.type==='boolean'?<select className={field} aria-label="正確選項" value={value} onChange={e=>set(e.target.value)}>{(q.type==='boolean'?['O','X']:q.options??[]).map(o=><option key={o}>{o}</option>)}</select>:
      <textarea className={field} aria-label="新答案" value={value} onChange={e=>set(e.target.value)}/>}
      {q.type==='fill'&&<p>新的填答會取代原答案及其他可接受寫法。</p>}
      <textarea className={field} placeholder="更正理由與新詳解" value={note} onChange={e=>explain(e.target.value)}/>
      <input className={field} type="password" placeholder="管理密碼" autoComplete="off" value={pin} onChange={e=>password(e.target.value)}/>
      <button type="button" disabled={!pin} className={action} onClick={()=>save(false)}>儲存更正</button>
      {pending(state,q.id,rules.items??{})&&<button type="button" disabled={!pin} onClick={()=>save(false,true)}>確認現有答案並結案</button>}
      {fix&&<button type="button" disabled={!pin} onClick={()=>save(true)}>還原題庫答案</button>}
      <span role="status">{msg}</span>
    </div>
  </details>
}

function bookCount(id:string,today:string){
  if(!cloud)return 0;
  try{
    const data=JSON.parse(localStorage.getItem('anbo_anzhu_mistake_notebook_v1')||'{}');
    return data.mistakes?.filter((m:{studentId:string;masteryLevel:number;nextReviewDate:string})=>m.studentId==='stu_'+id&&m.masteryLevel<4&&m.nextReviewDate<=today).length??0;
  }catch{return 0}
}
export function StudyDesk({launch,standalone=false}:{standalone?:boolean;launch:(q:QuizLaunchConfig)=>void}){
  const {state,activeQuestions,activeProfileId,subjectsWithOverrides,saveStudyTools}=useStudy();
  const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Taipei'});
  const [day,date]=useState(today),[title,name]=useState(''),[count,num]=useState(10);
  const [subject,pick]=useState<PlanItem['subject']>('all');
  const [error,fail]=useState(false);
  const plan=state.plan??[];
  const save=(next:PlanItem[])=>{const ok=saveStudyTools({plan:next});fail(!ok);return ok};
  const start=(row:PlanItem)=>{
    const pool=activeQuestions.filter(q=>!q.scan&&(row.subject==='all'||q.subjectId===row.subject));
    const ready=new Set(dueIds(state,pool,Date.now()));
    const priority=(q:Question)=>ready.has(q.id)?-1:state.mistakes[q.id]&&!state.mistakes[q.id].mastered?0:state.questionStats[q.id]?2:1;
    const ids=pool.sort((a,b)=>priority(a)-priority(b)||(state.questionStats[a.id]?.lastAttemptAt??0)-(state.questionStats[b.id]?.lastAttemptAt??0)).slice(0,row.count).map(q=>q.id);
    if(ids.length<row.count)return alert('可用題數不足，請調整練習清單。');
    if(ids.length)launch({planId:row.id,mode:'practice',subjectId:row.subject,customQuestionIds:ids,preserveOrder:true,autoStart:true});
    else window.alert('這個科目沒有可用題目。');
  };
  const due=plan.filter(t=>!t.done&&t.day<=today).length;
  return <section className="rounded-3xl bg-indigo-950 text-white p-5 space-y-4">
    <div className="flex flex-wrap items-center gap-3 justify-between">
      <h2 className="text-xl font-bold">{standalone?'學習計畫':'拾錯本與讀書計畫'}</h2>
      <a className="bg-amber-200 text-indigo-950 rounded-xl px-4 py-2 font-bold" href={(cloud?'':privateUrl)+'/notebook?student='+activeProfileId}>{cloud?'拍照拾錯 · 到期 '+bookCount(activeProfileId,today)+' 題':'開啟私人拾錯本 ↗'}</a>
    </div>
    <p className="text-sm text-indigo-100">今日及逾期待完成 {due} 項。練習先排未精熟錯題，再補未練過的題目。拍照題在私人拾錯本複習。</p>
    {standalone?<div className="flex flex-wrap gap-2">
      <button className="rounded-xl bg-white text-indigo-950 px-4 py-2 font-bold" onClick={()=>document.getElementById('daily-tasks')?.scrollIntoView({block:'start'})}>我的練習清單 · 待完成 {due} 項 ↓</button>
      {plan.filter(t=>!t.done&&t.day<=today).sort((a,b)=>a.day.localeCompare(b.day)).slice(0,1).map(t=>
        <button className={action+' break-words max-w-full'} key={t.id} onClick={()=>start(t)}>開始練習 · {t.title}（{t.count} 題）</button>)}
    </div>:<FollowUp launch={launch}/>}
    <PlannerPanel expanded={standalone}/>
    <p className="text-sm text-indigo-100">從清單開始練習，答完指定題數並交卷即自動完成。手動勾選仍可使用。</p>
    <h3 id="daily-tasks" className="scroll-mt-28 font-bold">我的練習清單</h3>
    <form className="flex flex-wrap gap-2 text-sm" onSubmit={e=>{e.preventDefault();if(save([...plan,{id:crypto.randomUUID(),title:title.trim()||'每日複習',day,subject,count,done:false}]))name('')}}>
      <input aria-label="讀書日期" className={field} type="date" required value={day} onChange={e=>date(e.target.value)}/>
      <select className={field} aria-label="計畫科目" value={subject} onChange={e=>pick(e.target.value as PlanItem['subject'])}><option value="all">全科</option>{subjectsWithOverrides.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select>
      <select className={field} aria-label="計畫題數" value={count} onChange={e=>num(+e.target.value)}>{[5,10,20,30,50,100].map(n=><option key={n} value={n}>{n} 題</option>)}</select>
      <input className={field+' flex-1 basis-36'} placeholder="計畫名稱，例如數學訂正" maxLength={70} value={title} onChange={e=>name(e.target.value)}/>
      <button className="rounded-xl bg-teal-300 text-slate-950 px-4 py-2 font-bold">加入計畫</button>
    </form>
    {error&&<p role="alert">未儲存，請先重新整理。</p>}
    {plan.slice().sort((a,b)=>Number(a.done)-Number(b.done)||a.day.localeCompare(b.day)).map(t=><div key={t.id} className="flex flex-wrap items-center gap-3 bg-white/10 rounded-xl p-3 text-sm">
      <label className="flex-1 min-w-40 break-words"><input type="checkbox" checked={t.done} onChange={()=>save(plan.map(p=>p.id===t.id?{...p,done:!p.done}:p))}/> <b className={t.done?'line-through':''}>{t.title}</b><br/>{t.day} · {subjectsWithOverrides.find(s=>s.id===t.subject)?.name??'全科'} · {t.count} 題 {t.done?'已完成':t.day<today?'逾期':''}</label>
      <button className={action} onClick={()=>start(t)}>開始練習</button>
      <button onClick={()=>{if(confirm('移除這項計畫？練習紀錄會保留。'))save(plan.filter(p=>p.id!==t.id))}}>移除</button>
    </div>)}
  </section>
}
const planner='https://xuexi-rihe-study-planner.jason650917.chatgpt.site/personal';
export function readTasks(raw:string):PlanItem[]{
  const data=JSON.parse(raw);
  if(data?.format!=='study-planner-personal-v1'||!Array.isArray(data.schedule?.tasks))throw Error('格式不符');
  const subjects:Record<string,PlanItem['subject']>={'國語':'chinese','數學':'math','英語':'english','自然':'science','社會':'social'};
  return data.schedule.tasks.filter((t:{deletedAt?:string})=>!t.deletedAt).map((t:Record<string,unknown>)=>{
    if(t.student!==0||!Number.isSafeInteger(t.id)||typeof t.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(t.date)||typeof t.done!=='boolean'||
      typeof t.subject!=='string'||![t.start,t.end,t.title,t.progress].every(x=>typeof x==='string'))throw Error('格式不符');
    return {id:'schedule-'+t.id,subject:Object.hasOwn(subjects,t.subject)?subjects[t.subject]:'all',day:t.date,done:t.done,count:10,
      title:[t.start&&t.start+'–'+t.end,t.subject,t.title,t.progress].filter(Boolean).join(' · ').slice(0,250)};
  });
}
function PlannerPanel({expanded}:{expanded:boolean}){
  const [show,toggle]=useState(expanded);
  const [msg,say]=useState('');
  const {state,saveStudyTools}=useStudy();
  async function load(file:File){
    try{
      if(file.size>100*1024*1024)throw Error();
      const known=new Set(state.plan?.map(t=>t.id));
      const rows=readTasks(await file.text()).filter(t=>!known.has(t.id)&&known.add(t.id));
      if(!rows.length)return say('沒有新計畫。');
      if(!confirm('將 '+rows.length+' 項讀書計畫加入 '+state.studentName+' 的練習清單？每項預設 10 題，不會覆寫既有紀錄。'))return;
      say(saveStudyTools({plan:[...(state.plan??[]),...rows]})?'已加入 '+rows.length+' 項。':'無法儲存，請重新整理後再試。');
    }catch{say('請選擇學習計劃個人版匯出的 JSON 備份檔，限 100 MB。')}
  }
  return <div className="space-y-3 rounded-xl bg-white/10 p-3">
    <div className="flex items-center justify-between gap-3 flex-wrap">
      <button className="font-bold text-amber-200" aria-expanded={show} onClick={()=>toggle(!show)}>{show?'收合原讀書計畫':'開啟原讀書計畫'} · 考試紀錄與每週確認</button>
      <a href={planner} target="_blank" rel="noreferrer" className="text-sm underline">另開完整頁面 ↗</a>
    </div>
    {show&&<>
      <p className="text-xs text-indigo-100">原計畫沿用原帳號。若畫面空白或無法登入，請另開完整頁面。</p>
      <iframe title="學習計劃個人版" className="block w-full rounded-lg bg-white h-[75vh]" src={planner} referrerPolicy="no-referrer"/>
      <p className="text-sm">要把原計畫加入下方練習清單，請在原計畫「資料備份」匯出後選檔。只複製新排程，不匯入照片或考試成績，完成狀態不會回寫。</p>
      <input aria-label="匯入原讀書計畫" type="file" accept=".json" className="w-full text-sm file:bg-white file:text-indigo-900 file:p-2 file:rounded-lg" onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void load(f)}}/>
      <p role="status">{msg}</p>
    </>}
  </div>
}

export function Report({q,skip}:{q:Question;skip?:()=>void}){
  const {state,rules,saveStudyTools}=useStudy();
  const [reason,write]=useState('');
  if(pending(state,q.id,rules.items??{}))return <p className="text-amber-800 bg-amber-50 p-2">家長待確認 · 暫停出題</p>;
  return <details className="text-sm rounded-xl border border-amber-300 p-3 my-2 text-amber-950 bg-amber-50">
    <summary className="cursor-pointer font-bold">題目有疑問？回報家長</summary>
    <p className="py-2">{skip?'這題移出本次計分，家長確認前暫停出題。':'已記錄的成績保留，家長確認前暫停出題。'}</p>
    <input className={field+' w-full mb-2'} maxLength={200} value={reason} placeholder="例如圖片與答案不符" onChange={e=>write(e.target.value)}/>
    <button type="button" className={action} onClick={()=>{
      if(saveStudyTools({reports:{...state.reports,[q.id]:{at:Date.now(),reason:reason.trim()||'請確認題目及答案'}}}))skip?.();
      else alert('未能儲存回報，請重新整理。');
    }}>{skip?'回報並跳過':'送出回報'}</button>
  </details>
}

function FollowUp({launch}:{launch:(q:QuizLaunchConfig)=>void}){
  const {state,rules,allQuestions,activeQuestions}=useStudy();
  const due=dueIds(state,activeQuestions,Date.now());
  const queue=allQuestions.filter(q=>pending(state,q.id,rules.items??{}));
  return <>
    <div className="bg-white/10 rounded-2xl p-4">
      <b>間隔複習 · 到期 {due.length} 題</b>
      <p className="text-sm text-indigo-100 my-2">答錯後第 1、3、7、14 天複習。到期答對才推進，再錯從頭排。</p>
      {!!due.length&&<button className={action} onClick={()=>launch({mode:'mistake',subjectId:'all',preserveOrder:true,customQuestionIds:due.slice(0,100),autoStart:true})}>複習到期錯題（{Math.min(100,due.length)}）</button>}
    </div>
    <details className="bg-white rounded-2xl text-slate-900 p-4">
      <summary className="font-bold cursor-pointer">本帳號回報 · 待確認 {queue.length} 題</summary>
      {queue.map(q=><article key={q.id} className="border-t mt-3 pt-3 space-y-2">
        <b>{q.prompt}</b><p>{q.options?.join(' ／ ')}</p><p>回報原因 · {state.reports?.[q.id].reason}</p>
        <p>現有答案 · {q.answers?.join('、')||q.answer}</p><AnswerFix q={q}/>
      </article>)}
    </details>
    <Overview key={state.studentName}/>
  </>
}

function Overview(){
  const {state,activeProfileId,profiles,allQuestions,rules,subjectsWithOverrides,effectiveTeacherPinHash}=useStudy();
  const [pin,enter]=useState(''),[other,set]=useState<StudyState|null>(),[msg,say]=useState('');
  async function read(){
    enter('');say('讀取中…');
    try{
      if(!await verifyTeacherPin(pin,effectiveTeacherPinHash))return say('管理密碼錯誤。');
      const id=profiles.find(p=>p.id!==activeProfileId)!.id;
      if(cloud){
        const r=await fetch('/api/progress/'+id,{headers:{'x-study':'1'},cache:'no-store',redirect:'error'});
        if(!r.ok)throw Error();
        set((await r.json()).state);
      }else set(JSON.parse(localStorage.getItem(STORAGE_KEY+'_'+id)||'null'));
      say('');
    }catch{say('無法讀取，請確認連線。')}
  }
  return <section className="rounded-2xl bg-slate-50 p-4 text-slate-900">
    <h3 className="font-black mb-2">家長學習儀表板</h3>
    {other===undefined?<div className="flex flex-wrap gap-2">
      <input className={field} type="password" aria-label="家長儀表板密碼" placeholder="家長密碼" value={pin} onChange={e=>enter(e.target.value)}/>
      <button className={action} disabled={!pin} onClick={read}>查看兩人進度</button><span role="status">{msg}</span>
    </div>:<>
      <button className="text-indigo-700 mb-2" onClick={()=>set(undefined)}>關閉並上鎖</button>
      <div className="grid sm:grid-cols-2 gap-3">{profiles.map(p=>{
        const s=p.id===activeProfileId?state:other;
        if(!s)return <p key={p.id}>{p.name} · 尚無資料</p>;
        const plan=s.plan??[],subjects=progress(s,allQuestions);
        return <div className="rounded-xl bg-white border p-3 text-sm space-y-2" key={p.id}>
          <b className="text-lg">{s.studentName}</b>
          <p>累計 {s.totalAnswered} 題 · 正確率 {s.totalAnswered?Math.round(s.totalCorrect/s.totalAnswered*100)+'%':'—'}</p>
          <p>計畫完成 {plan.filter(t=>t.done).length} / {plan.length} {plan.length?'（'+Math.round(plan.filter(t=>t.done).length/plan.length*100)+'%）':''}</p>
          <p>抽獎 {s.draws?.filter(d=>d.source!=='legend').length??0} 次 · 餐廳券 {s.draws?.filter(isMeal).length??0} 張（含成就）</p>
          <details><summary>獲獎明細</summary>{s.draws?.filter(d=>d.prize!=='next').slice().reverse().map((d,i)=><p key={d.receipt??i}>{new Date(d.date).toLocaleString('zh-TW')} · {d.result?.label??(isMeal(d)?'餐廳券':d.prize)} · {d.bonusStars?'已入帳':d.usedAt?'已核銷':d.requestedAt?'待確認':'未使用'}</p>)}</details>
          <p>疑題 {Object.keys(s.reports??{}).filter(id=>pending(s,id,rules.items??{})).length} · 待兌換 {(s.draws?.filter(d=>d.requestedAt&&!d.usedAt).length??0)+(s.redemptions?.filter(d=>d.status==='pending').length??0)}</p>
          {subjects.map(([id,g],i)=><div key={id}>
            {i===0?'優先複習 · ':''}{subjectsWithOverrides.find(a=>a.id===id)?.name??id} {g.correct}/{g.total}（{Math.round(g.correct/g.total*100)}%）
            <progress className="w-full accent-indigo-600" max={g.total} value={g.correct}/>
          </div>)}
        </div>
      })}</div>
      <p className="text-xs mt-2">依有作答紀錄的科目排序。切換至該帳號處理回報及獎品，重新開啟可更新資料。</p>
    </>}
  </section>
}
