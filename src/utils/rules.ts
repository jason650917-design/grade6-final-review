import {useEffect, useState} from 'react';
import {cloud} from './cloud';
import type {Ruling} from './learning';
type Rules=Record<string,Ruling>;

export const rulesKey='g6_family_rules_v1';
type Settings={revision:number;items:Rules|null};
const empty:Settings={revision:0,items:null};

function checked(data:Settings):Settings {
  if (!Number.isSafeInteger(data?.revision)||data.revision<0||
      (data.revision===0?data.items!==null:!data.items||typeof data.items!=='object'||Array.isArray(data.items))) throw Error('更正資料無效');
  return data;
}
function local():Settings {
  const raw=localStorage.getItem(rulesKey);
  return raw===null?empty:checked(JSON.parse(raw));
}
export async function remoteRules(write?:Settings):Promise<Settings>{
  const r=await fetch('/api/rulings',{method:write?'PUT':'GET',cache:'no-store',redirect:'error',
    headers:{'x-study':'1','Content-Type':'application/json'},body:write?JSON.stringify(write):undefined,
    signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw Error(String(r.status));
  return checked(await r.json());
}
export function useRules(){
  const [data,set]=useState<Settings>(()=>{try{return cloud?empty:local()}catch{return empty}});
  const [ready,enable]=useState(false);
  const [initial,loaded]=useState(!cloud);
  const apply=(next:Settings)=>{
    set(prev=>next.revision>prev.revision?next:prev);
    enable(true);loaded(true);
  };
  useEffect(()=>{
    let token=0;
    const refresh=async()=>{
      const request=++token;
      try{
        const next=cloud?await remoteRules():local();
        if(request===token)apply(next);
      }catch{if(request===token)enable(false)}
    };
    const visible=()=>{if(!document.hidden)void refresh()};
    const changed=(e:StorageEvent)=>{if(e.key===rulesKey||!e.key)void refresh()};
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
  async function save(id:string,ruling:Ruling){
    if(!ready)return false;const revision=data.revision;
    const items={...data.items,[id]:ruling};
    try{
      if(cloud)apply(await remoteRules({revision,items}));
      else {
        const prev=local();
        if(prev.revision!==revision){apply(prev);return false}
        const next={items,revision:revision+1};
        localStorage.setItem(rulesKey,JSON.stringify(next));
        apply(next);
      }
      return true;
    }catch{return false}
  }
  function current(){
    try{return ready&&(cloud||local().revision===data.revision)}catch{return false}
  }
  return {...data,ready,save,current,cloud,initial};
}
