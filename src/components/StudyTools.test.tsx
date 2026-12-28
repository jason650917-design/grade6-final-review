import {afterEach,it,expect,vi} from 'vitest';
import {render,fireEvent,screen,cleanup} from '@testing-library/react';
import {StudyProvider,useStudy,STORAGE_KEY} from '../context/StudyContext';
import {AnswerFix,StudyDesk} from './StudyTools';
import {groupDraws} from './PrizeWheel';
import {BUILTIN_QUESTIONS as bank} from '../data';
import {checkAnswer} from '../utils/quizEngine';
import {createInitialState} from '../context/StudyContext';
import {usePrize} from '../utils/wheel';

afterEach(()=>{cleanup();localStorage.clear();vi.unstubAllGlobals()});
it('groups identical unused prizes, consumes one original receipt and leaves used ones separate',()=>{
 const a={level:1,date:5,prize:'drink'},b={...a,date:9},c={...a,date:10,usedAt:12};
 const state={...createInitialState(),draws:[a,b,c]};
 const groups=groupDraws(state.draws);
 expect(groups).toEqual([[c],[b,a]]);
 const next=usePrize(state,groups[1][0],14);
 expect(next.draws?.map(d=>d.usedAt)).toEqual([undefined,14,12]);
 expect(groupDraws(next.draws!).map(g=>g.length)).toEqual([2,1]);
});
it('saves plans, launches a drill and protects answer changes behind the management PIN',async()=>{
 vi.stubGlobal('fetch',vi.fn(()=>new Promise(()=>{})));
 const launch=vi.fn();
 const key=STORAGE_KEY+'_anbo';
 const original=bank.find(q=>q.type==='boolean')!;
 const alt=original.answer==='O'?'X':'O';
 function Desk(){
   const {activeQuestions}=useStudy();
   const q=activeQuestions.find(a=>a.id===original.id)!;
   return <><StudyDesk launch={launch}/><AnswerFix q={q}/><output>{q.answer}</output></>
 }
 render(<StudyProvider><Desk/></StudyProvider>);
 fireEvent.click(screen.getByText('加入計畫'));
 fireEvent.click(screen.getByText('開始練習'));
 expect(launch.mock.calls[0][0].customQuestionIds.length).toBe(10);
 fireEvent.change(screen.getByLabelText('正確選項'),{target:{value:alt}});
 fireEvent.change(screen.getByPlaceholderText('更正理由與新詳解'),{target:{value:'測試更正'}});
 const submit=(pin:string)=>{
   fireEvent.change(screen.getByPlaceholderText('管理密碼'),{target:{value:pin}});
   fireEvent.click(screen.getByText('儲存更正'));
 };
 submit('wrong');await screen.findByText('管理密碼錯誤。');
 expect(JSON.parse(localStorage.getItem(key)!).fixes).toBeUndefined();
 submit('1234');await screen.findByText(/已更正為/);
 expect(document.querySelector('output')!.textContent).toBe(alt);
 expect(JSON.parse(localStorage.getItem(key)!).plan.length).toBe(1);
 fireEvent.change(screen.getByPlaceholderText('管理密碼'),{target:{value:'1234'}});
 fireEvent.click(screen.getByText('還原題庫答案'));
 await screen.findByText(/已還原/);
 expect(document.querySelector('output')!.textContent).toBe(original.answer);
});
it('requires case and punctuation only when explicitly requested',()=>{
 const qs=bank.filter(q=>q.type==='fill'&&q.subjectId==='english'&&q.prompt.includes('注意大小寫與標點'));
 expect(qs).toHaveLength(8);
 for(const q of qs){
  expect(checkAnswer(q,q.answer.slice(0,-1))).toBe(false);
  expect(checkAnswer(q,q.answer.toLowerCase())).toBe(false);
  expect(checkAnswer(q,q.answer)).toBe(true);
 }
});
it('rebuilds listening order answers independently from transcript and prompts',()=>{
 const qs=bank.filter(q=>q.audioUrl&&q.answer.includes('、'));
 expect(qs.length).toBeGreaterThan(0);
 for(const q of qs){
   const spoken=q.speakText!.split(/\d\.\s*/).slice(1).map(s=>s.replace(/[, ]+$/,'').trim());
   const written=q.prompt.match(/「([^」]+)」/)![1].split(' / ');
   expect(written.map(s=>spoken.indexOf(s)+1).join('、'),q.id).toBe(q.answer);
 }
});
import {readTasks} from './StudyTools';
it('imports only active individual planner tasks, not exams or question photos',()=>{
 const task={student:0,id:28,title:'速率',subject:'數學',start:'15:00',end:'16:00',date:'2026-12-28',progress:'課本',done:false};
 const raw=JSON.stringify({format:'study-planner-personal-v1',schedule:{tasks:[task,{...task,id:29,deletedAt:'removed'}],exams:[{}]},questions:[{photo:'private'}]});
 expect(readTasks(raw)).toEqual([{id:'schedule-28',day:task.date,count:10,subject:'math',title:'15:00–16:00 · 數學 · 速率 · 課本',done:false}]);
 expect(()=>readTasks('{}')).toThrow();
});

