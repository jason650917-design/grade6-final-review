import {it,expect} from 'vitest';
import {createInitialState} from '../context/StudyContext';
import {balance} from './rewards';
import {changeGuard,extraSpins,guards,grade,visibleGuards} from './guardians';
import {newDraw} from './wheel';
import type {StudyState,QuizAttempt} from '../types/study';
const start={...createInitialState(),stars:200};
const perfect={score:100,totalQuestions:100,correctCount:100,gradedCount:100,gradedCorrect:100} as QuizAttempt;
function submit(s:StudyState,a=perfect):StudyState{return {...s,guardians:grade(s,a)}}
const win=(s:StudyState)=>submit(submit(submit(s)));
it('requires three consecutive genuine perfect scores; partial sessions do not qualify',()=>{
 let s=submit(submit(start));
 s=submit(s,{...perfect,partial:true});expect(guards(s).passes).toBe(0);
 s=submit(s,{...perfect,gradedCount:0});expect(guards(s).passes).toBe(0);
 s=submit(s,{...perfect,correctCount:99,gradedCorrect:99});expect(guards(s).streak).toBe(0);
 expect(changeGuard(s,0,'buy',100)).toBe(s);
 const low=win({...s,stars:99});expect(changeGuard(low,0,'buy',100)).toBe(low);
});
it('expires trials after 300 seconds across reloads without granting spins',()=>{
 const s=JSON.parse(JSON.stringify(changeGuard(changeGuard(start,0,'trial',10),1,'trial',500)));
 expect(visibleGuards(guards(s),300009)).toEqual([0,1]);
 expect(visibleGuards(guards(s),300010)).toEqual([1]);
 expect(visibleGuards(guards(s),300500)).toEqual([]);
 expect(changeGuard(s,0,'trial',400000)).toBe(s);
 expect(newDraw(s,'guardian')).toBeUndefined();
});
it('consumes one pass and 100 stars per guardian, both coexist, extra spins are finite',()=>{
 const a=changeGuard(win(start),0,'buy',1);
 expect(balance(a)).toBe(100);
 expect(changeGuard(a,1,'buy',2)).toBe(a);
 let b=changeGuard(win(a),1,'buy',3);
 expect(changeGuard(b,0,'buy',4)).toBe(b);
 expect(visibleGuards(guards(b),5)).toEqual([0,1]);expect(balance(b)).toBe(0);
 expect(extraSpins(b)).toBe(2);
 for(let n=0;n<2;n++)b={...b,draws:[...(b.draws??[]),newDraw(b,'guardian')!]};
 expect(newDraw(b,'guardian')).toBeUndefined();
 expect(extraSpins(changeGuard(changeGuard(b,0,'toggle',6),0,'toggle',7))).toBe(0);
});
