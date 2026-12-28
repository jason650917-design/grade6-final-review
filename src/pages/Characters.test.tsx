import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { it, vi, expect, afterEach } from 'vitest';
import App from '../App';
import { STORAGE_KEY, createInitialState } from '../context/StudyContext';
import { balance } from '../utils/rewards';
import { changeGear, items, heroIds, owns, getOutfit } from '../utils/gear';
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
  expect(items.filter(i=>i.cost)).toHaveLength(3);
  for (const hero of heroIds) for (const i of items){
    const s={...before,hero};
    if (i.cost) {
      expect(changeGear(s,i.id,'wear',0)).toBe(s);
      expect(changeGear({...s,stars:i.cost+5},i.id,'buy',1).gearLog).toBeUndefined();
      if(i.level>1) expect(changeGear({...s,xp:0},i.id,'buy',1).gearLog).toBeUndefined();
    }
    const t=changeGear(s,i.id,i.cost?'buy':'wear',2);
    expect(balance(t)).toBe(194-i.cost);
    expect(getOutfit(t,hero).look).toBe(i.id);
    expect(changeGear(t,i.id,'buy',3)).toBe(t);
    const u=changeGear(t,i.id,'remove',4);
    expect(getOutfit(u,hero).look).toBe('base');
    expect(balance(changeGear(u,i.id,'wear',5))).toBe(balance(t));
    expect(chances(t)).toEqual(chances(s));
    expect(parseFullBackupJson(exportFullBackupJson(t)).state?.outfits).toEqual(t.outfits);
  }
  for(const item of items) expect(new Set(item.details).size).toBe(4);
});
it('recognizes all paid legacy pieces without recharging them or rewriting old outfits',()=>{
  const ids=['sprout','ears','crown','ranger','mage','armor','cape','wings','dragon','star','moon','crystal'] as const;
  for(const id of ids){
    const s={...before,xp:0,outfits:{warrior:{back:id}},gearLog:[{id,cost:40,date:1,hero:'warrior' as const}]};
    const sets=items.filter(i=>owns(s,i));
    expect(sets).toHaveLength(1);
    expect(getOutfit(s,'warrior').look).toBe(sets[0].id);
    expect(changeGear(s,sets[0].id,'buy',4)).toBe(s);
    const next=changeGear(s,sets[0].id,'remove',3);
    expect(getOutfit(next,'warrior').look).toBe('base');
    expect(next.outfits!.warrior!.back).toBe(id);
    expect(balance(changeGear(next,sets[0].id,'wear',5))).toBe(balance(s));
  }
});
it('previews, buys, shares gear across heroes, saves separately across profiles, reloads gallery',()=>{
  const view=setup();
  click('成就與星星商店');click('試穿與購買');click('霜翼龍騎');
  expect(screen.getByText('試穿中')).toBeTruthy();
  expect(localStorage.getItem(a)).toBe(JSON.stringify(before));
  click('取消試穿');click('翠林旅團');click('購買並裝備 ★ 50');
  click('魔法師');click('我的衣櫃');click('翠林旅團');click('穿上裝備');

  const saved=JSON.parse(localStorage.getItem(a)!);
  expect(saved).toMatchObject({...before,hero:'wizard',outfits:{wizard:{look:'forest'},warrior:{look:'forest'}}});
  expect(balance(saved)).toBe(144);
  expect(saved.gearLog).toHaveLength(1);
  view.unmount();render(<App/>);
  click('欣賞角色與換裝 →');
  expect(screen.getByText('翠林旅團')).toBeTruthy();
  click('刺客');
  expect(screen.queryByText('翠林旅團')).toBeNull();
  click('設為出場角色');
  fireEvent.click(screen.getAllByText('安筑')[0]);
  expect(JSON.parse(localStorage.getItem(b)!).gearLog).toBeUndefined();
  expect(JSON.parse(localStorage.getItem(a)!).hero).toBe('rogue');
});
it('declining a purchase or failed storage leaves the previous account unchanged',()=>{
  setup();click('成就與星星商店');click('試穿與購買');click('翠林旅團');
  vi.stubGlobal('confirm',()=>false);click('購買並裝備 ★ 50');
  expect(localStorage.getItem(a)).toBe(JSON.stringify(before));
  vi.stubGlobal('confirm',()=>true);
  vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw Error('quota')});
  click('購買並裝備 ★ 50');
  expect(screen.getByRole('alert').textContent).toContain('未儲存');
  expect(localStorage.getItem(a)).toBe(JSON.stringify(before));
});
it('drags the character, saves bounded offsets and preserves the other profile',()=>{
 const view=setup();
 const second=localStorage.getItem(b);
 click('欣賞角色與換裝 →');
 const hero=view.container.querySelector('[data-member="person"]')!;
 const stage=hero.closest('div')!;
 const initialX=Number(hero.getAttribute('data-x')),initialY=Number(hero.getAttribute('data-y'));
 Object.assign(stage,{getBoundingClientRect:()=>({width:440,height:550})});
 Object.assign(stage,{setPointerCapture:vi.fn()});
 const pointer=(event:string,x:number,y:number)=>fireEvent(hero,Object.assign(new MouseEvent(event,{bubbles:true,clientX:x,clientY:y}),{isPrimary:true,pointerId:3}));
 pointer('pointerdown',10,10);pointer('pointermove',120,120);pointer('pointerup',120,120);
 click('儲存站位');
 expect(JSON.parse(localStorage.getItem(a)!).positions.warrior).toMatchObject({placements:{person:{x:initialX+25,y:initialY+20}}});
 expect(localStorage.getItem(b)).toBe(second);
});
it('moves the orbit, scales every member, sorts layers and restores defaults without losing another profile',()=>{
 const view=setup();view.unmount();
 const other=localStorage.getItem(b);
 localStorage.setItem(a,JSON.stringify({...before,positions:{warrior:{person:-12,guardian:3,friend:19,pet:-130,offsets:{person:8}}},
   guardians:{owned:{4:100},hidden:{},trial:{},passes:0,streak:0},
   journey:{correct:[],fixed:[],mock:false,answered:[],team:{mount:1,pet:2,spirit:3},claimed:['mount:1','pet:2','spirit:3'],xp:100}}));
 const page=render(<App/>);click('欣賞角色與換裝 →');
 const member=(k:string)=>page.container.querySelector('[data-member="'+k+'"]')!;
 const edit=(name:string,value:number)=>fireEvent.change(screen.getByLabelText(name),{target:{value}});
 for(const [k,name] of [['guardian','守護神'],['friend','同伴'],['person','人物'],['pet','寵物'],['spirit','精靈']]){
   fireEvent.click(screen.getByRole('button',{name,pressed:false}));
   edit(name+'大小',k==='spirit'?50:200);
   edit(name+'左右',15);edit(name+'上下',82);
   expect(member(k).getAttribute('data-x')).toBe('15');
   expect(member(k).getAttribute('data-y')).toBe('82');
   expect(member(k).getAttribute('transform')).toContain(k==='spirit'?'scale(0.5)':'scale(2)');
 }
 click('往前一層');click('往前一層');click('儲存站位');
 const saved=JSON.parse(localStorage.getItem(a)!).positions.warrior;
 expect(saved.order.at(-1)).toBe('spirit');
 expect(saved.placements.spirit).toEqual({x:15,y:82,zoom:50});
 expect(saved.person).toBe(-12);
 page.unmount();
 const again=render(<App/>);click('欣賞角色與換裝 →');
 expect(again.container.querySelectorAll('[data-member]')[4].getAttribute('data-member')).toBe('spirit');
 click('重設');click('儲存站位');
 expect(JSON.parse(localStorage.getItem(a)!).positions.warrior).toEqual({person:0,friend:0,pet:0,guardian:0});
 expect(localStorage.getItem(b)).toBe(other);
});
