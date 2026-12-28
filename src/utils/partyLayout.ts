import {heroIds,type Hero,type Outfit} from './gear';
import {frame,names} from './party';
import type {Guardian} from './guardians';

// Measure painted pixels (alpha > 52), not the transparent SVG viewports.
// Each figure has a visible height in source pixels and a left extent in viewport units.
const figures={
  base:[[911,.1369],[935,.1342],[858,.1603],[914,.1342]],
  forest:[[613,.395],[615,.4612],[622,.42],[617,.4023]],
  dawn:[[603,.2949],[611,.2979],[612,.3494],[623,.3655]],
  glacier:[[605,.3773],[608,.417],[616,.3714],[618,.3906]],
};
// Left, right, bottom and painted height within each source cell, in claim order.
const animals=[
  [31,380,398,382],[15,421,390,340],[18,416,396,370],[17,400,402,396],
  [30,413,400,376],[13,429,402,383],[17,424,400,371],[8,403,401,384]
];
// Top, height, and horizontal face offset in the 1122 x 1402 scene.
const guardians=[
  [0,1401,0],[2,1396,0],[7,1388,17],[0,1397,32],[9,1380,56],[12,1373,-52],[70,1262,0],[0,1402,64]
];
// One reference height for all four silhouettes, including when the guardian rests.
const guardianHeight=400;
const heroHeight=guardianHeight*.9;
const companionHeight=guardianHeight*1.1;
const spiritHeight=guardianHeight*.25;

// Visible bounds in each 627 px spirit cell (left, right, top, bottom).
const spirits=[[71,586,33,585],[61,533,20,578],[34,597,5,577],[33,583,6,563]];
export function spiritLayout(index:number){
  const [l,r,t,b]=spirits[index];
  const scale=spiritHeight/(b-t);
  return {x:-(l+r)*scale/2,y:-(t+b)*scale/2,size:627*scale};
}

export const guardianFloor=24+guardianHeight;
export const frontHeight=580;
export const frontY=56;

export function guardianLayout(id:Guardian,cx:number){
  const [top,painted,offset]=guardians[id];
  const scale=guardianHeight/painted;
  // Match the shared full-length GuardianArt and Mecha viewBox.
  return {x:cx-(651+offset)*scale,y:24-(80+top)*scale,width:1302*scale,height:1552*scale};
}

export function partyLayout(hero:Hero,outfit:Outfit,index?:number){
  const look=outfit.look??'base';
  const [paintedHero,left]=figures[look][heroIds.indexOf(hero)];
  const size=heroHeight*1030*(look==='base'?1024:627)/(950*paintedHero);
  if(index==null||!Number.isInteger(index)||!names.mount[index]){
    return {cx:420,width:840,size,companion:undefined};
  }
  const [min,max,foot,painted]=animals[index];
  const scale=companionHeight/painted;
  const width=scale*(max-min);
  // Widen the stage for broad shells and wings instead of shrinking one member.
  const cx=Math.ceil(width+Math.max(size*left+68,436));
  const start=28;
  const [, ,w,b]=frame('mount',index).box.split(' ').map(Number);
  const side=Math.max(w,b);
  return {cx,width:cx+390,size,companion:{
    x:start-(min+(side-w)/2)*scale,y:532-(foot+(side-b)/2)*scale,
    side:side*scale,shadow:start+width/2,radius:width*.44
  }};
}
