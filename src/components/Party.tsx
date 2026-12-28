import type {Formation} from '../types/study';
import {useId,useState} from 'react';
import {getLevelInfo} from '../utils/gamification';
import {useStudy} from '../context/StudyContext';
import {available,journey,requirement,names,frame,type Party,type Slot} from '../utils/party';

import {partyLayout,spiritLayout,frontHeight,frontY} from '../utils/partyLayout';
import {HeroArt} from './HeroArt';
import {heroes,type Hero,type Outfit} from '../utils/gear';

function Sprite({slot,index,x=0,y=0,size='100%'}:{slot:Slot;index:number;x?:number;y?:number;size?:number|string}){
  const f=frame(slot,index);
  return <svg className="block" x={x} y={y} width={size} height={size} viewBox={f.box} overflow="hidden" role="img" aria-label={names[slot][index]}>
    <image href={'./assets/party-'+slot+'.png'} width={f.w} height={f.h}/>
  </svg>;
}

// Keep the original mount slot and indices so existing claims and teams work unchanged.
const safeIndex=(slot:Slot,i?:number)=>i!=null&&Number.isInteger(i)&&i>=0&&i<names[slot].length?i:undefined;
export type TeamProps={hero:Hero;outfit:Outfit;party?:Party;positions?:Formation};
export function Team({hero,outfit,party={},positions,guarded=false}:TeamProps&{guarded?:boolean}){
  const glowId='spiritglow'+useId().replace(/\W/g,'');
  const companion=safeIndex('mount',party.mount);
  const pet=safeIndex('pet',party.pet);
  const spirit=safeIndex('spirit',party.spirit);
  const group=companion!=null||pet!=null;
  const pose=partyLayout(hero,outfit,companion);
  const {companion:layout,cx}=pose;
  const dx=positions?.offsets??{};
  const scaled=guarded||!!layout||spirit!=null;
  const base=(scaled?552:512)+(positions?.person??0);
  const size=scaled?pose.size:(group?(outfit.look&&outfit.look!=='base'?386:432):504);
  const orbit=spirit!=null&&<g transform={'translate('+(cx-289+(dx.person??0))+' 126)'}>
    <g className="orbit near">
      <circle r="114" fill={'url(#'+glowId+')'}/>
      <Sprite slot="spirit" index={spirit} {...spiritLayout(spirit)}/>
    </g>
  </g>;
  const members=[heroes[hero].name,companion!=null&&names.mount[companion],pet!=null&&names.pet[pet],spirit!=null&&names.spirit[spirit]].filter(Boolean);
  return <svg viewBox={scaled?'0 0 '+pose.width+' '+frontHeight:group?'0 0 800 548':'90 0 620 548'}
    y={guarded?frontY:0} width={guarded?pose.width:'100%'} height={guarded?frontHeight:'100%'} aria-label={members.join('、')+(members.length>1?'同行':'')}>
    <defs>
      <radialGradient id={glowId}>
        <stop stopColor="#fff7d6" stopOpacity=".46"/>
        <stop offset=".55" stopColor="#a5f3fc" stopOpacity=".16"/>
        <stop offset="1" stopColor="#a5f3fc" stopOpacity="0"/>
      </radialGradient>
    </defs>

    {layout&&companion!=null&&<g data-member="friend" transform={`translate(${dx.friend??0} ${positions?.friend??0})`}><g className="companion-arrival">
      <ellipse cx={layout.shadow} cy="532" rx={layout.radius} ry="20" fill="#04071d" opacity=".54"/>
      <Sprite slot="mount" index={companion} x={layout.x} y={layout.y} size={layout.side}/>
    </g></g>}
    {orbit}
    <svg data-member="person" x={cx-size/2+(dx.person??0)} y={base-size*.94} width={size} height={size}>
      <HeroArt hero={hero} outfit={outfit}/>
    </svg>
    {pet!=null&&<g transform={scaled?'translate('+(cx-406)+' 40)':undefined}>
      <ellipse cx="681" cy="513" rx="69" ry="10" fill="#04071d" opacity=".56"/>
      <g data-member="pet" transform={positions?`translate(${dx.pet??0} ${positions.pet})`:undefined}><g className="pet-bob"><Sprite slot="pet" index={pet} x={597} y={356} size={168}/></g></g>
    </g>}

  </svg>;
}

