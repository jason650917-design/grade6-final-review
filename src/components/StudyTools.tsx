import {useState} from 'react';
import {useStudy} from '../context/StudyContext';
import type {Question,PlanItem,QuizLaunchConfig} from '../types/study';
import {verifyTeacherPin} from '../utils/githubSync';
import {cloud,privateUrl} from '../utils/cloud';

const field='rounded-lg border border-slate-300 p-2 min-w-0 bg-white text-slate-900';
const action='rounded-xl bg-indigo-700 text-white font-bold text-sm py-2 px-4 disabled:opacity-50';
export function AnswerFix({q}:{q:Question}){
  const {state,effectiveTeacherPinHash,saveStudyTools}=useStudy();
  const fix=state.fixes?.[q.id];
  const [pin,password]=useState('');
  const [msg,say]=useState('');
  const [value,set]=useState(fix?.answer??q.answer);
  const [list,choose]=useState(fix?.answers??q.answers??[]);
  const [note,explain]=useState(fix?.explanation??'');
  async function save(restore:boolean){
    const text=q.type==='multi'?list.join('、'):value.trim();
    if(!restore&&(!text||!note.trim()))return say('請填寫正確答案與更正理由。');
    password('');
    try{
      if(!await verifyTeacherPin(pin,effectiveTeacherPinHash))return say('管理密碼錯誤。');
      const fixes={...state.fixes};
      if(restore)delete fixes[q.id];
      else fixes[q.id]={answer:text,answers:q.type==='multi'?list:undefined,explanation:note.trim()};
      if(!saveStudyTools({fixes}))return say('未能儲存，請重新整理後再試。');
      say((restore?'已還原':'已更正為「'+text+'」')+'，下次練習生效。原成績保留。');
    }catch{say('驗證或儲存失敗。')}
  }
  return <details className="text-sm rounded-xl bg-indigo-50 text-slate-900 p-3 mt-3">
    <summary className="cursor-pointer font-bold text-indigo-800">答案有誤？家長更正{fix?' · 已修訂':''}</summary>
    <div className="grid gap-2 pt-3">
      <span>題號 {q.id} · 僅變更目前帳號，下次練習生效。</span>
      {q.type==='multi'?q.options?.map(o=><label key={o}><input type="checkbox" checked={list.includes(o)} onChange={e=>choose(e.target.checked?[...list,o]:list.filter(a=>a!==o))}/> {o}</label>):
      q.type==='single'||q.type==='boolean'?<select className={field} aria-label="正確選項" value={value} onChange={e=>set(e.target.value)}>{(q.type==='boolean'?['O','X']:q.options??[]).map(o=><option key={o}>{o}</option>)}</select>:
      <textarea className={field} aria-label="新答案" value={value} onChange={e=>set(e.target.value)}/>}
      {q.type==='fill'&&<p>新的填答會取代原答案及其他可接受寫法。</p>}
      <textarea className={field} placeholder="更正理由與新詳解" value={note} onChange={e=>explain(e.target.value)}/>
      <input className={field} type="password" placeholder="管理密碼" autoComplete="off" value={pin} onChange={e=>password(e.target.value)}/>
      <button type="button" disabled={!pin} className={action} onClick={()=>save(false)}>儲存更正</button>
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
export function StudyDesk({launch}:{launch:(q:QuizLaunchConfig)=>void}){
  const {state,activeQuestions,activeProfileId,subjectsWithOverrides,saveStudyTools}=useStudy();
  const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Taipei'});
  const [day,date]=useState(today),[title,name]=useState(''),[count,num]=useState(10);
  const [subject,pick]=useState<PlanItem['subject']>('all');
  const [error,fail]=useState(false);
  const plan=state.plan??[];
  const save=(next:PlanItem[])=>{const ok=saveStudyTools({plan:next});fail(!ok);return ok};
  const start=(row:PlanItem)=>{
    const pool=activeQuestions.filter(q=>row.subject==='all'||q.subjectId===row.subject);
    const priority=(q:Question)=>state.mistakes[q.id]&&!state.mistakes[q.id].mastered?0:state.questionStats[q.id]?2:1;
    const ids=pool.sort((a,b)=>priority(a)-priority(b)||(state.questionStats[a.id]?.lastAttemptAt??0)-(state.questionStats[b.id]?.lastAttemptAt??0)).slice(0,row.count).map(q=>q.id);
    if(ids.length)launch({mode:'practice',subjectId:row.subject,customQuestionIds:ids,preserveOrder:true,autoStart:true});
    else window.alert('這個科目沒有可用題目。');
  };
  const due=plan.filter(t=>!t.done&&t.day<=today).length;
  return <section className="rounded-3xl bg-indigo-950 text-white p-5 space-y-4">
    <div className="flex flex-wrap items-center gap-3 justify-between">
      <h2 className="text-xl font-bold">拾錯本與讀書計畫</h2>
      <a className="bg-amber-200 text-indigo-950 rounded-xl px-4 py-2 font-bold" href={(cloud?'':privateUrl)+'/notebook?student='+activeProfileId}>{cloud?'拍照拾錯 · 到期 '+bookCount(activeProfileId,today)+' 題':'開啟私人拾錯本 ↗'}</a>
    </div>
    <p className="text-sm text-indigo-100">今日及逾期待完成 {due} 項。練習先排未精熟錯題，再補未練過的題目。拍照題在私人拾錯本複習。</p>
    <PlannerPanel/>
    <h3 className="font-bold">我的練習清單</h3>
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
function PlannerPanel(){
  const [show,toggle]=useState(false);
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
