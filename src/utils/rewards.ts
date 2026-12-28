import {validCoupons} from './family';
import type { StudyState } from '../types/study';
import { getLevelInfo } from './gamification';

export const gifts = [
  { id:'fox', icon:'🦊', name:'森林狐狸', level:1, cost:6, kind:'avatar' },
  { id:'owl', icon:'🦉', name:'夜讀貓頭鷹', level:3, cost:12, kind:'avatar' },
  { id:'timer', icon:'⏳', name:'10 分鐘專注計時器', level:2, cost:0, kind:'tool' },
  { id:'meal', icon:'🍜', name:'家庭選餐券', level:1, cost:20, kind:'ticket' },
  { id:'game', icon:'🎲', name:'親子桌遊 30 分鐘', level:1, cost:8, kind:'ticket' },
] as const;
type GiftId = string;
export function shopItems(s:StudyState) {
  const extra=s.familyCoupons;
  return [...gifts,...(extra&&validCoupons(extra)?extra:[]).map(c=>({...c,kind:'ticket' as const,level:1,icon:'🎟️'}))];
}
export type RewardAction = {type:'select',id:GiftId|'default'} | {type:'used'|'cancelled',index:number};
export interface Redemption {
  id: GiftId;
  name?: string;
  cost: number;
  date: number;
  status: 'pending'|'used'|'cancelled';
}
export const STAR_SPIN_COST = 9;
export const GUARDIAN_COST = 300;
export function guardianPaid(s:StudyState,id:number){
  const g=s.guardians;
  if(!g?.owned[id as keyof typeof g.owned])return 0;
  // Original purchases stored timestamps, without an amount.
  return g.costs?.[id as keyof typeof g.owned]??100;
}
export const balance = (s:StudyState) => s.stars
  - (s.guardians?.whiteGold?.cost??0)
  - Object.keys(s.guardians?.owned??{}).reduce((sum,id)=>sum+guardianPaid(s,Number(id)),0)
  - (s.gearLog ?? []).reduce((sum,p)=>sum+p.cost,0)
  - (s.draws ?? []).reduce((sum,d)=>sum+(d.starCost ?? 0),0)
  - (s.redemptions ?? []).reduce((sum,r)=>sum+(r.status==='cancelled'?0:r.cost),0);
export const avatar = (s:StudyState) => gifts.find(g=>g.kind==='avatar' && g.id===s.avatarId)?.icon;

export function applyReward(s:StudyState, action:RewardAction, date:number):StudyState {
  const log = s.redemptions ?? [];
  if (action.type !== 'select') {
    if (log[action.index]?.status !== 'pending') return s;
    return {...s,redemptions:log.map((r,i)=>i===action.index?{...r,status:action.type}:r)};
  }
  if (action.id==='default') return {...s,avatarId:undefined};
  const g = shopItems(s).find(x=>x.id===action.id);
  if (!g || g.kind==='tool' || getLevelInfo(s.xp).level<g.level) return s;
  const owned = log.some(r=>r.id===g.id && r.status==='used');
  if (g.kind==='avatar' && owned) return {...s,avatarId:g.id};
  if (balance(s)<g.cost || log.some(r=>r.id===g.id && r.status==='pending')) return s;
  return {...s,avatarId:g.kind==='avatar'?g.id:s.avatarId,
    redemptions:[...log,{id:g.id,name:g.name,date,cost:g.cost,status:g.kind==='avatar'?'used':'pending'}]};
}
