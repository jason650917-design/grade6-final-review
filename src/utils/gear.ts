import type { StudyState } from '../types/study';
import { getLevelInfo } from './gamification';
import { balance } from './rewards';

export const heroes = {
  warrior:{name:'戰士',title:'赤焰守護者',color:'#ffa75c',sky:'#a24936',trait:'重甲與大劍',weapons:['流星大劍','月牙重劍','極光巨劍']},
  ninja:{name:'忍者',title:'青嵐疾影',color:'#55edd2',sky:'#13766e',trait:'輕裝與手裏劍',weapons:['流星手裏劍','月牙手裏劍','極光手裏劍']},
  wizard:{name:'魔法師',title:'星河詠唱者',color:'#dfb3ff',sky:'#7046b5',trait:'長袍與魔杖',weapons:['流星魔杖','月牙權杖','極光冰杖']},
  rogue:{name:'刺客',title:'月夜追跡者',color:'#ffa2cd',sky:'#96366c',trait:'影裝與雙刃',weapons:['流星雙刃','月牙雙刃','極光雙刃']},
} as const;
export type Hero = keyof typeof heroes;
export const heroIds = Object.keys(heroes) as Hero[];
export const activeHero = (s:StudyState):Hero => heroIds.includes(s.hero!) ? s.hero! : 'warrior';
export const slots = { hair:'髮色', head:'頭飾', suit:'服裝', back:'背飾', hand:'手持' };
export type Slot = keyof typeof slots;
export const catalog = [
  ['chestnut','hair','栗棕',0,1], ['violet','hair','紫莓',0,1], ['frost','hair','銀雪',0,1],
  ['sprout','head','新芽髮夾',30,1], ['ears','head','星夜貓耳',60,2], ['crown','head','曙光王冠',120,5],
  ['ranger','suit','森林遊俠',50,1], ['mage','suit','銀河法袍',90,3], ['armor','suit','日耀戰甲',150,6],
  ['cape','back','紅蓮披風',50,1], ['wings','back','雲朵羽翼',100,3], ['dragon','back','星霜龍翼',180,7],
  ['star','hand','流星魔杖',40,1], ['moon','hand','月牙權杖',80,2], ['crystal','hand','極光冰杖',140,5],
] as const;
export type GearId = typeof catalog[number][0];
export type Outfit = Partial<Record<Slot,GearId>>;
export type Purchase = {id:GearId; cost:number; date:number; hero:Hero};
export const items = catalog.map(([id,slot,name,cost,level])=>({id,slot,name,cost,level}));
export type Item = typeof items[number];
export const owns = (s:StudyState,item:Item) => !item.cost || !!s.gearLog?.some(p=>p.id===item.id);
export function itemName(item:Item,hero:Hero) {
  return item.slot==='hand' ? heroes[hero].weapons[['star','moon','crystal'].indexOf(item.id)] : item.name;
}
export const getOutfit = (s:StudyState,hero:Hero) => s.outfits?.[hero] ?? {};
export const currentGear = (s:StudyState,slot:Slot) => getOutfit(s,activeHero(s))[slot];

export function changeGear(s:StudyState,id:GearId,action:'buy'|'wear'|'remove',date:number):StudyState {
  const item=items.find(i=>i.id===id);
  if (!item) return s;
  const {slot,cost,level}=item;
  const wearing=currentGear(s,slot)===id;
  const hero=activeHero(s);
  const outfit={...getOutfit(s,hero),[slot]:id};
  const outfits={...s.outfits,[hero]:outfit};
  if (action==='remove') {
    if (!wearing) return s;
    delete outfit[slot];
    return {...s,outfits};
  }
  if (action==='wear') return owns(s,item) && !wearing ? {...s,outfits} : s;
  if (owns(s,item) || balance(s)<cost || getLevelInfo(s.xp).level<level) return s;
  return {...s,outfits,gearLog:[...(s.gearLog??[]),{id,cost,date,hero}]};
}
