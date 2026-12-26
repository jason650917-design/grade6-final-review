import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { it, vi, expect, afterEach } from 'vitest';
import App from '../App';
import { STORAGE_KEY, createInitialState } from '../context/StudyContext';
import { balance } from '../utils/rewards';
import { changeGear, items, heroIds, itemName, getOutfit } from '../utils/gear';
import { exportFullBackupJson, parseFullBackupJson } from '../utils/importExport';
import { chances } from '../utils/wheel';

afterEach(()=>{cleanup();localStorage.clear();vi.restoreAllMocks();vi.unstubAllGlobals()});
const a = STORAGE_KEY+'_anbo', b = STORAGE_KEY+'_anzhu';
const before={...createInitialState(),xp:3200,stars:200,totalAnswered:56,avatarId:'fox',
  draws:[{level:2,prize:'drink' as const,date:234}],redemptions:[{id:'fox' as const,cost:6,date:1,status:'used' as const}]};
function setup(){
  vi.stubGlobal('fetch',vi.fn(()=>new Promise(()=>{})));
  vi.stubGlobal('scrollTo',vi.fn());
  vi.stubGlobal('confirm',()=>true);
  localStorage.setItem(a,JSON.stringify(before));
  localStorage.setItem(b,JSON.stringify(createInitialState()));
  return render(<App/>);
}
const click=(text:string)=>fireEvent.click(screen.getByText(text));
it('covers every gear piece on every hero including unlocks and duplicate purchase prevention',()=>{
  expect(items.filter(i=>i.cost)).toHaveLength(12);
  for (const hero of heroIds) for (const i of items){
    const s={...before,hero};
    if (i.cost) {
      expect(changeGear(s,i.id,'wear',0)).toBe(s);
      expect(changeGear({...s,stars:i.cost+5},i.id,'buy',1).gearLog).toBeUndefined();
      if(i.level>1) expect(changeGear({...s,xp:0},i.id,'buy',1).gearLog).toBeUndefined();
    }
    const t=changeGear(s,i.id,i.cost?'buy':'wear',2);
    expect(balance(t)).toBe(194-i.cost);
    expect(getOutfit(t,hero)[i.slot]).toBe(i.id);
    expect(changeGear(t,i.id,'buy',3)).toBe(t);
    const u=changeGear(t,i.id,'remove',4);
    expect(getOutfit(u,hero)[i.slot]).toBeUndefined();
    expect(balance(changeGear(u,i.id,'wear',5))).toBe(balance(t));
    expect(chances(t)).toEqual(chances(s));
    expect(parseFullBackupJson(exportFullBackupJson(t)).state?.outfits).toEqual(t.outfits);
  }
  for(const item of items.filter(i=>i.slot==='hand')) expect(new Set(heroIds.map(h=>itemName(item,h))).size).toBe(4);
});
it('previews, buys, shares gear across heroes, saves separately across profiles, reloads gallery',()=>{
  const view=setup();
  click('成就與星星商店');click('試穿與購買');click('星霜龍翼');
  expect(screen.getByText('試穿中')).toBeTruthy();
  expect(localStorage.getItem(a)).toBe(JSON.stringify(before));
  click('取消試穿');click('手持');click('流星大劍');click('購買並裝備 ★ 40');
  click('魔法師');click('我的衣櫃');click('流星魔杖');click('穿上裝備');
  click('髮色');click('栗棕');click('穿上裝備');
  const saved=JSON.parse(localStorage.getItem(a)!);
  expect(saved).toMatchObject({...before,hero:'wizard',outfits:{wizard:{hair:'chestnut',hand:'star'},warrior:{hand:'star'}}});
  expect(balance(saved)).toBe(154);
  expect(saved.gearLog).toHaveLength(1);
  view.unmount();render(<App/>);
  click('欣賞角色與換裝 →');
  expect(screen.getByText('流星魔杖')).toBeTruthy();
  click('刺客');
  expect(screen.queryByText('流星魔杖')).toBeNull();
  click('設為出場角色');
  fireEvent.click(screen.getAllByText('安筑')[0]);
  expect(JSON.parse(localStorage.getItem(b)!).gearLog).toBeUndefined();
  expect(JSON.parse(localStorage.getItem(a)!).hero).toBe('rogue');
});
it('declining a purchase or failed storage leaves the previous account unchanged',()=>{
  setup();click('成就與星星商店');click('試穿與購買');click('紅蓮披風');
  vi.stubGlobal('confirm',()=>false);click('購買並裝備 ★ 50');
  expect(localStorage.getItem(a)).toBe(JSON.stringify(before));
  vi.stubGlobal('confirm',()=>true);
  vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw Error('quota')});
  click('購買並裝備 ★ 50');
  expect(screen.getByRole('alert').textContent).toContain('未儲存');
  expect(localStorage.getItem(a)).toBe(JSON.stringify(before));
});
