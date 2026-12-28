import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {StudyProvider,createInitialState,STORAGE_KEY} from '../context/StudyContext';
import {Guardians} from './Guardians';
import {guardians} from '../utils/guardians';

const key=STORAGE_KEY+'_anbo';
const saved=()=>JSON.parse(localStorage.getItem(key)!).guardians;
const video=()=>document.querySelector('video');
const click=(text:string,index=0)=>fireEvent.click(screen.getAllByText(text)[index]);
function open(){
  localStorage.setItem(key,JSON.stringify({...createInitialState(),stars:500,
    guardians:{owned:{},hidden:{},trial:{},streak:0,passes:1}}));
  render(<StudyProvider><Guardians/></StudyProvider>);
}
beforeEach(()=>{
  vi.stubGlobal('fetch',vi.fn(()=>new Promise(()=>{})));
  vi.stubGlobal('confirm',()=>true);
  vi.spyOn(HTMLMediaElement.prototype,'play').mockResolvedValue();
  vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(()=>{});
  Object.defineProperty(HTMLDialogElement.prototype,'showModal',{configurable:true,value:function(){this.open=true}});
  Object.defineProperty(HTMLDialogElement.prototype,'close',{configurable:true,value:function(){this.open=false}});
});
afterEach(()=>{cleanup();localStorage.clear();vi.restoreAllMocks();vi.unstubAllGlobals()});
for(const id of [4,5])it('opens the armour viewer directly without a video '+id,()=>{
 open();click('免費選這隻',id);
 expect(video()).toBeNull();
 fireEvent.click(screen.getByLabelText('查看'+guardians[id]+'啟動動畫'));
 expect(screen.getByLabelText('裝甲配色')).toBeTruthy();
 expect(video()).toBeNull();
});
it('offers two separate 500 star choices and keeps the six starter choices',()=>{
 open();
 expect(screen.getAllByText('免費選這隻')).toHaveLength(6);
 expect(screen.getAllByText('★ 500 兌換')).toHaveLength(2);
 click('★ 500 兌換',1);
 expect(saved().costs).toEqual({7:500});
 expect(screen.getByText('紅異端 正在守護你')).toBeTruthy();
 expect(screen.getAllByText('免費選這隻')).toHaveLength(6);
});
it('previews white gold for free and confirms once before wearing it, without autoplaying the red film',()=>{
 open();
 const initial=saved();
 click('白金戰甲 · 100 星');
 expect(screen.getByLabelText('沙薩比白金戰甲').querySelector('image')?.getAttribute('href')).toContain('sazabi-gold.webp');
 expect((screen.getByText('★ 100 永久解鎖') as HTMLButtonElement).disabled).toBe(true);
 click('關閉');
 expect(saved()).toEqual(initial);
 click('免費選這隻',4);
 click('白金戰甲 · 100 星');
 vi.stubGlobal('confirm',vi.fn(()=>true).mockReturnValueOnce(false));
 click('★ 100 永久解鎖');expect(saved().whiteGold).toBeUndefined();
 click('★ 100 永久解鎖');expect(saved().whiteGold.cost).toBe(100);
 click('赤紅');expect(saved().paint[4]).toBe(0);
 click('白金戰甲');expect(saved().paint[4]).toBe(6);
 click('關閉');click('守護中 · 休息');click('召喚守護神');
 expect(video()).toBeNull();
 expect(screen.queryByText(/出場動畫/)).toBeNull();
});
