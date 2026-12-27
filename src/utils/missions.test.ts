import {expect,it} from 'vitest';
import {createInitialState} from '../context/StudyContext';
import {payLevels,levelStars,answerMission,mockMission,progress} from './missions';
import {chances,xpChances} from './wheel';
const day='2026-12-27';
it('scales with the XP gap and pays all crossed levels once, excluding the previous level',()=>{
  expect([2,3,4,5,6,7,8,9,10,11,12].map(levelStars)).toEqual([1,2,2,3,4,5,6,7,8,9,10]);
  const s=payLevels({...createInitialState(),xp:4400},2200,day);
  expect(s.stars).toBe(11);
  expect(chances(s).count).toBe(7);
  expect(xpChances(s)).toBe(2);
  expect(payLevels(s,2200,day)).toBe(s);
});
it('pays individual goals, correct answers and corrections once a day per distinct ID',()=>{
  let s=createInitialState();
  for(let i=0;i<30;i++)s=answerMission(s,'same',true,true,day);
  expect(s.stars).toBe(0);
  for(let i=0;i<14;i++)s=answerMission(s,'new'+i,true,true,day);
  expect(s.stars).toBe(7);
  expect(s.missions?.paid).toEqual({goal:3,correct:1,repair:3});
  s=answerMission({...s,dailyGoalQuestions:5},'another',true,true,day);
  expect(s.stars).toBe(7);
  expect(progress(s,day).goal).toBe(15);
  for(let i=0;i<5;i++)s=answerMission(s,'new'+i,true,false,'2026-12-28');
  expect(s.stars).toBe(9);
  expect(s.bonusHistory).toHaveLength(5);
});
it('excludes short mock exams, and never rounds a lower score up to 90',()=>{
  const s=createInitialState();
  expect(mockMission(s,9,9,day)).toBe(s);
  expect(mockMission(s,39,35,day).stars).toBe(0);
  expect(mockMission(mockMission(s,10,9,day),20,20,day).stars).toBe(4);
});
