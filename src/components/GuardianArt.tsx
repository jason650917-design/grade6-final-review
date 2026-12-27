import {useEffect,useId,useState} from 'react';
import {guardians,type Guardian} from '../utils/guardians';
import './guardian-art.css';

export const models=['日曜','月華','赤焰','碧霄'];
export const traits=['鹿角匯光 · 日輪展開','九尾流光 · 月印甦醒','雙角燃起 · 赤焰獅吼','龍鱗蓄光 · 碧玉環繞'];
export const bays=['bay sun','bay moon','bay ember','bay jade'];
const files=['sunlion','moonfox','blacklion','qilin'];
const tones=['#ffaf30','#cb82ff','#ff2a19','#23ffcb'];
// Landmarks on each transparent 1122 × 1402 Nano Banana 3 render, in image coordinates.
const marks=[
  [462,426,558,426,495,816],[498,498,612,498,555,805],
  [454,364,574,364,452,822],[352,378,444,378,336,826]
];
const trails=[
  ['M395 315Q260 260 165 165T172 42M305 215Q240 135 222 45M352 230Q340 155 352 92',
   'M625 315Q760 260 845 165T832 85M710 215Q745 130 758 52M668 230Q660 175 665 128'],
  ['M555 415A44 44 0 0 1 540 365A34 34 0 1 0 570 365A44 44 0 0 1 555 415'],
  ['M365 222Q205 210 172 52','M642 220Q805 210 828 58',
   'M340 752L452 822 572 752'],
  ['M332 232Q260 155 224 52','M475 232Q535 165 572 72',
   'M336 826Q495 815 620 775T835 675']
];
const tails=[[556,108],[318,178],[808,178],[78,378],[1045,355],[42,608],[1072,578],[92,945],[1032,912]];
const after=(seconds:number)=>({animationDelay:seconds+'s'});

function Power({id,tint}:{id:Guardian;tint:string}){
  const [a,b,c,d,x,y]=marks[id];
  return <g className="spirit-power" color={tones[id]}>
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
    <g transform={id===2?'translate(514 410)':id===3?'translate(530 1000) scale(1 .48)':'translate('+x+' '+y+')'} fill="none" stroke="currentColor">
      {[0,1,2].map(n=><g key={n} className="spirit-wave" opacity="0" style={after(1.27+n*.58)}>
        <circle r={id===3?582:427} strokeWidth={id===2?10:5} strokeDasharray={['2 9','86 11','620 5','80 9 5 9'][id]}/>
        <circle r={id===3?565:411} strokeWidth="2" opacity=".7"/>
      </g>)}
    </g>
    {Array.from({length:22},(_,i)=><g key={i} transform={'translate('+(561+(i%2?1:-1)*(324+i*53%222))+' '+(424+i*113%938)+')'}>
      <g className="spirit-spark" opacity="0" style={after(.2+i*.116)}>
        <circle r="25" fill={tint}/>
        <path d="M-4 0L0 -31L4 0L0 12Z" fill="currentColor" stroke="white" strokeWidth="1.5"/>
      </g>
    </g>)}
  </g>
}

export function GuardianArt({id,play=false,detail=false,team=false}:{id:Guardian;play?:boolean;detail?:boolean;team?:boolean}){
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
    <image id={k+'body'} href={url} onLoad={()=>setReady(true)} width="1122" height="1402"/>
    {play&&ready&&<>
      <use className="spirit-charge" href={'#'+k+'body'} opacity="0" style={{color:tones[id]}}/>
      <Power id={id} tint={'url(#'+k+')'}/>
    </>}
  </svg>;
}
