import {GuardianFilm,guardianFilms} from './GuardianFilm';
import {Team,type TeamProps} from './Party';
import {partyLayout,guardianLayout,guardianFloor,frontY,frontHeight} from '../utils/partyLayout';
import {GuardianArt,models,traits,bays} from './GuardianArt';
import {useId,useEffect,useState} from 'react';
import {useStudy} from '../context/StudyContext';
import {balance,GUARDIAN_COST} from '../utils/rewards';
import {GOLD_PAINT,GOLD_PRICE,price,starter,palettes,freeChoice,ids,guards,guardians,visibleGuards,type Guardian,type GuardAction} from '../utils/guardians';

function useGuardTime(){
  const {state}=useStudy(), g=guards(state);
  const [now,set]=useState(Date.now);
  const active=ids.some(i=>!g.owned[i]&&(g.trial[i]??0)>now);
  useEffect(()=>{
    if(!active)return;
    const refresh=()=>set(Date.now());
    refresh();
    const timer=setInterval(refresh,500);
    document.addEventListener('visibilitychange',refresh);
    return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',refresh)};
  },[active]);
  return Math.max(now,Date.now());
}
export function ProtectedTeam(props:TeamProps){
  const {state}=useStudy(),now=useGuardTime();
  const key='platform'+useId().replace(/\W/g,'');
  const [id]=visibleGuards(guards(state),now);
  if(id==null)return <Team {...props}/>;
  const {cx,width}=partyLayout(props.hero,props.outfit,props.party?.mount);
  const unit=guardianLayout(id,cx);
  return <svg width="100%" height="100%" viewBox={'0 0 '+width+' '+(frontY+frontHeight)}>
    <defs>
      <radialGradient id={key}><stop stopColor="#435c9c" stopOpacity=".42"/><stop offset=".65" stopColor="#1e2948" stopOpacity=".24"/><stop offset="1" stopColor="#060b21" stopOpacity="0"/></radialGradient>
      <radialGradient id={key+'hero'}><stop stopColor="#03071d" stopOpacity=".72"/><stop offset=".6" stopColor="#03071d" stopOpacity=".35"/><stop offset="1" stopColor="#03071d" stopOpacity="0"/></radialGradient>
    </defs>
    <ellipse cx={width/2} cy={frontY+474} rx={width*.49} ry="98" fill={'url(#'+key+')'}/>
    {[.47,.45,.39].map((r,n)=><ellipse key={r} cx={width/2} cy={frontY+474} rx={r*width} ry={r*190} fill="none" stroke="#fde6b1" opacity=".34" strokeWidth={n===1?3.2:1.4} strokeDasharray={n===1?'2 10':undefined}/>)}
    <g data-member="guardian" transform={`translate(${props.positions?.offsets?.guardian??0} ${props.positions?.guardian??0})`}>
    <ellipse cx={cx} cy={guardianFloor-8} rx="192" ry="26" fill={'url(#'+key+')'}/>
    <ellipse cx={cx} cy={guardianFloor-8} rx="165" ry="19" fill="none" stroke="#c3dcff" opacity=".24"/>
    <svg key={id} {...unit} overflow="visible">
      <GuardianArt id={id} paint={guards(state).paint?.[id]} play team/>
    </svg>
    </g>
    <ellipse cx={cx} cy={frontY+526+(props.positions?.person??0)} rx="230" ry="44" fill={'url(#'+key+'hero)'}/>
    <Team {...props} guarded/>
  </svg>;
}

