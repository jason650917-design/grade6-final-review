import {useEffect,useRef} from 'react';

// Three staggered volleys. A quadratic launch curve gives each missile its own
// pitch and preserves the trail when a mobile device drops a frame.
export function trajectory(i:number,close:boolean){
  const side=i%2?1:-1, lane=Math.floor(i%12/2), wave=Math.floor(i/12);
  const x=close?635:561;
  const tx=x+side*(close?282+(lane%2)*29:423+lane%3*62)+27*Math.sin(i*3.7);
  const ty=(close?35:30)+lane*(close?113:188)+wave*38;
  const start=680+wave*1250+lane*76+(i%2)*70;
  const flight=590+lane*54;
  function at(t:number){
    const b=1-t;
    return [b*b*(side===1?811:443)+2*b*t*(x+side*(close?340:560))+t*t*tx,
      b*b*228-2*b*t*(70+wave*39)+t*t*ty];
  }
  return {start,flight,at};
}

export function Salvo({k,detail}:{k:string;detail:boolean}){
  const ref=useRef<SVGGElement>(null);
  useEffect(()=>{
    if(!ref.current||!window.requestAnimationFrame||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
    const shots=Array.from(ref.current.children,(el,i)=>({el,...trajectory(i,detail)}));
    let first=-1,frame=0;
    function draw(now:number){
      if(first<0)first=now;
      shots.forEach(({el,start,flight,at},i)=>{
        const elapsed=now-first-start;
        if(elapsed<0)return;
        const [trail,missile,blast]=Array.from(el.children);
        if(elapsed>=flight+810){
          if(el.getAttribute('visibility')!=='hidden')el.setAttribute('visibility','hidden');
          return;
        }
        el.setAttribute('visibility','visible');
        const t=Math.min(1,elapsed/flight);
        const [x,y]=at(t),[px,py]=at(t-.018);
        const tail=Math.max(0,(elapsed-355)/flight);
        if(tail<1){
          const coords=Array.from({length:9},(_,j)=>at(tail+(t-tail)*j/8).join(','));
          trail.setAttribute('points',coords.join(' '));
        }else trail.setAttribute('opacity','0');
        missile.setAttribute('transform','translate('+x+' '+y+') rotate('+(Math.atan2(y-py,x-px)*180/Math.PI)+') scale('+(.52+t*.68)+')');
        if(t===1){
          missile.setAttribute('opacity','0');
          const age=(elapsed-flight)/810;
          blast.setAttribute('opacity',String(Math.min(1,(1-age)*1.45)));
          blast.setAttribute('transform','translate('+x+' '+y+') rotate('+i*47+') scale('+((.18+1.2*Math.sqrt(age))*(detail?.72:1))+')');
        }
      });
      if(now-first<5500)frame=requestAnimationFrame(draw);
    }
    frame=requestAnimationFrame(draw);
    return ()=>cancelAnimationFrame(frame);
  },[detail]);
  return <>
    <defs>
      <radialGradient id={k+'fire'}>
        <stop stopColor="#fff"/><stop offset=".19" stopColor="#fff5a5"/><stop offset=".47" stopColor="#ff902a" stopOpacity=".94"/>
        <stop offset=".74" stopColor="#ff3616" stopOpacity=".53"/><stop offset="1" stopColor="#f81003" stopOpacity="0"/>
      </radialGradient>
      <g id={k+'rocket'}>
        <path d="M-18 -6L-82 0L-18 6" fill="#ff8e2c"/>
        <path d="M-17 -4L-60 0L-17 4" fill="#fffbc1"/>
        <path d="M-22 -14L-7 -6H17L32 0L17 6H-7L-22 14Z" fill="#d4e1ea" stroke="#3a1d1e" strokeWidth="2"/>
        <path d="M12 -6L33 0L12 6M-16 -5V5H-10V-5" fill="#e3331e"/>
        <circle cx="-23" r="22" fill={'url(#'+k+'fire)'}/>
      </g>
      <g id={k+'burst'}>
        <circle r="96" fill={'url(#'+k+'fire)'}/>
        <circle r="78" fill="none" stroke="#ffc779" strokeWidth="1.8" opacity=".69"/>
        {Array.from({length:13},(_,i)=><g key={i} transform={'rotate('+i*137.51+')'}>
          <circle cx={21+i%3*6} r={16+i%5*5} fill={'url(#'+k+'fire)'}/>
          <path d={'M29 -2L'+(74+i*27%61)+' 0L36 2Z'} fill={i%2?'#ffbe51':'#fffdd8'}/>
          <circle cx={98+i*17%46} cy="4" r={i%3+1} fill="#ffce67"/>
        </g>)}
      </g>
    </defs>
    <g ref={ref}>{Array.from({length:36},(_,i)=><g key={i} visibility="hidden">
      <polyline fill="none" stroke="#ffd38d" strokeWidth="4" opacity=".7"/>
      <use href={'#'+k+'rocket'}/>
      <use href={'#'+k+'burst'} opacity="0"/>
    </g>)}</g>
  </>;
}
