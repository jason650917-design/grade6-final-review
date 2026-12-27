import {useEffect,useState,useSyncExternalStore,type ReactNode} from 'react';
import {api,begin,cloud,profile,subscribe,status,pendingKey,privateUrl,checkRemote,type Snapshot} from '../utils/cloud';
import {createInitialState,useStudy} from '../context/StudyContext';
import {downloadTextFile,parseFullBackupJson} from '../utils/importExport';
import type {StudyState} from '../types/study';

const name=profile==='anbo'?'安博':'安筑';
const summary=(s:StudyState)=>s.studentName+' · '+s.totalAnswered+' 題 · '+s.xp+' XP';
function backup(id:string,s:StudyState){
  downloadTextFile(id+'-'+Date.now()+'.json',JSON.stringify({...s,teacherPinHash:undefined,sourceProfile:id}),'application/json');
}
export function LocalTransfer(){
  const {state,activeProfileId}=useStudy();
  return <div className="bg-white/10 rounded-xl p-3 text-sm space-y-2">
    <b>本機版 · {summary(state)}</b>
    <p>第一次搬移請從有紀錄的桌面捷徑下載進度，再到私人版選同一位孩子匯入。之後請固定使用私人版，本機版不會自動同步。</p>
    <div className="flex flex-wrap gap-2">
      <button className="bg-white/15 rounded-lg p-2" onClick={()=>backup(activeProfileId,state)}>下載{state.studentName}的進度</button>
      <a className="rounded-lg p-2 bg-amber-200 text-indigo-950 font-bold" href={privateUrl+'/#'+activeProfileId}>開啟私人雲端版</a>
    </div>
  </div>;
}
const btn='rounded-xl py-3 px-4 bg-indigo-700 text-white font-bold disabled:opacity-50';
export function PrivateGate({children}:{children:ReactNode}){
  const [ready,setReady]=useState(false),[empty,setEmpty]=useState(false),[error,fail]=useState(''),[busy,setBusy]=useState(false);
  const [conflict,setConflict]=useState<Snapshot>(),[pending,setPending]=useState<Snapshot>();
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
  async function read(file:File){
    try{
      const s=parseFullBackupJson(await file.text()).state as (StudyState&{sourceProfile?:string})|null;
      if(!s||(s.sourceProfile?s.sourceProfile!==profile:s.studentName!==name)||!Number.isSafeInteger(s.xp)||!Number.isSafeInteger(s.totalAnswered))
        return fail('資料不完整或孩子不同，請選擇'+name+'的備份。');
      delete s.sourceProfile;delete s.teacherPinHash;
      await commit(s);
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
