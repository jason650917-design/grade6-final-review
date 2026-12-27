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
it('preserves legacy trial, purchase, history and balance across a reload',()=>{
 const s=changeGuard(changeGuard(win(start),0,'buy',123),1,'trial',511);
 const legacy=JSON.parse(JSON.stringify(s));
 delete legacy.guardians.formation;
 expect(visibleGuards(guards(legacy),512)).toEqual([0,1]);
 expect(guards(legacy).owned).toEqual({0:123});
 expect(guards(legacy).trial).toEqual({1:300511});
 expect(extraSpins(legacy)).toBe(1);
 expect(balance(legacy)).toBe(100);
 expect(changeGuard(legacy,0,'buy',700)).toBe(legacy);
});
it('shows only the latest two, restores the previous formation after a trial and keeps all purchases',()=>{
 let s:StudyState={...start,stars:400};
 for(const i of [0,1,2] as const)s=changeGuard(win(s),i,'buy',101+i);
 expect(visibleGuards(guards(s),120)).toEqual([1,2]);
 s=changeGuard(s,0,'toggle',121);
 expect(visibleGuards(guards(s),121)).toEqual([0,2]);
 s=changeGuard(s,3,'trial',122);
 expect(visibleGuards(guards(s),123)).toEqual([0,3]);
 expect(visibleGuards(guards(s),300122)).toEqual([0,2]);
 expect(extraSpins(s)).toBe(3);
 s=changeGuard(win(s),3,'buy',300203);
 expect(balance(s)).toBe(0);
 expect(extraSpins(s)).toBe(4);
 expect(visibleGuards(guards(s),300300)).toEqual([0,3]);
});
