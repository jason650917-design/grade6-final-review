import {it,expect,vi,afterEach} from 'vitest';
import {createInitialState} from '../context/StudyContext';
import {eligibility} from './legend';
import {commitWheel,intact} from './settlement';
import {recordDraw,settings,prizes,newDraw} from './wheel';
import {getTodayDateString} from './gamification';
afterEach(()=>vi.unstubAllGlobals());
function qualified(count=100,correct=85){
  return {...createInitialState(),stars:90,dailyStreak:7,lastStudyDate:getTodayDateString(),questionStats:Object.fromEntries(Array.from({length:count},(_,i)=>[i,{attempts:1,correctCount:1,wrongCount:0,firstTryCorrect:i<correct,firstAttemptAt:Date.now()-100,lastAttemptAt:Date.now(),lastCorrect:true,consecutiveCorrect:1}]))};
}
function bytes(...values:number[]){
 vi.stubGlobal('crypto',{getRandomValues:(b:Uint8Array)=>{b[0]=values.shift()??99;return b}});
}
it('uses the real 1 percent challenge with 30 of 100 success tickets, blocks low accuracy and cooldown',()=>{
 const s=qualified();
 for(let i=0;i<100;i++){
   bytes(0,i);
   const d=newDraw(s,'stars')!;
   expect(d.prize).toBe(i<30?'restaurant':'retry');
   const after=recordDraw(s,d);
   expect(recordDraw(after,{...d})).toBe(after);
   if(i===0){
     bytes(0,0);
     expect(newDraw(after,'stars')?.challenge).toBe('locked');
     expect(eligibility(after,prizes,d.date+30*86400000-1).until).toBe(d.date+30*86400000);
   }
 }
 for(const blocked of [qualified(100,84),qualified(99,99),{...s,dailyStreak:6}]){
   bytes(0,0);expect(newDraw(blocked,'stars')?.challenge).toBe('locked');
 }
});
it('uses one personal achievement receipt and shares the cooldown with all sources',()=>{
 const s={...qualified(1000,900),dailyStreak:30,completedMocks:Array.from({length:10},(_,i)=>'prep-c'+i)};
 const next=commitWheel(s,undefined,'legend',-1)!;
 expect(next.draws?.[0].source).toBe('legend');
 expect(commitWheel({...next,draws:next.draws?.map(d=>({...d,date:Date.now()-31*86400000}))},undefined,'legend',-1)).toBeUndefined();
 expect(intact(next,s)).toBe(false);
 expect(intact(s,next)).toBe(false);
 expect(commitWheel(s,undefined,undefined,0)).toBeUndefined();
});
it('caps old custom odds without dropping family prizes and reliably posts 3 stars once',()=>{
 const custom=[{...prizes[0],weight:5},{...prizes[2],weight:95}];
 expect(settings(custom).map(p=>p.weight)).toEqual([1,95,4]);
 bytes(41);const s=qualified(),d=newDraw(s,'stars')!;
 const next=recordDraw(s,d);
 expect(next.stars).toBe(93);
 expect(recordDraw(next,{...d}).stars).toBe(93);
 expect(commitWheel(next,undefined,undefined,0)).toBeUndefined();
});
it('prevents replayed quiz awards and rejects reopening a previously used ticket in sync',()=>{
 const s={...qualified(),paidAnswers:['old'],paidSessions:['old-session'],draws:[{date:123,level:3,prize:'drink',usedAt:234}]};
 expect(intact(s,{...s,paidAnswers:[]})).toBe(false);
 expect(intact(s,{...s,draws:[{...s.draws[0],usedAt:undefined}]})).toBe(false);
 expect(intact(s,{...s,quizHistory:[{id:'old-session',credits:[]} as never]})).toBe(false);
 expect(intact(s,{...s,quizHistory:[{id:'other',credits:['old']} as never]})).toBe(false);
});
