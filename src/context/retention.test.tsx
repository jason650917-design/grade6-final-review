import { balance } from '../utils/rewards';
import { it, expect, vi, afterEach } from 'vitest';
import { act, render, cleanup } from '@testing-library/react';
import { StudyProvider, useStudy, createInitialState, STORAGE_KEY } from './StudyContext';

let ctx: ReturnType<typeof useStudy>;
function Probe() { ctx = useStudy(); return null; }
function openSite() {
  vi.stubGlobal('fetch',vi.fn(()=>new Promise(()=>{})));
  return render(<StudyProvider><Probe /></StudyProvider>);
}
afterEach(()=>{cleanup();localStorage.clear();vi.unstubAllGlobals()});
const a = STORAGE_KEY+'_anbo', b = STORAGE_KEY+'_anzhu';
const original = {...createInitialState('A'), xp: 123, stars: 38, totalAnswered: 31,
  masteredQuestionIds:['en115-01a-058'], perfectPaperIds:['en-115-01a'],
  quizHistory:[{id:'previous'}], mistakes:{'en115-03a-002':{lastUserAnswer:'oi',questionId:'en115-03a-002',note:'保留筆記',wrongCount:1}}};
it('retains both existing profiles on load, switch, new answer and reload',()=>{
  localStorage.setItem(a,JSON.stringify(original));
  const other = JSON.stringify({...createInitialState('B'),stars:8});
  localStorage.setItem(b,other);
  const view = openSite();
  act(()=>ctx.switchProfile('anzhu'));
  expect(ctx.state.stars).toBe(8);
  act(()=>ctx.switchProfile('anbo'));
  expect(localStorage.getItem(a)).toBe(JSON.stringify(original));
  act(()=>ctx.recordAnswer('en115-01a-059','8:30',true));
  view.unmount();
  openSite();
  expect(ctx.state).toMatchObject({xp:123,stars:38,quizHistory:original.quizHistory,mistakes:original.mistakes,perfectPaperIds:original.perfectPaperIds});
  expect(ctx.state.masteredQuestionIds).toContain('en115-01a-058');
  expect(ctx.state.questionStats['en115-01a-059'].correctCount).toBe(1);
  expect(localStorage.getItem(b)).toBe(other);
});
it('reads a legacy profile without replacing the original',()=>{
  localStorage.setItem(STORAGE_KEY,JSON.stringify(original));
  openSite();
  expect(ctx.state.xp).toBe(123);
  act(()=>ctx.recordAnswer('en115-01a-059','8:30',true));
  expect(localStorage.getItem(STORAGE_KEY)).toBe(JSON.stringify(original));
  expect(JSON.parse(localStorage.getItem(a)!).stars).toBe(38);
});
it('never overwrites unreadable data',()=>{
  localStorage.setItem(a,'{');
  openSite();
  act(()=>ctx.recordAnswer('en115-01a-059','8:30',true));
  expect(localStorage.getItem(a)).toBe('{');
});

it('keeps rewards separate from XP, lifetime stars and the other profile',()=>{
  localStorage.setItem(a,JSON.stringify(original));
  const view = openSite();
  act(()=>ctx.reward({type:'select',id:'owl'}));
  expect(ctx.state.avatarId).toBeUndefined();
  act(()=>ctx.reward({type:'select',id:'fox'}));
  act(()=>ctx.reward({type:'select',id:'fox'}));
  act(()=>ctx.reward({type:'select',id:'meal'}));
  act(()=>ctx.reward({type:'select',id:'meal'}));
  expect(ctx.state.redemptions).toHaveLength(2);
  act(()=>ctx.switchProfile('anzhu'));
  expect(ctx.state.redemptions).toBeUndefined();
  act(()=>ctx.reward({type:'select',id:'fox'}));
  expect(ctx.state.avatarId).toBeUndefined();
  act(()=>ctx.switchProfile('anbo'));
  act(()=>ctx.reward({type:'cancelled',index:1}));
  act(()=>ctx.reward({type:'select',id:'meal'}));
  act(()=>ctx.reward({type:'used',index:2}));
  act(()=>ctx.reward({type:'cancelled',index:2}));
  view.unmount();
  openSite();
  expect(ctx.state).toMatchObject({stars:38,xp:123,avatarId:'fox',mistakes:original.mistakes});
  expect(ctx.state.redemptions?.map(r=>r.status)).toEqual(['used','cancelled','used']);
  expect(balance(ctx.state)).toBe(12);
});

