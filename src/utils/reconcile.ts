import type {StudyState,QuizAttempt} from '../types/study';
import {calculateQuizRewards} from './quizEngine';
import {getLevelInfo,getTodayDateString} from './gamification';
import {levelStars,payLevels} from './missions';

export type Adjustment={id:string;repeat:number;xp:number;stars:number};
export type Audit={beforeXP:number;beforeStars:number;afterXP:number;afterStars:number;checked:number;missing:number;repaired:number;bonus:number;levelDebit:number;missionDebit:number;rows:Adjustment[];unassigned:number;extraXP:number;totalRepeat:number};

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

// Old summaries lack question IDs. Use upper bounds on unique correct answers,
// never assign an uncertain repeat to a particular test, combo or star tier.
export function reconcile(s:StudyState):StudyState{
  if(s.rewardAudit)return s;
  const stats=Object.values(s.questionStats??{});
  const history=s.quizHistory.filter(q=>Number.isSafeInteger(q.completedAt)&&q.totalQuestions>0&&
    q.correctCount>=0&&q.correctCount<=q.totalQuestions&&q.maxCombo>=0&&q.maxCombo<=q.correctCount&&
    q.earnedXp>=0&&q.earnedStars>=0&&!q.credits).sort((a,b)=>a.completedAt-b.completedAt);
  const mistakes={...s.mistakes},paid=new Set(s.masteryBonuses??[]);
  let repaired=0,bonus=0;
  for(const [id,m] of Object.entries(mistakes)){
    if(!(m.correctStreak>0)||m.mastered&&m.reviewStep==null)continue;
    if(!m.mastered){mistakes[id]={...m,mastered:true,reviewStep:m.reviewStep??0};repaired++}
    if(!paid.has('q:'+id)&&s.questionStats[id]?.correctCount>0&&!s.questionStats[id]?.firstTryCorrect){
      paid.add('q:'+id);bonus+=10;
    }
  }
  if(!history.length&&!repaired&&!bonus)return s;
  const valid=stats.length>0&&stats.every(v=>v.firstAttemptAt>0&&v.lastAttemptAt>=v.firstAttemptAt&&v.correctCount+v.wrongCount===v.attempts)
    &&stats.reduce((n,v)=>n+v.correctCount,0)===s.totalCorrect&&stats.reduce((n,v)=>n+v.attempts,0)===s.totalAnswered
    &&history.reduce((n,q)=>n+q.correctCount,0)<=s.totalCorrect;
  const correct=stats.filter(v=>v.correctCount>0);
  const totalRepeat=correct.reduce((n,v)=>n+v.correctCount-1,0);
  const rows:Adjustment[]=[];
  const uniqueCap=correct.length;
  let prev=0,credited=0,checked=0;
  for(const q of history){
    const original=calculateQuizRewards(q);
    if(q.earnedXp!==original.earnedXp||q.earnedStars!==original.earnedStars)continue;
    checked++;
    let cap=q.correctCount;
    if(valid){
      const first=correct.filter(v=>v.firstTryCorrect&&v.firstAttemptAt>=prev&&v.firstAttemptAt<=q.completedAt).length;
      const retry=correct.filter(v=>!v.firstTryCorrect&&v.lastAttemptAt>=prev&&(v.correctCount===1&&v.lastCorrect?v.lastAttemptAt:v.firstAttemptAt)<=q.completedAt).length;
      const f=q.firstTryCorrectCount;
      cap=f!=null&&f>=0&&f<=q.correctCount?Math.min(f,first)+Math.min(q.correctCount-f,retry):Math.min(first+retry,q.correctCount);
    }
    prev=q.completedAt;
    const max=rewardFor(q.mode,q.totalQuestions,cap,Math.min(q.maxCombo,cap));
    const row={id:q.id,repeat:q.correctCount-cap,xp:q.earnedXp-max.earnedXp,stars:q.earnedStars-max.earnedStars};
    credited+=cap;
    if(row.xp||row.stars||row.repeat)rows.push(row);
  }
  const extraXP=valid?10*Math.max(0,credited-uniqueCap):0;
  // The daily records have no question list for older days. Only reverse
  // bonuses if even the most generous possible unique count falls short.
  let missionDebit=0;
  if(valid&&totalRepeat)for(const b of s.bonusHistory??[]){
    if(b.kind==='level')continue;
    const lives=stats.filter(v=>getTodayDateString(new Date(v.firstAttemptAt))<=b.day&&getTodayDateString(new Date(v.lastAttemptAt))>=b.day);
    const possible=lives.filter(v=>v.correctCount>0&&(v.firstTryCorrect?
      getTodayDateString(new Date(v.firstAttemptAt))===b.day:
      v.correctCount>1||!v.lastCorrect||getTodayDateString(new Date(v.lastAttemptAt))===b.day));
    const goal=Number(/^練習 (\d+) 道不同的題目$/.exec(b.label)?.[1]);
    const canParticipate=new Set([...possible,...lives.filter(v=>getTodayDateString(new Date(v.firstAttemptAt))===b.day)]);
    if((b.kind==='correct'&&possible.length<5)||(b.kind==='repair'&&possible.filter(v=>!v.firstTryCorrect).length<3)||
       (b.kind==='mock'&&possible.length<9)||(b.kind==='goal'&&goal>0&&canParticipate.size<goal))missionDebit+=b.stars;
  }
  const debit=rows.reduce((n,r)=>n+r.xp,extraXP);
  const xp=Math.max(0,s.xp-debit+bonus);
  const level=getLevelInfo(xp).level;
  let levelDebit=0;
  const revoked=new Set<number>();
  for(const b of s.bonusHistory??[]){
    const match=b.kind==='level'&&/^升級 Lv\.(\d+)(?:～(\d+))?$/.exec(b.label);
    if(!match)continue;
    const from=Number(match[1]),to=Number(match[2]??from);
    if(from<2||to<from||to>(s.rewardedLevel??0)||to-from>1000)continue;
    for(let i=Math.max(from,level+1);i<=to;i++)if(!revoked.has(i)){revoked.add(i);levelDebit+=levelStars(i)}
  }
  let next={...s,xp,mistakes,masteryBonuses:[...paid],
    stars:Math.max(0,s.stars-missionDebit-levelDebit-rows.reduce((n,r)=>n+r.stars,0))};
  if(s.journey)next.journey={...s.journey,xp:Math.max(0,s.journey.xp+xp-s.xp)};
  while(next.rewardedLevel&&revoked.has(next.rewardedLevel))next.rewardedLevel--;
  const settled=xp>s.xp?payLevels(next,s.xp):next;
  return {...settled,rewardAudit:{beforeXP:s.xp,beforeStars:s.stars,afterXP:xp,afterStars:settled.stars,checked,
    missing:Math.max(0,s.totalAnswered-history.reduce((n,q)=>n+q.totalQuestions,0)),repaired,bonus,levelDebit,missionDebit,rows,extraXP,totalRepeat,
    unassigned:Math.max(0,totalRepeat-rows.reduce((n,r)=>n+r.repeat,0)-extraXP/10)}};
}
