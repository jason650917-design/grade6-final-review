import type {QuizAttempt,StudyState} from '../types/study';
import {balance} from './rewards';

export const guardians=['赤銅神犀','白金天鴞'] as const;
export type Guardian=0|1;
export type GuardAction='trial'|'buy'|'toggle';
export type GuardData={
  streak:number;passes:number;
  trial:Partial<Record<Guardian,number>>;
  owned:Partial<Record<Guardian,number>>;
  hidden:Partial<Record<Guardian,boolean>>;
};
export const ids:Guardian[]=[0,1];
export function guards(s:StudyState):GuardData{
  return s.guardians??{streak:0,passes:0,trial:{},owned:{},hidden:{}};
}
export function grade(s:StudyState,a:QuizAttempt){
  const g=guards(s);
  if(!a.gradedCount||a.partial)return g;
  const perfect=a.score===100&&a.correctCount===a.totalQuestions&&a.gradedCorrect===a.gradedCount;
  const streak=perfect?g.streak+1:0;
  return {...g,streak:streak%3,passes:Math.min(2,g.passes+Number(streak===3))};
}
export function changeGuard(s:StudyState,id:Guardian,action:GuardAction,now:number){
  const g=guards(s);
  if(!ids.includes(id))return s;
  if(g.owned[id]){
    if(action!=='toggle')return s;
    return {...s,guardians:{...g,hidden:{...g.hidden,[id]:!g.hidden[id]}}};
  }
  if(action==='trial'&&!g.trial[id])return {...s,guardians:{...g,trial:{...g.trial,[id]:now+300000}}};
  if(action!=='buy'||g.passes<1||balance(s)<100)return s;
  return {...s,guardians:{...g,passes:g.passes-1,owned:{...g.owned,[id]:now}}};
}
export function visibleGuards(g:GuardData,now:number){
  return ids.filter(i=>g.owned[i]?!g.hidden[i]:(g.trial[i]??0)>now);
}
export function extraSpins(s:StudyState){
  return Math.max(0,ids.filter(i=>guards(s).owned[i]).length-(s.draws??[]).filter(d=>d.source==='guardian').length);
}
