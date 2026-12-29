import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import { it, vi, expect, afterEach } from 'vitest';
import { FamilyPanel } from './FamilyPanel';
import { PrizeWheel } from './PrizeWheel';
import { RewardShop } from './RewardShop';
import { STORAGE_KEY,createInitialState,StudyProvider,useStudy } from '../context/StudyContext';
import { familyUpdate,validPrizes,unlock,pinKey } from '../utils/family';
import { prizes, wheelFor, pickPrize, newDraw, usePrize } from '../utils/wheel';
import { applyReward,balance } from '../utils/rewards';

afterEach(()=>{cleanup();localStorage.clear();vi.restoreAllMocks();vi.unstubAllGlobals()});
const base={...createInitialState(),xp:500,stars:18,totalAnswered:48};
const a=STORAGE_KEY+'_anbo',b=STORAGE_KEY+'_anzhu';
let ctx:ReturnType<typeof useStudy>;
function TestPanel(){
  ctx=useStudy();
  return <div key={ctx.activeProfileId}><FamilyPanel/><PrizeWheel/><RewardShop/></div>;
}
function open(){
  vi.stubGlobal('fetch',vi.fn(()=>new Promise(()=>{})));
  vi.stubGlobal('confirm',()=>true);
  vi.stubGlobal('crypto',{randomUUID:()=> 'abc',subtle:{
    importKey:async (_:string,bytes:Uint8Array)=>bytes,
    deriveBits:async (_:unknown,key:Uint8Array)=>key.buffer
  }});
  return render(<StudyProvider><TestPanel/></StudyProvider>);
}
const click=(text:string)=>fireEvent.click(screen.getByText(text));
const input=(label:string,value:string)=>fireEvent.change(screen.getByLabelText(label),{target:{value}});
async function enter(){
  click('贈送星星與獎勵設定');
  input('家長 PIN','123456');input('確認家長 PIN','123456');click('設定 PIN 並進入');
  await screen.findByText('贈送星星');
}
it('keeps gifts per profile and locks on switching',async()=>{
  localStorage.setItem(a,JSON.stringify(base));localStorage.setItem(b,JSON.stringify(base));
  open();await enter();
  expect(localStorage.getItem(pinKey)).toBeTruthy();
  expect(await unlock('654321',false)).toBe(false);
  expect(await unlock('654321',true)).toBe(false);
  expect(await unlock('123456',false)).toBe(true);
  input('贈送數量','37');input('贈星原因','每天練習');click('確認贈送 37 顆星');
  expect(ctx.state).toMatchObject({stars:55,xp:500,totalAnswered:48,starGifts:[{amount:37,note:'每天練習'}]});
  act(()=>ctx.switchProfile('anzhu'));
  expect(ctx.state.stars).toBe(18);
  click('贈送星星與獎勵設定');
  expect(screen.getByText('解鎖家長專區')).toBeTruthy();
  expect(screen.queryByLabelText('贈送數量')).toBeNull();
  act(()=>ctx.switchProfile('anbo'));
  expect(ctx.state.stars).toBe(55);
});
it('rejects invalid amounts and invalid weights',()=>{
  for (const n of [-1,0,2.5,Number.NaN,Infinity,Number.MAX_SAFE_INTEGER])
    expect(familyUpdate(base,{type:'gift',amount:n,note:''},3)).toBe(base);
  for (const n of [4,6,5.5,-1,NaN])expect(validPrizes([{...prizes[0],weight:n},...prizes.slice(1)])).toBe(false);
});
it('uses saved percentages for all 100 tickets and keeps awards after removal',()=>{
  const custom={...prizes[0],id:'custom-1',label:'公園野餐',weight:30};
  const list=[{...prizes[1],weight:0},{...prizes[2],weight:70},custom];
  const next=familyUpdate(base,{type:'prizes',items:list},3);
  const wheel=wheelFor(next.prizeList);
  expect(wheel).toHaveLength(2);
  expect(Array.from({length:100},(_,i)=>pickPrize(i,wheel)).filter(p=>p.id===custom.id)).toHaveLength(30);
  vi.stubGlobal('crypto',{getRandomValues:(b:Uint8Array)=>{b[0]=70}});
  const draw=newDraw(next)!;
  const retired=familyUpdate({...next,draws:[draw]},{type:'prizes',items:prizes},4);
  expect(retired.draws![0].result?.label).toBe('公園野餐');
  expect(usePrize(retired,draw,5).draws![0].usedAt).toBe(5);
});
it('checks total, updates the wheel and persists a new shop coupon',async()=>{
  localStorage.setItem(a,JSON.stringify(base));
  open();await enter();click('轉盤獎項與機率');click('＋ 新增獎項');
  input('獎項名稱 9','看球賽');input('看球賽機率','10');
  expect(screen.getByText('儲存轉盤設定').hasAttribute('disabled')).toBe(true);
  input('下次再抽機率','20');click('儲存轉盤設定');
  await screen.findByText('已更新全家共用的轉盤獎項與機率。');
  expect(ctx.wheel.items?.[8].label).toBe('看球賽');
  click('商店家庭券');click('＋ 新增家庭券');input('家庭券名稱 1','選電影');input('家庭券星價 1','12');
  click('儲存家庭券');click('完成並上鎖');
  expect(screen.getByText('選電影')).toBeTruthy();
  expect(screen.getByText('看球賽')).toBeTruthy();
  const pending=applyReward(ctx.state,{type:'select',id:'coupon-abc'},5);
  expect(balance(pending)).toBe(6);
  const retired=familyUpdate(pending,{type:'coupons',items:[]},6);
  expect(retired.redemptions![0].name).toBe('選電影');
  expect(balance(applyReward(retired,{type:'cancelled',index:0},7))).toBe(18);
});

it('saves the retry option once, shares across children and never shares their stars',async()=>{
  localStorage.setItem(a,JSON.stringify(base));
  localStorage.setItem(b,JSON.stringify({...base,stars:12,prizeList:prizes}));
  vi.stubGlobal('matchMedia',()=>({matches:true}));open();await enter();click('轉盤獎項與機率');expect(screen.queryByText('＋ 再抽一次（送 9 顆星）')).toBeNull();
  input('下次再抽機率','29');input('再抽一次機率','10');click('儲存轉盤設定');
  await screen.findByText('已更新全家共用的轉盤獎項與機率。');
  expect(ctx.wheel.items?.find(p=>p.id==="retry")?.weight).toBe(10);
  act(()=>ctx.switchProfile('anzhu'));
  expect(screen.getByText(/再抽一次（自動加 9 顆星）/)).toBeTruthy();
  vi.stubGlobal('crypto',{getRandomValues:(buffer:Uint8Array)=>{buffer[0]=70;return buffer}});
  act(()=>{ctx.spin('level')});
  expect(balance(ctx.state)).toBe(21);
  expect(ctx.state.draws?.at(-1)).toMatchObject({bonusStars:9,usedAt:expect.any(Number)});
  expect(screen.getByText('已入帳 +9 ★')).toBeTruthy();
  act(()=>ctx.switchProfile('anbo'));
  expect(balance(ctx.state)).toBe(18);
  expect(ctx.state.draws?.length??0).toBe(0);
  cleanup();open();
  expect(ctx.wheel.items?.find(p=>p.id==="retry")?.label).toBe('再抽一次');
});
