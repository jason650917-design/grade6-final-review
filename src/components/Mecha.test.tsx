import {it,expect} from 'vitest';
import {fireEvent,render} from '@testing-library/react';
import {GuardianArt,enamel} from './Mecha';
import {trajectory} from './Salvo';
import {ids} from '../utils/guardians';

it('loads eight separate guardians and starts animation only when their render is ready',()=>{
 const scene=render(<>{ids.map(id=><GuardianArt id={id} key={id} play/>)}</>);
 const bodies=scene.container.querySelectorAll('image');
 expect(new Set([...bodies].map(e=>e.getAttribute('href'))).size).toBe(8);
 expect(scene.container.querySelectorAll('.mecha-on')).toHaveLength(0);
 bodies.forEach(el=>fireEvent.load(el));
 expect(scene.container.querySelectorAll('.mecha-on')).toHaveLength(8);
 expect(scene.container.querySelectorAll('polyline')).toHaveLength(36);
 scene.unmount();
});
it('keeps each wave away from the face and ends all blasts in 5.5 seconds',()=>{
 for(const detail of [true,false])for(let i=0;i<36;i++){
  const {start,flight,at}=trajectory(i,detail);
  const [x,y]=at(1);
  expect(Math.abs(x-(detail?635:561))).toBeGreaterThan(230);
  expect(y).toBeLessThan(detail?738:1472);
  expect(start+flight+810).toBeLessThan(5500);
 }
});
it('supports ten alternate paints and original colors',()=>{
 for(const id of [0,1] as const){
   expect(enamel(id,0)).toBeUndefined();
   const paints=[1,2,3,4,5].map(n=>enamel(id,n));
   expect(new Set(paints).size).toBe(5);
   for(const p of paints)expect(p?.split(' ')).toHaveLength(20);
 }
});
