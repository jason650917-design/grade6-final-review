import type {StudyState} from '../types/study';
import type {TaskId} from './missions';
import {getLevelInfo} from './gamification';

export const names={
  spirit:['蝶翼','星光','天使','惡魔'],
  mount:['白銀戰馬','玄甲巨龜','夜影豹','熾羽神鳥','銀背猩猩','紫晶蠍','烈焰暴龍','翡翠巨龍'],
  pet:['寶石鼠','翡翠牛','琥珀虎','花月兔','青玉龍','靈翠蛇','流星馬','雪絨羊','金鈴猴','朝陽雞','暖陽犬','桃花豬']
};
export type Slot=keyof typeof names;
export type Party=Partial<Record<Slot,number>>;
export const badges:Record<TaskId,string>={correct:'慧眼',goal:'毅力',repair:'逆轉',mock:'卓越'};
export const keys=Object.keys(badges) as TaskId[];
export function earned(s:StudyState,id:TaskId){
  return !!(s.medals?.[id] || s.bonusHistory?.some(b=>b.kind===id));
}
export function available(s:StudyState,k:Slot,i:number){
  if(!names[k]?.[i])return false;
  return k==='spirit'?earned(s,keys[i]):getLevelInfo(s.xp).level>=i+(k==='pet'?1:3);
}
export function frame(k:Slot,i:number){
  const n=k==='mount'?[1,4,6,5,2,7,3,0][i]:i;
  const cols=k==='spirit'?2:4;
  const [w,h]=k==='mount'?[1774,887]:k==='pet'?[1448,1086]:[1254,1254];
  const dx=w/cols,row=Math.floor(n/cols);
  const y=(r:number)=>k==='pet'&&r===1?360:Math.round(r*dx);
  const x=Math.round(n%cols*dx);
  return {w,h,box:[x,y(row),Math.round((n%cols+1)*dx)-x,y(row+1)-y(row)].join(' ')};
}
