import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { it, vi, expect, afterEach } from 'vitest';
import {BUILTIN_QUESTIONS} from './data';
import App from './App';
import {prep} from './data/admission';
afterEach(()=>{cleanup();localStorage.clear();vi.unstubAllGlobals()});
it('launches an ordered private mock with its own clock, page navigation and fifth option',()=>{
  vi.stubGlobal('fetch',vi.fn(()=>new Promise(()=>{})));
  vi.stubGlobal('scrollTo',vi.fn());
  prep.papers.push({id:'demo',subjectId:'chinese',title:'測試卷',category:'模考',rangeLabel:'',questionCount:1});
  BUILTIN_QUESTIONS.push({id:'demo-q',subjectId:'chinese',unitId:'demo',paperId:'demo',type:'single',source:'builtin',prompt:'樣題',options:['A','B','C','D','E'],answer:'E',explanation:'示例',difficulty:'medium',scan:{key:'demo',page:2,start:1,end:2}});
  try {
    render(<App/>);
    fireEvent.click(screen.getByText('升私中衝刺'));
    fireEvent.change(screen.getByLabelText(/模考時間/),{target:{value:'40'}});
    fireEvent.click(screen.getByText('限時模考'));
    expect(screen.getByText('40:00')).toBeTruthy();
    expect(screen.getByText('選項 E')).toBeTruthy();
    fireEvent.click(screen.getByText('上一頁'));
    expect(screen.getByAltText('試卷第 1 頁').getAttribute('src')).toBe('/prep/demo-1.webp');
  } finally {prep.papers.pop();BUILTIN_QUESTIONS.pop()}
});
