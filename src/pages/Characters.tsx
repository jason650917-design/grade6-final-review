import {geometry,defaultPose,labels,layerOrder,limit,updateMember} from '../utils/formation';
import {guards,visibleGuards} from '../utils/guardians';
import type {Formation,Member} from '../types/study';
import {Guardians,ProtectedTeam,useGuardTime} from '../components/Guardians';
import {Companions} from "../components/Party";
import { useRef,useState,useLayoutEffect } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Expand, X, ShoppingBag, Sparkles } from 'lucide-react';
import { HeroArt } from '../components/HeroArt';
import { useStudy } from '../context/StudyContext';
import { activeHero, collection, getOutfit, heroIds, heroes, receiptName, items, owns, type Hero, type Item, type Outfit } from '../utils/gear';
import { getLevelInfo } from '../utils/gamification';
import { balance } from '../utils/rewards';


const gold = 'inline-flex gap-2 items-center justify-center rounded-xl bg-gradient-to-b from-amber-200 to-amber-400 text-amber-950 font-black py-3 px-4 shadow hover:brightness-105 disabled:opacity-60 disabled:cursor-not-allowed';
const ghost = 'inline-flex gap-2 items-center justify-center rounded-xl border border-white/25 bg-white/10 px-3 py-2 text-sm font-bold hover:bg-white/20';

function Stage({hero,outfit,positions,onMove,select,measure}:{hero:Hero;outfit:Outfit;positions?:Formation;onMove?:(p:Formation)=>void;select?:(m:Member)=>void;measure?:(ratio:number)=>void}) {
  const drag=useRef<{id:number;key:Member;y:number;x:number;dx:number;dy:number;w:number;h:number}|null>(null);
  const pane=useRef<HTMLDivElement>(null);
  const [aspect,resize]=useState(0);
  useLayoutEffect(()=>{
    const el=pane.current!;
    function update(){
      if(el.clientHeight&&el.clientWidth){
        const ratio=el.clientWidth/el.clientHeight;
        resize(ratio);measure?.(ratio);
      }
    }
    update();
    if(typeof ResizeObserver==='undefined')return;
    const observer=new ResizeObserver(update);
    observer.observe(el);
    return ()=>observer.disconnect();
  },[measure]);
  const {state}=useStudy();
  const [take,replay]=useState(0);
  const team=state.journey?.team;
  const series=collection(outfit.look??'');
  const h=series ? {color:series.color,sky:{forest:'#246059',dawn:'#8f4541',glacier:'#3068a2'}[series.id]} : heroes[hero];
  return <div className="relative h-full w-full overflow-hidden rounded-2xl border border-white/15 bg-[#090e26] shadow-2xl">
    <img src="./stage-sanctum.jpg" alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover object-center opacity-85 pointer-events-none select-none"/>
    <div className="absolute inset-0 pointer-events-none" style={{background:'radial-gradient(ellipse at 50% 56%, '+h.sky+'66 0%, rgba(13,18,50,0.45) 56%, rgba(6,9,26,0.88) 95%), linear-gradient(to top, rgba(6,9,26,0.82) 0%, transparent 28%)'}}/>
    <div ref={pane} className={'relative w-full h-full select-none '+(onMove?'[&_[data-member]]:cursor-grab touch-none':'')}
      onDragStart={e=>e.preventDefault()}
      onPointerDown={e=>{
        const node=(e.target as Element).closest('[data-member]');
        const key=node?.getAttribute('data-member') as Member;
        if(!onMove||!node||!key||!e.isPrimary||e.button!==0)return;
        const rect=e.currentTarget.getBoundingClientRect();
        if(!rect.width||!rect.height)return;
        e.currentTarget.setPointerCapture(e.pointerId);
        select?.(key);
        drag.current={id:e.pointerId,key,y:e.clientY,x:e.clientX,dx:Number(node.getAttribute('data-x')),dy:Number(node.getAttribute('data-y')),w:rect.width,h:rect.height};
      }}
      onPointerMove={e=>{
        const d=drag.current;
        if(!positions||!onMove||!d||d.id!==e.pointerId)return;
        onMove(updateMember(positions,d.key,{x:limit(d.dx+100*(e.clientX-d.x)/d.w),y:limit(d.dy+100*(e.clientY-d.y)/d.h)}));
      }} onLostPointerCapture={()=>{drag.current=null}} onPointerUp={()=>{drag.current=null}} onPointerCancel={()=>{drag.current=null}}>
      <ProtectedTeam aspect={aspect} key={[take,hero,outfit.look,team?.mount,team?.spirit,team?.pet].join('/')} hero={hero} outfit={outfit} party={team} positions={positions}/></div>
    {(state.guardians||team?.mount!=null||team?.spirit!=null||team?.pet!=null)&&<button type="button" onClick={()=>replay(n=>n+1)} className="absolute top-3 right-14 z-10 bg-slate-950/65 backdrop-blur-md border border-white/15 hover:bg-slate-900/80 rounded-full text-xs font-bold px-3 py-2 text-amber-100 cursor-pointer motion-reduce:hidden">↻ 重播動畫</button>}
  </div>;
}

