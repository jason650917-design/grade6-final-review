import {useState} from 'react';
import type {Question} from '../types/study';

export function Sheet({scan,fold=false}:{scan:NonNullable<Question['scan']>;fold?:boolean}) {
  const [page,setPage]=useState(scan.page);
  const [zoom,setZoom]=useState(false);
  const [error,setError]=useState(false);
  const [open,setOpen]=useState(!fold);
  if(!open)return <button className="text-blue-700 p-2" onClick={()=>setOpen(true)}>查看原卷與題圖</button>;
  function go(p:number){setPage(p);setError(false)}
  return <section className="my-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-800">
    <div className="flex flex-wrap items-center justify-center gap-3 p-2 text-sm font-bold [&_button]:p-1 [&_button]:text-blue-700 [&_button:disabled]:opacity-30">
      <button disabled={page===scan.start} onClick={()=>go(page-1)}>上一頁</button>
      <select aria-label="原卷頁碼" value={page} onChange={e=>go(Number(e.target.value))}>
        {Array.from({length:scan.end-scan.start+1},(_,i)=><option key={i} value={i+scan.start}>第 {i+1} 頁{i+scan.start===scan.page?' · 本題':''}</option>)}
      </select>
      <button disabled={page===scan.end} onClick={()=>go(page+1)}>下一頁</button>
      <button onClick={()=>setZoom(!zoom)}>{zoom?'縮小':'放大'}</button>
      {fold&&<button onClick={()=>setOpen(false)}>收起</button>}
    </div>
    <div key={page} className="overflow-auto max-h-[56vh] bg-white">
      {error?<p role="alert" className="p-4 text-red-800">原卷載入失敗，請先暫停作答。<button onClick={()=>setError(false)}>重新載入</button></p>:
        <img className="mx-auto max-w-none" style={{width:zoom?'max(155%, 850px)':'100%'}} alt={'試卷第 '+(page-scan.start+1)+' 頁'} src={'/prep/'+scan.key+'-'+page+'.webp'} onError={()=>setError(true)}/>}
    </div>
    <p className="text-center text-xs py-2 text-slate-600">上下捲動看整頁，閱讀題可往前翻閱。</p>
  </section>;
}
