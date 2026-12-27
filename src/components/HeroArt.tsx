import {useId} from 'react';
import { heroIds, heroes, type Hero, type Outfit } from '../utils/gear';

// Use a single painted figure, including all worn items, inside a clipped viewport.
// The forest ninja's throwing star extends past the mathematical midpoint.
export function frameFor(hero:Hero,outfit:Outfit) {
  const i=heroIds.indexOf(hero);
  if (!outfit.look || outfit.look==='base') {
    return {file:'adventurers',w:1536,h:1024,x:i*384,y:0,width:384,height:1024};
  }
  const split=outfit.look==='forest' && i<2 ? 617 : 627;
  return {file:outfit.look,w:1254,h:1254,x:i%2?split:0,y:i<2?0:627,width:i%2?1254-split:split,height:627};
}

export function HeroArt({hero,outfit}:{hero:Hero;outfit:Outfit}) {
  const shadow=useId().replace(/[^a-zA-Z0-9]/g,'')+'ground';
  const f=frameFor(hero,outfit);
  const width=f.width*950/f.height;
  return <svg viewBox="0 0 1000 1030" role="img" aria-label={heroes[hero].name+'造型'}
    className="block w-full h-full" preserveAspectRatio="xMidYMid meet">
    <defs>
      <radialGradient id={shadow}>
        <stop stopColor="#03061d" stopOpacity=".85"/>
        <stop offset=".55" stopColor="#03061d" stopOpacity=".5"/>
        <stop offset="1" stopColor="#03061d" stopOpacity="0"/>
      </radialGradient>
    </defs>
    <ellipse cx="500" cy="966" rx="397" ry="55" fill={'url(#'+shadow+')'}/>
    <svg x={(1000-width)/2} y={f.file==='adventurers'?76:26} width={width} height="950"
      viewBox={[f.x,f.y,f.width,f.height].join(' ')} overflow="hidden">
      <image href={'./assets/party-'+f.file+'.png'} width={f.w} height={f.h}/>
    </svg>
  </svg>;
}
