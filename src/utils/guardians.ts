import type {QuizAttempt,StudyState} from '../types/study';
import {balance} from './rewards';

// IDs 0 and 1 retain the original purchases, trial end times and bonus history.
export const guardians=['鹿角金獅','月華九尾','黑甲牛角獅','碧霄龍麟'] as const;
export type Guardian=0|1|2|3;
export type GuardAction='trial'|'buy'|'toggle';
export type GuardData={
  formation?:Guardian[];
  streak:number;passes:number;
  trial:Partial<Record<Guardian,number>>;
  owned:Partial<Record<Guardian,number>>;
  hidden:Partial<Record<Guardian,boolean>>;
};
export const ids:Guardian[]=[0,1,2,3];
export function guards(s:StudyState):GuardData{
  return s.guardians??{streak:0,passes:0,trial:{},owned:{},hidden:{}};
}
export function grade(s:StudyState,a:QuizAttempt){
  const g=guards(s);
  if(!a.gradedCount||a.partial)return g;
  const perfect=a.score===100&&a.correctCount===a.totalQuestions&&a.gradedCorrect===a.gradedCount;
  const streak=perfect?g.streak+1:0;
  return {...g,streak:streak%3,passes:Math.min(ids.length,g.passes+Number(streak===3))};
}
export function changeGuard(s:StudyState,id:Guardian,action:GuardAction,now:number){
  const g=guards(s);
  if(!ids.includes(id))return s;
  const formation=[...(g.formation??ids).filter(i=>i!==id),id];
  const summon={...g,formation,hidden:{...g.hidden,[id]:false}};
  if(action==='toggle'&&(g.owned[id]||(g.trial[id]??0)>now)){
    return {...s,guardians:visibleGuards(g,now).includes(id)?{...g,hidden:{...g.hidden,[id]:true}}:summon};
  }
  if(g.owned[id])return s;
  if(action==='trial'&&!g.trial[id])return {...s,guardians:{...summon,trial:{...g.trial,[id]:now+300000}}};
  if(action!=='buy'||g.passes<1||balance(s)<100)return s;
  return {...s,guardians:{...summon,passes:g.passes-1,owned:{...g.owned,[id]:now}}};
}
export function visibleGuards(g:GuardData,now:number){
  const on=(g.formation??ids).filter(i=>ids.includes(i)&&!g.hidden[i]&&(g.owned[i]||(g.trial[i]??0)>now));
  return on.slice(-2).sort((a,b)=>a-b);
}
export function extraSpins(s:StudyState){
  return Math.max(0,ids.filter(i=>guards(s).owned[i]).length-(s.draws??[]).filter(d=>d.source==='guardian').length);
}
