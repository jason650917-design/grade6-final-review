import {useEffect,useRef,useState,useSyncExternalStore,type ReactNode} from 'react';
import {api,begin,cloud,profile,subscribe,status,pendingKey,privateUrl,checkRemote,type Snapshot} from '../utils/cloud';
import {createInitialState,useStudy} from '../context/StudyContext';
import {buildProfileBackup,downloadTextFile,parseFullBackupJson} from '../utils/importExport';
import type {StudyState} from '../types/study';

const name=profile==='anbo'?'安博':'安筑';
const summary=(s:StudyState)=>s.studentName+' · '+s.totalAnswered+' 題 · '+s.xp+' XP';
function backup(id:string,s:StudyState){
  const {filename,text}=buildProfileBackup(id,s);
  downloadTextFile(filename,text,'application/json;charset=utf-8');
}
async function copyTextFallback(text:string):Promise<boolean>{
  if(typeof navigator!=='undefined' && navigator.clipboard && typeof navigator.clipboard.writeText==='function'){
    try{
      await navigator.clipboard.writeText(text);
      return true;
    }catch{
      // 改用選取文字框的相容複製方式
    }
  }
  if(typeof document==='undefined') return false;
  const el=document.createElement('textarea');
  el.value=text;
  el.setAttribute('readonly','');
  el.style.position='fixed';
  el.style.top='-9999px';
  el.style.left='-9999px';
  document.body.appendChild(el);
  try{
    el.focus();
    el.select();
    el.setSelectionRange(0,text.length);
    return typeof document.execCommand==='function' ? document.execCommand('copy') : false;
  }catch{
    return false;
  }finally{
    document.body.removeChild(el);
  }
}
export function LocalTransfer(){
  const {state,activeProfileId}=useStudy();
  const [notice,setNotice]=useState('');
  const [backupText,setBackupText]=useState('');
  const textareaRef=useRef<HTMLTextAreaElement>(null);

  useEffect(()=>{
    setBackupText('');
    setNotice('');
  },[activeProfileId]);

  async function revealAndCopy(text:string,prefix=''){
    setBackupText(text);
    const copied=await copyTextFallback(text);
    if(copied){
      setNotice(`${prefix}已複製${state.studentName}的進度（${state.totalAnswered} 題 · ${state.xp} XP），請貼到 LINE 或備忘錄保存。`);
    }else{
      setNotice(`${prefix}請點下方「全選文字」後按「拷貝」，貼到 LINE 或備忘錄保存。`);
    }
  }

  async function handleShare(){
    const {filename,text}=buildProfileBackup(activeProfileId,state);
    if(typeof navigator!=='undefined' && typeof navigator.share==='function'){
      try{
        const title=`${state.studentName}學習進度備份`;
        const canShareFile=typeof File!=='undefined' && typeof navigator.canShare==='function';
        if(canShareFile){
          const file=new File([text],filename,{type:'application/json'});
          if(navigator.canShare({files:[file]})){
            await navigator.share({files:[file],title});
            setNotice('已開啟分享選單，可選 AirDrop、儲存到「檔案」或傳到 LINE。');
            return;
          }
        }
        await navigator.share({title,text});
        setNotice('已開啟分享選單，可選 AirDrop、儲存到「檔案」或傳到 LINE。');
        return;
      }catch(err){
        if(err instanceof Error && err.name==='AbortError'){
          setNotice('已取消分享。');
          return;
        }
      }
    }
    await revealAndCopy(text,'此瀏覽器不支援直接分享檔案，');
  }

  async function handleCopy(){
    const {text}=buildProfileBackup(activeProfileId,state);
    await revealAndCopy(text);
  }

  function handleSelectAll(){
    const el=textareaRef.current;
    if(!el)return;
    el.focus();
    el.select();
    el.setSelectionRange(0,backupText.length);
  }

  return <div className="bg-white/10 rounded-xl p-3 text-sm space-y-2">
    <b>本機版 · {summary(state)}</b>
    <p>第一次搬移請從有紀錄的畫面先保存進度（在 iPad 或 LINE 開啟時，請用「複製備份文字」貼到 LINE／備忘錄，或按「分享／存到檔案」），再到私人版選同一位孩子匯入。之後請固定使用私人版，本機版不會自動同步。</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" className="rounded-lg px-3 py-2 bg-emerald-400 text-slate-950 font-bold cursor-pointer" onClick={()=>void handleShare()}>分享／存到檔案（iPad 用這個）</button>
      <button type="button" className="rounded-lg px-3 py-2 bg-sky-300 text-slate-950 font-bold cursor-pointer" onClick={()=>void handleCopy()}>複製備份文字</button>
      <button type="button" className="bg-white/15 rounded-lg p-2 cursor-pointer" onClick={()=>{backup(activeProfileId,state);setNotice('已觸發檔案下載；若 iPad 沒有反應，請改按「分享／存到檔案（iPad 用這個）」或「複製備份文字」。')}}>下載{state.studentName}的進度</button>
      <a className="rounded-lg p-2 bg-amber-200 text-indigo-950 font-bold" href={privateUrl+'/#'+activeProfileId}>開啟私人雲端版</a>
    </div>
    {notice&&<p role="status" className="rounded-lg bg-white/15 px-3 py-2 text-xs text-amber-100 leading-relaxed">{notice}</p>}
    {backupText&&<div className="space-y-2 pt-1">
      <textarea
        ref={textareaRef}
        readOnly
        rows={4}
        value={backupText}
        aria-label={`${state.studentName}的備份文字`}
        className="w-full rounded-lg bg-slate-950/80 border border-white/25 p-2 text-xs text-slate-100 font-mono break-all"
      />
      <div className="flex flex-wrap gap-2">
        <button type="button" className="rounded-lg px-3 py-1.5 bg-white text-slate-900 text-xs font-bold cursor-pointer" onClick={handleSelectAll}>全選文字</button>
        <button type="button" className="rounded-lg px-3 py-1.5 bg-white/15 text-white text-xs font-bold cursor-pointer" onClick={()=>setBackupText('')}>收起</button>
      </div>
    </div>}
  </div>;
}
const btn='rounded-xl py-3 px-4 bg-indigo-700 text-white font-bold disabled:opacity-50';
export function PrivateGate({children}:{children:ReactNode}){
  const [ready,setReady]=useState(false),[empty,setEmpty]=useState(false),[error,fail]=useState(''),[busy,setBusy]=useState(false);
  const [conflict,setConflict]=useState<Snapshot>(),[pending,setPending]=useState<Snapshot>();
  const [pastedText,setPastedText]=useState('');
  const msg=useSyncExternalStore(subscribe,status);
  function enter(s:Snapshot){begin(s);setReady(true)}
  useEffect(()=>{
    if(!cloud)return;
    let live=true;
    api().then(remote=>{
      if(!live)return;
      const raw=localStorage.getItem(pendingKey);
      if(raw){setPending(JSON.parse(raw));setConflict(remote);return}
      if(remote.state)enter(remote);else setEmpty(true);
    }).catch(()=>fail('進度尚未載入。請確認網路，並使用家長 ChatGPT 帳號重新登入。'));
    return ()=>{live=false};
  },[]);
  useEffect(()=>{
    if(!ready)return;
    const focus=()=>{if(!document.hidden)void checkRemote()};
    const warn=(e:BeforeUnloadEvent)=>{if(localStorage.getItem(pendingKey)){e.preventDefault();e.returnValue=true}};
    window.addEventListener('online',focus);window.addEventListener('focus',focus);document.addEventListener('visibilitychange',focus);window.addEventListener('beforeunload',warn);
    return ()=>{window.removeEventListener('online',focus);window.removeEventListener('focus',focus);document.removeEventListener('visibilitychange',focus);window.removeEventListener('beforeunload',warn)};
  },[ready]);
  if(!cloud)return children;
  async function commit(s:StudyState,revision=0){
    if(!confirm('確認將「'+summary(s)+'」存入'+name+'的私人雲端？'+(revision?'雲端目前版本將被取代。':'')))return;
    setBusy(true);
    try{
      const result=await api({state:s,revision});
      localStorage.removeItem(pendingKey);enter({...result,state:s});
    }catch{fail('無法寫入，請重新整理檢查雲端版本。原備份仍可使用。')}
    finally{setBusy(false)}
  }
  async function importText(rawText:string){
    const s=parseFullBackupJson(rawText.trim()).state as (StudyState&{sourceProfile?:string})|null;
    if(!s||(s.sourceProfile?s.sourceProfile!==profile:s.studentName!==name)||!Number.isSafeInteger(s.xp)||!Number.isSafeInteger(s.totalAnswered))
      return fail('資料不完整或孩子不同，請選擇'+name+'的備份。');
    delete s.sourceProfile;delete s.teacherPinHash;
    await commit(s);
  }
  async function read(file:File){
    try{
      await importText(await file.text());
    }catch{fail('無法讀取這份進度檔。')}
  }
  if(ready)return <>
    <div className="bg-indigo-950 text-white p-2 text-center text-sm">私人雲端 · {name}　{msg}
      {!msg.startsWith('已同步')&&<button className="ml-3 underline" onClick={()=>void checkRemote()}>重試</button>}
      {msg.includes('。')&&<button className="ml-3 underline" onClick={()=>location.reload()}>重開比對</button>}
    </div>{children}</>;
  return <main className="max-w-lg mx-auto my-12 p-6 rounded-3xl bg-white shadow space-y-5">
    <h1 className="text-2xl font-black text-indigo-950">私人學習進度 · {name}</h1>
    {empty?<><p>這個孩子還沒有雲端紀錄。請在原本有進度的桌面捷徑下載檔案，再選擇匯入。新裝置之後會自動讀取。</p>
      <label className="block font-bold">匯入{name}的進度<input className="block w-full mt-2" type="file" accept=".json,application/json" disabled={busy} onChange={e=>{const f=e.target.files?.[0];if(f)void read(f);e.target.value=''}}/></label>
      <details className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3 space-y-2">
        <summary className="cursor-pointer text-sm font-bold text-indigo-900">或直接貼上備份文字匯入</summary>
        <textarea
          rows={4}
          value={pastedText}
          disabled={busy}
          onChange={e=>setPastedText(e.target.value)}
          placeholder="請貼上從「複製備份文字」取得的完整內容..."
          className="mt-2 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs font-mono text-slate-900"
        />
        <button
          type="button"
          disabled={busy||!pastedText.trim()}
          className={btn}
          onClick={()=>{fail('');void importText(pastedText)}}
        >匯入貼上的備份文字</button>
      </details>
      <button disabled={busy} className={btn} onClick={()=>void commit(createInitialState(name))}>確定沒有舊紀錄，從零開始</button></>:
      pending?.state&&conflict?<><p>有尚未同步的紀錄。請先備份，再決定保留哪份。</p>
        <p>此裝置　{summary(pending.state)}</p><p>雲端　{conflict.state?summary(conflict.state):'空白'}</p>
        <button className={btn} onClick={()=>backup(profile,pending.state!)}>下載此裝置備份</button>
        {conflict.state&&<button className={btn} onClick={()=>backup(profile,conflict.state!)}>下載雲端備份</button>}
        {conflict.state&&<button disabled={busy} className={btn} onClick={()=>{if(confirm('確定已備份並改用雲端紀錄？')){localStorage.removeItem(pendingKey);enter(conflict)}}}>使用雲端進度</button>}
        <button className={btn} disabled={busy||!!conflict.state&&pending.state.totalAnswered===0&&conflict.state.totalAnswered>0} onClick={()=>void commit(pending.state!,conflict.revision)}>使用此裝置進度</button>
      </>:!error&&<p>正在讀取家長帳號下的紀錄…</p>}
    {error&&<p role="alert" className="text-red-800">{error} <button onClick={()=>location.reload()}>重新整理</button></p>}
    <button className="block text-indigo-700 underline" disabled={busy} onClick={()=>{location.hash=profile==='anbo'?'anzhu':'anbo';location.reload()}}>切換至{profile==='anbo'?'安筑':'安博'}</button>
  </main>;
}