function Picker({hero,onPick}:{hero:Hero;onPick:(id:Hero)=>void}) {
  return <div className="grid grid-cols-4 gap-2">
    {heroIds.map(id=><button type="button" key={id} aria-pressed={id===hero} onClick={()=>onPick(id)}
      className={'flex flex-col items-center gap-1 rounded-xl border-2 p-1.5 font-bold text-xs sm:text-sm cursor-pointer transition-all '+(id===hero?'border-amber-300 bg-indigo-900/90 text-amber-200 shadow-md shadow-amber-400/20':'border-white/10 bg-white/5 hover:bg-white/15 hover:border-white/25')}>
      <span className="block w-12 h-12 sm:w-14 sm:h-14 rounded-lg bg-gradient-to-b from-indigo-950/90 to-slate-900/90 border border-white/10 overflow-hidden">
        <svg viewBox={(heroIds.indexOf(id)*384)+' 0 384 384'} className="block w-full h-full" aria-hidden="true">
          <image href="./assets/party-adventurers.png" width="1536" height="1024"/>
        </svg>
      </span>
      {heroes[id].name}
    </button>)}
  </div>;
}

export function Gallery({onShop}:{onShop:()=>void}) {
  const {state,selectHero,saveStudyTools}=useStudy();
  const [draft,change]=useState(state.positions??{});
  const [message,notify]=useState('');
  const [hero,pick]=useState(activeHero(state));
  const [large,expand]=useState(false);
  const [error,fail]=useState(false);
  const h=heroes[hero], outfit=getOutfit(state,hero);
  const series=collection(outfit.look??'');
  const pos=draft[hero]??defaultPose;
  const [selected,select]=useState<Member>('person');
  const [normal,measure]=useState(0),[full,measureFull]=useState(0);
  const team=state.journey?.team??{};
  const guarded=visibleGuards(guards(state),useGuardTime()).length>0;
  const available={person:true,spirit:team.spirit!=null,guardian:guarded,friend:team.mount!=null,pet:team.pet!=null};
  const key=available[selected]?selected:'person';
  const order=layerOrder(pos).filter(id=>available[id]);
  const idx=order.indexOf(key);
  const placed=geometry(hero,outfit,team,guarded,large?full:normal,pos).place(key);
  function edit(next:Formation){change(prev=>({...prev,[hero]:next}));notify('尚未儲存')}
  function shift(step:number){
    const next=order.slice();
    next.splice(idx,1);next.splice(idx+step,0,key);
    let n=0;
    edit({...pos,order:layerOrder(pos).map(id=>available[id]?next[n++]:id)});
  }
  const controls=<div className="space-y-3 text-sm">
    <div className="flex flex-wrap gap-1.5">{order.slice().reverse().map(id=><button key={id} type="button" aria-pressed={key===id}
      className={'rounded-lg px-3 py-2 font-bold '+(key===id?'bg-amber-200 text-slate-950':'bg-white/10')} onClick={()=>select(id)}>{labels[id]}</button>)}</div>
    {([['zoom','大小',50,200],['x','左右',0,100],['y','上下',0,100]] as const).map(([axis,title,min,max])=>
      <label key={axis} className="flex items-center gap-3">{title}
        <input type="range" aria-label={labels[key]+title} className="min-w-0 flex-1 accent-amber-300 h-6" min={min} max={max} value={Math.round(placed[axis])}
          onChange={e=>edit(updateMember(pos,key,{[axis]:Number(e.target.value)}))}/>
        <span className="w-12 text-right tabular-nums">{Math.round(placed[axis])}%</span>
      </label>)}
    <div className="flex gap-2 items-center flex-wrap">
      <button disabled={idx===order.length-1} className={ghost+' disabled:opacity-40'} onClick={()=>shift(1)}>往前一層</button>
      <button disabled={idx===0} className={ghost+' disabled:opacity-40'} onClick={()=>shift(-1)}>往後一層</button>
      <span className="text-indigo-200">第 {idx+1} / {order.length} 層</span>
    </div>
    <div className="flex items-center flex-wrap gap-2">
      <button className={gold} onClick={()=>notify(saveStudyTools({positions:{...state.positions,[hero]:pos}})?'已儲存'+h.name+'站位':'未能儲存，請重新整理')}>儲存站位</button>
      <button className={ghost} onClick={()=>edit(defaultPose)}>重設</button>
      <span role="status" className="text-amber-100">{message}</span>
    </div>
  </div>;
  const move=(step:number)=>pick(heroIds[(heroIds.indexOf(hero)+step+heroIds.length)%heroIds.length]);
  return <section className="bg-[#111736] text-white p-3 sm:p-6 rounded-3xl space-y-4">
    <div className="flex justify-between gap-2 items-center flex-wrap">
      <h2 className="text-2xl font-black text-amber-200">角色展示廳</h2>
      <span className="text-sm">{state.studentName}　Lv.{getLevelInfo(state.xp).level}　★ {balance(state)}</span>
    </div>
    <div className="grid lg:grid-cols-2 gap-5">
      <div className="relative h-[min(56vh,540px)] lg:h-[540px]">
        <Stage hero={hero} outfit={outfit} positions={pos} onMove={edit} select={select} measure={measure}/>
        <button type="button" aria-label="放大欣賞" className="absolute right-3 top-3 z-10 rounded-full p-2 bg-slate-950/60 backdrop-blur-md border border-white/15 hover:bg-white/20 cursor-pointer" onClick={()=>expand(true)}><Expand size={18}/></button>
        {[-1,1].map(n=><button type="button" key={n} className={'absolute bottom-3 z-10 p-2 bg-slate-950/60 backdrop-blur-md border border-white/15 hover:bg-white/20 rounded-full cursor-pointer '+(n<0?'left-3':'right-3')} aria-label={n<0?'上一位':'下一位'} onClick={()=>move(n)}>{n<0?<ChevronLeft size={18}/>:<ChevronRight size={18}/>}</button>)}
      </div>
      <div className="space-y-4 self-center">
        <Picker hero={hero} onPick={id=>{pick(id);notify('')}}/>
        <details open className="rounded-2xl bg-white/10 px-4 py-3 text-sm">
          <summary className="cursor-pointer font-bold text-amber-100">調整站位 · {h.name}</summary>
          <p className="my-3 text-indigo-100">拖曳成員或選取下方名字微調。精靈會繞著新位置飛行。靠近邊緣或放大時，部分圖像可能超出畫面。</p>
          {controls}
        </details>
        <h3 className="text-xl font-bold" style={{color:h.color}}>{h.title} · {h.name}</h3>
        <div className="rounded-2xl bg-white/10 border border-white/10 p-4 space-y-2">
          <p className="text-xs text-indigo-200">目前造型</p>
          <b className="text-xl" style={{color:series?.color}}>{series?.name ?? '初始造型'}</b>
          <p className="text-sm text-indigo-100">{series?.details[heroIds.indexOf(hero)] ?? '穿上專屬套裝，看看不同的戰鬥姿勢。'}</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button className={ghost} disabled={activeHero(state)===hero} onClick={()=>fail(!selectHero(hero))}>{activeHero(state)===hero?'目前出場中':'設為出場角色'}</button>
          <button className={gold} onClick={()=>{
            if(activeHero(state)!==hero && !selectHero(hero)) return fail(true);
            onShop();
          }}><ShoppingBag size={18}/>{activeHero(state)===hero?'前往裝備店':'出場並換裝'}</button>
        </div>
        {error && <SaveWarning/>}
      </div>
    </div>
    <Guardians/>
    <Companions/>
    {large && <dialog aria-label="角色大圖" ref={el=>{if(el&&!el.open)el.showModal()}} onCancel={()=>expand(false)}
      className="m-auto w-[96vw] h-[94dvh] max-w-none max-h-none p-0 rounded-3xl bg-indigo-950 text-white backdrop:bg-black/85 overflow-hidden">
      <div className="grid h-full min-h-0 grid-rows-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1fr)_300px] md:grid-rows-1">
        <div className="relative min-h-0"><Stage hero={hero} outfit={outfit} positions={pos} onMove={edit} select={select} measure={measureFull}/></div>
        <div className="max-h-[42dvh] md:max-h-full overflow-auto p-4 md:pt-16">{controls}</div>
      </div>
      <button type="button" className="absolute top-3 right-3 z-20 p-2.5 bg-slate-950/70 backdrop-blur-md border border-white/20 hover:bg-white/20 rounded-full cursor-pointer" aria-label="關閉大圖" onClick={()=>expand(false)}><X/></button>
    </dialog>}
  </section>;
}

