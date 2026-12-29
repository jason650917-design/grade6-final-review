import {isRetry,newDraw,recordDraw,usePrize,type SpinSource} from './wheel';
import {validPrizes,type Prize} from './family';
import type {StudyState} from '../types/study';

export function commitWheel(s:StudyState,items:Prize[]|undefined,source:SpinSource|'legend'|undefined,index:number){
  if(source===undefined){
    const d=s.draws?.[index];
    if(!d||!Number.isSafeInteger(index)||(!d.requestedAt&&!isRetry(d.result?.label)))return;
    const next=usePrize(s,d,Date.now());
    return next===s?undefined:next;
  }
  if(!['level','xp','stars','guardian','legend'].includes(source))return;
  const input={...s,prizeList:items??s.prizeList};
  const draw=newDraw(input,source);
  if(!draw)return;
  const next=recordDraw(input,draw);
  if(input===next)return;
  return {...s,draws:next.draws,stars:next.stars};
}

// Ordinary sync may request or cancel a redemption, never mint or re-open a receipt.
export function intact(old:StudyState,next:StudyState){
  const a=old.draws??[],b=next.draws??[];
  if(!Array.isArray(b)||a.length!==b.length)return false;
  const stable=(d:typeof a[number])=>JSON.stringify({...d,requestedAt:undefined});
  if(a.some((d,i)=>stable(d)!==stable(b[i])))return false;
  for(const k of ['paidSessions','paidAnswers','completedMocks'] as const){
    if(next[k]&&!Array.isArray(next[k]))return false;
    const keys=new Set(next[k]);
    if(keys.size!==(next[k]?.length??0)||old[k]?.some(id=>!keys.has(id)))return false;
  }
  const sessions=new Set(old.paidSessions??old.quizHistory.map(q=>q.id));
  const known=new Set(old.quizHistory.map(q=>q.id));
  const answers=new Set(old.paidAnswers??old.quizHistory.flatMap(q=>q.credits??[]));
  for(const q of next.quizHistory){
    if(known.has(q.id))continue;
    if(sessions.has(q.id))return false;
    sessions.add(q.id);
    for(const id of q.credits??[]){
      if(answers.has(id))return false;
      answers.add(id);
    }
  }
  return true;
}
export {validPrizes};
