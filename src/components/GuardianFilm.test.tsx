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
it('only plays a selected suit after a successful claim, buy or switch; rest and replay never charge',()=>{
  open();
  expect(video()).toBeNull();
  vi.stubGlobal('confirm',()=>false);
  click('免費選這隻',5);
  expect(video()).toBeNull();
  vi.stubGlobal('confirm',()=>true);
  click('免費選這隻',5);
  expect(video()?.getAttribute('src')).toBe('./assets/01_Unicorn_Gundam_10s_1080p.mp4');
  expect(video()?.muted).toBe(true);
  expect(video()?.playsInline).toBe(true);
  expect(video()?.controls).toBe(true);
  fireEvent.ended(video()!);
  expect(video()).toBeNull();
  click('★ 300 兌換',4);
  expect(video()?.getAttribute('src')).toBe('./assets/02_Sazabi_10s_1080p.mp4');
  click('跳過');
  const snapshot=saved();
  expect(snapshot.costs).toEqual({4:300,5:0});
  click('重播沙薩比出場動畫');
  expect(video()?.src).toContain('02_Sazabi');
  click('跳過');
  expect(saved()).toEqual(snapshot);
  click('切換守護神');
  expect(video()?.src).toContain('01_Unicorn');
  click('跳過');
  click('守護中 · 休息');
  expect(video()).toBeNull();
  expect(saved().costs).toEqual(snapshot.costs);
});
it('previews a film without claiming, then shows the original color and detail controls',()=>{
  open();const snapshot=saved();
  for(const id of [4,5] as const){
    fireEvent.click(screen.getByLabelText('查看'+guardians[id]+'啟動動畫'));
    expect(video()?.src).toContain(id===4?'02_Sazabi':'01_Unicorn');
    fireEvent.ended(video()!);
    expect(screen.getByLabelText('裝甲配色')).toBeTruthy();
    click('關閉');
  }
  expect(saved()).toEqual(snapshot);
  click('免費選這隻',0);
  expect(video()).toBeNull();
});
it('offers manual playback and a retry on error without consuming another trial',async()=>{
  vi.mocked(HTMLMediaElement.prototype.play).mockRejectedValueOnce(Error('autoplay unavailable'));
  open();click('試用 5 分鐘',4);
  const trial=saved().trial;
  fireEvent.click(await screen.findByText('點一下播放'));
  fireEvent.playing(video()!);
  expect(screen.queryByText('點一下播放')).toBeNull();
  fireEvent.error(video()!);
  click('重新載入影片');
  expect(video()?.src).toContain('02_Sazabi');
  fireEvent.error(video()!);click('繼續');
  expect(video()).toBeNull();
  expect(saved().trial).toEqual(trial);
  expect(saved().owned).toEqual({});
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
 click('免費選這隻',4);click('跳過');
 click('白金戰甲 · 100 星');
 vi.stubGlobal('confirm',vi.fn(()=>true).mockReturnValueOnce(false));
 click('★ 100 永久解鎖');expect(saved().whiteGold).toBeUndefined();
 click('★ 100 永久解鎖');expect(saved().whiteGold.cost).toBe(100);
 click('赤紅');expect(saved().paint[4]).toBe(0);
 click('白金戰甲');expect(saved().paint[4]).toBe(6);
 click('關閉');click('守護中 · 休息');click('召喚守護神');
 expect(video()).toBeNull();
 expect(screen.getByText('重播沙薩比原色出場動畫')).toBeTruthy();
});
