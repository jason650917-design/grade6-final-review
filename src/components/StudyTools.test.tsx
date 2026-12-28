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
