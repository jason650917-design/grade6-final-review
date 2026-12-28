import type {QuizAttempt,StudyState} from '../types/study';
import {balance,guardianPaid,GUARDIAN_COST} from './rewards';

// IDs 0 and 1 retain the original purchases, trial end times and bonus history.
export const guardians=['鹿角金獅','月華九尾','黑甲牛角獅','碧霄龍麟','沙薩比','獨角獸鋼彈','自由鋼彈','紅異端'] as const;
export type Guardian=0|1|2|3|4|5|6|7;
export const starter=(id:Guardian)=>id<6;
export const price=(id:Guardian)=>starter(id)?GUARDIAN_COST:500;
export const GOLD_PAINT=6;
export const GOLD_PRICE=100;
export const palettes=[
  [['赤紅','#c62336'],['蒼藍','#3878fa'],['紫晶','#aa53ef'],['翡翠','#19c999'],['琥珀','#ffa21b'],['黑鋼','#454961'],['白金戰甲','#ffce66']],
  [['珍珠白','#fff'],['冰藍','#95d8ff'],['櫻粉','#ffb7d4'],['薰衣草','#cfafff'],['薄荷','#99ffcf'],['香檳金','#ffe1a9']]
] as const;
export type GuardAction='buyGold'|'claim'|'trial'|'buy'|'toggle'|number;
export type GuardData={
  starterClaimed?:boolean;
  whiteGold?:{cost:number;date:number};
  paint?:Partial<Record<Guardian,number>>;
  costs?:Partial<Record<Guardian,number>>;
  formation?:Guardian[];
  resting?:boolean;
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
export const freeChoice=(g:GuardData)=>!g.starterClaimed&&!ids.some(id=>g.owned[id]&&g.costs?.[id]===0);
export function changeGuard(s:StudyState,id:Guardian,action:GuardAction,now:number){
  const g=guards(s);
  if(!ids.includes(id))return s;
  if(action==='buyGold'){
    if(id!==4||!g.owned[4]||g.whiteGold||balance(s)<GOLD_PRICE)return s;
    return {...s,guardians:{...g,whiteGold:{cost:GOLD_PRICE,date:now},paint:{...g.paint,4:GOLD_PAINT}}};
  }
  if(typeof action==='number'){
    if(action===GOLD_PAINT&&!g.whiteGold)return s;
    if(!Number.isInteger(action)||!palettes[id-4]?.[action])return s;
    return {...s,guardians:{...g,paint:{...g.paint,[id]:action}}};
  }
  const formation=[...ids.filter(i=>!g.formation?.includes(i)),...(g.formation??[])].filter(i=>i!==id);
  formation.push(id);
  const summon={...g,resting:false,formation,hidden:{...g.hidden,[id]:false}};
  if(action==='toggle'&&(g.owned[id]||(g.trial[id]??0)>now)){
    return {...s,guardians:visibleGuards(g,now).includes(id)?{...g,resting:true}:summon};
  }
  if(g.owned[id])return s;
  if(action==='trial'&&!g.trial[id])return {...s,guardians:{...summon,trial:{...g.trial,[id]:now+300000}}};
  const free=starter(id)&&freeChoice(g);
  const cost=price(id);
  if(free? action!=='claim' : action!=='buy'||g.passes<1||balance(s)<cost)return s;
  return {...s,guardians:{...summon,starterClaimed:free||g.starterClaimed,passes:g.passes-(free?0:1),
    costs:{...g.costs,[id]:free?0:cost},owned:{...g.owned,[id]:now}}};
}
export function visibleGuards(g:GuardData,now:number){
  if(g.resting)return [];
  const on=(g.formation??ids).filter(i=>ids.includes(i)&&!g.hidden[i]&&(g.owned[i]||(g.trial[i]??0)>now));
  return on.slice(-1);
}
export function extraSpins(s:StudyState){
  return Math.max(0,ids.filter(i=>guardianPaid(s,i)>0).length-(s.draws??[]).filter(d=>d.source==='guardian').length);
}
