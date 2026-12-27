import {getLevelInfo,getTodayDateString,levelAt} from './gamification';
import {track,journey} from './party';
import type {StudyState} from '../types/study';

export type TaskId='correct'|'goal'|'repair'|'mock';
export interface DayProgress {
  day:string;
  answered:string[];
  correct:string[];
  fixed:string[];
  bestMock:number;
  paid:Partial<Record<TaskId,number>>;
  goal?:number;
}
export interface Bonus {day:string;label:string;stars:number;kind:TaskId|'level'}
export function progress(s:StudyState,day=getTodayDateString()):DayProgress{
  return s.missions?.day===day ? s.missions :
    {day,answered:[],correct:[],fixed:[],bestMock:0,paid:{}};
}
export function tasks(s:StudyState,p=progress(s)){
  const goal=p.goal??Math.max(5,Math.min(100,Math.ceil(s.dailyGoalQuestions)));
  return [
    {id:'correct',title:'答對 5 道不同的題目',value:p.correct.length,target:5,stars:1},
    {id:'goal',title:'練習 '+goal+' 道不同的題目',value:p.answered.length,target:goal,stars:Math.min(6,Math.ceil(goal/5))},
    {id:'repair',title:'訂正 3 道不同的錯題',value:p.fixed.length,target:3,stars:3},
    {id:'mock',title:'模考挑戰 90 分',value:p.bestMock,target:90,stars:4},
  ] as const;
}
function award(s:StudyState,b:Bonus):StudyState{
  const medals={...s.medals};
  for(const entry of [b,...(s.bonusHistory??[])])if(entry.kind!=="level")medals[entry.kind]=true;
  return {...s,medals,stars:s.stars+b.stars,bonusHistory:[b,...(s.bonusHistory??[])].slice(0,100)};
}
function settle(s:StudyState,p:DayProgress){
  let next=s;
  const paid={...p.paid};
  for(const t of tasks(s,p)){
    if(paid[t.id] || t.value<t.target)continue;
    paid[t.id]=t.stars;
    next=award(next,{day:p.day,kind:t.id,label:t.title,stars:t.stars});
    if(t.id==='goal')p={...p,goal:t.target};
  }
  return {...next,missions:{...p,paid}};
}
function addUnique(ids:string[],id:string,limit:number){
  return ids.length>=limit||ids.includes(id)?ids:[...ids,id];
}
export function answerMission(s:StudyState,id:string,right:boolean,repair:boolean,day:string){
  const p=progress(s,day);
  return settle(track(s,id,right,repair),{...p,answered:addUnique(p.answered,id,100),
    correct:right?addUnique(p.correct,id,5):p.correct,
    fixed:right&&repair?addUnique(p.fixed,id,3):p.fixed});
}
export function mockMission(s:StudyState,graded:number,correct:number,day:string){
  if(graded<10 || correct<0 || correct>graded)return s;
  const p=progress(s,day);
  if(correct*10>=graded*9)s={...s,journey:{...journey(s),mock:true}};
  return settle(s,{...p,bestMock:Math.max(p.bestMock,Math.floor(correct*100/graded))});
}
export function levelStars(n:number){
  return Math.ceil((levelAt(n).minXp-levelAt(n-1).minXp)/200);
}
export function payLevels(s:StudyState,previousXp:number,day=getTodayDateString()){
  const from=Math.max(getLevelInfo(previousXp).level,s.rewardedLevel??1);
  const to=getLevelInfo(s.xp).level;
  if(to<=from)return s;
  let stars=0;
  for(let lv=from+1;lv<=to;lv++)stars+=levelStars(lv);
  return award({...s,rewardedLevel:to},{
    day,kind:'level',stars,label:'升級 Lv.'+(from+1<to?(from+1)+'～':'')+to
  });
}
