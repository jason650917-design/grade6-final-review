import {useId} from 'react';
import { heroIds, heroes, type Hero, type Outfit } from '../utils/gear';

// Every sheet (adventurers, forest, dawn, glacier) is now a 1254 × 1254 2×2 grid of 627 × 627 cells.
export function frameFor(hero:Hero,outfit:Outfit) {
  const i=heroIds.indexOf(hero);
  const file=!outfit.look || outfit.look==='base' ? 'adventurers' : outfit.look;
  return {file,w:1254,h:1254,x:i%2?627:0,y:i<2?0:627,width:627,height:627};
}

export function HeroArt({hero,outfit}:{hero:Hero;outfit:Outfit}) {
  const uid=useId().replace(/[^a-zA-Z0-9]/g,'');
  const shadow=uid+'ground';
  const f=frameFor(hero,outfit);
  const height=954;
  const width=f.width*height/f.height;
  const sx=(1000-width)/2;
  const sy=24;
  return <svg viewBox="0 0 1000 1030" role="img" aria-label={heroes[hero].name+'造型'}
    className="block w-full h-full" preserveAspectRatio="xMidYMid meet">
    <defs>
      <radialGradient id={shadow}>
        <stop stopColor="#03061d" stopOpacity=".88"/>
        <stop offset=".55" stopColor="#03061d" stopOpacity=".46"/>
        <stop offset="1" stopColor="#03061d" stopOpacity="0"/>
      </radialGradient>
    </defs>
    <ellipse cx="500" cy="968" rx="345" ry="50" fill={'url(#'+shadow+')'}/>
    <g className="hero-idle">
      <svg x={sx} y={sy} width={width} height={height}
        viewBox={[f.x,f.y,f.width,f.height].join(' ')} overflow="hidden">
        <image href={'./'+f.file+'.png?v=3d3'} width={f.w} height={f.h}/>
      </svg>
    </g>
  </svg>;
}
