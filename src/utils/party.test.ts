import {expect,it} from 'vitest';
import {createInitialState} from '../context/StudyContext';
import {available,frame,names,journey,gain,requirement,select} from './party';
import {answerMission,mockMission} from './missions';
import {levelAt} from './gamification';
import {exportFullBackupJson,parseFullBackupJson} from './importExport';
import type {StudyState} from '../types/study';

const old:StudyState={...createInitialState(),xp:50000,stars:200,party:{pet:11,mount:7,spirit:3},
  medals:{correct:true,goal:true,repair:true,mock:true}};
it('ignores all pre-update unlocks and allows exactly one starter across categories',()=>{
  expect(journey(old).team).toEqual({});
  for(const k of ['pet','mount','spirit'] as const)names[k].forEach((_,i)=>{
    const s=select(old,k,i);
    expect(journey(s).xp).toBe(0);
    expect(available(s,k,i)).toBe(true);
    expect(s.xp).toBe(old.xp);
    expect(s.stars).toBe(old.stars);
    const copy=parseFullBackupJson(exportFullBackupJson(select(s,k))).state!;
    expect(select(copy,k==='pet'?'mount':'pet',0)).toBe(copy);
    expect(journey(select(copy,k,i)).claimed).toHaveLength(1);
  });
});
it('requires both a new level and tasks before claiming every other partner',()=>{
  let done:StudyState=old;
  for(let i=0;i<60;i++)done=answerMission(done,String(i),true,true,'today');
  done=mockMission(done,10,9,'today');
  for(const k of ['pet','mount','spirit'] as const)names[k].forEach((_,i)=>{
    const starter=k==='pet'?'mount':'pet';
    const lv=requirement(journey(done),k,i).level;
    const xp=levelAt(lv).minXp;
    const short=gain(select(done,starter,0),xp-1);
    expect(select(short,k,i)).toBe(short);
    const noTasks=gain(select(old,starter,0),xp);
    expect(select(noTasks,k,i)).toBe(noTasks);
    const ready=gain(short,1);
    expect(available(ready,k,i)).toBe(false);
    expect(available(select(ready,k,i),k,i)).toBe(true);
  });
});
it('counts new distinct answers only and rejects short mock runs',()=>{
  let s=old;
  for(let i=0;i<20;i++)s=answerMission(s,'one',true,true,String(i));
  expect(journey(s).correct).toEqual(['one']);
  expect(journey(mockMission(s,9,9,'today')).mock).toBe(false);
  expect(journey(mockMission(s,10,8,'today')).mock).toBe(false);
});
it('uses distinct atlas cells for every companion',()=>{
  for(const k of ['pet','mount','spirit'] as const){
    expect(new Set(names[k].map((_,i)=>frame(k,i).box)).size).toBe(names[k].length);
  }
});
