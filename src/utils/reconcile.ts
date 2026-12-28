import type {StudyState,QuizAttempt} from '../types/study';
import {BUILTIN_QUESTIONS} from '../data';
import {calculateQuizRewards} from './quizEngine';
import {getLevelInfo} from './gamification';
import {levelStars} from './missions';

export type Adjustment={id:string;repeat:number;xp:number;stars:number};
export type Audit={matched?:boolean;singles?:number;singleRepeats?:number;beforeXP:number;beforeStars:number;afterXP:number;afterStars:number;checked:number;missing:number;repaired:number;cutoff:number;restoreXP:number;restoreStars:number;valid:boolean;firstAt?:number;lastAt?:number;levelDebit:number;extraStars:number;rows:Adjustment[];extraXP:number;totalRepeat:number};

// Preserve the original score. An already rewarded answer breaks a paid combo.
export function rewardFor(mode:QuizAttempt['mode'],total:number,correct:number,combo:number){
  return correct===0?{earnedXp:0,earnedStars:0}:calculateQuizRewards({mode,totalQuestions:total,correctCount:correct,maxCombo:combo});
}
export function newRewards(mode:QuizAttempt['mode'],results:boolean[]){
  let run=0,best=0,count=0;
  for(const right of results){
    if(right){count++;best=Math.max(best,++run)}else run=0;
  }
  return {...rewardFor(mode,results.length,count,best),count};
}

export const cutoff=Date.parse('2026-12-28T18:00:00+08:00');
const end=Date.parse('2026-12-29T00:00:00+08:00');

// Maximum amount legitimately payable with at most N distinct first successes.
// Optimise XP and stars separately to avoid guessing which summary had a replay.
function bestPayable(list:{q:QuizAttempt;cap:number}[],n:number){
  const count=list.reduce((a,b)=>a+b.cap,0);
  if(count<=n||count>6000)return {extraXP:0,extraStars:0};
  const xp=new Float64Array(n+1),stars=new Float64Array(n+1);
  let paidXP=0,paidStars=0;
  for(const {q,cap} of list){
    const options=Array.from({length:cap+1},(_,k)=>rewardFor(q.mode,q.totalQuestions,k,Math.min(q.maxCombo,k)));
    paidXP+=options[cap].earnedXp;paidStars+=options[cap].earnedStars;
    for(let i=n;i>0;i--)for(let k=1;k<=i&&k<=cap;k++){
      xp[i]=Math.max(xp[i],xp[i-k]+options[k].earnedXp);
      stars[i]=Math.max(stars[i],stars[i-k]+options[k].earnedStars);
    }
  }
  return {extraXP:paidXP-xp[n],extraStars:paidStars-stars[n]};
}