const labels={spirit:'精靈',mount:'同伴',pet:'神話寵物'};
const allSlots=['spirit','mount','pet'] as Slot[];
export function Companions(){
  const {state,follow}=useStudy();
  const j=journey(state),lv=getLevelInfo(j.xp);
  const total=allSlots.reduce((n,k)=>n+names[k].length,0);
  const ownedTotal=allSlots.reduce((n,k)=>n+names[k].filter((_,i)=>available(state,k,i)).length,0);
  const first=!j.claimed.length;
  const [slot,tab]=useState<Slot>('spirit');
  const [index,pick]=useState(safeIndex('spirit',j.team.spirit)??0);
  const [error,fail]=useState(false);
  const shownIdx=safeIndex(slot,index)??0;
  const active=safeIndex(slot,j.team[slot])===shownIdx;
  const owned=available(state,slot,shownIdx);
  const goal=requirement(j,slot,shownIdx);
  function choose(){
    if(first&&!window.confirm('確定選「'+names[slot][shownIdx]+'」當第一隻夥伴？三類共一次，選定後不能重選。'))return;
    fail(!follow(slot,active?undefined:shownIdx));
  }
  const gridCols='grid-cols-3 sm:grid-cols-4';
  return <div className="rounded-2xl border border-white/10 bg-white/5 p-3 sm:p-5 space-y-4">
    <h3 className="text-xl font-bold text-amber-200">星界夥伴</h3>
    <p className="text-sm text-indigo-100">{first?'從 '+total+' 隻中免費任選一隻，三類合計一次。':'已收集 '+ownedTotal+' / '+total+' 隻，每類可帶一隻。'} 其他夥伴須同時達到夥伴等級與指定任務，才能免費領取。</p>
    <div className="rounded-xl bg-black/25 p-3 space-y-2 border border-white/10">
      <div className="flex justify-between text-amber-200 font-bold"><span>夥伴 Lv.{lv.level}</span><span>{j.xp} / {lv.nextLevelXp} XP</span></div>
      <div className="rounded-full h-2 bg-white/15 overflow-hidden"><div className="bg-amber-300 h-full" style={{width:lv.progressPct+'%'}}/></div>
      <p className="text-xs text-indigo-100">開始收集後，新獲得的學習 XP 會累積到夥伴等級。任務跨日累計，舊經驗和舊徽章不列入。</p>
    </div>
    <p className="text-xs text-indigo-100">同伴在左側同行，神話寵物在右側陪伴，精靈固定在人物左上方繞小圈。四個職業共用收藏。</p>
    <div className="flex gap-2">{allSlots.map(k=>
      <button key={k} aria-pressed={slot===k} className={'flex-1 rounded-xl py-2 text-sm flex flex-col items-center gap-0.5 sm:flex-row sm:justify-center sm:gap-2 font-bold cursor-pointer '+(slot===k?'bg-amber-200 text-slate-900':'bg-white/10 hover:bg-white/15')}
        onClick={()=>{tab(k);pick(safeIndex(k,j.team[k])??0);fail(false)}}>{labels[k]}<span className="tabular-nums opacity-80">{names[k].filter((_,i)=>available(state,k,i)).length}/{names[k].length}</span></button>)}</div>
    {slot==='pet'&&<p className="font-bold text-amber-200">神話寵物 · 十二生肖</p>}
    <div className="grid grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)] gap-4 items-center">
      <div className="text-center rounded-2xl py-4 px-3 border border-amber-200/20 bg-[radial-gradient(ellipse_at_50%_40%,rgba(99,102,241,0.38),rgba(15,23,42,0.95)_75%)] shadow-inner space-y-2">
        <div className="w-40 sm:w-44 max-w-full aspect-square mx-auto"><Sprite slot={slot} index={shownIdx}/></div>
        <b className="block text-amber-200 text-lg">{names[slot][shownIdx]}</b>
        {!owned&&!first&&<div className="text-sm px-2">
          <p>夥伴 Lv.{goal.level} {lv.level>=goal.level?'✓':''}</p>
          <p>{goal.label} {Math.min(goal.target,goal.value)} / {goal.target}</p>
        </div>}
        <button disabled={!first&&!owned&&!goal.ready} className="rounded-xl px-4 py-2 bg-amber-200 text-slate-950 font-bold disabled:opacity-50 cursor-pointer"
          onClick={choose}>{active?'取消同行':owned?'一起出發':first?'選為第一隻':goal.ready?'領取並同行':'尚未達成'}</button>
        {error&&<p role="alert">未能儲存，請重新整理。</p>}
      </div>
      <div className={'grid gap-2 w-full min-w-0 '+gridCols}>{names[slot].map((name,i)=>{
        const ok=available(state,slot,i);
        return <button key={name} aria-pressed={i===shownIdx} onClick={()=>{pick(i);fail(false)}}
          className={'w-full min-w-0 text-xs p-1.5 rounded-xl border-2 cursor-pointer transition-all '+(i===shownIdx?'bg-indigo-800/90 border-amber-300 shadow-md shadow-amber-400/20':'border-white/5 bg-white/5 hover:bg-white/15 hover:border-white/20')}>
          <div className="w-full aspect-square p-0.5"><Sprite slot={slot} index={i}/></div>
          <b className="block mt-0.5 truncate">{name}</b>
          <span className={'block mt-0.5 whitespace-nowrap '+(ok?'text-amber-200':'text-indigo-200')}>
          {safeIndex(slot,j.team[slot])===i?'同行中':ok?'已領取':first?'可首選':requirement(j,slot,i).ready?'可領取':'Lv.'+requirement(j,slot,i).level}</span>
        </button>
      })}</div>
    </div>
  </div>;
}