function SaveWarning(){
  return <p role="alert" className="bg-rose-100 rounded-xl p-3 text-rose-900 text-sm">這次操作未儲存，請檢查空間或其他分頁，再重新載入。</p>;
}

export function OutfitShop({onView}:{onView:()=>void}) {
  const {state,selectHero,equip}=useStudy();
  const hero=activeHero(state);
  const [large,expand]=useState(false);
  const [preview,tryOn]=useState<Item>();
  const [closet,filterOwned]=useState(false);
  const [message,notify]=useState('');
  const [error,fail]=useState(false);
  const owned=preview && owns(state,preview);
  const worn=preview && getOutfit(state,hero).look===preview.id;
  const stars=balance(state), level=getLevelInfo(state.xp).level;
  const options=items.filter(i=>(!closet || owns(state,i)));
  const outfit=getOutfit(state,hero);
  const lock=preview && !owned ? level<preview.level?'Lv.'+preview.level+' 解鎖':stars<preview.cost?'還差 '+(preview.cost-stars)+' 顆星':'' : '';
  function reset(){tryOn(undefined);notify('');fail(false)}
  function apply(item:Item){
    const name=item.name;
    if (!owned && !window.confirm('用 '+item.cost+' 顆星購買「'+name+'」並穿上？購買後剩 '+(stars-item.cost)+' 顆星，四個角色都能使用。')) return;
    if (!equip(item.id,worn?'remove':owned?'wear':'buy')) return fail(true);
    reset();notify((worn?'已卸下':owned?'已穿上':'已購買並穿上')+'「'+name+'」');
  }
  return <section className="bg-[#111736] text-white p-3 sm:p-5 rounded-3xl space-y-4">
    <div className="flex items-center justify-between flex-wrap gap-3">
      <h2 className="text-2xl font-black text-amber-200">星光裝備店</h2>
      <button className={ghost} onClick={onView}><ArrowLeft size={16}/>角色展示廳</button>
    </div>
    <div className="grid lg:grid-cols-[0.9fr_1.1fr] gap-4">
      <div className="space-y-3">
        <div className="relative h-[min(42vh,460px)] lg:h-[460px]">
          <Stage hero={hero} outfit={preview?{look:preview.id}:outfit}/>
          <span className="absolute top-3 left-3 z-10 bg-slate-950/65 backdrop-blur-md border border-white/15 rounded-full px-3 py-1.5 text-xs font-bold text-amber-100">Lv.{level} {heroes[hero].name}</span>
          <button type="button" aria-label="放大試穿" className="absolute right-3 top-3 z-10 rounded-full p-2 bg-slate-950/60 backdrop-blur-md border border-white/15 hover:bg-white/20 cursor-pointer" onClick={()=>expand(true)}><Expand size={18}/></button>
          {preview&&!worn&&<span className="absolute bottom-3 right-3 z-10 rounded-full text-xs bg-teal-300 text-teal-950 px-3 py-1 font-black shadow">試穿中</span>}
        </div>
        {large&&<dialog aria-label="試穿大圖" ref={el=>{if(el&&!el.open)el.showModal()}} onCancel={()=>expand(false)}
          className="m-auto w-[96vw] h-[94dvh] max-w-none max-h-none p-0 rounded-3xl bg-indigo-950 text-white backdrop:bg-black/85 overflow-hidden">
          <Stage hero={hero} outfit={preview?{look:preview.id}:outfit}/>
          <button type="button" className="absolute top-3 right-3 z-20 p-2.5 bg-slate-950/70 backdrop-blur-md border border-white/20 hover:bg-white/20 rounded-full cursor-pointer" aria-label="關閉試穿大圖" onClick={()=>expand(false)}><X/></button>
        </dialog>}
        <Picker hero={hero} onPick={id=>{if(hero!==id){notify('');fail(!selectHero(id))}}}/>
      </div>
      <div className="bg-[#fff9ee] text-slate-900 rounded-2xl p-3 sm:p-5 space-y-4">
        <div className="flex items-center gap-2 flex-wrap">
          {[false,true].map(own=><button key={String(own)} aria-pressed={closet===own} onClick={()=>{reset();filterOwned(own)}} className={'font-black py-2 border-b-2 cursor-pointer '+(closet===own?'border-indigo-700 text-indigo-800':'border-transparent text-slate-500')}>{own?'我的衣櫃':'裝備商店'}</button>)}
          <b className="ml-auto text-amber-800">★ {stars}</b>
        </div>
        <p className="text-sm font-bold text-slate-700">一套收藏，四種職業造型</p>
        <div className="grid grid-cols-3 gap-2">
          {options.map(i=><button type="button" key={i.id} aria-pressed={preview?.id===i.id}
            className={'rounded-xl p-1.5 border-2 text-xs sm:text-sm font-bold bg-white cursor-pointer transition-all '+(preview?.id===i.id?'border-indigo-600 ring-2 ring-indigo-200':'border-amber-100 hover:border-indigo-300')}
            onClick={()=>{reset();tryOn(i)}}>
            <div className="aspect-square mb-2 p-1 rounded-lg bg-[radial-gradient(ellipse_at_50%_42%,rgba(99,102,241,0.45),#0f172a_85%)] shadow-inner"><HeroArt hero={hero} outfit={{look:i.id}}/></div>
            {i.name}
            <p className="text-[11px] sm:text-xs text-slate-500 mt-1">Lv.{i.level}</p>
            <p className={'rounded-md my-1 py-1 '+(owns(state,i)?'bg-teal-100 text-teal-900':'bg-amber-100 text-amber-900')}>{getOutfit(state,hero).look===i.id?'穿戴中':owns(state,i)?(i.cost?'已擁有':'免費'):'★ '+i.cost}</p>
          </button>)}
          {!options.length&&<p className="col-span-3 text-sm p-4">衣櫃裡還沒有這類套裝。到裝備商店試穿看看！</p>}
        </div>
        {preview?<div className="space-y-2">
          <p className="font-bold">{preview.name} · {owned?'已擁有':'★ '+preview.cost}</p>
          <p className="text-sm">{preview.details[heroIds.indexOf(hero)]}</p>
          <div className="flex gap-2 flex-wrap">
            <button disabled={!!lock} className={gold} onClick={()=>apply(preview)}>{lock || (worn?'卸下裝備':owned?'穿上裝備':'購買並裝備 ★ '+preview.cost)}</button>
            <button className="px-2 text-sm font-bold" onClick={reset}>{worn?'返回':'取消試穿'}</button>
          </div>
        </div>:<p className="font-bold text-indigo-800" role="status">{message || '點選裝備，免費試穿。'}</p>}
        {error&&<SaveWarning/>}
        {state.gearLog?.some(p=>!items.some(i=>i.id===p.id)) && <p className="text-sm rounded-lg bg-emerald-100 p-3 text-emerald-950">之前購買的配件已解鎖對應系列，不另扣星。詳見下方購買紀錄。</p>}
        <p className="text-sm text-slate-600 leading-relaxed"><Sparkles className="inline mr-1" size={16}/>套裝包含服裝、武器和配飾，整套穿戴。切換角色可比較造型，也會同步更新首頁的出場角色。</p>
      </div>
    </div>
    {!!state.gearLog?.length && <details><summary className="cursor-pointer text-sm font-bold">裝備購買紀錄（{state.gearLog.length}）</summary>
      {state.gearLog.slice().reverse().map(p=><p className="text-sm mt-2" key={p.id}>{new Date(p.date).toLocaleDateString('zh-TW')}　{receiptName(p)}　★ {p.cost}</p>)}</details>}
  </section>;
}
