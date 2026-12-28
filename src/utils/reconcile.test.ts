import {it,expect} from 'vitest';
import {createInitialState} from '../context/StudyContext';
import {newRewards,reconcile} from './reconcile';
import {updateQuestionAttemptStat as answer} from './quizEngine';
import {dueIds} from './learning';
import type {QuizAttempt,Question} from '../types/study';
const quiz=(at:number):QuizAttempt=>({id:'quiz-'+at,completedAt:at,mode:'practice',subjectId:'all',durationSeconds:1,unitBreakdown:{},unitIds:[],totalQuestions:1,correctCount:1,firstTryCorrectCount:1,maxCombo:1,earnedXp:10,earnedStars:3,score:100});
it('debits only the replay, including earned level stars, preserves gifts and never charges again',()=>{
 const s={...createInitialState(),xp:155,stars:107,totalAnswered:2,totalCorrect:2,questionStats:{a:answer(answer(undefined,true,1),true,3)},quizHistory:[quiz(4),quiz(2)],rewardedLevel:2,bonusHistory:[{day:'2026-12-28',kind:'level' as const,label:'升級 Lv.2',stars:1}]};
 const n=reconcile(s);
 expect(n).toMatchObject({xp:145,stars:103,rewardedLevel:1});
 expect(n.quizHistory).toEqual(s.quizHistory);
 expect(reconcile(n)).toBe(n);
});
it('does not guess missing stats or classify similar totals as duplicates',()=>{
 const s={...createInitialState(),xp:20,stars:6,totalAnswered:2,totalCorrect:2,quizHistory:[quiz(4),quiz(2)]};
 expect(reconcile(s)).toMatchObject({xp:20,stars:6});
 expect(reconcile({...s,questionStats:{a:answer(undefined,true,1),b:answer(undefined,true,3)}})).toMatchObject({xp:20,stars:6});
});
it('restores a missed correction once, keeping the next review and note',()=>{
 const s={...createInitialState(),totalAnswered:2,totalCorrect:1,questionStats:{a:answer(answer(undefined,false,1),true,2)},mistakes:{a:{questionId:'a',wrongCount:1,lastWrongAt:1,correctStreak:1,mastered:false,note:'abc',lastUserAnswer:'z'}}};
 const n=reconcile(s);
 expect(n.mistakes.a).toMatchObject({mastered:true,note:'abc'});
 expect(dueIds(n,[{id:'a'} as Question],86400002)).toEqual(['a']);
 expect(reconcile(n).xp).toBe(10);
 expect(reconcile({...s,masteryBonuses:['q:a']}).xp).toBe(0);
});
it('breaks paid combos at repeats and prevents empty mock farming',()=>{
 expect(newRewards('mock',[false,false])).toMatchObject({earnedXp:0,earnedStars:0});
 expect(newRewards('practice',[true,true,false,true,true])).toMatchObject({earnedXp:40,earnedStars:2});
});
it('reverses proven replay mission payouts but retains first-day rewards',()=>{
 const a=new Date(2026,11,21,12).getTime(),b=a+86400000;
 const stats=Object.fromEntries([1,2,3,4,5].map(i=>[i,answer(answer(undefined,true,a),true,b)]));
 const n=reconcile({...createInitialState(),totalAnswered:10,totalCorrect:10,stars:8,xp:20,questionStats:stats,
  quizHistory:[quiz(b+1),quiz(a+1)],bonusHistory:['2026-12-21','2026-12-22'].map(day=>({day,kind:'correct',label:'答對 5 道不同的題目',stars:1}))});
 expect(n.rewardAudit?.missionDebit).toBe(1);
});
