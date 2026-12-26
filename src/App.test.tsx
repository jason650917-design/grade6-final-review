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
