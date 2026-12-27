import {useId,useState} from 'react';
import {getLevelInfo} from '../utils/gamification';
import {useStudy} from '../context/StudyContext';
import {available,journey,requirement,names,frame,type Party,type Slot} from '../utils/party';

import {HeroArt} from './HeroArt';
import {heroIds,heroes,type Hero,type Outfit} from '../utils/gear';

function Sprite({slot,index,x=0,y=0,size='100%'}:{slot:Slot;index:number;x?:number;y?:number;size?:number|string}){
  const f=frame(slot,index);
  return <svg className="block" x={x} y={y} width={size} height={size} viewBox={f.box} overflow="hidden" role="img" aria-label={names[slot][index]}>
    <image href={'./'+slot+'.png'} width={f.w} height={f.h}/>
  </svg>;
}

// Saddle anchors measured in each 444-unit mount cell (5 colossal mythic mounts).
const saddles=[
  [202,185,225],[212,152,210],[214,178,220],[192,146,208],[216,198,220]
];
const lifts=[404,398,402,396,406];
const seats={
  adventurers:[[312,340],[322,325],[312,355],[332,345]],
  forest:[[312,330],[325,325],[318,350],[325,335]],
  dawn:[[325,340],[318,325],[315,350],[325,335]],
  glacier:[[315,345],[322,330],[318,350],[325,340]]
};

const safeIndex=(slot:Slot,i?:number)=>i!=null&&i>=0&&i<names[slot].length?i:undefined;

export function Team({hero,outfit,party={}}:{hero:Hero;outfit:Outfit;party?:Party}){
  const glowId='spiritglow'+useId().replace(/\W/g,'');
  const mount=safeIndex('mount',party.mount);
  const pet=safeIndex('pet',party.pet);
  const spirit=safeIndex('spirit',party.spirit);
  const mounted=mount!=null;
  const [sx,sy,scale]=saddles[mount??0];
  const index=heroIds.indexOf(hero);
  const look=outfit.look&&outfit.look!=='base'?outfit.look:'adventurers';
  const [hx,hy]=seats[look][index];
  const y=530-lifts[mount??0];
  const top=mounted?y+sy-hy*scale/627:44;
  const cx=mounted?105+sx:330;
  const cy=mounted?Math.max(110,top+10):115;
  const orbit=(back:boolean)=>spirit!=null&&<g transform={'translate('+cx+' '+cy+')'} aria-hidden={back}>
    <g className={'orbit '+(back?'far':'near')}>
      <circle r="46" fill={'url(#'+glowId+')'}/>
      <Sprite slot="spirit" index={spirit} x={-49} y={-49} size={98}/>
    </g>
  </g>;
  return <svg viewBox="0 0 660 580" width="100%" height="100%" aria-label={mounted?heroes[hero].name+'騎乘'+names.mount[mount]:heroes[hero].name}>
    <defs>
      <radialGradient id={glowId}>
        <stop stopColor="#fff7d6" stopOpacity=".46"/>
        <stop offset=".55" stopColor="#a5f3fc" stopOpacity=".16"/>
        <stop offset="1" stopColor="#a5f3fc" stopOpacity="0"/>
      </radialGradient>
    </defs>
    {orbit(true)}
    {mounted?<g transform={'translate(105 '+y+')'}>
      <ellipse cx="220" cy={530-y} rx="196" ry="20" fill="#04071d" opacity=".62"/>
      <g className="arrival">
        <Sprite slot="mount" index={mount} size={444}/>
        <ellipse cx={sx} cy={sy+10} rx="44" ry="13" fill="#150818" opacity=".32"/>
        <svg x={sx-hx*scale/627} y={sy-hy*scale/627} width={scale} height={scale}
          viewBox={[(index%2)*627,index<2?0:627,627,627].join(' ')} overflow="hidden">
          <image href={'./ride-'+look+'.png'} width="1254" height="1254"/>
        </svg>
      </g>
    </g>:<svg x="78" y="24" width="504" height="532"><HeroArt hero={hero} outfit={outfit}/></svg>}
    {pet!=null&&<g>
      <ellipse cx="561" cy="544" rx="64" ry="11" fill="#04071d" opacity=".68"/>
      <g className="pet-bob"><Sprite slot="pet" index={pet} x={488} y={406} size={146}/></g>
    </g>}
    {orbit(false)}
  </svg>;
}

const labels={spirit:'精靈',mount:'坐騎',pet:'神話寵物'};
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
  const gridCols=slot==='pet'?'grid-cols-3':slot==='mount'?'grid-cols-3 sm:grid-cols-5':'grid-cols-4';
  return <div className="rounded-2xl border border-white/10 bg-white/5 p-3 sm:p-5 space-y-4">
    <h3 className="text-xl font-bold text-amber-200">星界夥伴</h3>
    <p className="text-sm text-indigo-100">{first?'從 '+total+' 隻中免費任選一隻，三類合計一次。':'已收集 '+ownedTotal+' / '+total+' 隻，每類可帶一隻。'} 其他夥伴須同時達到夥伴等級與指定任務，才能免費領取。</p>
    <div className="rounded-xl bg-black/25 p-3 space-y-2 border border-white/10">
      <div className="flex justify-between text-amber-200 font-bold"><span>夥伴 Lv.{lv.level}</span><span>{j.xp} / {lv.nextLevelXp} XP</span></div>
      <div className="rounded-full h-2 bg-white/15 overflow-hidden"><div className="bg-amber-300 h-full" style={{width:lv.progressPct+'%'}}/></div>
      <p className="text-xs text-indigo-100">從本次更新起，新增的學習 XP 同步累積到夥伴等級。任務跨日累計，舊經驗和舊徽章不列入。</p>
    </div>
    <p className="text-xs text-indigo-100">四個職業共用，點圖可查看條件。</p>
    <div className="flex gap-2">{allSlots.map(k=>
      <button key={k} aria-pressed={slot===k} className={'flex-1 rounded-xl py-2 text-sm font-bold cursor-pointer transition-colors '+(slot===k?'bg-amber-200 text-slate-900':'bg-white/10 hover:bg-white/15')}
        onClick={()=>{tab(k);pick(safeIndex(k,j.team[k])??0);fail(false)}}>{labels[k]} {names[k].filter((_,i)=>available(state,k,i)).length}/{names[k].length}</button>)}</div>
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
