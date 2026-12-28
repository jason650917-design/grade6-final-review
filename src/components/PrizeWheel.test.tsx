import { balance } from "../utils/rewards";
import { xpChances } from "../utils/wheel";
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import { it, vi, expect, afterEach } from 'vitest';
import { PrizeWheel } from './PrizeWheel';
import { STORAGE_KEY,createInitialState,StudyProvider,useStudy } from '../context/StudyContext';
import { chances,pickPrize,sectors,usePrize } from '../utils/wheel';
import { exportFullBackupJson,parseFullBackupJson } from '../utils/importExport';

afterEach(()=>{cleanup();localStorage.clear();vi.useRealTimers();vi.restoreAllMocks();vi.unstubAllGlobals()});
const key = STORAGE_KEY+'_anbo';
let ctx:ReturnType<typeof useStudy>;
function TestShop(){
  ctx=useStudy();
  return <PrizeWheel key={ctx.activeProfileId}/>;
}
async function requestOne(){
  fireEvent.click(screen.getAllByText('申請兌換 1 份')[0]);
  const row=ctx.state.draws!.find(d=>d.requestedAt)!;
  expect(row.usedAt).toBeUndefined();
  for(const password of ['wrong','1234']){
    fireEvent.change(screen.getByPlaceholderText('家長密碼'),{target:{value:password}});
    await act(async()=>{fireEvent.click(screen.getByText('確認使用 1 份'))});
    if(password==='wrong')expect(screen.getByText('家長密碼錯誤。')).toBeTruthy();
  }
}
function open(...tickets:number[]){
  vi.stubGlobal('fetch',vi.fn(()=>new Promise(()=>{})));
  vi.stubGlobal('crypto',{getRandomValues:(buffer:Uint8Array)=>{buffer[0]=tickets.shift()??99;return buffer}});
  return render(<StudyProvider><TestShop/></StudyProvider>);
}
it('allocates the 100 tickets exactly and lands inside the matching slice',()=>{
  const hits = Array.from({length:100},(_,i)=>pickPrize(i).id);
  expect(sectors.map(p=>hits.filter(id=>id===p.id).length)).toEqual([5,10,10,35,15,25]);
  for(const p of sectors) expect(pickPrize(Math.floor(p.angle/3.6)).id).toBe(p.id);
});
it('grants once per level including old XP, multi-level jumps and extended levels',()=>{
  const s=createInitialState();
  for(const [xp,count] of [[0,0],[149,0],[150,1],[399,1],[400,2],[800,3],[1400,4],[2200,5],[3000,5],[3200,6],[4400,7],[5800,8],[7400,9]])
    expect(chances({...s,xp}).count).toBe(count);
  open();
  expect(ctx.spin()).toBeUndefined();
  expect(screen.getByText(/升級還需 150 XP/).hasAttribute('disabled')).toBe(true);
});
it('saves before animation, handles repeated clicks, switches, reloads, prize usage and backups',async()=>{
  vi.useFakeTimers();
  vi.stubGlobal('confirm',()=>true);
  localStorage.setItem(key,JSON.stringify({...createInitialState(),xp:400,stars:14,totalAnswered:20}));
  const view=open(255,0,99);
  const button=screen.getByText(/開始抽獎/);
  fireEvent.click(button);
  fireEvent.click(button);
  expect(JSON.parse(localStorage.getItem(key)!).draws).toHaveLength(1);
  view.unmount();
  open(99);
  expect(ctx.state.draws?.[0].prize).toBe('restaurant');
  await requestOne();
  expect(ctx.state.draws?.[0].usedAt).toBeTruthy();
  expect(usePrize(ctx.state,ctx.state.draws![0],99)).toBe(ctx.state);
  fireEvent.click(screen.getByText(/開始抽獎/));
  act(()=>vi.advanceTimersByTime(3200));
  expect(screen.getByText('未中獎')).toBeTruthy();
  expect(ctx.spin()).toBeUndefined();
  expect(ctx.state).toMatchObject({xp:400,stars:14,totalAnswered:20});
  expect(parseFullBackupJson(exportFullBackupJson(ctx.state)).state?.draws).toEqual(ctx.state.draws);
  act(()=>ctx.switchProfile('anzhu'));
  expect(ctx.state.draws).toBeUndefined();
  expect(screen.queryByText('未中獎')).toBeNull();
  act(()=>ctx.switchProfile('anbo'));
  expect(ctx.state.draws).toHaveLength(2);
  expect(ctx.spin()).toBeUndefined();
});
it('does not grant a result on storage failure or replace a newer draw',()=>{
  const s={...createInitialState(),xp:150};
  localStorage.setItem(key,JSON.stringify(s));
  open(5,15);
  const fail=vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw Error('quota')});
  fireEvent.click(screen.getByText(/開始抽獎/));
  expect(screen.getByRole('alert').textContent).toContain('無法儲存');
  expect(ctx.state.draws).toBeUndefined();
  fail.mockRestore();
  const other=JSON.stringify({...s,draws:[{level:2,prize:'rest',date:42}]});
  localStorage.setItem(key,other);
  expect(ctx.spin()).toBeUndefined();
  expect(localStorage.getItem(key)).toBe(other);
});

