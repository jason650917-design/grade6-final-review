import type {Formation,Member,Placement} from '../types/study';
import {partyLayout,frontY,frontHeight} from './partyLayout';
import type {Hero,Outfit} from './gear';
import type {Party} from './party';

export const labels={guardian:'守護神',friend:'同伴',spirit:'精靈',person:'人物',pet:'寵物'};
export const layers:Member[]=['guardian','friend','spirit','person','pet'];
export const defaultPose:Formation={person:0,guardian:0,friend:0,pet:0};
export function layerOrder(p:Formation){
  return [...new Set([...(p.order??[]).filter(k=>layers.includes(k)),...layers])];
}
export const limit=(n:number,lo=0,hi=100)=>Math.max(lo,Math.min(hi,n));
export function updateMember(p:Formation,id:Member,patch:Placement):Formation{
  return {...p,placements:{...p.placements,[id]:{...p.placements?.[id],...patch}}};
}

// The viewport includes the side or top margins left by SVG's uniform scaling.
// Store moved centers as percentages, keeping legacy offsets until first drag.
export function geometry(hero:Hero,outfit:Outfit,party:Party,guarded:boolean,aspect:number,p:Formation){
  const pose=partyLayout(hero,outfit,party.mount);
  const {cx,companion}=pose;
  const tall=guarded||!!companion||party.spirit!=null;
  const y0=guarded?frontY:0;
  const w=tall?pose.width:party.pet!=null?800:620;
  const h=tall?frontHeight+y0:548;
  const width=Math.max(w,h*aspect),height=aspect?Math.max(h,w/aspect):h;
  const left=(tall||party.pet!=null?0:90)+(w-width)/2,top=(h-height)/2;
  const size=tall?pose.size:party.pet!=null?(outfit.look&&outfit.look!=='base'?386:432):504;
  const foot=tall?552:512;
  const origin:Record<Member,[number,number]>={
    guardian:[cx,224],friend:[companion?.shadow??200,y0+312],
    person:[cx,y0+foot-size*.44],spirit:[cx-289,y0+126],
    pet:[tall?cx+258:669,y0+(tall?438:398)]
  };
  function place(k:Member){
    const [ox,oy]=origin[k],v=p.placements?.[k];
    const sx=k==='spirit'?'person':k;
    const x=limit(v?.x??(ox-left+(p.offsets?.[sx]??0))*100/width);
    const y=limit(v?.y??(oy-top+(k==='spirit'?0:p[k]??0))*100/height);
    const zoom=limit(v?.zoom??100,50,200);
    return {x,y,zoom,transform:'translate('+(left+x*width/100)+' '+(top+y*height/100)+') scale('+zoom/100+') translate('+(-ox)+' '+(-oy)+')'};
  }
  return {pose,size,foot,y0,origin,place,width,height,viewBox:[left,top,width,height].join(' ')};
}
