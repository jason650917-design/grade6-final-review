import type { StudyState } from '../types/study';
import {restaurant,validPolicy,type Policy} from './legend';
export type Prize = {policy?:Policy; id:string; label:string; icon:string; weight:number; color:string};
export type Coupon = {id:string; name:string; cost:number};
export type Gift = {date:number; amount:number; note:string};
export type FamilyAction =
  | {type:'gift';amount:number;note:string}
  | {type:'prizes';items:Prize[]}
  | {type:'coupons';items:Coupon[]};

export function validPrizes(rows:readonly Prize[]) {
  return Array.isArray(rows) && rows.every(p=>p && typeof p.label==='string' &&
    p.label.trim() && p.label.length<=30 && typeof p.id==='string' && p.id &&
    (p.id==='next' ? p.label==='下次再抽' : p.label.trim()!=='下次再抽') &&
    (!p.policy||validPolicy(p.policy)) && Number.isInteger(p.weight) && p.weight>=0 && p.weight<=100) &&
    rows.filter(restaurant).length<=1 && new Set(rows.map(p=>p.id)).size===rows.length &&
    new Set(rows.map(p=>p.label.trim())).size===rows.length &&
    rows.reduce((n,p)=>n+p.weight,0)===100;
}
export function validCoupons(rows:Coupon[]){
  return Array.isArray(rows) && rows.every(c=>c && typeof c.name==='string' && c.name.trim() &&
    c.name.length<=30 && typeof c.id==='string' && c.id.startsWith('coupon-') &&
    Number.isSafeInteger(c.cost) && c.cost>0) &&
    new Set(rows.map(c=>c.id)).size===rows.length &&
    new Set(rows.map(c=>c.name.trim())).size===rows.length;
}
export function familyUpdate(s:StudyState,a:FamilyAction,date:number):StudyState {
  if(a.type==='prizes') return validPrizes(a.items) ? {...s,prizeList:a.items.map(p=>({...p,label:p.label.trim()}))} : s;
  if(a.type==='coupons') return validCoupons(a.items) ? {...s,familyCoupons:a.items.map(c=>({...c,name:c.name.trim()}))} : s;
  if(!Number.isSafeInteger(a.amount)||a.amount<=0||!Number.isSafeInteger(s.stars+a.amount)) return s;
  return {...s,stars:s.stars+a.amount,starGifts:[...(s.starGifts??[]),{date,amount:a.amount,note:a.note.trim().slice(0,60)}]};
}

export const pinKey='g6_family_lock_v1';
export async function pinDigest(pin:string,salt:string){
  const enc=new TextEncoder();
  const key=await crypto.subtle.importKey('raw',enc.encode(pin),'PBKDF2',false,['deriveBits']);
  const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),iterations:600000,hash:'SHA-256'},key,256);
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}
export async function unlock(pin:string,setup:boolean) {
  if(!/^\d{6}$/.test(pin)) return false;
  const original=localStorage.getItem(pinKey);
  if(setup!==(original===null)) return false;
  const salt=original===null?crypto.randomUUID():original.split(':')[0];
  const value=salt+':'+await pinDigest(pin,salt);
  if(localStorage.getItem(pinKey)!==original) return false;
  if(setup) localStorage.setItem(pinKey,value);
  return localStorage.getItem(pinKey)===value;
}