export function reconcile(input:StudyState):StudyState{
  const prior=input.rewardAudit;
  if(prior?.matched&&prior.cutoff===cutoff)return input;
  // Reverse the net effect of the superseded audit, not the account itself.
  const restoreXP=prior?prior.beforeXP-prior.afterXP:0;
  const restoreStars=prior?prior.beforeStars-prior.afterStars:0;
  const s={...input,xp:input.xp+restoreXP,stars:input.stars+restoreStars};
  if(prior?.levelDebit)s.rewardedLevel=Math.max(s.rewardedLevel??1,getLevelInfo(prior.beforeXP).level);
  const stats=Object.values(s.questionStats??{});
  const history=s.quizHistory.filter(q=>Number.isSafeInteger(q.completedAt)&&q.completedAt>cutoff&&q.completedAt<end&&
    q.totalQuestions>0&&q.correctCount>=0&&q.correctCount<=q.totalQuestions&&q.maxCombo>=0&&q.maxCombo<=q.correctCount&&
    q.earnedXp>=0&&q.earnedStars>=0&&!q.credits).sort((a,b)=>a.completedAt-b.completedAt);
  const mistakes={...s.mistakes};
  let repaired=prior?.repaired??0;
  for(const [id,m] of Object.entries(mistakes)){
    if(m.correctStreak>0&&!m.mastered){mistakes[id]={...m,mastered:true,reviewStep:m.reviewStep??0};repaired++}
  }
  if(!history.length&&!repaired&&!prior)return input;
  const valid=stats.length>0&&stats.every(v=>v.firstAttemptAt>0&&v.lastAttemptAt>=v.firstAttemptAt&&v.correctCount+v.wrongCount===v.attempts)
    &&stats.reduce((n,v)=>n+v.correctCount,0)===s.totalCorrect&&stats.reduce((n,v)=>n+v.attempts,0)===s.totalAnswered
    &&history.reduce((n,q)=>n+q.correctCount,0)<=s.totalCorrect;
  const units=new Map(BUILTIN_QUESTIONS.map(q=>[q.id,q.unitId]));
  const candidates=Object.entries(s.questionStats??{}).filter(([,v])=>v.correctCount>0).map(([id,v])=>({...v,id,unit:units.get(id)}));
  const choices=new Map<string,string[]>();
  const rows:Adjustment[]=[],list:{q:QuizAttempt;cap:number}[]=[];
  let prev=Math.max(0,...s.quizHistory.filter(q=>q.completedAt<=cutoff).map(q=>q.completedAt));
  // With a truncated history never assume that a session began at 18:00.
  const low=prev;
  const possible=(lo:number,hi:number)=>candidates.filter(v=>{
    if(v.firstTryCorrect)return v.firstAttemptAt>=lo&&v.firstAttemptAt<=hi;
    if(v.correctCount===1&&v.lastCorrect)return v.lastAttemptAt>=lo&&v.lastAttemptAt<=hi;
    return v.firstAttemptAt<=hi&&v.lastAttemptAt>=lo;
  });
  for(const q of history){
    const original=calculateQuizRewards(q);
    if(q.earnedXp!==original.earnedXp||q.earnedStars!==original.earnedStars)continue;
    let cap=q.correctCount;
    if(valid){
      const pool=possible(prev,q.completedAt).filter(v=>!v.unit||!q.unitIds?.length||q.unitIds.includes(v.unit));
      choices.set(q.id,pool.filter(v=>q.firstTryCorrectCount==null||
        (v.firstTryCorrect?q.firstTryCorrectCount>0:q.firstTryCorrectCount<q.correctCount)).map(v=>v.id));
      const first=pool.filter(v=>v.firstTryCorrect).length;
      const f=q.firstTryCorrectCount;
      cap=f!=null&&f>=0&&f<=q.correctCount?Math.min(f,first)+Math.min(q.correctCount-f,pool.length-first):Math.min(pool.length,q.correctCount);
    }
    prev=q.completedAt;
    const max=rewardFor(q.mode,q.totalQuestions,cap,Math.min(q.maxCombo,cap));
    const row={id:q.id,repeat:q.correctCount-cap,xp:q.earnedXp-max.earnedXp,stars:q.earnedStars-max.earnedStars};
    list.push({q,cap});
    if(row.xp||row.stars||row.repeat)rows.push(row);
  }
  // Count first-try successes separately from corrections across the whole interval.
  const pool=possible(low,prev),first=pool.filter(v=>v.firstTryCorrect).length;
  let firstCap=0,retryCap=0;
  for(const {q,cap} of list){
    const f=q.firstTryCorrectCount;
    firstCap+=Math.min(cap,f??cap);
    retryCap+=Math.min(cap,f==null?cap:q.correctCount-f);
  }
  const sum=list.reduce((n,r)=>n+r.cap,0);
  // Match each potentially payable answer to a different question. If IDs
  // were not recorded, allow every plausible candidate, never assume the
  // specific identity of a repeated question from a score alone.
  function maxUnique(group:typeof list){
    const slots:string[][]=[];
    for(const {q,cap} of group){
      if(slots.length+cap>1500)return group.reduce((n,item)=>n+item.cap,0);
      for(let i=0;i<cap;i++)slots.push(choices.get(q.id)??[]);
    }
    const owner=new Map<string,number>();
    function assign(i:number,seen:Set<string>):boolean{
      for(const id of slots[i]){
        if(seen.has(id))continue;
        seen.add(id);
        const j=owner.get(id);
        if(j==null||assign(j,seen)){owner.set(id,i);return true}
      }
      return false;
    }
    slots.forEach((_,i)=>assign(i,new Set()));
    return owner.size;
  }
  const unique=valid?Math.min(sum,maxUnique(list),Math.min(first,firstCap)+Math.min(pool.length-first,retryCap)):sum;
  const singles=list.filter(r=>r.q.totalQuestions===1);
  const singlesMax=valid?maxUnique(singles):singles.reduce((n,r)=>n+r.cap,0);
  const singleRepeats=singles.reduce((n,r)=>n+r.q.correctCount,0)-singlesMax;
  const solo=bestPayable(singles,singlesMax),all=bestPayable(list,unique);
  const extraXP=Math.max(solo.extraXP,all.extraXP),extraStars=Math.max(solo.extraStars,all.extraStars);
  const debit=rows.reduce((n,r)=>n+r.xp,extraXP);
  const xp=Math.max(0,s.xp-debit);
  const level=getLevelInfo(xp).level;
  let levelDebit=0;
  // Levels crossed solely through the audited sessions must have been paid after cutoff.
  const baseline=s.xp-list.reduce((n,r)=>n+r.q.earnedXp,0);
  const revoked=new Set<number>();
  for(const b of s.bonusHistory??[]){
    const match=b.day==='2026-12-28'&&b.kind==='level'&&/^升級 Lv\.(\d+)(?:～(\d+))?$/.exec(b.label);
    if(!match)continue;
    const from=Number(match[1]),to=Number(match[2]??from);
    if(from<2||to<from||to>(s.rewardedLevel??0)||to-from>1000)continue;
    for(let i=Math.max(from,level+1,getLevelInfo(baseline).level+1);i<=to;i++)if(!revoked.has(i)){revoked.add(i);levelDebit+=levelStars(i)}
  }
  const stars=Math.max(0,s.stars-levelDebit-extraStars-rows.reduce((n,r)=>n+r.stars,0));
  const next={...s,xp,mistakes,stars};
  if(s.journey)next.journey={...s.journey,xp:Math.max(0,s.journey.xp+xp-input.xp)};
  while(next.rewardedLevel&&revoked.has(next.rewardedLevel))next.rewardedLevel--;
  const totalRepeat=list.reduce((n,r)=>n+r.q.correctCount,0)-unique;
  return {...next,rewardAudit:{cutoff,matched:true,singles:singles.length,singleRepeats,
    restoreXP:prior?.cutoff===cutoff?prior.restoreXP:restoreXP,restoreStars:prior?.cutoff===cutoff?prior.restoreStars:restoreStars,beforeXP:s.xp,beforeStars:s.stars,afterXP:xp,afterStars:stars,checked:list.length,
    missing:history.length-list.length,repaired,levelDebit,rows,extraXP,extraStars,totalRepeat,valid,firstAt:history[0]?.completedAt,lastAt:history[history.length-1]?.completedAt}};
}
