import {useEffect,useId,useState} from 'react';
import {Mecha} from './Mecha';
import {guardians,type Guardian} from '../utils/guardians';
import './guardian-art.css';

export const models=['日曜','月華','赤焰','碧霄','MSN-04','RX-0','MIGHTY STRIKE FREEDOM','ASTRAY RED FRAME'];
export const traits=['鹿角匯光 · 日輪展開','九尾流光 · 月印甦醒','雙角燃起 · 赤焰獅吼','龍鱗蓄光 · 碧玉環繞','三重光環 · 全身共鳴','感應框架發光 · 盾牌充能','金翼展光 · 雷光共鳴','武士刀 · 赤刃流光'];
export const bays=['bay sun','bay moon','bay ember','bay jade','bay ember','bay ice','bay sun','bay ember'];
const files=['sunlion','moonfox','blacklion','qilin'];
const tones=['#ffaf30','#cb82ff','#ff3b2f','#23ffcb'];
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
    <g transform={id===2?'translate(590 361)':id===3?'translate(591 722) scale(1 .48)':'translate('+x+' '+y+')'} fill="none" stroke="currentColor">
      {[0,1,2].map(n=><g key={n} className="spirit-wave" opacity="0" style={after(1.27+n*.58)}>
        <circle r={id===3?560:427} strokeWidth={id===2?10:5} strokeDasharray={['2 9','86 11','620 5','80 9 5 9'][id]}/>
        <circle r={id===3?542:411} strokeWidth="2" opacity=".7"/>
      </g>)}
    </g>
  </g>
}

type ArtProps={id:Guardian;play?:boolean;detail?:boolean;team?:boolean;paint?:number};
export function GuardianArt(props:ArtProps){
  if(props.id===6||props.id===7)return <Blade {...props}/>;
  return props.id>=4?<Mecha {...props} id={props.id===4?0:1}/>:<Spirit {...props}/>;
}
function Spirit({id,play=false,detail=false,team=false}:{id:Guardian;play?:boolean;detail?:boolean;team?:boolean}){
  const k='guardian'+useId().replace(/\W/g,'');
  const [ready,setReady]=useState(false);
  const url='./assets/'+files[id]+'.webp?v=team1227';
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

// Light traces use the same coordinate system as each transparent render.
function Blade({id,play,detail,team}:ArtProps){
  const wings=id===6;
  const [loaded,ready]=useState(false);
  const key='blade'+useId().replace(/\W/g,'');
  const color=wings?'#85eeff':'#ff364d';
  const active=play&&loaded;
  const frame=wings?'translate(-64 70) scale(3.6)':'translate(114 0) scale(3.4)';
  return <svg role="img" aria-label={guardians[id]} width="100%" height="100%" className="block overflow-hidden"
    viewBox={detail?(wings?'209 280 704 752':'287 0 678 756'):'-90 -80 1302 1552'}>
    <defs>
      <radialGradient id={key}><stop stopColor="#fff"/><stop offset=".28" stopColor={color}/><stop offset="1" stopColor={color} stopOpacity="0"/></radialGradient>
      <filter id={key+'blur'} x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="3"/></filter>
    </defs>
    <g transform={frame}>
      {active&&<g className="blade-halo">
        <circle cx={wings?174:145} cy="165" r="174" fill={'url(#'+key+')'}/>
        {[132,148].map(r=><circle key={r} cx={wings?174:145} cy="165" r={r} fill="none" stroke={color} strokeDasharray="51 5 2 5" strokeWidth=".9"/>)}
      </g>}
      <image width={wings?347:263} height={wings?350.55:412.35} href={'./assets/'+(wings?'freedom':'astray')+'.webp'} onLoad={()=>ready(true)}/>
      {active&&<g className="blade-energy" pointerEvents="none" aria-hidden="true">
        {(wings?[1,-1]:[1]).map(sign=><g key={sign} transform={sign===1?'':'translate(347 0) scale(-1 1)'}>
          {(wings?['M119 124 L17 133','M132 105 L43 21','M110 137 L43 184','M120 153 L89 236']:['M58 211 L4 337']).map((d,i)=>
            <g key={i} className="blade-trace" style={after(.12*i)} fill="none" strokeLinecap="round">
              <path d={d} stroke={wings?'#ffc24c':color} strokeWidth="9" filter={'url(#'+key+'blur)'}/>
              <path d={d} stroke="#fffde8" strokeWidth="1.7"/>
            </g>)}
        </g>)}
        <ellipse cx={wings?174:145} cy={wings?117:55} rx="17" ry="4" fill={'url(#'+key+')'} className="blade-eyes"/>
        {!team&&Array.from({length:24},(_,i)=><g key={i} transform={'translate('+(wings?174:145)+' 163) rotate('+15*i+')'}>
          <path d="M0 -85v-12" stroke={i%2?color:'#ffe5a6'} strokeWidth="1.3" className="blade-spark" style={after(i%5*.13)}/>
        </g>)}
      </g>}
    </g>
  </svg>
}
