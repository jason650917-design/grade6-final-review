import {useEffect,useId,useState} from 'react';
import {Mecha} from './Mecha';
import {guardians,type Guardian} from '../utils/guardians';
import './guardian-art.css';

export const models=['日曜','月華','赤焰','碧霄','MSN-04','RX-0'];
export const traits=['鹿角匯光 · 日輪展開','九尾流光 · 月印甦醒','雙角燃起 · 赤焰獅吼','龍鱗蓄光 · 碧玉環繞','三重光環 · 全身共鳴','感應框架發光 · 盾牌充能'];
export const bays=['bay sun','bay moon','bay ember','bay jade','bay ember','bay ice'];
const files=['sunlion','moonfox','blacklion','qilin'];
const tones=['#ffaf30','#cb82ff','#ff3b2f','#23ffcb'];
// Landmarks measured on each transparent 1122 × 1402 cinema-grade 3D render.
const marks=[
  [518,252,608,252,570,672],[515,378,605,378,606,622],
  [478,260,630,260,556,682],[532,290,636,290,648,650]
];
const trails=[
  ['M445 205Q315 170 218 118T142 52M310 155Q235 90 210 30M365 162Q340 85 368 25',
   'M680 205Q810 170 892 118T968 58M805 155Q875 90 905 32M755 162Q778 88 758 28'],
  ['M556 300A42 42 0 0 1 545 256A32 32 0 1 0 568 256A42 42 0 0 1 556 300'],
  ['M410 185Q245 180 315 62','M700 185Q865 180 785 62',
   'M375 615L556 682 720 612'],
  ['M508 195Q385 155 298 65','M660 195Q785 155 868 68',
   'M648 650Q545 720 455 815T320 960']
];
const tails=[[602,108],[365,118],[748,130],[152,232],[968,235],[78,438],[1076,422],[118,725],[975,765]];
// 3 tilted 3D-perspective luminous orbital bands wrapping behind & around the Guardian body (never blocking face).
const rings=[
  {cx:561,cy:985,rx:455,ry:112,rot:-11,dur:'4.4s',delay:'0s'},
  {cx:561,cy:760,rx:485,ry:124,rot:13,dur:'5.2s',delay:'-1.7s'},
  {cx:561,cy:535,rx:445,ry:102,rot:-8,dur:'4.8s',delay:'-2.9s'}
] as const;
const after=(seconds:number)=>({animationDelay:seconds+'s'});

function AuraBack({id,tint}:{id:Guardian;tint:string}){
  return <g color={tones[id]} aria-hidden="true">
    <ellipse cx="561" cy="705" rx="490" ry="545" fill={tint} className="spirit-aura-pulse"/>
    {rings.map((r,i)=>{
      const d='M '+(r.cx-r.rx)+' '+r.cy+' A '+r.rx+' '+r.ry+' 0 0 1 '+(r.cx+r.rx)+' '+r.cy;
      return <g key={i} transform={'rotate('+r.rot+' '+r.cx+' '+r.cy+')'} fill="none" strokeLinecap="round">
        <path d={d} stroke="currentColor" strokeWidth="36" strokeOpacity=".16"/>
        <path d={d} stroke="currentColor" strokeWidth="14" strokeOpacity=".28"/>
        <path d={d} pathLength="100" stroke="currentColor" strokeWidth="8" className="spirit-ribbon-back"
          style={{animationDuration:r.dur,animationDelay:r.delay}}/>
      </g>;
    })}
  </g>;
}

