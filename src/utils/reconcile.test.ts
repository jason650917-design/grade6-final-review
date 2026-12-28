import {it,expect} from 'vitest';
import {createInitialState} from '../context/StudyContext';
import {cutoff,newRewards,reconcile} from './reconcile';
import {updateQuestionAttemptStat as answer} from './quizEngine';
import {dueIds} from './learning';
import type {QuizAttempt,Question} from '../types/study';
const quiz=(at:number):QuizAttempt=>({id:'quiz-'+at,completedAt:cutoff+at,mode:'practice',subjectId:'all',durationSeconds:1,unitBreakdown:{},unitIds:[],totalQuestions:1,correctCount:1,firstTryCorrectCount:1,maxCombo:1,earnedXp:10,earnedStars:3,score:100});
it('debits only the replay, including earned level stars, preserves gifts and never charges again',()=>{
 const s={...createInitialState(),xp:155,stars:107,totalAnswered:2,totalCorrect:2,questionStats:{a:answer(answer(undefined,true,cutoff+1),true,cutoff+3)},quizHistory:[quiz(4),quiz(2)],rewardedLevel:2,bonusHistory:[{day:'2026-12-28',kind:'level' as const,label:'升級 Lv.2',stars:1}]};
 const n=reconcile(s);
 expect(n).toMatchObject({xp:145,stars:103,rewardedLevel:1});
 expect(n.quizHistory).toEqual(s.quizHistory);
 expect(reconcile(n)).toBe(n);
});
it('does not guess missing stats or classify similar totals as duplicates',()=>{
 const s={...createInitialState(),xp:20,stars:6,totalAnswered:2,totalCorrect:2,quizHistory:[quiz(4),quiz(2)]};
 expect(reconcile(s)).toMatchObject({xp:20,stars:6});
 expect(reconcile({...s,questionStats:{a:answer(undefined,true,cutoff+1),b:answer(undefined,true,cutoff+3)}})).toMatchObject({xp:20,stars:6});
});
it('repairs old counters without changing prior rewards, keeping the next review and note',()=>{
 const s={...createInitialState(),totalAnswered:2,totalCorrect:1,questionStats:{a:answer(answer(undefined,false,1),true,2)},mistakes:{a:{questionId:'a',wrongCount:1,lastWrongAt:1,correctStreak:1,mastered:false,note:'abc',lastUserAnswer:'z'}}};
 const n=reconcile(s);
 expect(n.mistakes.a).toMatchObject({mastered:true,note:'abc'});
 expect(dueIds(n,[{id:'a'} as Question],86400002)).toEqual(['a']);
 expect(reconcile(n).xp).toBe(0);
 expect(reconcile({...s,masteryBonuses:['q:a']}).xp).toBe(0);
});
it('breaks paid combos at repeats and prevents empty mock farming',()=>{
 expect(newRewards('mock',[false,false])).toMatchObject({earnedXp:0,earnedStars:0});
 expect(newRewards('practice',[true,true,false,true,true])).toMatchObject({earnedXp:40,earnedStars:2});
});
it('preserves pre-cutoff and boundary rewards, cancels the prior audit and keeps later progress',()=>{
 const s={...createInitialState(),xp:130,stars:53,totalAnswered:3,totalCorrect:3,
   questionStats:{a:answer(answer(answer(undefined,true,cutoff-2),true,cutoff),true,cutoff+1)},
   quizHistory:[quiz(2),quiz(0),quiz(-1)]};
 const prior={...reconcile(s).rewardAudit!,cutoff:0,beforeXP:120,afterXP:100,beforeStars:50,afterStars:40};
 const n=reconcile({...s,rewardAudit:prior});
 expect(n).toMatchObject({xp:140,stars:60,totalAnswered:3,rewardAudit:{checked:1,restoreXP:20,restoreStars:10}});
 expect(reconcile(n)).toBe(n);
});
it('retains one legitimate correction across multiple identical sessions',()=>{
 const stat=answer(answer(answer(undefined,false,cutoff-10),true,cutoff+1),true,cutoff+3);
 const n=reconcile({...createInitialState(),totalAnswered:3,totalCorrect:2,stars:6,xp:30,
 questionStats:{q:stat},quizHistory:[4,2].map(at=>({...quiz(at),mode:'mistake' as const,firstTryCorrectCount:0,earnedXp:15}))});
 expect(n).toMatchObject({xp:15,stars:3,rewardAudit:{totalRepeat:1,extraStars:3}});
});
it('matches individual time windows even when unrelated earlier questions exist',()=>{
 const t=cutoff;
 const stat=answer(answer(answer(answer(undefined,false,t-30),true,t+1),true,t+3),true,t+5);
 const other=answer(answer(undefined,false,t-30),true,t-10);
 const n=reconcile({...createInitialState(),totalAnswered:8,totalCorrect:5,stars:9,xp:45,
 questionStats:{q:stat,r:other,z:other},quizHistory:[6,4,2].map(at=>({...quiz(at),mode:'mistake' as const,firstTryCorrectCount:0,earnedXp:15}))});
 expect(n.rewardAudit?.singleRepeats).toBeGreaterThanOrEqual(1);
 expect(n.stars).toBeLessThanOrEqual(6);
});
