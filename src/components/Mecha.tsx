import {useEffect,useId,useState,type CSSProperties} from 'react';
import {Salvo} from './Salvo';
import {BeastPower,tones} from './BeastPower';
import {guardians,palettes,type Guardian} from '../utils/guardians';
import './mecha.css';

export const models=['MSN-04','RX-0','SOL 01','VOLT 02','JADE 03','EAST 01','SOUTH 02','NORTH 03'];
const files=['sazabi','unicorn','nightlion','gorilla','qilin','azure','bird','tortoise'];
export const traits=['單眼鎖定 · 36 枚飛彈三波齊射','感應框架發光 · 盾牌展開','牛角引燃 · 赤焰獅吼','天眼覺醒 · 雙拳放電','龍晶共鳴 · 翡翠光環','龍核充能 · 蒼雷放電','焰羽升空 · 烈日迸發','玄甲啟動 · 六角防護盾'];
// Preserve neutral specular reflections on red armor by remapping its
// red-minus-green component. Pearl paints tint the light ceramic plates.
export function enamel(id:Guardian,paint:number){
  const hex=palettes[id as 0|1]?.[paint]?.[1];
  if(!paint||!hex)return;
  const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
  return (id?[r,0,0,0,0, 0,g,0,0,0, 0,0,b,0,0]:
    [r,1-r,0,0,0, g,1-g,0,0,0, b,-b,1,0,0]).join(' ')+' 0 0 0 1 0';
}
const glow=(key:string)=>'url(#'+key+')';
const delay=(t:number)=>({animationDelay:t+'s'});
// Coordinates match the 1122 x 1402 render of each individual suit.
const circuits=[
  'M398 292L428 295L439 326L397 318Z M504 287L571 275L592 302L508 320Z',
  'M311 249L321 250L339 272L370 280L383 293L380 300L338 279L325 287Z M633 278L660 260L681 249L702 216L718 243L687 258L658 269L639 285Z',
  'M415 501L429 458L460 456L489 489L483 530L455 486L437 513L412 516Z M512 516L524 509L519 552L588 528L584 541L506 579Z',
  'M369 659L409 646L407 667L365 684Z M592 647L657 660L670 682L601 666Z M308 804L321 776L373 820L361 839Z M667 782L697 765L734 798L687 818L676 837Z',
  'M727 225L769 248L813 315L878 424L870 460L839 454L808 384L790 325Z M865 473L895 519L871 622L862 683L826 705L842 548Z',
];
const panels=[
  // Sliding service covers. The exposed inner frame stays fixed under the moving shell.
  [{d:'M414 216L449 193L492 216L466 272L436 292L404 267Z',x:-14,y:-12},
   {d:'M779 251L821 231L845 266L823 312L808 323L798 302Z',x:11,y:-12}],
  [{d:'M500 286L543 255L553 245L600 228L570 269L513 284Z',x:4,y:-16},
   {d:'M398 290L429 251L446 249L425 291Z',x:-5,y:-13},
   {d:'M813 455L851 463L876 460L838 566L820 699L806 699L813 546Z',x:-19,y:5},
   {d:'M888 550L912 498L973 698L1013 877L989 900L942 663Z',x:16,y:-4}],
];
function Armor({id,k}:{id:Guardian;k:string}){
  return <>{panels[id].map(({d,x,y},i)=><g key={i}>
    <clipPath id={k+'plate'+i}><path d={d}/></clipPath>
    <path className="frame-core" d={d} fill={glow(k+'ribs')} style={delay(.65+i*.3)} opacity="0"/>
    <g className="moving-shell" style={{'--slide':`translate(${x}px,${y}px)`,...delay(.65+i*.3)} as CSSProperties}>
      <use href={'#'+k+'body'} clipPath={glow(k+'plate'+i)}/>
    </g>
  </g>)}</>;
}

