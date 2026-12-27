import {it,expect} from 'vitest';
import {fireEvent,render} from '@testing-library/react';
import {GuardianArt} from './GuardianArt';
import {ids,guardians} from '../utils/guardians';

it('offers the four beasts and two mecha in order',()=>{
 const scene=render(<>{ids.map(id=><GuardianArt id={id} key={id}/>)}</>);
 expect(guardians).toEqual(['鹿角金獅','月華九尾','黑甲牛角獅','碧霄龍麟','沙薩比','獨角獸鋼彈']);
 expect([...scene.container.querySelectorAll('image')].map(el=>el.getAttribute('href'))).toEqual(
  ['sunlion','moonfox','blacklion','qilin','sazabi','unicorn'].map((name,i)=>'./assets/'+name+'.webp'+(i<4?'?v=team1227':'')));
 scene.unmount();
});
it('starts six independent animations after their images load',()=>{
 const scene=render(<>{ids.map(id=><GuardianArt id={id} key={id} play/>)}</>);
 expect(scene.container.querySelectorAll('.spirit-power')).toHaveLength(0);
 scene.container.querySelectorAll('image').forEach(el=>fireEvent.load(el));
 expect(scene.container.querySelectorAll('.spirit-power')).toHaveLength(4);
 expect(scene.container.querySelectorAll('.aura-orbit')).toHaveLength(6);
 expect(scene.container.querySelectorAll('.shield-charge')).toHaveLength(1);
 expect(scene.container.querySelectorAll('polyline')).toHaveLength(0);
 expect(scene.container.querySelectorAll('.spirit-glow')).toHaveLength(4*3+9);
 scene.unmount();
});
