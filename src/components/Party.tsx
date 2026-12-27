import {useState} from 'react';
import {getLevelInfo} from '../utils/gamification';
import {useStudy} from '../context/StudyContext';
import {available,journey,requirement,names,frame,type Party,type Slot} from '../utils/party';

import {HeroArt} from './HeroArt';
import {heroIds,heroes,type Hero,type Outfit} from '../utils/gear';

function Sprite({slot,index,x=0,y=0,size='100%'}:{slot:Slot;index:number;x?:number;y?:number;size?:number|string}){
  const f=frame(slot,index);
  return <svg x={x} y={y} width={size} height={size} viewBox={f.box} overflow="hidden" role="img" aria-label={names[slot][index]}>
    <image href={'./'+slot+'.png'} width={f.w} height={f.h}/>
  </svg>;
}

// Saddle anchors measured in each 444-unit mount cell. Rider hip and
// stirrup positions vary with the silhouette of the costume.
const saddles=[
  [196,160,265],[204,130,264],[207,161,266],[213,154,251],
  [145,116,230],[220,185,206],[193,132,258],[207,173,230]
];
const seats={
  adventurers:[[305,426],[307,426],[305,425],[315,424]],
  forest:[[330,449],[326,444],[326,440],[330,436]],
  dawn:[[338,430],[322,430],[323,435],[335,432]],
  glacier:[[314,410],[327,415],[324,408],[328,415]]
};

export function Team({hero,outfit,party={}}:{hero:Hero;outfit:Outfit;party?:Party}){
  const {mount,pet,spirit}=party;
  const mounted=mount!=null;
  const [sx,sy,scale]=saddles[mount??0];
  const index=heroIds.indexOf(hero);
  const look=outfit.look&&outfit.look!=='base'?outfit.look:'adventurers';
  const [hx,hy]=seats[look][index];
  const y=525-Math.round([400,394,396,405,401,404,399,397][mount??0]);
  const top=mounted?y+sy-hy*scale/627:50;
  const cx=mounted?92+sx:310;
  const cy=top+(mounted?42:90);
  const orbit=(back:boolean)=>spirit!=null&&<g transform={'translate('+cx+' '+cy+')'} aria-hidden={back}>
    <g className={'orbit '+(back?'far':'near')}>
      <circle r="36" fill="#fef3c7" opacity=".13"/>
      <Sprite slot="spirit" index={spirit} x={-45} y={-45} size={90}/>
    </g>
  </g>;
  return <svg viewBox="0 0 620 570" width="100%" height="100%" aria-label={mounted?heroes[hero].name+'騎乘'+names.mount[mount]:heroes[hero].name}>
    {orbit(true)}
    {mounted?<g transform={'translate(92 '+y+')'}>
      <ellipse cx="220" cy={525-y} rx="193" ry="17" fill="#070927" opacity=".55"/>
      <g className="arrival">
        <Sprite slot="mount" index={mount} size={444}/>
        <ellipse cx={sx} cy={sy+10} rx="48" ry="15" fill="#150818" opacity=".36"/>
        <svg x={sx-hx*scale/627} y={sy-hy*scale/627} width={scale} height={scale}
          viewBox={[(index%2)*627,index<2?0:627,627,627].join(' ')} overflow="hidden">
          <image href={'./ride-'+look+'.png'} width="1254" height="1254"/>
        </svg>
      </g>
    </g>:<svg x="68" y="28" width="484" height="515"><HeroArt hero={hero} outfit={outfit}/></svg>}
    {pet!=null&&<g>
      <ellipse cx="534" cy="544" rx="66" ry="9" fill="#070927" opacity=".65"/>
      <Sprite slot="pet" index={pet} x={469} y={418} size={132}/>
    </g>}
    {orbit(false)}
  </svg>;
}

