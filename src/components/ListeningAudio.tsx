import { useRef, useState } from 'react';

export function ListeningAudio({src}: {src:string}) {
  const player = useRef<HTMLAudioElement>(null);
  const [error,setError] = useState(false);
  const [slow,setSlow] = useState(false);
  return <div className="flex flex-wrap items-center gap-2 max-w-full">
    <audio aria-label="英聽原音" controls preload="none" ref={player} src={src}
      className="h-9 max-w-full" onError={()=>setError(true)}
      onCanPlay={()=>setError(false)} onRateChange={e=>setSlow(e.currentTarget.playbackRate < 1)} />
    <button type="button" className="text-xs text-violet-800 bg-white rounded-xl border border-violet-200 p-2"
      onClick={()=>{ if(player.current) player.current.playbackRate = slow ? 1 : 0.75; }}>
      {slow ? '恢復原速' : '慢速 0.75 倍'}
    </button>
    {error && <button type="button" className="text-sm text-red-800" onClick={()=>player.current?.load()}>
      音檔載入失敗，請點此重試
    </button>}
  </div>;
}
