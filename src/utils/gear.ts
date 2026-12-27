import type { StudyState } from '../types/study';
import { getLevelInfo } from './gamification';
import { balance } from './rewards';

export const heroes = {
  warrior:{name:'戰士',title:'赤焰守護者',color:'#ffa75c',sky:'#a24936',trait:'重甲與大劍',weapons:['流星大劍','月牙重劍','極光巨劍']},
  ninja:{name:'忍者',title:'青嵐疾影',color:'#55edd2',sky:'#13766e',trait:'疾行輕裝',weapons:['流星手裏劍','月牙手裏劍','極光手裏劍']},
  wizard:{name:'魔法師',title:'星河詠唱者',color:'#dfb3ff',sky:'#7046b5',trait:'長袍與魔杖',weapons:['流星魔杖','月牙權杖','極光冰杖']},
  rogue:{name:'刺客',title:'月夜追跡者',color:'#ffa2cd',sky:'#96366c',trait:'影裝與雙刃',weapons:['流星雙刃','月牙雙刃','極光雙刃']},
} as const;
export type Hero = keyof typeof heroes;
export const heroIds = Object.keys(heroes) as Hero[];
export const activeHero = (s:StudyState):Hero => heroIds.includes(s.hero!) ? s.hero! : 'warrior';
// Keep legacy IDs and display names for receipts and full backups.
const legacy = [
  ['chestnut','hair','栗棕',0,1], ['violet','hair','紫莓',0,1], ['frost','hair','銀雪',0,1],
  ['sprout','head','新芽髮夾',30,1], ['ears','head','星夜貓耳',60,2], ['crown','head','曙光王冠',120,5],
  ['ranger','suit','森林遊俠',50,1], ['mage','suit','銀河法袍',90,3], ['armor','suit','日耀戰甲',150,6],
  ['cape','back','紅蓮披風',50,1], ['wings','back','雲朵羽翼',100,3], ['dragon','back','星霜龍翼',180,7],
  ['star','hand','流星魔杖',40,1], ['moon','hand','月牙權杖',80,2], ['crystal','hand','極光冰杖',140,5],
] as const;
type OldId = typeof legacy[number][0];
export const items = [
  {id:'forest',name:'翠林旅團',cost:50,level:1,color:'#99f6c9',
    legacy:['sprout','ranger','star','ears'],
    details:['翠刃長劍與金葉圓盾','翡翠手裏劍與雙尾風巾','花藤木杖與花冠尖帽','碧玉彎刃與繡金獵裝']},
  {id:'dawn',name:'赤獅王庭',cost:100,level:3,color:'#ffc18d',
    legacy:['cape','armor','crown','moon'],
    details:['獅徽肩扣、絨披風與重劍','赤紅飄帶與金紋短刀','日輪權杖與緋紅星袍','紅寶石雙刃與暗紅長衣']},
  {id:'glacier',name:'霜翼龍騎',cost:180,level:7,color:'#a4e6ff',
    legacy:['dragon','wings','crystal','mage'],
    details:['冰晶巨劍與銀甲龍翼','冰鋒忍刀與霜藍翼甲','雪晶龍杖與冰絲法袍','霜晶雙刃與紫晶翼甲']},
] as const;
export type Item=typeof items[number];
export type GearId=Item['id'];
export type Outfit=Partial<Record<'hair'|'head'|'suit'|'back'|'hand',OldId>> & {look?:GearId|'base'};
export type Purchase={id:GearId|OldId;cost:number;date:number;hero:Hero};
export function collection(id:string){
  return items.find(i=>i.id===id || i.legacy.some(old=>old===id));
}
export const owns=(s:StudyState,item:Item)=>!!s.gearLog?.some(p=>collection(p.id)?.id===item.id);
export function receiptName(p:Purchase){
  const old=legacy.find(l=>l[0]===p.id);
  if (!old) return collection(p.id)?.name ?? '造型套裝';
  const weapon=['star','moon','crystal'].indexOf(p.id);
  const label=weapon<0?old[2]:heroes[p.hero]?.weapons[weapon]??old[2];
  return label+' → '+collection(p.id)?.name;
}
export function getOutfit(s:StudyState,hero:Hero):Outfit{
  const stored=s.outfits?.[hero]??{};
  if(stored.look==='base')return {look:'base'};
  // Resolve old mixed outfits without mutating or discarding the original slots.
  for(const id of [stored.look,stored.back,stored.suit,stored.hand,stored.head]){
    const set=id && collection(id);
    if (set && owns(s,set))return {look:set.id};
  }
  return {look:'base'};
}
export function changeGear(s:StudyState,id:GearId,action:'buy'|'wear'|'remove',date:number):StudyState {
  const item=items.find(i=>i.id===id);
  if (!item) return s;
  const hero=activeHero(s);
  const wearing=getOutfit(s,hero).look===id;
  const outfit:Outfit={...s.outfits?.[hero],look:action==='remove'?'base':id};
  const outfits={...s.outfits,[hero]:outfit};
  if(action==='remove')return wearing?{...s,outfits}:s;
  if(action==='wear')return owns(s,item)&&!wearing?{...s,outfits}:s;
  if(owns(s,item)||balance(s)<item.cost||getLevelInfo(s.xp).level<item.level)return s;
  return {...s,outfits,gearLog:[...(s.gearLog??[]),{id,cost:item.cost,date,hero}]};
}
