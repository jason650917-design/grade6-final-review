import {expect,it} from 'vitest';
import {createInitialState} from '../context/StudyContext';
import {available,frame,names,keys} from './party';
import {answerMission,mockMission} from './missions';
import {levelAt} from './gamification';

it('opens all 20 level companions at the specified thresholds',()=>{
  const s=createInitialState();
  for(const k of ['pet','mount'] as const)names[k].forEach((_,i)=>{
    const xp=levelAt(i+(k==='pet'?1:3)).minXp;
    expect(available({...s,xp},k,i)).toBe(true);
    if(xp)expect(available({...s,xp:xp-1},k,i)).toBe(false);
  });
  expect(available(s,'pet',12)).toBe(false);
});
it('keeps the four spirits beyond the 100 recent awards',()=>{
  let s={...createInitialState(),dailyGoalQuestions:5};
  expect(available(s,'spirit',0)).toBe(false);
  for(let i=0;i<5;i++)s=answerMission(s,String(i),true,true,'day1');
  expect(available(s,'spirit',3)).toBe(false);
  for(let i=1;i<=102;i++)s=mockMission(s,10,9,'day'+i);
  expect(s.bonusHistory?.length).toBe(100);
  keys.forEach((_,i)=>expect(available(s,'spirit',i)).toBe(true));
});
it('uses distinct atlas cells for every companion',()=>{
  for(const k of ['pet','mount','spirit'] as const){
    expect(new Set(names[k].map((_,i)=>frame(k,i).box)).size).toBe(names[k].length);
  }
});