const labels={spirit:'精靈',mount:'坐騎',pet:'生肖寵物'};
export function Companions(){
  const {state,follow}=useStudy();
  const j=journey(state),lv=getLevelInfo(j.xp),first=!j.claimed.length;
  const [slot,tab]=useState<Slot>('spirit');
  const [index,pick]=useState(j.team.spirit??0);
  const [error,fail]=useState(false);
  const active=j.team[slot]===index;
  const owned=available(state,slot,index);
  const goal=requirement(j,slot,index);
  function choose(){
    if(first&&!window.confirm('確定選「'+names[slot][index]+'」當第一隻夥伴？三類共一次，選定後不能重選。'))return;
    fail(!follow(slot,active?undefined:index));
  }
  return <div className="rounded-2xl bg-white/5 p-3 sm:p-5 space-y-4">
    <h3 className="text-xl font-bold text-amber-200">星界夥伴</h3>
    <p className="text-sm text-indigo-100">{first?'從 24 隻中免費任選一隻，三類合計一次。':'已收集 '+j.claimed.length+' / 24 隻，每類可帶一隻。'} 其他夥伴須同時達到夥伴等級與指定任務，才能免費領取。</p>
    <div className="rounded-xl bg-black/25 p-3 space-y-2">
      <div className="flex justify-between text-amber-200 font-bold"><span>夥伴 Lv.{lv.level}</span><span>{j.xp} / {lv.nextLevelXp} XP</span></div>
      <div className="rounded-full h-2 bg-white/15 overflow-hidden"><div className="bg-amber-300 h-full" style={{width:lv.progressPct+'%'}}/></div>
      <p className="text-xs text-indigo-100">從本次更新起，新增的學習 XP 同步累積到夥伴等級。任務跨日累計，舊經驗和舊徽章不列入。</p>
    </div>
    <p className="text-xs text-indigo-100">四個職業共用，點圖可查看條件。</p>
    <div className="flex gap-2">{(Object.keys(labels) as Slot[]).map(k=>
      <button key={k} aria-pressed={slot===k} className={'flex-1 rounded-xl py-2 text-sm font-bold '+(slot===k?'bg-amber-200 text-slate-900':'bg-white/10')}
        onClick={()=>{tab(k);pick(j.team[k]??0);fail(false)}}>{labels[k]} {names[k].filter((_,i)=>available(state,k,i)).length}/{names[k].length}</button>)}</div>
    <div className="grid sm:grid-cols-[1fr_2fr] gap-4 items-center">
      <div className="text-center rounded-2xl py-3 bg-gradient-to-b from-indigo-800 to-slate-950 space-y-2">
        <div className="w-36 sm:w-48 max-w-full aspect-square mx-auto"><Sprite slot={slot} index={index}/></div>
        <b className="text-amber-200 text-lg">{names[slot][index]}</b>
        {!owned&&!first&&<div className="text-sm px-2">
          <p>夥伴 Lv.{goal.level} {lv.level>=goal.level?'✓':''}</p>
          <p>{goal.label} {Math.min(goal.target,goal.value)} / {goal.target}</p>
        </div>}
        <button disabled={!first&&!owned&&!goal.ready} className="rounded-xl px-4 py-2 bg-amber-200 text-slate-950 font-bold disabled:opacity-50"
          onClick={choose}>{active?'取消同行':owned?'一起出發':first?'選為第一隻':goal.ready?'領取並同行':'尚未達成'}</button>
        {error&&<p role="alert">未能儲存，請重新整理。</p>}
      </div>
      <div className="grid grid-cols-4 gap-1 sm:gap-2">{names[slot].map((name,i)=>{
        const ok=available(state,slot,i);
        return <button key={name} aria-pressed={i===index} onClick={()=>{pick(i);fail(false)}}
          className={'text-xs p-1 rounded-xl border-2 '+(i===index?'bg-indigo-800 border-amber-200':'border-transparent bg-white/5')}>
          <div className="aspect-square"><Sprite slot={slot} index={i}/></div>
          <b>{name}</b>
          <span className={'flex items-center justify-center mt-1 '+(ok?'text-amber-200':'text-indigo-200')}>
          {j.team[slot]===i?'同行中':ok?'已領取':first?'可首選':requirement(j,slot,i).ready?'可領取':'Lv.'+requirement(j,slot,i).level}</span>
        </button>
      })}</div>
    </div>
  </div>;
}
