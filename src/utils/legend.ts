import type {StudyState,QuizAttempt} from '../types/study';
import type {Prize} from './family';
import {dayOf} from './learning';

export const policy={days:7,count:100,accuracy:85,cooldown:30,odds:30};
export type Policy=typeof policy;
export const limits={days:7,count:5000,accuracy:100,cooldown:365,odds:100};
export function validPolicy(p:Policy){
  return (Object.keys(policy) as (keyof Policy)[]).every(k=>Number.isInteger(p?.[k])&&p[k]>=1&&p[k]<=limits[k]);
}
export function restaurant(p:{id:string;label:string}){
  return p.id==='restaurant'||/餐廳[券卷]/.test(p.label.replace(/\s/g,''));
}
export function isMeal(d:NonNullable<StudyState['draws']>[number]){
  return restaurant({id:d.prize,label:d.result?.label??''});
}
export function prepMock(a:QuizAttempt){
  return a.mode==='mock'&&a.isFullPaperRun&&!a.partial&&a.gradedCount===a.totalQuestions&&
    !!a.paperId&&/^(prep-|ma-priv-)/.test(a.paperId)&&a.totalQuestions>=8;
}
export function eligibility(s:StudyState,rows:Prize[],now=Date.now()){
  const item=rows.find(restaurant);
  const config=item?.policy??policy;
  const today=dayOf(now);
  const stats=Object.values(s.questionStats??{}).filter(q=>q.attempts>0&&!q.ungraded&&q.firstAttemptAt>0&&q.firstAttemptAt<=now);
  const recent=stats.filter(q=>dayOf(q.firstAttemptAt)>today-7);
  const rate=(a:typeof stats)=>a.length?Math.floor(100*a.filter(q=>q.firstTryCorrect).length/a.length):0;
  const streak=s.lastStudyDate&&dayOf(Date.parse(s.lastStudyDate))>=today-1&&dayOf(Date.parse(s.lastStudyDate))<=today?s.dailyStreak:0;
  const wrong=Object.values(s.mistakes??{});
  const repair=wrong.length?Math.floor(wrong.filter(m=>m.mastered).length*100/wrong.length):100;
  const mocks=new Set([...(s.completedMocks??[]),...(s.quizHistory??[]).filter(prepMock).map(a=>a.paperId!)]).size;
  const meals=(s.draws??[]).filter(isMeal);
  const last=meals.reduce((n,d)=>Math.max(n,d.date),0);
  const until=last?last+config.cooldown*86400000:0;
  const unlocked=!!item?.weight&&until<=now;
  const claimed=meals.some(d=>d.source==='legend');
  const accuracy=rate(recent),overall=rate(stats);
  return {config,until,claimed,streak,accuracy,overall,repair,mocks,total:stats.length,recent:recent.length,
    eligible:unlocked&&streak>=config.days&&recent.length>=config.count&&accuracy>=config.accuracy,
    legend:unlocked&&!claimed&&streak>=30&&stats.length>=1000&&overall>=90&&repair>=95&&mocks>=10};
}
