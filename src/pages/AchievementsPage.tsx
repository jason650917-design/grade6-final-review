import { MissionBoard } from '../components/MissionBoard';
import { FamilyPanel } from '../components/FamilyPanel';
import { HeroArt } from '../components/HeroArt';
import { activeHero, getOutfit, heroes, items, owns } from '../utils/gear';
import { PrizeWheel } from '../components/PrizeWheel';
import { RewardShop } from '../components/RewardShop';
import React from 'react';
import { Award, CheckCircle2, Flame, Lock, Star, Trophy } from 'lucide-react';
import { BADGES } from '../data';
import { useStudy } from '../context/StudyContext';
import { getLevelInfo, levelAt } from '../utils/gamification';
import { BadgeIcon } from '../components/SubjectIcon';

export const AchievementsPage: React.FC<{onShop:()=>void;onView:()=>void}> = ({onShop,onView}) => {
  const { state,wheel } = useStudy();
  const levelInfo = getLevelInfo(state.xp);
  const unlockedSet = new Set(state.unlockedBadges);
  const accuracy =
    state.totalAnswered > 0
      ? Math.round((state.totalCorrect / state.totalAnswered) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-slate-900">成就徽章與成長戰績</h2>
        <p className="text-sm text-slate-500 mt-0.5">
          每一次練習、連勝與訂正錯題都在累積實力！目前解鎖{' '}
          <strong className="font-mono-num text-slate-900">
            {state.unlockedBadges.length} / {BADGES.length}
          </strong>{' '}
          枚徽章
        </p>
      </div>

      <section className="flex gap-3 items-center flex-wrap p-4 text-white rounded-3xl bg-gradient-to-r from-indigo-950 to-indigo-700">
        <div className="w-24 h-28 rounded-xl bg-gradient-to-b from-indigo-950/85 to-slate-900/95 border border-white/15 p-1 shrink-0"><HeroArt hero={activeHero(state)} outfit={getOutfit(state,activeHero(state))}/></div>
        <div className="grow"><h3 className="font-black text-amber-200 text-xl">星光裝備店</h3>
          <p className="text-sm mt-1">{heroes[activeHero(state)].name} · 已收藏 {items.filter(i=>owns(state,i)).length} / {items.length} 套</p>
        </div>
        <button onClick={onShop} className="px-4 py-3 bg-amber-300 rounded-xl text-indigo-950 font-black">試穿與購買</button>
        <button onClick={onView} className="px-4 py-3 bg-white/10 rounded-xl font-bold">欣賞角色</button>
      </section>
      <FamilyPanel />
      <PrizeWheel key={JSON.stringify(wheel.items??state.prizeList)} />
      <RewardShop />
      <MissionBoard/>
      {/* Level & Lifetime Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white rounded-3xl border border-[#E7E2D8] p-6 space-y-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-white shadow-md shadow-amber-500/20">
                <Trophy className="w-7 h-7" />
              </div>
              <div>
                <p className="text-xs font-bold text-amber-700">目前頭銜</p>
                <h3 className="text-xl font-extrabold text-slate-900">
                  Lv.{levelInfo.level} {levelInfo.title}
                </h3>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500">總經驗值</p>
              <p className="text-2xl font-black font-mono-num text-slate-900">
                {state.xp} XP
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs font-bold text-slate-600">
              <span>距離 Lv.{levelInfo.level + 1}</span>
              <span className="font-mono-num">
                還差 {(levelInfo.nextLevelXp - state.xp).toLocaleString('zh-TW')} XP
              </span>
            </div>
            <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-400 to-orange-500 rounded-full transition-all duration-500"
                style={{ width: `${levelInfo.progressPct}%` }}
              />
            </div>
          </div>

          <p className="text-sm text-slate-600">
            等級無上限，每升一級送一次抽獎。從 Lv.6 升到 Lv.7 需要 1,000 XP，之後每級多 200 XP。
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-2">
            {Array.from({length:6}, (_,i)=>levelAt(Math.max(1,levelInfo.level-2)+i)).map((lv) => {
              const reached = state.xp >= lv.minXp;
              return (
                <div
                  key={lv.level}
                  className={`p-2.5 rounded-xl border text-center ${
                    lv.level === levelInfo.level
                      ? 'bg-indigo-700 text-white border-indigo-800'
                      : reached
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-slate-50 border-slate-200 text-slate-400'
                  }`}
                >
                  <p className="text-[11px] font-mono-num font-bold">Lv.{lv.level}</p>
                  <p className="text-xs font-bold mt-0.5">{lv.title}</p>
                  <p className="text-[10px] font-mono-num mt-0.5">{lv.minXp.toLocaleString('zh-TW')} XP</p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-[#E7E2D8] p-6 grid grid-cols-2 gap-4 shadow-xs">
          <div className="p-3.5 rounded-2xl bg-[#FAF8F4] border border-[#E7E2D8]">
            <p className="text-xs text-slate-500 font-semibold">累計作答</p>
            <p className="text-2xl font-black font-mono-num text-slate-900 mt-1">
              {state.totalAnswered} 題
            </p>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#FAF8F4] border border-[#E7E2D8]">
            <p className="text-xs text-slate-500 font-semibold">總正確率</p>
            <p className="text-2xl font-black font-mono-num text-emerald-600 mt-1">
              {accuracy}%
            </p>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#FAF8F4] border border-[#E7E2D8]">
            <p className="text-xs text-slate-500 font-semibold flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-orange-500" />
              最高連對
            </p>
            <p className="text-2xl font-black font-mono-num text-orange-600 mt-1">
              {state.bestCombo} 題
            </p>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#FAF8F4] border border-[#E7E2D8]">
            <p className="text-xs text-slate-500 font-semibold flex items-center gap-1">
              <Star className="w-3.5 h-3.5 text-amber-500" />
              累積獲得星星
            </p>
            <p className="text-2xl font-black font-mono-num text-amber-600 mt-1">
              {state.stars} 顆
            </p>
          </div>
        </div>
      </div>

      {/* Badges Wall */}
      <section className="space-y-3">
        <h3 className="font-extrabold text-slate-900 text-lg flex items-center gap-2">
          <Award className="w-5 h-5 text-indigo-600" />
          成就徽章收藏牆
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {BADGES.map((badge) => {
            const unlocked = unlockedSet.has(badge.id);
            return (
              <div
                key={badge.id}
                className={`rounded-2xl border p-5 flex items-start gap-4 transition-all ${
                  unlocked
                    ? 'bg-white border-amber-200 shadow-sm'
                    : 'bg-slate-50/80 border-slate-200 opacity-75'
                }`}
              >
                <div
                  className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-xs"
                  style={
                    unlocked
                      ? { backgroundColor: badge.color, color: '#FFFFFF' }
                      : { backgroundColor: '#E2E8F0', color: '#94A3B8' }
                  }
                >
                  {unlocked ? (
                    <BadgeIcon name={badge.icon} className="w-6 h-6" />
                  ) : (
                    <Lock className="w-5 h-5" />
                  )}
                </div>

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-extrabold text-slate-900 text-sm">{badge.name}</h4>
                    {unlocked && (
                      <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                        <CheckCircle2 className="w-3 h-3" />
                        已解鎖
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{badge.description}</p>
                  <p className="text-[11px] font-semibold text-slate-400 pt-1">
                    條件：{badge.conditionLabel}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
