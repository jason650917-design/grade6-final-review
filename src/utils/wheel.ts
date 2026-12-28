import {extraSpins} from './guardians';
import { validPrizes, type Prize } from './family';
import { balance, STAR_SPIN_COST } from './rewards';
import type { StudyState } from '../types/study';
import { getLevelInfo } from './gamification';

export const prizes:Prize[] = [
  {id:'restaurant', label:'餐廳券', icon:'🍽️', weight:5, color:'#FDBA74'},
  {id:'drink', label:'飲料券', icon:'🧋', weight:10, color:'#67E8F9'},
  {id:'out', label:'外食券', icon:'🍱', weight:10, color:'#FDA4AF'},
  {id:'rest', label:'多休息 10 分鐘', icon:'🌿', weight:35, color:'#6EE7B7'},
  {id:'tv', label:'看電視 20 分鐘', icon:'📺', weight:15, color:'#C4B5FD'},
  {id:'next', label:'下次再抽', icon:'🌙', weight:25, color:'#CBD5E1'},
];

export function wheelFor(rows?:Prize[]) {
  const active = (rows && validPrizes(rows)?rows:prizes).filter(p=>p.weight>0);
  let offset=0;
  return active.map(p=>{
    const start=offset;
    offset+=p.weight;
    return {...p,start,end:offset,angle:(start+p.weight/2)*3.6};
  });
}
export const sectors=wheelFor();

export const XP_STEP = 2000;
export type SpinSource = 'level' | 'xp' | 'stars' | 'guardian';
export type Draw = {
  source?:SpinSource; // Older draws always used a level.
  starCost?:number;
  milestone?:number;
  level:number;
  prize:string;
  result?:{label:string;icon:string};
  date:number;
  usedAt?:number;
  requestedAt?:number;
  bonusStars?:number;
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

export function pickPrize(ticket:number,choices=sectors) {
  if (!Number.isInteger(ticket) || ticket<0 || ticket>=100) throw new RangeError('Invalid ticket');
  return choices.find(p=>ticket<p.end)!;
}

export function xpChances(s:StudyState) {
  const claimed = s.draws?.filter(d=>d.source==='xp').length ?? 0;
  return Math.max(0,Math.floor(s.xp/XP_STEP)-claimed);
}

export function isRetry(label?:string){
  return /^再抽(一|1)次([（(]\+?9顆?星星?[）)])?$/.test((label??'').normalize('NFKC').replace(/\s/g,''));
}

export function recordDraw(s:StudyState,draw:Draw):StudyState {
  if(s.draws?.includes(draw))return s;
  return {...s,stars:s.stars+(draw.bonusStars??0),draws:[...(s.draws??[]),draw]};
}

export function newDraw(s:StudyState,source:SpinSource='level'):Draw | undefined {
  const level = source==='level' ? chances(s).next : getLevelInfo(s.xp).level;
  if (!level) return;
  if (source==='guardian'&&!extraSpins(s))return;
  if (source==='stars' && balance(s)<STAR_SPIN_COST) return;
  if (source==='xp' && !xpChances(s)) return;
  const cost = source==='stars' ? {starCost:STAR_SPIN_COST} :
    source==='xp' ? {milestone:(Math.floor(s.xp/XP_STEP)-xpChances(s)+1)*XP_STEP} : {};
  // Discard the uneven tail so each of the 100 tickets is equally likely.
  const byte = new Uint8Array(1);
  do { crypto.getRandomValues(byte); } while (byte[0]>=200);
  const p=pickPrize(byte[0]%100,wheelFor(s.prizeList));
  const date=Date.now();
  const reward=isRetry(p.label)?{bonusStars:STAR_SPIN_COST,usedAt:date}:{};
  return {level,source,...cost,prize:p.id,result:{label:p.label,icon:p.icon},date,...reward};
}

export function usePrize(s:StudyState,record:Draw,now:number):StudyState {

  if (!s.draws?.includes(record) || record.usedAt || record.prize==='next') return s;
  const bonus=isRetry(record.result?.label)&&!record.bonusStars?STAR_SPIN_COST:0;
  return {...s,stars:s.stars+bonus,draws:s.draws.map(d=>d===record?
    {...d,usedAt:now,...(bonus?{bonusStars:bonus}:{})}:d)};
}
