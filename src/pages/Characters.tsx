import {Guardians,ProtectedTeam} from '../components/Guardians';
import {Team,Companions} from "../components/Party";
import { useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Expand, X, ShoppingBag, Sparkles } from 'lucide-react';
import { HeroArt } from '../components/HeroArt';
import { useStudy } from '../context/StudyContext';
import { activeHero, collection, getOutfit, heroIds, heroes, receiptName, items, owns, type Hero, type Item, type Outfit } from '../utils/gear';
import { getLevelInfo } from '../utils/gamification';
import { balance } from '../utils/rewards';


const gold = 'inline-flex gap-2 items-center justify-center rounded-xl bg-gradient-to-b from-amber-200 to-amber-400 text-amber-950 font-black py-3 px-4 shadow hover:brightness-105 disabled:opacity-60 disabled:cursor-not-allowed';
const ghost = 'inline-flex gap-2 items-center justify-center rounded-xl border border-white/25 bg-white/10 px-3 py-2 text-sm font-bold hover:bg-white/20';

function Stage({hero,outfit}:{hero:Hero;outfit:Outfit}) {
  const {state}=useStudy();
  const [take,replay]=useState(0);
  const team=state.journey?.team;
  const series=collection(outfit.look??'');
  const h=series ? {color:series.color,sky:{forest:'#246059',dawn:'#8f4541',glacier:'#3068a2'}[series.id]} : heroes[hero];
  return <div className="relative h-full w-full overflow-hidden rounded-2xl" style={{background:'radial-gradient(ellipse at 50% 65%, '+h.sky+' 0%, #232858 54%, #0d1232 90%)'}}>
    <svg viewBox="0 0 400 420" className="absolute w-full h-full" aria-hidden="true">
      <g stroke={h.color} opacity=".29" fill="none">
        <circle cx="200" cy="190" r="152"/><circle cx="200" cy="190" r="142" strokeDasharray="1 8" strokeWidth="5"/>
        <path d="M200 14L238 152 376 190 238 228 200 366 162 228 24 190 162 152Z"/>
      </g>
      {Array.from({length:48},(_,i)=><circle key={i} cx={(i*137)%400} cy={(i*i*47)%389} r={i%4===0?1.7:.8} fill="white" opacity={.25+i%5*.14}/>)}
      <path d="M0 285L54 330 98 300 158 359 250 330 320 278 355 308 400 263V420H0Z" fill="#0b1235" opacity=".5"/>
    </svg>
    <div className="relative w-full h-full p-2"><ProtectedTeam key={[take,hero,outfit.look,team?.mount,team?.spirit,team?.pet].join('/')}><Team hero={hero} outfit={outfit} party={team}/></ProtectedTeam></div>
    {(state.guardians||team?.mount!=null||team?.spirit!=null)&&<button onClick={()=>replay(n=>n+1)} className="absolute left-2 top-2 bg-black/50 rounded-full text-xs px-3 py-2 motion-reduce:hidden">↻ 重播動畫</button>}
  </div>;
}

function Picker({hero,onPick}:{hero:Hero;onPick:(id:Hero)=>void}) {
  return <div className="grid grid-cols-4 gap-2">
    {heroIds.map(id=><button type="button" key={id} aria-pressed={id===hero} onClick={()=>onPick(id)}
      className={'flex flex-col items-center rounded-xl border-2 py-2 font-bold text-xs sm:text-sm '+(id===hero?'border-amber-300 bg-indigo-800 text-amber-200':'border-transparent bg-white/10 hover:bg-white/20')}>
      <svg viewBox={(heroIds.indexOf(id)*384)+' 0 384 358'} className="w-12 h-11 sm:w-16 sm:h-14 overflow-hidden" aria-hidden="true">
        <image href="./adventurers.png" width="1536" height="1024"/>
      </svg>{heroes[id].name}
    </button>)}
  </div>;
}