import {QuizPage} from '../pages/QuizPage';
import {dayOf,dueDay,review} from '../utils/learning';
import {act} from '@testing-library/react';
it('uses Taiwan calendar dates and advances only once per due date',()=>{
 const start=Date.parse('2026-12-28T23:58:00+08:00');
 let m:import('../types/study').MistakeRecord={questionId:'t',wrongCount:1,lastWrongAt:start,correctStreak:0,lastUserAnswer:'no',mastered:false,reviewStep:0};
 for(const [i,day] of [1,3,7,14].entries()){
   expect(dueDay(m)).toBe(dayOf(start)+day);
   const midnight=(dayOf(start)+day)*86400000-28800000;
   expect(review(m,midnight-1).reviewStep).toBe(i);
   m=review(m,midnight);
   expect(m.mastered).toBe(true);
   expect(review(m,midnight+1000).reviewStep).toBe(i+1);
 }
});
for(const skip of [false,true])it('checks plan completion and dispute exclusion, skip='+skip,()=>{
 vi.stubGlobal('fetch',vi.fn(()=>new Promise(()=>{})));vi.stubGlobal('scrollTo',vi.fn());
 const qs=bank.filter(q=>q.type==='fill').slice(0,5);
 const plan=[{id:'p',count:5,day:'2026-12-28',subject:'all',title:'驗收',done:false}];
 localStorage.setItem(STORAGE_KEY+'_anbo',JSON.stringify({...createInitialState(),plan}));
 let ctx!:ReturnType<typeof useStudy>;
 function Start(){
   ctx=useStudy();
   return <QuizPage launchConfig={config} onClearLaunchConfig={()=>{}} onBackDashboard={()=>{}}/>
 }
 const config={planId:'p',subjectId:'all' as const,mode:'practice' as const,customQuestionIds:qs.map(q=>q.id),preserveOrder:true};
 render(<StudyProvider><Start/></StudyProvider>);
 if(skip)fireEvent.click(screen.getByText('回報並跳過'));
 for(const q of qs.slice(skip?1:0)){
   fireEvent.change(screen.getByPlaceholderText('輸入答案...'),{target:{value:q.answer}});
   fireEvent.click(screen.getByText('送出對答案'));
   fireEvent.click(screen.getByText(q===qs[4]?'查看測驗結果':'下一題'));
 }
 expect(ctx.state.plan![0].done).toBe(!skip);
 expect(ctx.state.totalAnswered).toBe(skip?4:5);
 expect(ctx.state.quizHistory[0].totalQuestions).toBe(skip?4:5);
 expect(ctx.activeQuestions.some(q=>q.id===qs[0].id)).toBe(!skip);
});
it('resolves reports with a shared key while preserving the second profile',async()=>{
 vi.stubGlobal('fetch',vi.fn(()=>new Promise(()=>{})));
 const q=bank.find(q=>q.type==='boolean')!,answer=q.answer==='O'?'X':'O';
 const second=JSON.stringify({...createInitialState(),totalAnswered:30,totalCorrect:24});
 localStorage.setItem(STORAGE_KEY+'_anzhu',second);
 localStorage.setItem(STORAGE_KEY+'_anbo',JSON.stringify({...createInitialState(),reports:{[q.id]:{at:1,reason:'確認'}}}));
 let ctx!:ReturnType<typeof useStudy>;
 function Inside(){ctx=useStudy();return <StudyDesk launch={()=>{}}/>}
 render(<StudyProvider><Inside/></StudyProvider>);
 fireEvent.change(screen.getByLabelText('家長儀表板密碼'),{target:{value:'1234'}});
 fireEvent.click(screen.getByText('查看兩人進度'));
 await screen.findByText(/累計 30 題 · 正確率 80%/);
 fireEvent.change(screen.getByLabelText('正確選項'),{target:{value:answer}});
 fireEvent.change(screen.getByPlaceholderText('更正理由與新詳解'),{target:{value:'確認更正'}});
 fireEvent.change(screen.getByPlaceholderText('管理密碼'),{target:{value:'1234'}});
 fireEvent.click(screen.getByText('儲存更正'));
 await screen.findByText(/待確認 0 題/);
 act(()=>ctx.switchProfile('anzhu'));
 expect(ctx.activeQuestions.find(a=>a.id===q.id)?.answer).toBe(answer);
 expect(localStorage.getItem(STORAGE_KEY+'_anzhu')).toBe(second);
});

it('clears the pending count immediately, preserves spaced reviews and blocks repeat payouts after reload',()=>{
 vi.stubGlobal('fetch',vi.fn(()=>new Promise(()=>{})));vi.stubGlobal('scrollTo',vi.fn());
 const q=bank.find(q=>q.type==='fill')!;
 let ctx!:ReturnType<typeof useStudy>;
 const config={subjectId:'all' as const,mode:'mistake' as const,customQuestionIds:[q.id],preserveOrder:true};
 function Start(){
   ctx=useStudy();
   return <QuizPage launchConfig={config} onClearLaunchConfig={()=>{}} onBackDashboard={()=>{}}/>;
 }
 function run(answer:string,remaining:number){
   const v=render(<StudyProvider><Start/></StudyProvider>);
   fireEvent.change(screen.getByPlaceholderText('輸入答案...'),{target:{value:answer}});
   fireEvent.click(screen.getByText('送出對答案'));
   expect(ctx.activeMistakeCount).toBe(remaining);
   fireEvent.click(screen.getByText('查看測驗結果'));
   v.unmount();
 }
 run('wrong-xyz',1);run(q.answer,0);
 expect(ctx.state.xp).toBe(25);
 expect(ctx.state.stars).toBe(3);
 expect(ctx.state.mistakes[q.id].reviewStep).toBe(0);
 run(q.answer,0);run('wrong-xyz',1);run(q.answer,0);
 expect(ctx.state.quizHistory[0]).toMatchObject({score:100,earnedXp:0,earnedStars:0});
 expect(ctx.state.xp).toBe(25);expect(ctx.state.stars).toBe(3);
});
