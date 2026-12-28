import type {StudyState,KeyFix,MistakeRecord,Question} from '../types/study';
export type Ruling={fix:KeyFix|null;at:number};
export const days=[1,3,7,14];
export const dayOf=(at:number)=>Math.floor((at+28800000)/86400000);
export function dueDay(m:MistakeRecord){return Math.max(dayOf(m.lastWrongAt)+(days[m.reviewStep??0]??Infinity),(m.reviewedDay??-1)+1)}
export function review(m:MistakeRecord,now:number){
  if(m.mastered)return {...m,correctStreak:m.correctStreak+1};
  const reviewStep=(m.reviewStep??0)+(dayOf(now)>=dueDay(m)?1:0);
  return {...m,correctStreak:m.correctStreak+1,reviewedDay:dayOf(now),reviewStep,mastered:reviewStep>=4};
}
export function dueIds(state:StudyState,pool:Question[],now:number){
  return pool.map(q=>q.id).filter(id=>{const m=state.mistakes[id];return m&&!m.mastered&&dueDay(m)<=dayOf(now)})
  .sort((a,b)=>dueDay(state.mistakes[a])-dueDay(state.mistakes[b]));
}
export function pending(s:StudyState,id:string,rules:Record<string,Ruling>){
  return (s.reports?.[id]?.at??0)>(rules[id]?.at??0);
}
export function progress(s:StudyState,pool:Question[]){
  const groups=new Map<string,{total:number;correct:number}>();
  for(const q of pool){
    const stat=s.questionStats?.[q.id];if(!stat?.attempts)continue;
    const g=groups.get(q.subjectId)??{total:0,correct:0};
    g.total+=stat.attempts;g.correct+=stat.correctCount;groups.set(q.subjectId,g);
  }
  return [...groups].sort((a,b)=>a[1].correct/a[1].total-b[1].correct/b[1].total);
}
