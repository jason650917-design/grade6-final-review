import {partyLayout,guardianLayout,spiritLayout} from '../utils/partyLayout';
import {ids} from '../utils/guardians';
import {it,expect} from 'vitest';
import {render} from '@testing-library/react';
import {Team} from './Party';
import {names,journey,select,frame} from '../utils/party';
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
it('keeps standing art in front of the guardian, companion left and zodiac pet right for all 16 outfits',()=>{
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
    const {cx,width}=partyLayout(hero,{look},party.mount);
    expect(x(box)+w(box)/2).toBeCloseTo(cx);
    expect(team.getAttribute('viewBox')).toBe('0 0 '+width+' 580');
    expect(w(friend)).toBeGreaterThan(w(box)*.95);
    expect(x(friend)+w(friend)/2).toBeLessThan(x(box));
    expect(w(pet)).toBe(252);
    expect(team.querySelector('image[href*="ride-"]')).toBeNull();
    expect(box.querySelector('image')!.getAttribute('href')).toContain('party-'+(look==='base'?'adventurers':look)+'.png');
    expect(team.querySelector('.orbit.near')).toBeTruthy();
    scene.unmount();i++;
  }
});
it('holds guardian, hero and companion heights at 100:90:110 for every pairing',()=>{
  // Visible painted heights in pixels, in slot order, excluding transparent margins.
  const animals=[382,340,370,396,376,383,371,384];
  const heroes=[[911,935,858,914],[613,615,622,617],[603,611,612,623],[605,608,616,618]];
  for(const [row,look] of (['base',...items.map(a=>a.id)] as const).entries()){
    for(const [i,hero] of heroIds.entries())for(const [mount,painted] of animals.entries()){
      const {size,cx,companion}=partyLayout(hero,{look},mount);
      const {side,x,y}=companion!;
      const height=size*950/1030*heroes[row][i]/(row===0?1024:627);
      const cell=frame('mount',mount).box.split(' ').map(Number);
      expect(side*painted/Math.max(cell[2],cell[3])/height).toBeCloseTo(110/90,5);
      expect(x+side/2).toBeLessThan(cx-size/2);
      // Transparent cell padding may extend outside the viewport. Check the art itself.
      const edge=Math.max(cell[2],cell[3]);
      const foot=[398,390,396,402,400,402,400,401][mount];
      const bottom=y+(foot+(edge-cell[3])/2)*side/edge;
      expect(bottom).toBeCloseTo(532,5);
      expect(bottom-painted*side/edge).toBeCloseTo(92,5);
      for(const id of ids){
        const back=guardianLayout(id,cx);
        const painted=[1401,1396,1388,1397,1380,1373,1262,1402][id];
        expect(back.height*painted/1552).toBeCloseTo(height/.9,5);
        expect(back.width/1302).toBeCloseTo(back.height/1552,5);
      }
    }
  }
});
it('keeps the same hero height when a companion rests or leaves the stage',()=>{
  for(const hero of heroIds)for(const look of ['base',...items.map(a=>a.id)] as const){
    const alone=partyLayout(hero,{look});
    expect(alone.companion).toBeUndefined();
    expect(alone.cx).toBe(alone.width/2);
    expect(alone.size).toBe(partyLayout(hero,{look},1).size);
  }
});

it('centres all four spirits and keeps their visible height at 25% with or without a companion',()=>{
  for(const [index,painted] of [552,558,572,557].entries()){
    const {size,x,y}=spiritLayout(index);
    const back=guardianLayout(0,400);
    expect(size*painted/627).toBeCloseTo(back.height*1401/1552*.25,5);
    const halfWidth=[515,472,563,550][index]*size/627/2;
    // At the outermost point, keep the painted wings inside the stage.
    expect(289+14+halfWidth).toBeLessThan(420);
    for(const mount of [undefined,1,7]) {
      const party={mount,spirit:index};
      const scene=render(<Team hero="wizard" outfit={{}} party={party}/>);
      const svg=scene.container.querySelector('svg')!;
      const pose=partyLayout('wizard',{},mount);
      expect(svg.querySelector('.orbit')?.parentElement?.getAttribute('transform')).toBe('translate('+(pose.cx-289)+' 126)');
      expect(svg.getAttribute('viewBox')).toBe('0 0 '+pose.width+' 580');
      for(const layer of ['near']){
        const art=svg.querySelector('.orbit.'+layer+' svg')!;
        expect(Number(art.getAttribute('width'))).toBeCloseTo(size);
        expect(Number(art.getAttribute('x'))).toBeCloseTo(x);
        expect(Number(art.getAttribute('y'))).toBeCloseTo(y);
      }
      scene.unmount();
    }
  }
});

import {geometry,defaultPose,updateMember,layers} from '../utils/formation';
it('retains edited centers on tablet and desktop stages without changing the previous pose',()=>{
 const team={mount:7,spirit:1,pet:3};
 const legacy={...defaultPose,person:-12,offsets:{person:8}};
 for(const aspect of [450/540,1180/640,330/510]){
   const scene=geometry('wizard',{},team,true,aspect,legacy);
   expect(scene.width/scene.height).toBeCloseTo(aspect);
   for(const k of layers){
     const edited=updateMember(legacy,k,{x:76,y:19,zoom:130});
     expect(geometry('wizard',{},team,true,aspect,edited).place(k)).toMatchObject({x:76,y:19,zoom:130});
   }
 }
 expect(legacy.person).toBe(-12);
});
