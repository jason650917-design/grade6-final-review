import type {StudyState} from '../types/study';
export const privateUrl='https://study-vault-g6-2712.jason650917.chatgpt.site';
export const cloud=typeof location!=='undefined' && (location.origin===privateUrl || !!document.querySelector('meta[name="private-study"]'));
export const profile=cloud && location.hash==='#anzhu'?'anzhu':'anbo';
export const pendingKey='pending-study-'+profile;
const endpoint='/api/progress/'+profile;
export type Snapshot={revision:number;state:StudyState|null;changed?:number};
export async function api(write?:Snapshot):Promise<Snapshot>{
  const r=await fetch(endpoint,{method:write?'PUT':'GET',headers:{'x-study':'1','Content-Type':'application/json'},
    body:write?JSON.stringify(write):undefined,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(16000)});
  if(r.status===409)throw Error('另一台裝置有較新的進度，已停止覆蓋。');
  if(r.status===413)throw Error('進度檔過大，請先備份。');
  if(!r.ok)throw Error('無法同步，請確認網路和家長登入狀態。');
  const result=await r.json();
  if(!Number.isInteger(result.revision)||(!write&&(result.revision===0?result.state!==null:!result.state)))throw Error('讀取失敗');
  return result;
}
let revision=-1, busy=false, queued:StudyState|undefined, token='';
let message='正在讀取';
const listeners=new Set<()=>void>();
export const status=()=>message;
export function subscribe(fn:()=>void){listeners.add(fn);return ()=>{listeners.delete(fn)}}
function show(text:string){message=text;listeners.forEach(fn=>fn())}
export function begin(s:Snapshot){
  revision=s.revision;
  localStorage.setItem('g6_review_v1_'+profile,JSON.stringify(s.state));
  localStorage.setItem('g6_active_profile_v1',profile);
  show('已同步 · 第 '+revision+' 版');
}
export function saveCloud(id:string,state:StudyState){
  if(!cloud||id!==profile||revision<1)return;
  if(localStorage.getItem(pendingKey)!==(token||null)){show('另一分頁有待同步資料，請備份後重開。');return}
  queued={...state,teacherPinHash:undefined};
  token=JSON.stringify({revision,state:queued});
  localStorage.setItem(pendingKey,token);
  void upload();
}
export async function upload(){
  if(busy||!queued)return;
  busy=true;
  try{
    while(queued){
      const sending:StudyState=queued;
      show('同步中，請稍候');
      const result=await api({state:sending,revision});
      revision=result.revision;
      if(localStorage.getItem(pendingKey)!==token)throw Error('另一分頁有資料，請先備份。');
      if(queued===sending){
        queued=undefined;localStorage.removeItem(pendingKey);token='';
      }else{
        token=JSON.stringify({revision,state:queued});localStorage.setItem(pendingKey,token);
      }
    }
    show('已同步 · 第 '+revision+' 版');
  }catch(e){show(e instanceof Error&&e.message.includes('，')?e.message:'尚未同步，請確認網路或重新登入。')}
  finally{busy=false}
}
export function switchCloud(id:string){
  if(queued||busy||localStorage.getItem(pendingKey)){alert('請先完成同步或備份，再切換孩子。');return}
  location.hash=id;location.reload();
}
export async function checkRemote(){
  if(queued)return upload();
  if(busy||revision<1)return;
  try{
    const result=await api();
    if(result.revision>revision&&!queued&&!busy){
      if(document.querySelector("[data-cloud-home]")&&!localStorage.getItem(pendingKey))location.reload();
      else show("其他裝置已有新版，請重新載入。");
    }else if(result.revision===revision&&!busy&&!queued)show("已同步 · 第 "+revision+" 版");
  }catch{if(!busy)show('無法檢查進度，請確認網路。')}
}

// Commit a draw or a redemption against the exact last acknowledged snapshot.
let settling=false;
export async function settleWheel(action:object){
  if(!cloud||busy||settling||queued||revision<1||localStorage.getItem(pendingKey))return;
  settling=true;
  busy=true;
  show('雲端確認獎勵中');
  try{
    const r=await fetch('/api/wheel/'+profile,{method:'POST',headers:{'x-study':'1','Content-Type':'application/json'},
      body:JSON.stringify({...action,revision}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(16000)});
    if(!r.ok)throw Error();
    const ack=await r.json();
    if(ack.revision!==revision+1||!ack.state||queued||localStorage.getItem(pendingKey))throw Error();
    revision=ack.revision;
    show('已同步 · 第 '+revision+' 版');
    return ack.state as StudyState;
  }catch{
    show('獎勵狀態待確認，請重新整理查看雲端紀錄。');
  }finally{busy=false;settling=false}
}
