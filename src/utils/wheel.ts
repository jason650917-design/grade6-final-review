import type { StudyState } from '../types/study';
import { getLevelInfo } from './gamification';

const prizes = [
  {id:'restaurant', label:'餐廳券', icon:'🍽️', weight:5, color:'#FDBA74'},
  {id:'drink', label:'飲料券', icon:'🧋', weight:10, color:'#67E8F9'},
  {id:'out', label:'外食券', icon:'🍱', weight:10, color:'#FDA4AF'},
  {id:'rest', label:'多休息 10 分鐘', icon:'🌿', weight:35, color:'#6EE7B7'},
  {id:'tv', label:'看電視 20 分鐘', icon:'📺', weight:20, color:'#C4B5FD'},
  {id:'next', label:'下次再抽', icon:'🌙', weight:20, color:'#CBD5E1'},
] as const;

export const sectors = prizes.map((p,i) => {
  const start = prizes.slice(0,i).reduce((sum,v)=>sum+v.weight,0);
  return {...p,start,end:start+p.weight,angle:(start+p.weight/2)*3.6};
});

export type Draw = {
  level:number;
  prize:typeof prizes[number]['id'];
  date:number;
  usedAt?:number;
};

export function chances(s:StudyState) {
  const level = getLevelInfo(s.xp).level;
  return Array.from({length:level-1},(_,i)=>i+2)
    .filter(n=>!s.draws?.some(d=>d.level===n));
}

export function pickPrize(ticket:number) {
  if (!Number.isInteger(ticket) || ticket<0 || ticket>=100) throw new RangeError('Invalid ticket');
  return sectors.find(p=>ticket<p.end)!;
}

export function newDraw(s:StudyState):Draw | undefined {
  const level = chances(s)[0];
  if (!level) return;
  // Discard the uneven tail so each of the 100 tickets is equally likely.
  const byte = new Uint8Array(1);
  do { crypto.getRandomValues(byte); } while (byte[0]>=200);
  return {level,prize:pickPrize(byte[0]%100).id,date:Date.now()};
}

export function usePrize(s:StudyState,level:number,now:number):StudyState {
  const record = s.draws?.find(d=>d.level===level);
  if (!record || record.usedAt || record.prize==='next') return s;
  return {...s,draws:s.draws!.map(d=>d===record?{...d,usedAt:now}:d)};
}
