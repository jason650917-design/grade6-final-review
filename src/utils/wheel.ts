import {eligibility,restaurant,isMeal} from './legend';
import {extraSpins} from './guardians';
import { validPrizes, type Prize } from './family';
import { balance, STAR_SPIN_COST } from './rewards';
import type { StudyState } from '../types/study';
import { getLevelInfo } from './gamification';

export const prizes:Prize[] = [
  {id:'restaurant', label:'餐廳券', icon:'🍽️', weight:1, color:'#FDBA74'},
  {id:'drink', label:'飲料券', icon:'🧋', weight:3, color:'#67E8F9'},
  {id:'out', label:'外食券', icon:'🍱', weight:2, color:'#FDA4AF'},
  {id:'rest', label:'多休息 10 分鐘', icon:'🌿', weight:25, color:'#6EE7B7'},
  {id:'tv', label:'看電視 20 分鐘', icon:'📺', weight:10, color:'#C4B5FD'},
  {id:'star3', label:'獲得 3 顆星星', icon:'⭐', weight:20, color:'#FCD34D'},
  {id:'retry', label:'再抽一次', icon:'🎁', weight:9, color:'#FDE68A'},
  {id:'next', label:'下次再抽', icon:'🌙', weight:30, color:'#CBD5E1'},
];

export function settings(rows?:Prize[]){
  if(!rows||!validPrizes(rows))return prizes;
  if(rows.length===6&&!rows.some(p=>p.policy)&&rows.every((p,i)=>p.id===['restaurant','drink','out','rest','tv','next'][i]&&p.weight===[5,10,10,35,15,25][i]))return prizes;
  const meal=rows.find(restaurant);
  // Preserve household custom prizes, moving only excess challenge weight to misses.
  if(!meal||meal.weight<=1)return rows;
  const rest=rows.some(p=>p.id==='next')?rows:[...rows,{...prizes[7],weight:0}];
  return rest.map(p=>p===meal?{...p,weight:1}:p.id==='next'?{...p,weight:p.weight+meal.weight-1}:p);
}
export function wheelFor(rows?:Prize[]) {
  const active = settings(rows).filter(p=>p.weight>0);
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
  receipt?:string;
  challenge?:'locked'|'retry'|'won';
  source?:SpinSource|'legend'; // Older draws always used a level.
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
  if(s.draws?.some(d=>d===draw||(draw.receipt&&d.receipt===draw.receipt)||
    ((d.source??'level')==='level'&&(draw.source??'level')==='level'&&d.level===draw.level)||
    (draw.source==='xp'&&d.source==='xp'&&d.milestone===draw.milestone)||
    (draw.source==='legend'&&d.source==='legend')))return s;
  if(draw.receipt&&draw.receipt!==ticketId(s,draw.source??'level'))return s;
  if(isMeal(draw)){
    const gate=eligibility(s,settings(s.prizeList),draw.date);
    if(draw.source==='legend'?!gate.legend:!gate.eligible)return s;
  }
  return {...s,stars:s.stars+(draw.bonusStars??0),draws:[...(s.draws??[]),draw]};
}

function ticketId(s:StudyState,source:SpinSource|'legend'){
  return source+':'+(s.draws?.length??0);
}
function random100(){
  const byte=new Uint8Array(1);
  do { crypto.getRandomValues(byte); } while(byte[0]>=200);
  return byte[0]%100;
}
export function newDraw(s:StudyState,source:SpinSource|'legend'='level'):Draw | undefined {
  const date=Date.now(),receipt=ticketId(s,source);
  const rows=settings(s.prizeList);
  if(source==='legend'){
    if(!eligibility(s,rows,date).legend)return;
    return {date,receipt,source,level:getLevelInfo(s.xp).level,prize:'restaurant',result:{label:'餐廳券',icon:'🍽️'}};
  }
  const level = source==='level' ? chances(s).next : getLevelInfo(s.xp).level;
  if (!level) return;
  if (source==='guardian'&&!extraSpins(s))return;
  if (source==='stars' && balance(s)<STAR_SPIN_COST) return;
  if (source==='xp' && !xpChances(s)) return;
  const cost = source==='stars' ? {starCost:STAR_SPIN_COST} :
    source==='xp' ? {milestone:(Math.floor(s.xp/XP_STEP)-xpChances(s)+1)*XP_STEP} : {};
  let p:Prize=pickPrize(random100(),wheelFor(rows));
  let challenge:Draw['challenge'];
  if(restaurant(p)){
    const gate=eligibility(s,rows,date);
    challenge=!gate.eligible?'locked':random100()<gate.config.odds?'won':'retry';
    if(challenge==='locked')p=prizes[7];
    if(challenge==='retry')p=prizes[6];
  }
  const bonus=isRetry(p.label)?STAR_SPIN_COST:p.id==='star3'?3:0;
  return {level,source,...cost,receipt,challenge,prize:p.id,result:{label:p.label,icon:p.icon},date,
    ...(bonus?{bonusStars:bonus,usedAt:date}:{})};
}

export function usePrize(s:StudyState,record:Draw,now:number):StudyState {

  if (!s.draws?.includes(record) || record.usedAt || record.prize==='next') return s;
  const bonus=isRetry(record.result?.label)&&!record.bonusStars?STAR_SPIN_COST:0;
  return {...s,stars:s.stars+bonus,draws:s.draws.map(d=>d===record?
    {...d,usedAt:now,...(bonus?{bonusStars:bonus}:{})}:d)};
}
