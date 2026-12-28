import {it,expect} from 'vitest';
import {createInitialState} from '../context/StudyContext';
import {balance} from './rewards';
import {changeGuard,extraSpins,guards,grade,visibleGuards} from './guardians';
import {newDraw} from './wheel';
import type {StudyState,QuizAttempt} from '../types/study';
const start={...createInitialState(),stars:600};
const perfect={score:100,totalQuestions:100,correctCount:100,gradedCount:100,gradedCorrect:100} as QuizAttempt;
function submit(s:StudyState,a=perfect):StudyState{return {...s,guardians:grade(s,a)}}
const win=(s:StudyState)=>submit(submit(submit(s)));
it('requires three consecutive genuine perfect scores; partial sessions do not qualify',()=>{
 let s=submit(submit(start));
 s=submit(s,{...perfect,partial:true});expect(guards(s).passes).toBe(0);
 s=submit(s,{...perfect,gradedCount:0});expect(guards(s).passes).toBe(0);
 s=submit(s,{...perfect,correctCount:99,gradedCorrect:99});expect(guards(s).streak).toBe(0);
 expect(changeGuard(s,0,'buy',100)).toBe(s);
 const low=win(changeGuard({...s,stars:299},1,'claim',10));expect(changeGuard(low,0,'buy',100)).toBe(low);
});
it('expires trials after 300 seconds across reloads without granting spins',()=>{
 const s=JSON.parse(JSON.stringify(changeGuard(changeGuard(start,0,'trial',10),1,'trial',500)));
 expect(visibleGuards(guards(s),300009)).toEqual([1]);
 expect(visibleGuards(guards(s),300010)).toEqual([1]);
 expect(visibleGuards(guards(s),300500)).toEqual([]);
 expect(changeGuard(s,0,'trial',400000)).toBe(s);
 expect(newDraw(s,'guardian')).toBeUndefined();
});
it('allows exactly one free choice at zero XP and stars without earning a spin',()=>{
 const empty={...start,stars:0};
 const claimed=changeGuard(empty,0,'claim',10);
 expect(balance(claimed)).toBe(0);
 expect(visibleGuards(guards(claimed),11)).toEqual([0]);
 expect(extraSpins(claimed)).toBe(0);
 expect(changeGuard(claimed,1,'claim',11)).toBe(claimed);
 expect(changeGuard(claimed,0,'claim',12)).toBe(claimed);
 expect(changeGuard(win(start),0,'buy',1).guardians?.owned).toEqual({});
});
it('charges 300 and one qualification per paid choice, grants a finite bonus',()=>{
 const a=changeGuard(win(start),0,'claim',1);
 expect(guards(a).passes).toBe(1);
 const b=changeGuard(a,1,'buy',2);
 expect(balance(b)).toBe(300);
 expect(guards(b).passes).toBe(0);
 expect(changeGuard(b,2,'buy',3)).toBe(b);
 expect(visibleGuards(guards(b),5)).toEqual([1]);
 expect(extraSpins(b)).toBe(1);
 const used={...b,draws:[newDraw(b,'guardian')!]};
 expect(newDraw(used,'guardian')).toBeUndefined();
 expect(extraSpins(changeGuard(changeGuard(used,0,'toggle',6),1,'toggle',7))).toBe(0);
});
it('preserves two historic 100-star purchases and grants the new free choice',()=>{
 const legacy={...start,guardians:{streak:0,passes:1,owned:{0:123,1:234},trial:{2:300511},hidden:{}}};
 expect(balance(legacy)).toBe(400);
 expect(extraSpins(legacy)).toBe(2);
 const claimed=changeGuard(legacy,2,'claim',512);
 expect(guards(claimed).trial).toEqual({2:300511});
 expect(extraSpins(claimed)).toBe(2);
 expect(balance(claimed)).toBe(400);
 const paid=changeGuard(claimed,3,'buy',513);
 expect(balance(paid)).toBe(100);
 expect(extraSpins(paid)).toBe(3);
 expect(visibleGuards(guards(paid),514)).toEqual([3]);
});
it('restores the previous guardian after a trial',()=>{
 const s=changeGuard(start,2,'claim',101);
 const t=changeGuard(s,0,'trial',122);
 expect(visibleGuards(guards(t),123)).toEqual([0]);
 expect(visibleGuards(guards(t),300122)).toEqual([2]);
 expect(extraSpins(t)).toBe(0);
});
it('switches freely between all four and persists one selection or rest after reload',()=>{
 let s:StudyState=changeGuard({...start,stars:900},1,'claim',99);
 for(const i of [0,2,3] as const)s=changeGuard(win(s),i,'buy',101+i);
 for(const id of [1,0,3,2] as const){
  s=JSON.parse(JSON.stringify(changeGuard(s,id,'toggle',220)));
  expect(visibleGuards(guards(s),221)).toEqual([id]);
  expect(extraSpins(s)).toBe(3);
  expect(balance(s)).toBe(0);
 }
 s=changeGuard(s,2,'toggle',222);
 expect(visibleGuards(guards(s),223)).toEqual([]);
 expect(visibleGuards(guards(changeGuard(s,0,'toggle',224)),225)).toEqual([0]);
});
it('can add a mecha to a legacy four-guardian order without another free pick',()=>{
 const s={...start,guardians:{streak:0,passes:1,owned:{0:15},trial:{},hidden:{},formation:[0,1,2,3] as (0|1|2|3)[]}};
 const first=changeGuard(s,4,'claim',79);
 expect(visibleGuards(guards(first),80)).toEqual([4]);
 expect(changeGuard(first,5,'claim',81)).toBe(first);
 const second=changeGuard(first,5,'buy',82);
 const painted=changeGuard(changeGuard(second,4,1,84),5,4,85);
 expect(guards(painted).paint).toEqual({4:1,5:4});
 expect(visibleGuards(guards(painted),86)).toEqual([5]);
 expect(balance(painted)).toBe(200);
 expect(extraSpins(painted)).toBe(2);
 expect(changeGuard(painted,5,6,87)).toBe(painted);
 expect(changeGuard(painted,0,1,88)).toBe(painted);
});
for(const id of [6,7] as const)it('prices premium guardian '+id+' at 500 independently from starter choice',()=>{
 const s=win({...start,stars:500});
 expect(changeGuard(s,id,'claim',100)).toBe(s);
 const poor={...s,stars:499};
 expect(changeGuard(poor,id,'buy',100)).toBe(poor);
 expect(changeGuard(start,id,'buy',100)).toBe(start);
 const trial=changeGuard(s,id,'trial',100);
 expect(visibleGuards(guards(trial),300099)).toEqual([id]);
 expect(visibleGuards(guards(trial),300100)).toEqual([]);
 expect(extraSpins(trial)).toBe(0);
 const bought=changeGuard(trial,id,'buy',300101);
 expect(balance(bought)).toBe(0);
 expect(guards(bought).passes).toBe(0);
 expect(extraSpins(bought)).toBe(1);
 expect(changeGuard(bought,id,'buy',300102)).toBe(bought);
 const starter=changeGuard(bought,1,'claim',300103);
 expect(visibleGuards(guards(starter),300104)).toEqual([1]);
 expect(balance(starter)).toBe(0);
 const second=changeGuard(win({...starter,stars:1000}),id===6?7:6,'buy',300105);
 expect(balance(second)).toBe(0);
 expect(extraSpins(second)).toBe(2);
 expect(visibleGuards(guards(second),300106)).toEqual([id===6?7:6]);
});
it('charges a separate 100 stars only once for owned Sazabi and preserves tickets, bonus and other colors',()=>{
 const s=win({...start,stars:100});
 expect(changeGuard(s,4,'buyGold',1)).toBe(s);
 const owned=changeGuard(s,4,'claim',2);
 const poor={...owned,stars:99};
 expect(changeGuard(poor,4,'buyGold',3)).toBe(poor);
 expect(changeGuard(owned,4,6,3)).toBe(owned);
 expect(changeGuard(owned,5,'buyGold',3)).toBe(owned);
 const gold=changeGuard(owned,4,'buyGold',4);
 expect(guards(gold).paint?.[4]).toBe(6);
 expect(balance(gold)).toBe(0);
 expect(extraSpins(gold)).toBe(extraSpins(owned));
 expect(guards(gold).passes).toBe(guards(owned).passes);
 expect(guards(gold).costs).toEqual({4:0});
 const switched=changeGuard(JSON.parse(JSON.stringify(gold)),4,0,5);
 expect(guards(switched).paint?.[4]).toBe(0);
 const again=changeGuard(switched,4,6,6);
 expect(again).toEqual(gold);
 const funded={...again,stars:500};
 expect(changeGuard(funded,4,'buyGold',7)).toBe(funded);
});
it('does not restore a starter claim when a guardian is returned',()=>{
 const s=changeGuard(start,5,'claim',1);
 const returned={...s,guardians:{...guards(s),owned:{},costs:{},passes:1}};
 expect(changeGuard(returned,5,'claim',2)).toBe(returned);
 expect(changeGuard(returned,1,'claim',2)).toBe(returned);
 expect(balance(changeGuard(returned,5,'buy',3))).toBe(300);
});
