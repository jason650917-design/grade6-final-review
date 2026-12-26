import { balance, STAR_SPIN_COST } from './rewards';
import type { StudyState } from '../types/study';
import { getLevelInfo } from './gamification';

const prizes = [
  {id:'restaurant', label:'餐廳券', icon:'🍽️', weight:5, color:'#FDBA74'},
  {id:'drink', label:'飲料券', icon:'🧋', weight:10, color:'#67E8F9'},
  {id:'out', label:'外食券', icon:'🍱', weight:10, color:'#FDA4AF'},
  {id:'rest', label:'多休息 10 分鐘', icon:'🌿', weight:35, color:'#6EE7B7'},
  {id:'tv', label:'看電視 20 分鐘', icon:'📺', weight:15, color:'#C4B5FD'},
  {id:'next', label:'下次再抽', icon:'🌙', weight:25, color:'#CBD5E1'},
] as const;

export const sectors = prizes.map((p,i) => {
  const start = prizes.slice(0,i).reduce((sum,v)=>sum+v.weight,0);
  return {...p,start,end:start+p.weight,angle:(start+p.weight/2)*3.6};
});

export const XP_STEP = 2000;
export type SpinSource = 'level' | 'xp' | 'stars';
export type Draw = {
  source?:SpinSource; // Older draws always used a level.
  starCost?:number;
  milestone?:number;
  level:number;
  prize:typeof prizes[number]['id'];
  date:number;
  usedAt?:number;
};

export function chances(s:StudyState) {
  const level = getLevelInfo(s.xp).level;
  const claimed = new Set((s.draws ?? [])
    .filter(d => (d.source ?? 'level') === 'level' && d.level >= 2 && d.level <= level)
    .map(d => d.level));
  let next = 2;
  while (claimed.has(next)) next++;
  return { count: level - 1 - claimed.size, next: next <= level ? next : undefined };
}

export function pickPrize(ticket:number) {
  if (!Number.isInteger(ticket) || ticket<0 || ticket>=100) throw new RangeError('Invalid ticket');
  return sectors.find(p=>ticket<p.end)!;
}

export function xpChances(s:StudyState) {
  const claimed = s.draws?.filter(d=>d.source==='xp').length ?? 0;
  return Math.max(0,Math.floor(s.xp/XP_STEP)-claimed);
}

export function newDraw(s:StudyState,source:SpinSource='level'):Draw | undefined {
  const level = source==='level' ? chances(s).next : getLevelInfo(s.xp).level;
  if (!level) return;
  if (source==='stars' && balance(s)<STAR_SPIN_COST) return;
  if (source==='xp' && !xpChances(s)) return;
  const cost = source==='stars' ? {starCost:STAR_SPIN_COST} :
    source==='xp' ? {milestone:(Math.floor(s.xp/XP_STEP)-xpChances(s)+1)*XP_STEP} : {};
  // Discard the uneven tail so each of the 100 tickets is equally likely.
  const byte = new Uint8Array(1);
  do { crypto.getRandomValues(byte); } while (byte[0]>=200);
  return {level,source,...cost,prize:pickPrize(byte[0]%100).id,date:Date.now()};
}

export function usePrize(s:StudyState,record:Draw,now:number):StudyState {

  if (!s.draws?.includes(record) || record.usedAt || record.prize==='next') return s;
  return {...s,draws:s.draws!.map(d=>d===record?{...d,usedAt:now}:d)};
}
