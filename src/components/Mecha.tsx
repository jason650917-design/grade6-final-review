import {useEffect,useId,useState,type CSSProperties} from 'react';
import {guardians,palettes,GOLD_PAINT} from '../utils/guardians';
import './mecha.css';

type Guardian=0|1;
const files=['sazabi','unicorn'];
// Preserve neutral specular reflections on red armor by remapping its
// red-minus-green component. Pearl paints tint the light ceramic plates.
export function enamel(id:Guardian,paint:number){
  const hex=palettes[id as 0|1]?.[paint]?.[1];
  if(!paint||!hex||paint===GOLD_PAINT)return;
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
function Reactor({k}:{k:string}){
  return <>
    {circuits.map((d,i)=><g key={i} className="frame-light" opacity=".12" style={delay(.5+i*.45)}>
      <path d={d} fill="#ff254c" stroke="#ff426d" strokeWidth="9" filter={glow(k+'halo')}/>
      <path d={d} fill="#ff4065" fillOpacity=".58" stroke="#ffd3ca" strokeWidth="3"/>
    </g>)}
    <g transform="translate(909 452) rotate(-22) scale(.72 1)">
      <circle className="shield-charge" r="48" fill={glow(k+'mint')} opacity="0"/>
      <circle className="shield-lock" r="37" fill="none" stroke="#abfffc" strokeWidth="4" strokeDasharray="39 19" opacity="0"/>
    </g>
    <path className="v-charge" d="M477 149L354 66M492 149L696 10" stroke="#fff6b7" strokeWidth="6" strokeLinecap="round" opacity="0"/>
  </>;
}

function Aura({color,back=false}:{color:string;back?:boolean}){
  const arc=back?'M-566 0C-566 -157 566 -157 566 0':'M566 0C566 157 -566 157 -566 0';
  return <g className="aura" color={color} fill="none" strokeLinecap="round">
    {[-14,11,-7].map((angle,i)=><g key={i} transform={'translate(561 '+(389+i*349)+') rotate('+angle+')'}>
      <g className="aura-orbit" style={delay(.12+i*.33)} opacity="0">
        <path d={arc} stroke="currentColor" strokeWidth="29" opacity=".56" style={{filter:'blur(12px)'}}/>
        <path d={arc} stroke="currentColor" strokeWidth="8"/>
        <path d={arc} stroke="#fff8eb" strokeWidth="3" strokeDasharray="210 990" className="aura-stream" style={delay((back?0:-.9)+i*.33)}/>
      </g>
    </g>)}
  </g>
}
export function Mecha({id,play=false,detail=false,paint=0,team=false}:{id:Guardian;play?:boolean;detail?:boolean;paint?:number;team?:boolean}){
  const gold=id===0&&paint===GOLD_PAINT;
  const matrix=enamel(id,paint);
  const tint=id===0?(paint?palettes[0][paint]?.[1]:'#ff7348'):'#ff5162';
  const k='unit'+useId().replace(/[^a-zA-Z0-9]/g,'');
  const [ready,setReady]=useState(false);
  const on=play&&ready;
  const url='./assets/'+(gold?'sazabi-gold':files[id])+'.webp';
  // Cached SVG images don't consistently emit a second load event in WebKit.
  useEffect(()=>{
    if(!play||ready)return;
    const img=new Image();
    img.onload=()=>setReady(true);
    img.src=url;
    if(img.complete&&img.naturalWidth)setReady(true);
    return ()=>{img.onload=null};
  },[play,ready,url]);
  return <svg className="mobile-suit" viewBox={detail?(id?'218 -5 645 690':'272 -12 730 750'):'-90 -80 1302 1552'} width="100%" height="100%" role="img" aria-label={gold?'沙薩比白金戰甲':guardians[id+4]}>
    <defs>
      {matrix&&<filter id={k+'paint'} colorInterpolationFilters="sRGB"><feColorMatrix type="matrix" values={matrix}/></filter>}
      <radialGradient id={k+'tint'}><stop stopColor="white"/><stop offset=".22" stopColor={tint}/><stop offset="1" stopColor={tint} stopOpacity="0"/></radialGradient>
      {['#50ffd6','#ff9e37','#52dfff'].map((color,i)=><radialGradient key={color} id={k+['mint','gold','ice'][i]}>
        <stop stopColor="white"/><stop offset=".2" stopColor={color}/><stop offset="1" stopColor={color} stopOpacity="0"/>
      </radialGradient>)}

      <pattern id={k+'ribs'} width="13" height="13" patternUnits="userSpaceOnUse" patternTransform="rotate(24)">
        <rect width="13" height="13" fill="#220e23"/><rect width="13" height="5" fill={id?'#ff3855':'#ffa123'}/>
        <path d="M0 2H13" stroke="#fff3d2"/>
      </pattern>
      <filter id={k+'halo'} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter>
    </defs>
    {!detail&&<ellipse cx="561" cy="1359" rx="535" ry="85" style={{fill:'#020617',opacity:team?.37:.56,filter:'blur(20px)'}}/>}
    {on&&id===0&&<Aura color={tint} back/>}
    <image id={k+'body'} href={url} onLoad={()=>setReady(true)} x={gold&&team?43:gold?-9:0} y={gold?9:0} width={gold?1140:1122} height={gold?1380:1402} filter={matrix?glow(k+'paint'):undefined}/>
    {on&&<g className="mecha-on">
      <use className="full-charge" href={'#'+k+'body'} opacity="0" style={{color:tint}}/>
      {id===0?<Aura color={tint}/>:<><Armor id={id} k={k}/><Reactor k={k}/><Optic id={id} k={k}/></>}
    </g>}
  </svg>;
}
