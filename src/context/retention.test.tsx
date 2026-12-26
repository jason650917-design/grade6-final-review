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