it('credits accumulated XP milestones independently of old level tickets',()=>{
  expect(xpChances({...createInitialState(),xp:1999})).toBe(0);
  expect(xpChances({...createInitialState(),xp:2000})).toBe(1);
  const legacy={level:2,prize:'next',date:4};
  localStorage.setItem(key,JSON.stringify({...createInitialState(),xp:4000,stars:9,draws:[legacy]}));
  const view=open(74,75);
  act(()=>{ctx.spin('xp')});
  act(()=>{ctx.spin('xp')});
  expect(ctx.spin('xp')).toBeUndefined();
  expect(ctx.state.draws).toMatchObject([legacy,{milestone:2000,prize:'tv'},{milestone:4000,prize:'next'}]);
  expect(chances(ctx.state)).toEqual({count:5,next:3});
  expect(ctx.state.xp).toBe(4000);
  expect(balance(ctx.state)).toBe(9);
  view.unmount();
  open();
  expect(xpChances(ctx.state)).toBe(0);
  expect(xpChances({...ctx.state,xp:6000})).toBe(1);
});

it('charges only confirmed star draws from available stars and keeps prizes distinct',async()=>{
  vi.useFakeTimers();
  const confirm=vi.fn().mockReturnValueOnce(false).mockReturnValue(true);
  vi.stubGlobal('confirm',confirm);
  localStorage.setItem(key,JSON.stringify({...createInitialState(),stars:26,
    redemptions:[{id:'game',cost:8,status:'pending',date:1}]}));
  const view=open(0,0);
  fireEvent.click(screen.getByText(/用 9 顆星抽獎/));
  expect(balance(ctx.state)).toBe(18);
  for(const remaining of [9,0]){
    fireEvent.click(screen.getByText(/用 9 顆星抽獎/));
    act(()=>vi.advanceTimersByTime(3200));
    expect(balance(ctx.state)).toBe(remaining);
  }
  expect(ctx.spin('stars')).toBeUndefined();
  expect(ctx.state.stars).toBe(26);
  await requestOne();
  expect(ctx.state.draws![1].usedAt).toBeTruthy();
  expect(ctx.state.draws![0].usedAt).toBeUndefined();
  view.unmount();
  open();
  expect(balance(ctx.state)).toBe(0);
  expect(ctx.state.draws).toHaveLength(2);
  act(()=>ctx.switchProfile('anzhu'));
  expect(ctx.state.draws).toBeUndefined();
  expect(balance(ctx.state)).toBe(0);
});

it('charges 9 for a miss and never charges a failed save',()=>{
  localStorage.setItem(key,JSON.stringify({...createInitialState(),stars:17}));
  open(75,75);
  const failure=vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw Error('quota')});
  expect(ctx.spin('stars')).toBeUndefined();
  expect(balance(ctx.state)).toBe(17);
  failure.mockRestore();
  act(()=>{ctx.spin('stars')});
  expect(ctx.state.draws![0].prize).toBe('next');
  expect(balance(ctx.state)).toBe(8);
  expect(ctx.spin('stars')).toBeUndefined();
});

it('grants only unclaimed levels above the previous cap and persists them separately',()=>{
  const draws = [2,3,4,5,6].map(level=>({level,prize:'drink',date:level,usedAt:10}));
  localStorage.setItem(key,JSON.stringify({...createInitialState(),xp:4400,stars:15,draws}));
  const view=open(0,99);
  expect(chances(ctx.state)).toEqual({next:7,count:2});
  act(()=>{ctx.spin('level')});
  act(()=>{ctx.spin('level')});
  expect(ctx.spin('level')).toBeUndefined();
  view.unmount();
  open();
  expect(ctx.state.draws?.slice(0,5)).toEqual(draws);
  expect(ctx.state.draws?.slice(5).map(d=>d.level)).toEqual([7,8]);
  expect(chances(ctx.state).count).toBe(0);
  expect(screen.getByText('升級還需 1400 XP')).toBeTruthy();
  expect(xpChances(ctx.state)).toBe(2);
  expect(balance(ctx.state)).toBe(15);
});

it('refunds a paid retry atomically and never pays twice or for the moon',()=>{
  const items=[{id:'custom-1',label:'再抽一次',weight:50,color:'#FFFFFF',icon:'🎡'},
    {id:'next',label:'下次再抽',weight:50,color:'#CBD5E1',icon:'🌙'}];
  localStorage.setItem('g6_family_wheel_v1',JSON.stringify({revision:2,items}));
  localStorage.setItem(key,JSON.stringify({...createInitialState(),xp:2000,stars:9,totalAnswered:10}));
  open(0,12,99);
  act(()=>{ctx.spin('stars')});
  const win=ctx.state.draws![0];
  expect(win).toMatchObject({bonusStars:9,starCost:9,usedAt:win.date});
  expect(balance(ctx.state)).toBe(9);
  expect(ctx.redeemPrize(win)).toBe(false);
  act(()=>{ctx.spin('xp')});
  expect(balance(ctx.state)).toBe(18);
  act(()=>{ctx.spin('stars')});
  expect(ctx.state.draws![2].prize).toBe('next');
  expect(balance(ctx.state)).toBe(9);
  cleanup();open();
  expect(balance(ctx.state)).toBe(9);
  expect(ctx.state.draws).toHaveLength(3);
});
it('credits a previously unclaimed retry once and leaves previously redeemed prizes alone',()=>{
  const old={date:123,level:3,prize:'custom-old',result:{label:'再抽一次',icon:'🎁'}};
  const used={...old,usedAt:124};
  const state={...createInitialState(),stars:4,draws:[old,used]};
  expect(usePrize(state,used,300)).toBe(state);
  const updated=usePrize(state,old,300);
  expect(updated.stars).toBe(13);
  expect(usePrize(updated,updated.draws![0],301)).toBe(updated);
});
