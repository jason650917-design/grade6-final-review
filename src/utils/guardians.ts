import type {QuizAttempt,StudyState} from '../types/study';
import {balance} from './rewards';

export const guardians=['沙薩比','獨角獸鋼彈','玄角獅王','雷霆銀背','碧霄龍麟','青龍','朱雀','玄武'] as const;
export type Guardian=0|1|2|3|4|5|6|7;
export const palettes=[
  [['赤紅','#c62336'],['蒼藍','#3878fa'],['紫晶','#aa53ef'],['翡翠','#19c999'],['琥珀','#ffa21b'],['黑鋼','#454961']],
  [['珍珠白','#fff'],['冰藍','#95d8ff'],['櫻粉','#ffb7d4'],['薰衣草','#cfafff'],['薄荷','#99ffcf'],['香檳金','#ffe1a9']]
] as const;
export type GuardAction='trial'|'buy'|'toggle'|number;
export type GuardData={
  paint?:Partial<Record<Guardian,number>>;
  formation?:Guardian[];
  streak:number;passes:number;
  trial:Partial<Record<Guardian,number>>;
  owned:Partial<Record<Guardian,number>>;
  hidden:Partial<Record<Guardian,boolean>>;
};
export const ids:Guardian[]=[0,1,2,3,4,5,6,7];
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
  if(typeof action==='number'){
    if(!Number.isInteger(action)||!palettes[id as 0|1]?.[action])return s;
    return {...s,guardians:{...g,paint:{...g.paint,[id]:action}}};
  }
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