function Power({id,tint}:{id:Guardian;tint:string}){
  const [a,b,c,d,x,y]=marks[id];
  return <g className="spirit-power" color={tones[id]}>
    {rings.map((r,i)=>{
      // Lower/front half sweeping left-to-right opposite back half so the pulse wraps continuously around the body.
      const frontPath='M '+(r.cx+r.rx)+' '+r.cy+' A '+r.rx+' '+r.ry+' 0 0 1 '+(r.cx-r.rx)+' '+r.cy;
      const frontDelay=(parseFloat(r.delay)-parseFloat(r.dur)/2).toFixed(2)+'s';
      return <g key={'r'+i} transform={'rotate('+r.rot+' '+r.cx+' '+r.cy+')'} fill="none" strokeLinecap="round">
        <path d={frontPath} stroke="currentColor" strokeWidth="28" strokeOpacity=".16"/>
        <path d={frontPath} pathLength="100" stroke="currentColor" strokeWidth="9" className="spirit-ribbon"
          style={{animationDuration:r.dur,animationDelay:frontDelay}}/>
        <path d={frontPath} pathLength="100" stroke="#ffffff" strokeWidth="2.8" className="spirit-ribbon-core"
          style={{animationDuration:r.dur,animationDelay:frontDelay}}/>
      </g>;
    })}
    {[[a,b],[c,d],[x,y]].map(([px,py],i)=><g key={i} transform={'translate('+px+' '+py+')'}>
      <circle r={i===2?126:39} fill={tint} opacity="0" className="spirit-glow" style={after(i===2?.76:.1)}/>
      <path d="M-110 0L0 -4L110 0L0 4Z" fill="white" className="spirit-glint" opacity="0" style={after(i===2?1.1:.32)}/>
    </g>)}
    {trails[id].map((path,i)=><g key={path} className="spirit-trace" opacity="0" fill="none" strokeLinecap="round" style={after(.42+i*.13)}>
      <path d={path} pathLength="1" stroke="currentColor" strokeWidth="11" opacity=".74"/>
      <path d={path} pathLength="1" stroke="#fff" strokeWidth="2.5"/>
    </g>)}
    {id===1&&tails.map(([cx,cy],i)=><g key={i} transform={'translate('+cx+' '+cy+')'}>
      <g opacity="0" className="spirit-glow" style={after(.18+i*.16)}>
        <circle r="77" fill={tint}/><path d="M0 -50L6 -6L37 0L6 6L0 50L-6 6L-37 0L-6 -6Z" fill="white"/>
      </g>
    </g>)}
    <g transform={id===2?'translate(556 370)':id===3?'translate(580 900) scale(1 .46)':'translate('+x+' '+y+')'} fill="none" stroke="currentColor">
      {[0,1,2].map(n=><g key={n} className="spirit-wave" opacity="0" style={after(1.27+n*.58)}>
        <circle r={id===3?560:427} strokeWidth={id===2?10:5} strokeDasharray={['2 9','86 11','620 5','80 9 5 9'][id]}/>
        <circle r={id===3?542:411} strokeWidth="2" opacity=".7"/>
      </g>)}
    </g>
  </g>
}

type ArtProps={id:Guardian;play?:boolean;detail?:boolean;team?:boolean;paint?:number};
export function GuardianArt(props:ArtProps){
  return props.id>=4?<Mecha {...props} id={props.id===4?0:1}/>:<Spirit {...props}/>;
}
function Spirit({id,play=false,detail=false,team=false}:{id:Guardian;play?:boolean;detail?:boolean;team?:boolean}){
  const k='guardian'+useId().replace(/\W/g,'');
  const [ready,setReady]=useState(false);
  const url='./assets/'+files[id]+'.webp';
  useEffect(()=>{
    if(!play||ready)return;
    const img=new Image();
    img.onload=()=>setReady(true);
    img.src=url;
    if(img.complete&&img.naturalWidth)setReady(true);
    return ()=>{img.onload=null};
  },[play,ready,url]);
  return <svg className="block overflow-hidden" viewBox={detail?'120 -5 900 854':'-90 -80 1302 1552'} width="100%" height="100%" role="img" aria-label={guardians[id]}>
    <defs>
      <radialGradient id={k}><stop stopColor="white"/><stop offset=".22" stopColor={tones[id]}/><stop offset="1" stopColor={tones[id]} stopOpacity="0"/></radialGradient>
    </defs>
    {!detail&&<ellipse cx="561" cy="1353" rx="535" ry="85" style={{fill:'#020617',opacity:team?.37:.56,filter:'blur(20px)'}}/>}
    {play&&ready&&<AuraBack id={id} tint={'url(#'+k+')'}/>}
    <image id={k+'body'} href={url} onLoad={()=>setReady(true)} width="1122" height="1402"/>
    {play&&ready&&<>
      <use className="spirit-charge" href={'#'+k+'body'} opacity="0" style={{color:tones[id]}}/>
      <Power id={id} tint={'url(#'+k+')'}/>
    </>}
  </svg>;
}