function Showcase({id,close,goldStart}:{id:Guardian;close:()=>void;goldStart:boolean}){
  const {state,guard}=useStudy();
  const g=guards(state),colors=palettes[id-4],paint=g.paint?.[id]??0;
  const [previewGold,preview]=useState(goldStart&&!g.whiteGold);
  const showGold=id===4&&(previewGold||paint===GOLD_PAINT);
  function purchase(){
    if(!confirm('使用 '+GOLD_PRICE+' 顆星永久解鎖沙薩比白金戰甲？以後切換免費，不消耗滿分資格。'))return;
    const ok=guard(4,'buyGold');
    setFailed(!ok);
    if(ok){preview(false);replay(n=>n+1)}
  }
  const [failed,setFailed]=useState(false);
  const [detail,zoom]=useState(false);
  const [take,replay]=useState(0);
  return <dialog aria-label={guardians[id]+'守護神展示'} ref={el=>{if(el&&!el.open)el.showModal()}} onCancel={close}
    className="suit-dialog m-auto bg-slate-950 rounded-2xl text-white backdrop:bg-black/90">
    <div className="flex flex-col h-full">
      <div className="flex justify-between items-center gap-2 px-4 pt-3 pb-2">
        <div><span className="font-mono text-xs tracking-widest text-cyan-200">{models[id]}</span>
          <h3 className="font-black text-xl">{guardians[id]}</h3></div>
        <button className="text-sm px-4 py-2 rounded-full bg-white/15 hover:bg-white/25 cursor-pointer" onClick={close}>關閉</button>
      </div>
      <div className={'relative flex-1 min-h-0 overflow-hidden '+(showGold?'bay sun':bays[id])}>
        <img src="./guardian-altar.jpg" alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover object-bottom opacity-60 pointer-events-none select-none"/>
        <div className="absolute inset-0 bay-tint pointer-events-none"/>
        <div className="absolute inset-0"><GuardianArt key={take} id={id} paint={showGold?GOLD_PAINT:paint} play detail={detail}/></div>
      </div>
      <div className="text-center p-3 bg-slate-950">
        <p className="text-slate-300 text-sm mb-3">{showGold?'白金戰甲 · 珍珠白裝甲、黃金腰帶與指節':traits[id]}</p>
        {colors&&<div className="mb-3 flex flex-wrap gap-2 items-center justify-center" role="group" aria-label="裝甲配色">
          {colors.map(([name,hex],i)=><button key={name} aria-pressed={(showGold?GOLD_PAINT:paint)===i}
            className={'rounded-full px-2 py-1.5 text-sm border '+((showGold?GOLD_PAINT:paint)===i?'border-cyan-200 bg-sky-900':'border-slate-700')}
            onClick={()=>{
              setFailed(false);
              if(i===GOLD_PAINT&&!g.whiteGold){preview(true);replay(n=>n+1);return}
              preview(false);
              if(paint!==i)setFailed(!guard(id,i));
              replay(n=>n+1);
            }}>
            <span className="inline-block w-3 h-3 rounded-full mr-1" style={{background:i===GOLD_PAINT?'linear-gradient(120deg,white 50%,#e5ad36 50%)':hex}}/>{name}{i===GOLD_PAINT&&!g.whiteGold?' · 試看':''}</button>)}
        </div>}
        {showGold&&<div className="text-amber-200 mb-2 text-sm" role="status">
          {g.whiteGold?'已永久解鎖 · 切換免費':<>
            <span>免費預覽 · 可用 ★ {balance(state)}　</span>
            <button className="bg-amber-200 text-slate-950 font-bold px-3 py-2 rounded-xl disabled:opacity-60" disabled={!g.owned[4]||balance(state)<GOLD_PRICE} onClick={purchase}>★ {GOLD_PRICE} 永久解鎖</button>
            {!g.owned[4]?' 請先取得沙薩比':balance(state)<GOLD_PRICE?' 還差 '+(GOLD_PRICE-balance(state))+' 顆星':''}
          </>}
        </div>}
        {failed&&<p role="alert">配色未儲存，請重新整理。</p>}
        <div className="flex justify-center gap-2">
          <button className="bg-white/10 hover:bg-white/20 rounded-xl px-4 py-2 cursor-pointer" onClick={()=>{zoom(!detail);replay(n=>n+1)}}>{detail?'看全身':'放大細節'}</button>
          <button className="motion-reduce:hidden bg-cyan-200 text-slate-950 rounded-xl px-4 py-2 font-bold cursor-pointer" onClick={()=>replay(n=>n+1)}>重播啟動</button>
        </div>
      </div>
    </div>
  </dialog>
}
export function Guardians(){
  const {state,guard}=useStudy(),g=guards(state),now=useGuardTime();
  const free=freeChoice(g);
  const [current]=visibleGuards(g,now);
  const [goldStart,setGoldStart]=useState(false);
  const [inspect,open]=useState<Guardian>();
  const [film,play]=useState<Guardian>();
  const gold=g.paint?.[4]===GOLD_PAINT;
  const autoFilm=(id:Guardian)=>guardianFilms[id]&&!(id===4&&gold);
  function preview(id:Guardian){
    open(id);
    if(autoFilm(id))play(id);
  }
  const [error,fail]=useState(false);
  function act(i:Guardian,action:GuardAction){
    if(action==='claim'&&!confirm('免費選擇「'+guardians[i]+'」？每個帳號限領一次，確認後無法重選。'))return;
    if(action==='buy'&&!confirm('使用 '+price(i)+' 顆星與一張滿分資格，兌換'+guardians[i]+'及一次加抽？'))return;
    if(action==='trial'&&!confirm('每尊只能試用一次，現在開始計時 5 分鐘？'))return;
    if(!guard(i,action))return fail(true);
    fail(false);
    if(action==='toggle'&&current===i)return;
    if(autoFilm(i))play(i);
    document.querySelector('[aria-label="放大欣賞"]')?.scrollIntoView?.({block:'center'});
  }
  const button='rounded-lg px-3 py-2 text-xs sm:text-sm font-bold bg-amber-200 text-slate-950 disabled:opacity-50 cursor-pointer hover:bg-amber-100';
  return <section className="p-4 rounded-2xl bg-gradient-to-br from-[#272343] to-[#081024] border border-amber-200/25 space-y-3">
    <h3 className="text-xl font-black text-amber-200">守護神殿</h3>
    {film!=null?<GuardianFilm id={film} finish={()=>play(undefined)}/>:inspect!=null&&<Showcase id={inspect} goldStart={goldStart} close={()=>{setGoldStart(false);open(undefined)}}/>}
    <p className="text-sm">原有六隻可免費選一隻，其餘每隻 {GUARDIAN_COST} 顆星。自由鋼彈、紅異端各 500 顆星。每次付費兌換另需一張滿分資格，兌換後可加抽一次。連續 3 次完整測驗都得 100 分即可獲得一張資格。可收藏八隻，每次只有一隻站在角色身後。切換免費，試用時間會繼續計算。</p>
    <p className="text-xs text-indigo-200">純自評與提前只結算部分題目的測驗不計。點圖可免費看動畫，沙薩比和獨角獸鋼彈還能換色。每尊可試用同行 5 分鐘一次，離開頁面仍會計時。</p>
    <p className="text-amber-100 font-bold">連續滿分 {g.streak} / 3　資格 {g.passes} 張　★ {balance(state)}</p>
    {current!=null&&guardianFilms[current]&&<button type="button" className="rounded-xl bg-cyan-100 px-4 py-2 font-bold text-slate-950 cursor-pointer" onClick={()=>play(current)}>重播{guardians[current]}{current===4&&gold?'原色':''}出場動畫</button>}
    <p className="text-sm text-cyan-100" aria-live="polite">{current!=null?guardians[current]+' 正在守護你':free?'還可從原有六隻中免費選一隻。':'守護神休息中'}</p>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">{ids.map(i=>{
      const shown=current===i;
      const seconds=Math.max(0,Math.ceil(((g.trial[i]??0)-now)/1000));
      return <div key={i} className={'relative rounded-2xl overflow-hidden bg-slate-950/75 text-center pb-3 flex flex-col border transition-all '+(shown?'border-amber-300/80 ring-2 ring-amber-300/60 shadow-lg shadow-amber-500/15':'border-white/10 hover:border-white/25')}>
        {shown&&<span className="pointer-events-none absolute top-2 left-2 z-10 rounded-full bg-amber-300 text-slate-950 px-2.5 py-0.5 text-[11px] font-black shadow">守護中</span>}
        <button className={'relative block w-full pb-3 overflow-hidden cursor-pointer '+(i===4&&gold?'bay sun':bays[i])} onClick={()=>preview(i)} aria-label={'查看'+guardians[i]+'啟動動畫'}>
          <img src="./guardian-altar.jpg" alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover object-bottom opacity-65 pointer-events-none select-none"/>
          <span className="absolute inset-0 bay-tint pointer-events-none"/>
          <span className="relative block aspect-[4/5] p-1"><GuardianArt id={i} paint={g.paint?.[i]}/></span>
          <span className="relative block font-mono tracking-widest text-[11px] text-slate-200">{models[i]}</span>
          <b className="relative block text-base sm:text-lg text-white">{guardians[i]}</b>
          <span className="relative text-cyan-200 text-xs">{autoFilm(i)?'播放 10 秒出場動畫':'放大看啟動動畫'}</span>
        </button>
        {i===4&&<button type="button" className="mx-2 rounded-lg border border-amber-300/60 text-amber-100 py-2 text-sm font-bold" onClick={()=>{if(g.whiteGold&&!gold&&!guard(4,GOLD_PAINT))return fail(true);setGoldStart(!g.whiteGold);open(4)}}>白金戰甲 {g.whiteGold?(gold?'· 已裝備':'· 換上'):'· 100 星'}</button>}
        <div className="flex-1"/>
        <div className="flex gap-1.5 justify-center flex-wrap px-2 pt-2">{g.owned[i]?
          <button className={button} onClick={()=>act(i,'toggle')}>{shown?'守護中 · 休息':current!=null?'切換守護神':'召喚守護神'}</button>:<>
          {seconds>0&&<button className={button} onClick={()=>act(i,'toggle')}>{shown?'休息':'召喚守護神'}</button>}
          <button className="rounded-lg px-2 text-xs py-2 border border-white/30 hover:bg-white/10 cursor-pointer disabled:opacity-50" disabled={!!g.trial[i]} onClick={()=>act(i,'trial')}>
            {seconds?'試用 '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'):g.trial[i]?'已試用':'試用 5 分鐘'}</button>
          {free&&starter(i)?<button className={button} onClick={()=>act(i,'claim')}>免費選這隻</button>:
          <button className={button} disabled={!g.passes||balance(state)<price(i)} onClick={()=>act(i,'buy')}>★ {price(i)} 兌換</button>}</>}</div>
      </div>
    })}</div>
    {error&&<p role="alert">未能儲存，請重新確認星星與兌換資格。</p>}
  </section>;
}
