import {useEffect,useId,useState} from 'react';
import {guardians,type Guardian} from '../utils/guardians';
import './guardian-art.css';

export const models=['日曜','月華','赤焰','碧霄'];
export const traits=['鹿角匯光 · 日輪展開','九尾流光 · 月印甦醒','雙角燃起 · 赤焰獅吼','龍鱗蓄光 · 碧玉環繞'];
export const bays=['bay sun','bay moon','bay ember','bay jade'];
const files=['sunlion','moonfox','blacklion','qilin'];
const tones=['#ffaf30','#cb82ff','#ff2a19','#23ffcb'];
// Landmarks on each transparent 1122 × 1402 render, in image coordinates.
const marks=[
  [514,256,631,256,586,678],[529,371,606,371,649,638],
  [507,245,657,245,584,685],[545,266,655,266,718,645]
];
const trails=[
  ['M423 213Q335 161 272 180T118 133M258 175Q166 122 162 48M315 177Q224 124 322 9',
   'M725 208Q769 158 887 181T1016 111M888 176Q949 120 940 45M820 169Q894 109 830 5'],
  ['M563 289A47 47 0 0 1 554 239A37 37 0 1 0 582 239A47 47 0 0 1 563 289'],
  ['M391 180Q225 222 316 93Q431 54 398 10','M735 181Q895 202 802 84Q680 24 712 8',
   'M343 463L389 597 583 878 760 673 817 476'],
  ['M574 278Q422 210 355 149T135 207Q235 199 270 236','M624 263Q702 164 799 155T990 211Q951 171 907 181',
   'M719 637Q658 687 707 749L616 863 581 809']
];
const tails=[[540,54],[325,65],[793,82],[154,197],[977,197],[70,391],[1059,392],[67,718],[1053,722]];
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
    <g transform={id===2?'translate(590 361)':id===3?'translate(591 722) scale(1 .48)':'translate('+x+' '+y+')'} fill="none" stroke="currentColor">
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
