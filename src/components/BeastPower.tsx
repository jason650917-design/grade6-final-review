import type {Guardian} from '../utils/guardians';
export const tones=['#ff551c','#fb456c','#ff1e19','#27adff','#1bffca','#04ecff','#ff9a18','#a279ff'];
// Iris pair and energy core on the 1122 × 1402 artwork.
const sockets=[
  [],[],[524,327,623,327,591,728],[518,312,620,312,572,644],
  [545,266,655,266,718,645],[534,144,594,144,563,333],
  [545,165,584,165,565,350],[536,237,623,237,570,456]
];
const horn='M443 272C275 277 238 175 380 96Q483 39 428 9';
const forearm='M560 650L448 679 401 630 377 563 328 548 299 569 260 635 249 685 198 768 112 785 136 844 84 940 73 1038 146 1083 143 1169';
const bolt='M561 336L477 315 444 332 394 306 363 316 272 294 212 362 232 391 181 447 209 508 140 592 165 625 148 702';

function Conduit({d,lag}:{d:string;lag:number}){
  return <g strokeLinejoin="round" fill="none" className="beast-wire" style={{animationDelay:lag+'s'}} opacity="0">
    <path d={d} stroke="currentColor" strokeWidth="19" opacity=".75"/>
    <path d={d} stroke="white" strokeWidth="4"/>
  </g>
}
export function BeastPower({id,k}:{id:Guardian;k:string}){
  const [a,b,c,d,x,y]=sockets[id],tint='url(#'+k+'tint)';
  return <g color={tones[id]}>
    {id===3&&<g transform="translate(570 238)">
      <circle className="beast-core" r="64" fill={tint} opacity="0"/>
      <path d="M0 -47L31 0L0 47L-31 0Z" className="lens-ray" stroke="#bbfcff" strokeWidth="4" fill="none" opacity="0"/>
    </g>}
    {id===3&&<>
      <g transform="translate(569 438)"><circle className="beast-core" r="60" fill={tint} opacity="0" style={{animationDelay:'.62s'}}/></g>
      {[[24,1184],[68,1174],[151,1169],[246,1164],[350,1188],[1051,1176],[972,1170],[873,1168],[771,1188],[1092,1185],
        [387,1111],[435,1111],[479,1110],[521,1109],[612,1100],[656,1100],[695,1100],[743,1100]].map(([cx,cy],i)=>
        <g key={cx} transform={'translate('+cx+' '+cy+')'}><circle r={i<10?40:26} fill={tint} opacity="0" className="digit-glow" style={{animationDelay:1.5+(i%5)*.09+(i>=10?.45:0)+'s'}}/></g>)}
    </>}
    {[[a,b],[c,d],[x,y]].map(([cx,cy],i)=><g key={i} transform={'translate('+cx+' '+cy+')'}>
      <circle r={i===2?130:39} fill={tint} opacity="0" className="beast-core" style={{animationDelay:i===2?'.67s':id===3?'.31s':'0s'}}/>
      <path d="M-134 0L0 -5L134 0L0 5Z" fill="#e5ffff" className="lens-ray" opacity="0"/>
    </g>)}
    {[0,1].map(side=><g key={side} transform={side?'translate(1122 0) scale(-1 1)':undefined}>
      {(id===2||id===3||id===5)&&<Conduit d={id===2?horn:id===3?forearm:bolt} lag={.75+side*.09}/>}
      {id===3&&<g transform="translate(178 1190) scale(1 .39)">
        <circle r="302" className="beast-wave" opacity="0" fill={tint} stroke="#dcffff" strokeWidth="9" style={{animationDelay:'1.65s'}}/>
      </g>}
    </g>)}
    <g transform={id===2?'translate(577 450)':'translate('+x+' '+y+')'} fill="none" stroke="currentColor" strokeWidth="6">
      {[0,1,2].map(n=><g key={n} className="beast-wave" opacity="0" style={{animationDelay:1.42+n*.66+'s'}}>
        {id===7?<path d="M0 -533L462 -266V266L0 533L-462 266V-266Z" fill="currentColor" fillOpacity=".12"/>:
          <circle r={id===3?298:480} strokeDasharray={id===4?'80 9 5 9':undefined}/>}
      </g>)}
    </g>
    {Array.from({length:26},(_,i)=><g key={i} transform={'translate('+(561+(i%2?1:-1)*(367+i*53%214))+' '+(250+i*113%1081)+')'}>
      <g className="beast-spark" opacity="0" style={{animationDelay:(.2+i*.105)+'s'}}>
        <circle r={id===6?64:29} fill={tint}/>
        <path d={id===6?'M0 0Q-50 -36 46 -135Q66 -30 0 0Z':'M-4 0L0 -47L4 0L0 12Z'} fill="currentColor" stroke="#fff" strokeWidth="2"/>
      </g>
    </g>)}
  </g>
}
