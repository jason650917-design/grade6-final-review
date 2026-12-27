import {heroIds,type Hero,type Outfit} from './gear';
import {frame,names} from './party';

// Visible bounds measured at alpha > 52. For each outfit: painted height and
// distance from the center to the leftmost pixel, relative to the hero viewport.
const figures={
  base:[[.8205,.1369],[.8422,.1342],[.7728,.1603],[.8233,.1342]],
  forest:[[.9017,.395],[.9047,.4612],[.915,.42],[.9076,.4023]],
  dawn:[[.887,.2949],[.8988,.2979],[.9003,.3494],[.9164,.3655]],
  glacier:[[.89,.3773],[.8944,.417],[.9061,.3714],[.9091,.3906]],
};
// Left, right, bottom and painted height within each source cell, in claim order.
const animals=[
  [31,380,398,382],[15,421,390,340],[18,416,396,370],[17,400,402,396],
  [30,413,400,376],[13,429,402,383],[17,424,400,371],[8,403,401,384]
];
export const hasCompanion=(i?:number)=>i!=null&&Number.isInteger(i)&&!!names.mount[i];
export const heroX=620;
export const partyWidth=1000;

export function companionLayout(hero:Hero,outfit:Outfit,index:number){
  const [height,left]=figures[outfit.look??'base'][heroIds.indexOf(hero)];
  const [min,max,foot,painted]=animals[index];
  const widthRatio=1.1*(max-min)/painted;
  // Scale the pair together for broad shells and outstretched wings.
  const h=Math.min(370,(heroX-40)/(left/height+widthRatio));
  const size=h/height;
  const scale=h*1.1/painted;
  const width=scale*(max-min);
  const gap=heroX-size*left-width;
  const start=20+(gap-40)*.55;
  const [, ,w,b]=frame('mount',index).box.split(' ').map(Number);
  const side=Math.max(w,b);
  return {size,x:start-(min+(side-w)/2)*scale,y:532-(foot+(side-b)/2)*scale,
    side:side*scale,shadow:start+width/2,radius:width*.44};
}
