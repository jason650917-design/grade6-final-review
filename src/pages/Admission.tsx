import {useState} from 'react';
import {useStudy} from '../context/StudyContext';
import {EXAM_PAPERS, SUBJECT_MAP} from '../data';
import {prep} from '../data/admission';
import type {QuizLaunchConfig,SubjectId} from '../types/study';
import {Sheet} from '../components/Sheet';

const privateUrl='https://study-vault-g6-2712.jason650917.chatgpt.site/';
const base='rounded-xl px-4 py-2 font-bold disabled:opacity-40 ';
function Supplement({item}:{item:typeof prep.extras[number]}){
  const [open,setOpen]=useState(false);
  return <details onToggle={e=>setOpen(e.currentTarget.open)} className="rounded-xl border border-stone-200 p-3 bg-white">
    <summary className="cursor-pointer font-bold">{item.title} <span className="text-sm text-amber-800">{item.reason}</span></summary>
    {open&&<><Sheet scan={item.scan}/><details><summary className="cursor-pointer text-blue-800">展開參考資料與核對說明</summary>
      <p className="whitespace-pre-line leading-7 mt-3 break-words">{item.detail}</p></details></>}
  </details>;
}
export function Admission({onStartQuiz}:{onStartQuiz:(c:QuizLaunchConfig)=>void}){
  const {activeQuestions,state}=useStudy();
  const papers=[...prep.papers,...EXAM_PAPERS.filter(p=>p.category==="升私中考題")];
  const [subject,setSubject]=useState<SubjectId>(prep.papers.length?'chinese':'math');
  const [minutes,setMinutes]=useState(50);
  const list=papers.filter(p=>p.subjectId===subject);
  const pool=activeQuestions.filter(q=>list.some(p=>p.id===q.paperId));
  const errors=pool.filter(q=>state.mistakes[q.id]&&!state.mistakes[q.id].mastered);
  const extras=prep.extras.filter(x=>x.subjectId===subject);
  return <div className="space-y-5 text-slate-900">
    <header className="bg-slate-900 text-white rounded-3xl p-6 space-y-3">
      <p className="text-teal-200 text-sm tracking-widest">{papers.length} 份練習卷 · 含南一版 3 份</p>
      <h1 className="font-bold text-3xl">升私中衝刺</h1>
      <p className="text-sm leading-6">依原卷順序練習，限時模考按可計分題數等權換算百分制。爭議題與紙筆題另列，不計分。</p>
      {!prep.papers.length&&<a className="inline-block underline text-teal-200" href={privateUrl}>家長登入私人站，開啟三科完整題庫 →</a>}
    </header>
    <div className="flex gap-2 flex-wrap">{(['chinese','english','math'] as const).map(s=>
      <button key={s} className={base+(subject===s?'bg-blue-700 text-white':'bg-white border border-slate-200')} aria-pressed={subject===s} onClick={()=>setSubject(s)}>{SUBJECT_MAP[s].name} · {papers.filter(p=>p.subjectId===s).length} 份</button>)}</div>
    {!list.length?<a className="text-blue-800 underline" href={privateUrl}>前往私人站查看這一科</a>:<>
    <div className="flex flex-wrap gap-3 items-center justify-between">
      <label className="font-bold">{pool.length} 題可練習　模考時間 <select className="p-2 bg-white rounded-lg" value={minutes} onChange={e=>setMinutes(+e.target.value)}>
        {[20,30,40,50,60].map(n=><option key={n} value={n}>{n} 分鐘</option>)}</select></label>
      <button className={base+'bg-teal-700 text-white'} disabled={!errors.length} onClick={()=>onStartQuiz({mode:'mistake',subjectId:subject,customQuestionIds:errors.map(q=>q.id),paperTitle:'升私中錯題訂正',preserveOrder:true,autoStart:true})}>私中錯題訂正 · {errors.length}</button>
    </div>
    <div className="grid gap-3 md:grid-cols-2">{list.map(p=>{
      const ids=pool.filter(q=>q.paperId===p.id).map(q=>q.id);
      const done=ids.filter(id=>state.questionStats[id]?.correctCount>0).length;
      const start=(mode:'practice'|'mock')=>onStartQuiz({mode,subjectId:subject,paperId:p.id,paperTitle:p.title,customQuestionIds:ids,preserveOrder:true,autoStart:true,isFullPaperRun:ids.length===p.questionCount,minutes});
      return <article key={p.id} className="bg-white border border-stone-200 p-5 rounded-2xl space-y-3">
        <h2 className="font-bold text-lg">{p.title}</h2>
        <p className="text-sm text-slate-600">已答對 {done} / {ids.length} 題</p>
        <progress className="block w-full h-1.5 accent-teal-600" value={done} max={ids.length||1}/>
        <div className="flex gap-2"><button disabled={!ids.length} className={base+'bg-blue-700 text-white'} onClick={()=>start('practice')}>逐題練習</button>
        <button disabled={!ids.length} className={base+'bg-blue-50 text-blue-800'} onClick={()=>start('mock')}>限時模考</button></div>
      </article>;
    })}</div>
    {extras.length>0&&<section className="space-y-2"><h2 className="text-xl font-bold">紙筆練習與待核對</h2><p className="text-sm">僅供對照，不影響錯題、星星或 XP。疑義題請先和家長討論。</p>
      {extras.map(item=><Supplement key={item.title} item={item}/>)}</section>}
    </>}
  </div>;
}
