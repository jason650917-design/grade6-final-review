import {useLayoutEffect,useRef,useState} from 'react';
import {guardians,type Guardian} from '../utils/guardians';

export const guardianFilms:Partial<Record<Guardian,string>>={
  4:'./assets/02_Sazabi_10s_1080p.mp4',
  5:'./assets/01_Unicorn_Gundam_10s_1080p.mp4'
};

export function GuardianFilm({id,finish}:{id:Guardian;finish:()=>void}){
  const modal=useRef<HTMLDialogElement>(null);
  const player=useRef<HTMLVideoElement>(null);
  const [error,fail]=useState(false);
  const [blocked,prompt]=useState(false);
  const [attempt,retry]=useState(0);
  const name=guardians[id];
  useLayoutEffect(()=>{
    const dialog=modal.current!;
    if(!dialog.open)dialog.showModal();
    return ()=>dialog.close();
  },[]);
  useLayoutEffect(()=>{
    const video=player.current;
    if(!video)return;
    let active=true;
    video.muted=true;
    video.play()?.catch(()=>{if(active)prompt(true)});
    return ()=>{active=false;video.pause()};
  },[attempt]);
  return <dialog ref={modal} aria-label={name+'出場動畫'} onCancel={finish}
    className="guardian-film m-auto bg-slate-950 rounded-2xl text-white backdrop:bg-black/90">
    <div className="flex items-center justify-between gap-2 px-4 py-2 border-b border-white/10">
      <div><strong className="text-amber-200">{name}</strong><span className="ml-2 text-sm text-slate-300">出場動畫</span></div>
      <button type="button" onClick={finish} className="px-4 py-2 rounded-full bg-white/15 hover:bg-white/25 cursor-pointer">{error?'繼續':'跳過'}</button>
    </div>
    <div className="relative aspect-video bg-black">
      {error?<div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-4 text-center">
        <p role="alert">影片暫時無法播放，可以重試或直接繼續。</p>
        <button type="button" className="rounded-xl bg-amber-200 px-5 py-2 font-bold text-slate-950"
          onClick={()=>{fail(false);prompt(false);retry(n=>n+1)}}>重新載入影片</button>
      </div>:<>
        <video ref={player} className="block h-full w-full object-contain" aria-label={name+'出場影片'}
          src={guardianFilms[id]} muted playsInline controls autoPlay
          onPlaying={()=>prompt(false)} onError={()=>fail(true)} onEnded={finish}/>
        {blocked&&<button type="button" className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-200 px-6 py-3 text-slate-950 font-bold"
          onClick={()=>player.current?.play()?.catch(()=>prompt(true))}>點一下播放</button>}
      </>}
    </div>
  </dialog>;
}
