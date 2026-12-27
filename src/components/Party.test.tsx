import {it,expect} from 'vitest';
import {render} from '@testing-library/react';
import {Team} from './Party';
import {names,journey,select} from '../utils/party';
import {heroIds,items} from '../utils/gear';
import {createInitialState} from '../context/StudyContext';
it('retains the original eight claim slots, with twelve pets in zodiac order',()=>{
  expect(names.mount).toEqual(['白銀戰馬','玄甲巨龜','夜影豹','熾羽神鳥','銀背猩猩','紫晶蠍','烈焰暴龍','翡翠巨龍']);
  expect(names.pet.map(n=>n.slice(-1)).join('')).toBe('鼠牛虎兔龍蛇馬羊猴雞犬豬');
  const old=select(createInitialState(),'mount',7);
  const paused=select(old,'mount');
  expect(journey(paused).claimed).toEqual(['mount:7']);
  expect(journey(select(paused,'mount',7))).toEqual(journey(old));
});
it('keeps standing art centered, companion left and zodiac pet right for all 16 outfits',()=>{
  let i=0;
  for(const hero of heroIds)for(const look of ['base',...items.map(a=>a.id)] as const){
    const party={mount:i%8,spirit:i%4,pet:i%12};
    const scene=render(<Team hero={hero} outfit={{look}} party={party}/>);
    const team=scene.container.querySelector('svg')!;
    const friend=team.querySelector('svg[aria-label="'+names.mount[party.mount]+'"]')!;
    const pet=team.querySelector('svg[aria-label="'+names.pet[party.pet]+'"]')!;
    const box=team.querySelector('svg[aria-label$="造型"]')!.parentElement!;
    const x=(el:Element)=>Number(el.getAttribute('x'));
    const w=(el:Element)=>Number(el.getAttribute('width'));
    expect(x(box)+w(box)/2).toBe(400);
    expect(x(friend)+w(friend)).toBeLessThan(240);
    expect(x(pet)).toBeGreaterThan(565);
    expect(team.querySelector('image[href*="ride-"]')).toBeNull();
    expect(box.querySelector('image')!.getAttribute('href')).toContain('party-'+(look==='base'?'adventurers':look)+'.png');
    expect(team.querySelector('.orbit.near')).toBeTruthy();
    scene.unmount();i++;
  }
});