export function Gallery({onShop}:{onShop:()=>void}) {
  const {state,selectHero}=useStudy();
  const [hero,pick]=useState(activeHero(state));
  const [large,expand]=useState(false);
  const [error,fail]=useState(false);
  const h=heroes[hero], outfit=getOutfit(state,hero);
  const series=collection(outfit.look??'');
  const move=(step:number)=>pick(heroIds[(heroIds.indexOf(hero)+step+heroIds.length)%heroIds.length]);
  return <section className="bg-[#111736] text-white p-3 sm:p-6 rounded-3xl space-y-4">
    <div className="flex justify-between gap-2 items-center flex-wrap">
      <h2 className="text-2xl font-black text-amber-200">角色展示廳</h2>
      <span className="text-sm">{state.studentName}　Lv.{getLevelInfo(state.xp).level}　★ {balance(state)}</span>
    </div>
    <div className="grid lg:grid-cols-2 gap-5">
      <div className="relative h-[min(53vh,500px)] lg:h-auto lg:min-h-[500px]">
        <Stage hero={hero} outfit={outfit}/>
        <button aria-label="放大欣賞" className="absolute right-2 top-2 rounded-xl p-2 bg-black/30" onClick={()=>expand(true)}><Expand/></button>
        {[-1,1].map(n=><button key={n} className={'absolute bottom-1 p-1 bg-black/30 rounded-full '+(n<0?'left-1':'right-1')} aria-label={n<0?'上一位':'下一位'} onClick={()=>move(n)}>{n<0?<ChevronLeft/>:<ChevronRight/>}</button>)}
      </div>
      <div className="space-y-4 self-center">
        <Picker hero={hero} onPick={pick}/>
        <h3 className="text-xl font-bold" style={{color:h.color}}>{h.title} · {h.name}</h3>
        <div className="rounded-2xl bg-white/10 p-4 space-y-2">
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
      className="m-auto w-[96vw] h-[94dvh] max-w-none max-h-none rounded-3xl bg-indigo-950 text-white backdrop:bg-black/85">
      <Stage hero={hero} outfit={outfit}/>
      <button className="absolute top-4 right-4 p-3 bg-black/50 rounded-full" aria-label="關閉大圖" onClick={()=>expand(false)}><X/></button>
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
        <div className="relative h-[min(39vh,440px)] lg:h-[430px]">
          <Stage hero={hero} outfit={preview?{look:preview.id}:outfit}/>
          <span className="absolute top-2 left-2 bg-black/40 rounded-lg px-2 py-1 text-xs font-bold">Lv.{level} {heroes[hero].name}</span>
          <button aria-label="放大試穿" className="absolute right-2 top-2 rounded-xl p-2 bg-black/30" onClick={()=>expand(true)}><Expand size={18}/></button>
          {preview&&!worn&&<span className="absolute bottom-2 right-2 rounded-lg text-sm bg-teal-200 text-teal-950 px-3 py-1 font-bold">試穿中</span>}
        </div>
        {large&&<dialog aria-label="試穿大圖" ref={el=>{if(el&&!el.open)el.showModal()}} onCancel={()=>expand(false)}
          className="m-auto w-[96vw] h-[94dvh] max-w-none max-h-none rounded-3xl bg-indigo-950 text-white backdrop:bg-black/85">
          <Stage hero={hero} outfit={preview?{look:preview.id}:outfit}/>
          <button className="absolute top-4 right-4 p-3 bg-black/50 rounded-full" aria-label="關閉試穿大圖" onClick={()=>expand(false)}><X/></button>
        </dialog>}
        <Picker hero={hero} onPick={id=>{if(hero!==id){notify('');fail(!selectHero(id))}}}/>
      </div>
      <div className="bg-[#fff9ee] text-slate-900 rounded-2xl p-3 sm:p-5 space-y-4">
        <div className="flex items-center gap-2 flex-wrap">
          {[false,true].map(own=><button key={String(own)} aria-pressed={closet===own} onClick={()=>{reset();filterOwned(own)}} className={'font-black py-2 border-b-2 '+(closet===own?'border-indigo-700 text-indigo-800':'border-transparent text-slate-500')}>{own?'我的衣櫃':'裝備商店'}</button>)}
          <b className="ml-auto text-amber-800">★ {stars}</b>
        </div>
        <p className="text-sm font-bold text-slate-700">一套收藏，四種職業造型</p>
        <div className="grid grid-cols-3 gap-2">
          {options.map(i=><button type="button" key={i.id} aria-pressed={preview?.id===i.id}
            className={'rounded-xl p-1 border-2 text-xs sm:text-sm font-bold bg-white '+(preview?.id===i.id?'border-indigo-600 ring-2 ring-indigo-200':'border-amber-100')}
            onClick={()=>{reset();tryOn(i)}}>
            <div className="aspect-square mb-2 rounded-lg bg-gradient-to-b from-indigo-900 to-slate-600"><HeroArt hero={hero} outfit={{look:i.id}}/></div>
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
