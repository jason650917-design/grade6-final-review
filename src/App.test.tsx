import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { it, vi, expect, afterEach } from 'vitest';
import App from './App';
import { STORAGE_KEY,createInitialState } from './context/StudyContext';

afterEach(()=>{cleanup();localStorage.clear();vi.unstubAllGlobals()});
it('uses the actual store, preserves notes, and isolates the next profile',()=>{
  vi.stubGlobal('fetch',vi.fn(()=>new Promise(()=>{})));
  vi.stubGlobal('confirm',()=>true);
  vi.stubGlobal('scrollTo',vi.fn());
  const key = STORAGE_KEY+'_anbo';
  localStorage.setItem(key,JSON.stringify({...createInitialState(),stars:28,xp:450,
    mistakes:{'en115-03a-002':{questionId:'en115-03a-002',lastUserAnswer:'oi',note:'memo',wrongCount:1,lastWrongAt:1,correctStreak:0,mastered:false}}}));
  render(<App/>);
  fireEvent.click(screen.getByText('成就與星星商店'));
  fireEvent.click(screen.getAllByText('兌換頭像')[0]);
  fireEvent.click(screen.getAllByText('申請家庭券')[0]);
  expect(screen.getByText(/可用 ★ 2 /)).toBeTruthy();
  fireEvent.click(screen.getByText('取消並退星'));
  expect(screen.getByText(/可用 ★ 22 /)).toBeTruthy();
  expect(JSON.parse(localStorage.getItem(key)!).mistakes['en115-03a-002'].note).toBe('memo');
  fireEvent.click(screen.getByText('錯題本特訓'));
  expect(screen.getByText(/依新版答案重核正確/)).toBeTruthy();
  fireEvent.click(screen.getAllByText('安筑')[0]);
  expect(screen.queryByText(/可用 ★ 22/)).toBeNull();
});

it('shows the release notes and keeps just one guardian in the gallery after switching',()=>{
  vi.stubGlobal('fetch',vi.fn(()=>new Promise(()=>{})));
  vi.stubGlobal('scrollTo',vi.fn());
  const key=STORAGE_KEY+'_anbo';
  localStorage.setItem(key,JSON.stringify({...createInitialState(),stars:300,
    guardians:{owned:{0:1,1:2},trial:{},hidden:{},passes:0,streak:0}}));
  render(<App/>);
  fireEvent.click(screen.getByText('網站更新紀錄'));
  expect(screen.getByText(/每次只有一隻站在角色正後方/)).toBeTruthy();
  fireEvent.click(screen.getByText('角色展示廳'));
  const active=()=>document.querySelectorAll('svg[aria-label] > image[href^="./assets/"][href*=".webp"]');
  expect(active()).toHaveLength(7); // six gallery cards and exactly one in the scene
  fireEvent.click(screen.getByText('切換守護神'));
  expect(active()).toHaveLength(7);
  expect(screen.getByText('鹿角金獅 正在守護你')).toBeTruthy();
  expect(JSON.parse(localStorage.getItem(key)!).guardians.owned).toEqual({0:1,1:2});
  fireEvent.click(screen.getByText('守護中 · 休息'));
  expect(active()).toHaveLength(6);
});

it('offers the first guardian free in the gallery, then switches to 300-star redemptions',()=>{
  vi.stubGlobal('fetch',vi.fn(()=>new Promise(()=>{})));
  vi.stubGlobal('confirm',()=>true);
  vi.stubGlobal('scrollTo',vi.fn());
  const key=STORAGE_KEY+'_anbo';
  localStorage.setItem(key,JSON.stringify({...createInitialState(),stars:300,
    guardians:{owned:{},trial:{},hidden:{},passes:1,streak:0}}));
  render(<App/>);
  fireEvent.click(screen.getByText('角色展示廳'));
  expect(screen.getAllByText('免費選這隻')).toHaveLength(6);
  fireEvent.click(screen.getAllByText('免費選這隻')[1]);
  expect(screen.queryByText('免費選這隻')).toBeNull();
  expect(screen.getAllByText('★ 300 兌換')).toHaveLength(5);
  fireEvent.click(screen.getAllByText('★ 300 兌換')[0]);
  expect(JSON.parse(localStorage.getItem(key)!).guardians.costs).toEqual({0:300,1:0});
  expect(screen.getByText('鹿角金獅 正在守護你')).toBeTruthy();
});
it('opens the planner from either menu and preserves the shared practice list',()=>{
 vi.stubGlobal('fetch',vi.fn(()=>new Promise(()=>{})));
 vi.stubGlobal('scrollTo',vi.fn());
 const key=STORAGE_KEY+'_anbo';
 const raw=JSON.stringify({...createInitialState(),plan:[{id:'a',day:'2020-01-02',subject:'all',title:'今日複習',count:5,done:false}]});
 localStorage.setItem(key,raw);
 render(<App/>);
 for(const name of ['學習計畫','計畫']){
   fireEvent.click(screen.getByRole('button',{name}));
   expect(screen.getByTitle('學習計劃個人版').getAttribute('src')).toBe('https://xuexi-rihe-study-planner.jason650917.chatgpt.site/personal');
   expect(screen.getByText(/開始練習 · 今日複習/)).toBeTruthy();
   fireEvent.click(screen.getByText('錯題本特訓'));
   expect(screen.queryByTitle('學習計劃個人版')).toBeNull();
   expect(screen.getByText('今日複習')).toBeTruthy();
 }
 expect(localStorage.getItem(key)).toBe(raw);
});
