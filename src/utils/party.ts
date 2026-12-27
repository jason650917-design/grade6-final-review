import type {StudyState} from '../types/study';
import type {TaskId} from './missions';
import {getLevelInfo} from './gamification';

export const names={
  spirit:['蝶翼','星光','天使','惡魔'],
  mount:['白銀戰馬','玄甲巨龜','夜影豹','銀背猩猩','翡翠巨龍','太古龍龜','混沌饕餮','赤霄窮奇'],
  pet:['寶石鼠','翡翠牛','琥珀虎','花月兔','青玉龍','靈翠蛇','流星馬','雪絨羊','金鈴猴','朝陽雞','暖陽犬','桃花豬']
};
export type Slot=keyof typeof names;
export type Party=Partial<Record<Slot,number>>;
export const badges:Record<TaskId,string>={correct:'慧眼',goal:'毅力',repair:'逆轉',mock:'卓越'};
export const keys=Object.keys(badges) as TaskId[];
export function earned(s:StudyState,id:TaskId){
  return !!(s.medals?.[id] || s.bonusHistory?.some(b=>b.kind===id));
}
// Never derive collection progress from legacy XP, medals, active party or quiz history.
export interface Journey {
  xp:number;
  answered:string[];
  correct:string[];
  fixed:string[];
  mock:boolean;
  claimed:string[];
  team:Party;
}
export function journey(s:StudyState):Journey{
  return s.journey??{xp:0,answered:[],correct:[],fixed:[],mock:false,claimed:[],team:{}};
}
export function gain(s:StudyState,amount:number){
  if(!Number.isFinite(amount)||amount<=0)return s;
  const j=journey(s);
  return {...s,journey:{...j,xp:j.xp+amount}};
}
function add(ids:string[],id:string,max:number){
  return ids.length>=max||ids.includes(id)?ids:[...ids,id];
}
export function track(s:StudyState,id:string,right:boolean,repair:boolean){
  const j=journey(s);
  return {...s,journey:{...j,answered:add(j.answered,id,60),
    correct:right?add(j.correct,id,40):j.correct,
    fixed:right&&repair?add(j.fixed,id,3):j.fixed}};
}
export function requirement(j:Journey,k:Slot,i:number){
  const level=i+(k==='mount'?3:2);
  const [label,value,target]=k==='pet'?['練習不同題目',j.answered.length,5*(i+1)] as const:
    k==='mount'?['答對不同題目',j.correct.length,5*(i+1)] as const:
    ([
      ['答對不同題目',j.correct.length,5],
      ['練習不同題目',j.answered.length,15],
      ['訂正不同錯題',j.fixed.length,3],
      ['模考至少 10 題且達 90 分',Number(j.mock),1]
    ] as const)[i];
  return {level,label,value,target,ready:getLevelInfo(j.xp).level>=level && value>=target};
}
export function available(s:StudyState,k:Slot,i:number){
  return journey(s).claimed.includes(k+':'+i);
}
export function select(s:StudyState,k:Slot,i?:number):StudyState{
  const j=journey(s);
  if(i===undefined)return {...s,journey:{...j,team:{...j.team,[k]:undefined}}};
  if(!Number.isInteger(i)||!names[k]?.[i])return s;
  const owned=available(s,k,i);
  if(!owned && j.claimed.length && !requirement(j,k,i).ready)return s;
  return {...s,journey:{...j,claimed:owned?j.claimed:[...j.claimed,k+':'+i],team:{...j.team,[k]:i}}};
}
export function frame(k:Slot,i:number){
  if(k==='spirit'){
    const x=(i%2)*627,y=Math.floor(i/2)*627;
    return {w:1254,h:1254,box:[x,y,627,627].join(' ')};
  }
  if(k==='mount'){
    const x=(i%4)*600,y=Math.floor(i/4)*600;
    return {w:2400,h:1200,box:[x,y,600,600].join(' ')};
  }
  const x=(i%4)*500,y=Math.floor(i/4)*500;
  return {w:2000,h:1500,box:[x,y,500,500].join(' ')};
}
