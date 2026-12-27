import {useEffect, useState} from 'react';
import {cloud} from './cloud';
import {validPrizes, type Prize} from './family';

export const familyWheelKey='g6_family_wheel_v1';
type Settings={revision:number;items:Prize[]|null};
const empty:Settings={revision:0,items:null};

function checked(data:Settings):Settings {
  if (!Number.isSafeInteger(data?.revision)||data.revision<0||
      (data.revision===0?data.items!==null:!data.items||!validPrizes(data.items))) throw Error('轉盤設定無效');
  return data;
}
function local():Settings {
  const raw=localStorage.getItem(familyWheelKey);
  return raw===null?empty:checked(JSON.parse(raw));
}
export async function remoteWheel(write?:Settings):Promise<Settings>{
  const r=await fetch('/api/family-wheel',{method:write?'PUT':'GET',cache:'no-store',redirect:'error',
    headers:{'x-study':'1','Content-Type':'application/json'},body:write?JSON.stringify(write):undefined,
    signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw Error(String(r.status));
  return checked(await r.json());
}
export function useSharedWheel(){
  const [data,set]=useState<Settings>(()=>{try{return cloud?empty:local()}catch{return empty}});
  const [ready,enable]=useState(false);
  const apply=(next:Settings)=>{
    set(prev=>next.revision>=prev.revision?next:prev);
    enable(true);
  };
  useEffect(()=>{
    let token=0;
    const refresh=async()=>{
      const request=++token;
      try{
        const next=cloud?await remoteWheel():local();
        if(request===token)apply(next);
      }catch{if(request===token)enable(false)}
    };
    const visible=()=>{if(!document.hidden)void refresh()};
    const changed=(e:StorageEvent)=>{if(e.key===familyWheelKey||!e.key)void refresh()};
    void refresh();
    if(!cloud)window.addEventListener('storage',changed);
    window.addEventListener('focus',visible);
    window.addEventListener('online',visible);
    document.addEventListener('visibilitychange',visible);
    const timer=cloud?window.setInterval(visible,15000):undefined;
    return ()=>{
      ++token;
      window.clearInterval(timer);
      window.removeEventListener('storage',changed);
      window.removeEventListener('focus',visible);
      window.removeEventListener('online',visible);
      document.removeEventListener('visibilitychange',visible);
    };
  },[]);
  async function save(rows:Prize[],revision:number){
    if(!ready||!validPrizes(rows)||revision!==data.revision)return false;
    const items=rows.map(p=>({...p,label:p.label.trim()}));
    try{
      if(cloud)apply(await remoteWheel({revision,items}));
      else {
        const prev=local();
        if(prev.revision!==revision){apply(prev);return false}
        const next={items,revision:revision+1};
        localStorage.setItem(familyWheelKey,JSON.stringify(next));
        apply(next);
      }
      return true;
    }catch{return false}
  }
  function current(){
    try{return ready&&(cloud||local().revision===data.revision)}catch{return false}
  }
  return {...data,ready,save,current,cloud};
}