function Optic({id,k}:{id:Guardian;k:string}){
  const x=id?516:653,y=id?174:166;
  return <g transform={`translate(${x} ${y}) rotate(${id?-19:13})`}>
    {!id&&<path d="M-19 -3L11 -5L14 2L-9 6Z" fill="#042725"/>}
    <g className={id?'':'mono-track'}>
      <g className="sensor-light">
        <circle r="53" fill={glow(k+'mint')}/>
        <ellipse rx={id?13:8} ry="4" fill="#d2fffc"/>
        <path className="lens-ray" d="M-203 0L-14 -3L0 -6L18 -2L204 0L15 2L0 5L-14 3Z" fill="#99fffb" opacity="0"/>
      </g>
    </g>
  </g>;
}
function Reactor({id,k}:{id:Guardian;k:string}){
  return id===1?<>
    {circuits.map((d,i)=><g key={i} className="frame-light" opacity=".12" style={delay(.5+i*.45)}>
      <path d={d} fill="#ff254c" stroke="#ff426d" strokeWidth="9" filter={glow(k+'halo')}/>
      <path d={d} fill="#ff4065" fillOpacity=".58" stroke="#ffd3ca" strokeWidth="3"/>
    </g>)}
    <g transform="translate(909 452) rotate(-22) scale(.72 1)">
      <circle className="shield-charge" r="48" fill={glow(k+'mint')} opacity="0"/>
      <circle className="shield-lock" r="37" fill="none" stroke="#abfffc" strokeWidth="4" strokeDasharray="39 19" opacity="0"/>
    </g>
    <path className="v-charge" d="M477 149L354 66M492 149L696 10" stroke="#fff6b7" strokeWidth="6" strokeLinecap="round" opacity="0"/>
  </>:<>
    {[[470,231],[449,267],[809,269],[817,306],[748,628],[733,675]].map(([x,y],i)=>
      <g key={x} transform={`translate(${x} ${y}) rotate(${i<2?30:i<4?-18:8})`}>
        <g className="vent" style={delay(.9+i*.19)} opacity="0">
          <circle r="52" fill={glow(k+'gold')}/>
          <rect width="18" height="15" x="-9" y="-7" rx="2" fill="#ffefb8"/>
          <path d="M-8 -3h16M-8 2h16" stroke="#8c3600" strokeWidth="2"/>
        </g>
      </g>)}
    <g transform="translate(288 803) rotate(21)" opacity=".8">
      <g className="jet" opacity="0">
        <ellipse rx="58" ry="24" fill={glow(k+'ice')}/>
        <path d="M-43 0Q-31 118 0 228Q32 120 42 0Z" fill={glow(k+'exhaust')}/>
      </g>
    </g>
  </>;
}

export function GuardianArt({id,play=false,detail=false,paint=0,team=false}:{id:Guardian;play?:boolean;detail?:boolean;paint?:number;team?:boolean}){
  const matrix=enamel(id,paint);
  const tint=tones[id];
  const k='unit'+useId().replace(/[^a-zA-Z0-9]/g,'');
  const [ready,setReady]=useState(false);
  const on=play&&ready;
  const url='./assets/'+files[id]+'.webp';
  // Cached SVG images don't consistently emit a second load event in WebKit.
  useEffect(()=>{
    if(!play||ready)return;
    const img=new Image();
    img.onload=()=>setReady(true);
    img.src=url;
    if(img.complete&&img.naturalWidth)setReady(true);
    return ()=>{img.onload=null};
  },[play,ready,url]);
  return <svg className="mobile-suit" viewBox={detail?(id>1?'93 -20 955 913':id?'218 -5 645 690':'272 -12 730 750'):'-90 -80 1302 1552'} width="100%" height="100%" role="img" aria-label={guardians[id]}>
    <defs>
      {matrix&&<filter id={k+'paint'} colorInterpolationFilters="sRGB"><feColorMatrix type="matrix" values={matrix}/></filter>}
      <radialGradient id={k+'tint'}><stop stopColor="white"/><stop offset=".22" stopColor={tint}/><stop offset="1" stopColor={tint} stopOpacity="0"/></radialGradient>
      {['#50ffd6','#ff9e37','#52dfff'].map((color,i)=><radialGradient key={color} id={k+['mint','gold','ice'][i]}>
        <stop stopColor="white"/><stop offset=".2" stopColor={color}/><stop offset="1" stopColor={color} stopOpacity="0"/>
      </radialGradient>)}

      <linearGradient id={k+'exhaust'} x2="0" y2="1">
        <stop stopColor="#fff"/><stop offset=".3" stopColor="#6bdfff"/><stop offset="1" stopColor="#516eff" stopOpacity="0"/>
      </linearGradient>
      <pattern id={k+'ribs'} width="13" height="13" patternUnits="userSpaceOnUse" patternTransform="rotate(24)">
        <rect width="13" height="13" fill="#220e23"/><rect width="13" height="5" fill={id?'#ff3855':'#ffa123'}/>
        <path d="M0 2H13" stroke="#fff3d2"/>
      </pattern>
      <filter id={k+'halo'} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter>
    </defs>
    {!detail&&<ellipse cx="561" cy={id===3?1297:1359} rx="535" ry="85" style={{fill:'#020617',opacity:team?.37:.56,filter:'blur(20px)'}}/>}
    <image id={k+'body'} href={url} onLoad={()=>setReady(true)} width="1122" height="1402" filter={matrix?glow(k+'paint'):undefined}/>
    {on&&<g className="mecha-on">
      <use className="full-charge" href={'#'+k+'body'} opacity="0" style={{color:tint}}/>
      {id<2?<><Armor id={id} k={k}/><Reactor id={id} k={k}/><Optic id={id} k={k}/>
        {id===0&&<Salvo k={k} detail={detail}/>}</>:<BeastPower k={k} id={id}/>}
    </g>}
  </svg>;
}
