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

// Measured horizontal center compensations (in source pixels) so every figure stands centered on its shadow.
const xOffsets: Record<string, readonly [number, number, number, number]> = {
  adventurers: [-5, -2, 2, -13],
  forest: [29, 11, 2, 2],
  dawn: [-35, -39, -4, 4],
  glacier: [16, 3, -11, -10],
};

export function HeroArt({hero,outfit}:{hero:Hero;outfit:Outfit}) {
  const uid=useId().replace(/[^a-zA-Z0-9]/g,'');
  const shadow=uid+'ground';
  const clip=uid+'clip';
  const f=frameFor(hero,outfit);
  const i=heroIds.indexOf(hero);
  const isBase=f.file==='adventurers';
  const height=isBase?968:950;
  const width=f.width*height/f.height;
  const dx=(xOffsets[f.file]?.[i]??0)*(height/f.height);
  const sx=(1000-width)/2+dx;
  const sy=isBase?38:26;
  return <svg viewBox="0 0 1000 1030" role="img" aria-label={heroes[hero].name+'造型'}
    className="block w-full h-full" preserveAspectRatio="xMidYMid meet">
    <defs>
      <radialGradient id={shadow}>
        <stop stopColor="#03061d" stopOpacity=".88"/>
        <stop offset=".55" stopColor="#03061d" stopOpacity=".46"/>
        <stop offset="1" stopColor="#03061d" stopOpacity="0"/>
      </radialGradient>
      <clipPath id={clip}>
        <rect x={sx} y={sy} width={width} height={height}/>
      </clipPath>
    </defs>
    <ellipse cx="500" cy="968" rx={isBase?255:375} ry={isBase?44:52} fill={'url(#'+shadow+')'}/>
    <g style={{filter:'drop-shadow(0 8px 16px rgba(3,6,29,0.55))'}}>
      <g clipPath={'url(#'+clip+')'}>
        <svg x={sx} y={sy} width={width} height={height}
          viewBox={[f.x,f.y,f.width,f.height].join(' ')} overflow="hidden">
          <image href={'./'+f.file+'.webp'} width={f.w} height={f.h}/>
        </svg>
      </g>
    </g>
  </svg>;
}
