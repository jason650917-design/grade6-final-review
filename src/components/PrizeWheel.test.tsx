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
function open(...tickets:number[]){
  vi.stubGlobal('fetch',vi.fn(()=>new Promise(()=>{})));
  vi.stubGlobal('crypto',{getRandomValues:(buffer:Uint8Array)=>{buffer[0]=tickets.shift()??99;return buffer}});
  return render(<StudyProvider><TestShop/></StudyProvider>);
}
it('allocates the 100 tickets exactly and lands inside the matching slice',()=>{
  const hits = Array.from({length:100},(_,i)=>pickPrize(i).id);
  expect(sectors.map(p=>hits.filter(id=>id===p.id).length)).toEqual([5,10,10,35,20,20]);
  for(const p of sectors) expect(pickPrize(Math.floor(p.angle/3.6)).id).toBe(p.id);
});
it('grants once per level including old XP, multi-level jumps and max level',()=>{
  const s=createInitialState();
  for(const [xp,count] of [[0,0],[149,0],[150,1],[399,1],[400,2],[800,3],[1400,4],[2200,5],[3000,5]])
    expect(chances({...s,xp})).toHaveLength(count);
  open();
  expect(ctx.spin()).toBeUndefined();
  expect(screen.getByText(/再累積 150 XP/).hasAttribute('disabled')).toBe(true);
});
it('saves before animation, handles repeated clicks, switches, reloads, prize usage and backups',()=>{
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
  fireEvent.click(screen.getByText('家長確認已使用'));
  expect(ctx.state.draws?.[0].usedAt).toBeTruthy();
  expect(usePrize(ctx.state,2,99)).toBe(ctx.state);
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
