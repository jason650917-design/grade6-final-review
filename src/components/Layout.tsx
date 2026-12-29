import { Timer } from './RewardShop';
import { balance, avatar } from '../utils/rewards';
import React from 'react';
import {
  AlertCircle,
  Award,
  Shield,
  ClipboardList, CalendarDays,
  FileText,
  Flame,
  GraduationCap,
  LayoutDashboard,
  Layers,
  Settings2,
  Star,
} from 'lucide-react';
import { EXAM_PAPERS } from '../data';
import { useStudy } from '../context/StudyContext';
import { getLevelInfo } from '../utils/gamification';

export type NavTab =
  | 'dashboard'
  | 'plan'
  | 'prep'
  | 'papers'
  | 'quiz'
  | 'mistakes'
  | 'flashcards'
  | 'achievements'
  | 'gallery'
  | 'gear'
  | 'manage';

interface LayoutProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ activeTab, onSelectTab, children }) => {
  const {
    state,
    activeProfileId,
    profiles,
    switchProfile,
    activeMistakeCount,
    hasUnpublishedChanges,
  } = useStudy();
  const levelInfo = getLevelInfo(state.xp);

  const navItems: {
    id: NavTab;
    label: string;
    shortLabel: string;
    icon: React.ReactNode;
    badge?: number;
    dot?: boolean;
  }[] = [
    {
      id: 'dashboard',
      label: '學習總覽',
      shortLabel: '總覽',
      icon: <LayoutDashboard className="w-5 h-5" />,
    },
    {
      id: 'plan',
      label: '學習計畫',
      shortLabel: '計畫',
      icon: <CalendarDays className="w-5 h-5" />,
    },
    {
      id: 'prep', label: '升私中衝刺', shortLabel: '私中', icon: <FileText className="w-5 h-5" />,
    },
    {
      id: 'papers',
      label: `${EXAM_PAPERS.length}份考卷全刷`,
      shortLabel: '考卷',
      icon: <ClipboardList className="w-5 h-5" />,
    },
    {
      id: 'quiz',
      label: '自由測驗／模擬考',
      shortLabel: '測驗',
      icon: <FileText className="w-5 h-5" />,
    },
    {
      id: 'mistakes',
      label: '錯題本特訓',
      shortLabel: '錯題',
      icon: <AlertCircle className="w-5 h-5" />,
      badge: activeMistakeCount > 0 ? activeMistakeCount : undefined,
    },
    {
      id: 'flashcards',
      label: '重點與閃卡',
      shortLabel: '閃卡',
      icon: <Layers className="w-5 h-5" />,
    },
    {
      id: 'achievements',
      label: '成就與星星商店',
      shortLabel: '兌換',
      icon: <Award className="w-5 h-5" />,
    },
    {
      id:'gallery',
      label:'角色展示廳',
      shortLabel:'角色',
      icon:<Shield className="w-5 h-5" />,
    },
    {
      id: 'manage',
      label: '老師題庫管理',
      shortLabel: '管理',
      icon: <Settings2 className="w-5 h-5" />,
      dot: hasUnpublishedChanges,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#FAF8F4] text-slate-800">
      {/* Desktop Left Sidebar */}
      <aside className="no-print hidden md:flex md:w-64 lg:w-72 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-[#E7E2D8] z-30">
        <div className="p-5 border-b border-[#E7E2D8] flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-blue-600/20">
            <GraduationCap className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-extrabold text-slate-900 text-base leading-tight tracking-tight">
              小六期末衝刺基地
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">108課綱 六上五大科</p>
          </div>
        </div>

        {/* Profile Switcher: 安博 / 安筑 */}
        <div className="mx-4 mt-4 p-1 rounded-xl bg-[#FAF8F4] border border-[#E7E2D8] grid grid-cols-2 gap-1">
          {profiles.map((p) => {
            const active = activeProfileId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => switchProfile(p.id)}
                className={`py-1.5 px-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {activeProfileId === p.id && avatar(state)}{p.name}
              </button>
            );
          })}
        </div>

        {/* Gamification Mini Card */}
        <div className="mx-4 mt-3 p-3.5 rounded-2xl bg-[#FAF8F4] border border-[#E7E2D8]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
              Lv.{levelInfo.level} {levelInfo.title}
            </span>
            <span className="text-xs font-mono-num font-bold text-slate-600">
              {state.xp} XP
            </span>
          </div>
          <div className="mt-2 h-2 bg-slate-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-400 to-orange-500 rounded-full transition-all duration-500"
              style={{ width: `${levelInfo.progressPct}%` }}
            />
          </div>
          <div className="mt-2.5 flex items-center justify-between text-xs text-slate-600">
            <span className="inline-flex items-center gap-1 font-semibold">
              <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
              <span className="font-mono-num">{balance(state)}</span> 星星
            </span>
            <span className="inline-flex items-center gap-1 font-semibold">
              <Flame className="w-3.5 h-3.5 text-orange-500 fill-orange-400" />
              連續 <span className="font-mono-num">{state.dailyStreak}</span> 天
            </span>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = activeTab === item.id || (activeTab==='gear' && item.id==='achievements');
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive?'page':undefined} onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-[#FAF8F4] hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-3">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`px-2 py-0.5 text-xs rounded-full font-mono-num font-bold ${
                      isActive
                        ? 'bg-rose-500 text-white'
                        : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
                {item.dot && (
                  <span
                    className="w-2.5 h-2.5 rounded-full bg-amber-400 shrink-0"
                    title="有尚未發佈給全班的草稿"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E7E2D8] text-[11px] text-slate-400 leading-relaxed">
          <p className="font-semibold text-slate-500">對應教材版本</p>
          <p>國語/英語：翰林・數學：南一</p>
          <p>自然/社會：康軒・本機自動存檔</p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 md:pl-64 lg:pl-72 flex flex-col min-h-screen">
        {/* Mobile Top Header */}
        <header className="no-print md:hidden sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#E7E2D8] px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-white">
              <GraduationCap className="w-4 h-4" />
            </div>
            <div>
              <p className="font-extrabold text-sm text-slate-900 leading-tight">
                小六期末衝刺基地
              </p>
              <p className="text-[11px] text-slate-500">
                Lv.{levelInfo.level} {levelInfo.title}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="inline-flex p-0.5 rounded-lg bg-[#FAF8F4] border border-[#E7E2D8]">
              {profiles.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => switchProfile(p.id)}
                  className={`px-2 py-1 rounded-md text-[11px] font-extrabold cursor-pointer ${
                    activeProfileId === p.id ? 'bg-slate-900 text-white' : 'text-slate-500'
                  }`}
                >
                  {activeProfileId === p.id && avatar(state)}{p.name}
                </button>
              ))}
            </div>
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-amber-50 border border-amber-200 text-xs font-bold text-amber-800 font-mono-num">
              <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
              {balance(state)}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 md:pb-10 max-w-6xl w-full mx-auto">
          {getLevelInfo(state.xp).level>=2 && <Timer show={activeTab==='achievements'} />}
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="no-print md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#E7E2D8] px-1 py-1.5 flex items-center justify-around shadow-[0_-4px_20px_rgba(0,0,0,0.05)]">
        {navItems.map((item) => {
          const isActive = activeTab === item.id || (activeTab==='gear' && item.id==='achievements');
          return (
            <button
              key={item.id}
              type="button"
              aria-current={isActive?'page':undefined} onClick={() => onSelectTab(item.id)}
              className={`relative flex-1 min-w-0 flex flex-col items-center justify-center px-1 py-1 rounded-xl transition-colors ${
                isActive ? 'text-blue-600 font-bold' : 'text-slate-500'
              }`}
            >
              <div className="relative">
                {item.icon}
                {item.badge !== undefined && (
                  <span className="absolute -top-1.5 -right-2.5 px-1 min-w-[16px] h-4 flex items-center justify-center rounded-full bg-rose-500 text-white text-[10px] font-bold font-mono-num">
                    {item.badge}
                  </span>
                )}
                {item.dot && (
                  <span className="absolute -top-1 -right-1.5 w-2.5 h-2.5 rounded-full bg-amber-400 border border-white" />
                )}
              </div>
              <span className="text-[10px] mt-0.5">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