it('settles individual missions, level bonuses and normal quiz earnings across reloads',()=>{
  localStorage.setItem(a,JSON.stringify({...createInitialState(),stars:20,xp:140,dailyGoalQuestions:5}));
  const v=openSite();
  act(()=>{
    for(let i=0;i<5;i++){
      ctx.recordAnswer('self'+i,'__SELF_PASS__',true,true);
      ctx.recordAnswer('skip'+i,'',false);
    }
  });
  expect(ctx.state.stars).toBe(20);
  act(()=>{
    for(let i=0;i<5;i++){
      ctx.recordAnswer('q'+i,'wrong',false);
      ctx.recordAnswer('q'+i,'right',true);
    }
    ctx.toggleFlashcardMastered('fc');
    ctx.toggleFlashcardMastered('fc');
    ctx.toggleFlashcardMastered('fc');
  });
  expect(ctx.state.xp).toBe(195);
  expect(ctx.state.stars).toBe(26);
  const attempt={id:'mock-123',mode:'mock' as const,subjectId:'all' as const,unitIds:[],totalQuestions:10,
    correctCount:9,gradedCount:10,gradedCorrect:9,score:90,durationSeconds:60,earnedXp:100,earnedStars:3,maxCombo:3,completedAt:Date.now(),unitBreakdown:{}};
  act(()=>{ctx.completeQuizSession(attempt);ctx.completeQuizSession(attempt)});
  expect(ctx.state.stars).toBe(33);
  expect(ctx.state.xp).toBe(295);
  expect(ctx.state.quizHistory).toHaveLength(1);
  v.unmount();openSite();
  expect(ctx.state.stars).toBe(33);
  act(()=>ctx.switchProfile('anzhu'));
  expect(ctx.state.bonusHistory).toBeUndefined();
  act(()=>ctx.switchProfile('anbo'));
  expect(ctx.state.bonusHistory).toHaveLength(5);
});
it('never pays a new attempt ID for an already credited question after 60 more quizzes and reload',()=>{
 localStorage.setItem(STORAGE_KEY+'_anbo',JSON.stringify(createInitialState()));
 openSite();
 const a={id:'once',mode:'practice' as const,subjectId:'all' as const,unitIds:[],totalQuestions:1,correctCount:1,gradedCount:1,gradedCorrect:1,score:100,durationSeconds:60,earnedXp:10,earnedStars:1,maxCombo:1,completedAt:Date.now(),unitBreakdown:{},credits:['one'],correctIds:['one'],questionIds:['one']};
 act(()=>{ctx.recordAnswer('one','A',true);ctx.completeQuizSession(a)});
 act(()=>{for(let i=0;i<61;i++)ctx.completeQuizSession({...a,id:'repeat'+i})});
 expect(ctx.state.quizHistory).toHaveLength(60);
 expect(ctx.state.xp).toBe(10);
 const stars=ctx.state.stars;
 cleanup();openSite();
 act(()=>{ctx.completeQuizSession(a);ctx.completeQuizSession({...a,id:'repeat-other'})});
 expect(ctx.state.xp).toBe(10);
 expect(ctx.state.stars).toBe(stars);
 expect(ctx.state.paidAnswers).toEqual(['one']);
 expect(ctx.state.guardians?.passes).toBe(0);
});
