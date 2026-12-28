import {SiteHistory} from '../components/SiteHistory';
import {LocalTransfer} from "../components/Cloud";
import {cloud} from "../utils/cloud";
import { MissionBoard } from '../components/MissionBoard';
import { HeroArt } from '../components/HeroArt';
import { activeHero, getOutfit, heroes } from '../utils/gear';
import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  Cloud,
  Edit3,
  FileText,
  Layers,
  Play,
  RefreshCw,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import { EXAM_PAPERS, PAPER_QUESTIONS } from '../data';
import { useStudy } from '../context/StudyContext';
import { FlashcardLaunchConfig, QuizLaunchConfig } from '../types/study';
import { getDaysUntilExam } from '../utils/gamification';
import { SubjectIcon } from '../components/SubjectIcon';

interface DashboardPageProps {
  onGallery:()=>void;
  onStartQuiz: (config: QuizLaunchConfig) => void;
  onOpenFlashcards: (config: FlashcardLaunchConfig) => void;
  onOpenMistakes: () => void;
  onOpenPapers: () => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onGallery,
  onStartQuiz,
  onOpenFlashcards,
  onOpenMistakes,
  onOpenPapers,
}) => {
  const {
    state,
    masteredQuestionSet,
    subjectStats,
    weakestUnit,
    activeMistakeCount,
    subjectsWithOverrides,
    syncStatus,
    remoteContent,
    refreshRemoteContent,
    updateProfile,
  } = useStudy();

  const masteredPaperCount = PAPER_QUESTIONS.filter((q) =>
    masteredQuestionSet.has(q.id),
  ).length;
  const paperPct =
    PAPER_QUESTIONS.length > 0
      ? Math.round((masteredPaperCount / PAPER_QUESTIONS.length) * 100)
      : 0;

  const [editingProfile, setEditingProfile] = useState(false);
  const [nameInput, setNameInput] = useState(state.studentName);
  const [dateInput, setDateInput] = useState(state.examDate);
  const [goalInput, setGoalInput] = useState(String(state.dailyGoalQuestions));

  const daysLeft = getDaysUntilExam(state.examDate);
  const goalPct = Math.min(
    100,
    Math.round((state.todayAnswered / Math.max(1, state.dailyGoalQuestions)) * 100),
  );
  const overallAccuracy =
    state.totalAnswered > 0
      ? Math.round((state.totalCorrect / state.totalAnswered) * 100)
      : null;

  const statValues = Object.values(state.questionStats ?? {});
  const firstTryAccuracy =
    statValues.length > 0
      ? Math.round(
          (statValues.filter((s) => s.firstTryCorrect).length / statValues.length) * 100,
        )
      : null;

  const paperCountSummary = subjectsWithOverrides
    .map((s) => {
      const cnt = EXAM_PAPERS.filter((p) => p.subjectId === s.id).length;
      return cnt > 0 ? `${s.name} ${cnt} 份` : null;
    })
    .filter(Boolean)
    .join('、');

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedGoal = Math.max(5, Math.min(100, Math.round(Number(goalInput) || 15)));
    updateProfile({
      studentName: nameInput.trim() || '小六衝刺王',
      examDate: dateInput || state.examDate,
      dailyGoalQuestions: parsedGoal,
    });
    setEditingProfile(false);
  };

  return (
    <div className="space-y-6">
      {state.rewardAudit?.cutoff&&<AuditCard a={state.rewardAudit}/>}
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 text-white p-6 sm:p-8 shadow-lg">
        <div className="absolute -top-16 -right-16 w-64 h-64 rounded-full bg-blue-500/15 blur-2xl pointer-events-none" />
        <div className="absolute -bottom-16 left-1/3 w-56 h-56 rounded-full bg-amber-400/10 blur-2xl pointer-events-none" />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-semibold text-amber-300">
                <Calendar className="w-3.5 h-3.5" />
                期末考倒數 <strong className="font-mono-num text-sm">{daysLeft}</strong> 天
              </span>
              <button
                type="button"
                onClick={() => {
                  setNameInput(state.studentName);
                  setDateInput(state.examDate);
                  setGoalInput(String(state.dailyGoalQuestions));
                  setEditingProfile((v) => !v);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-xs text-slate-200 transition-colors cursor-pointer"
              >
                <Edit3 className="w-3 h-3" />
                設定名稱與考試日
              </button>
              <button
                type="button"
                onClick={() => void refreshRemoteContent(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/25 text-xs text-emerald-200 transition-colors cursor-pointer"
                title="從雲端拉取老師最新發佈的題庫與閃卡"
              >
                {syncStatus === 'syncing' ? (
                  <RefreshCw className="w-3 h-3 animate-spin" />
                ) : (
                  <Cloud className="w-3 h-3" />
                )}
                {syncStatus === 'syncing'
                  ? '同步中...'
                  : remoteContent && remoteContent.customQuestions.length > 0
                    ? `雲端班級題庫 +${remoteContent.customQuestions.length} 題`
                    : '同步老師題庫'}
              </button>
            </div>

            {!cloud&&/Line\//i.test(navigator.userAgent) && <p className="rounded-xl bg-amber-100 p-3 text-sm font-bold text-amber-950">
              你正從 LINE 開啟。如果平常使用桌面捷徑，請回到桌面捷徑查看進度。這裡顯示 0 不代表原紀錄消失。
            </p>}
            {!cloud&&<LocalTransfer/>}
            <button data-cloud-home onClick={onGallery} className="flex gap-3 items-center rounded-2xl bg-white/10 hover:bg-white/20 p-1.5 pr-5 text-left transition-colors cursor-pointer">
              <span className="block w-24 h-24 rounded-xl bg-gradient-to-b from-indigo-950/85 to-slate-900/95 border border-white/15 p-1 shrink-0"><HeroArt hero={activeHero(state)} outfit={getOutfit(state,activeHero(state))}/></span>
              <span className="font-bold text-amber-200">{heroes[activeHero(state)].title} · {heroes[activeHero(state)].name}<span className="block text-white text-sm">欣賞角色與換裝 →</span></span>
            </button>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-snug">
              嗨，{state.studentName}！今天一起把六上期末考重點拿下
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              {cloud?"已啟用私人同步。換裝置前請確認畫面上方顯示已同步。":"此頁只同步老師題庫。學習紀錄存在目前的瀏覽器。"}
            </p>

            <div className="pt-1 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onStartQuiz({ mode: 'mock', subjectId: 'all' })}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-900 font-bold text-sm shadow-md shadow-amber-500/20 transition-all cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                五科綜合模擬考
              </button>
              <button
                type="button"
                onClick={() => onStartQuiz({ mode: 'practice', subjectId: 'math' })}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white font-semibold text-sm transition-all cursor-pointer"
              >
                快速刷題練習
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Daily Goal Ring */}
          <div className="shrink-0 flex items-center gap-5 bg-white/10 border border-white/15 rounded-2xl p-4 sm:p-5 backdrop-blur-sm self-start lg:self-center">
            <div className="relative w-20 h-20 shrink-0">
              <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
                <circle
                  cx="40"
                  cy="40"
                  r="32"
                  fill="none"
                  stroke="rgba(255,255,255,0.15)"
                  strokeWidth="8"
                />
                <circle
                  cx="40"
                  cy="40"
                  r="32"
                  fill="none"
                  stroke="#34D399"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 32}
                  strokeDashoffset={2 * Math.PI * 32 * (1 - goalPct / 100)}
                  className="transition-all duration-700"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono-num font-extrabold text-lg leading-none">
                  {goalPct}%
                </span>
              </div>
            </div>
            <div className="space-y-1 text-sm">
              <p className="font-bold text-white flex items-center gap-1.5">
                <Target className="w-4 h-4 text-emerald-400" />
                練習次數目標
              </p>
              <p className="text-slate-200 font-mono-num">
                已作答 <strong>{state.todayAnswered}</strong> / {state.dailyGoalQuestions} 次（含重做）
              </p>
              <p className="text-xs text-slate-300">
                累計正確率：{overallAccuracy !== null ? `${overallAccuracy}%` : '尚無紀錄'}
                {firstTryAccuracy !== null ? `・首刷一次對 ${firstTryAccuracy}%` : ''}
              </p>
            </div>
          </div>
        </div>

        {/* Inline Profile Editor */}
        {editingProfile && (
          <form
            onSubmit={handleSaveProfile}
            className="mt-6 pt-5 border-t border-white/15 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end animate-pop-in"
          >
            <div>
              <label className="block text-xs text-slate-300 mb-1">學生暱稱</label>
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                maxLength={20}
                className="w-full px-3 py-2 rounded-xl bg-white text-slate-900 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">期末考日期</label>
              <input
                type="date"
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white text-slate-900 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">每日目標題數</label>
              <input
                type="number"
                min={5}
                max={100}
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white text-slate-900 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-bold text-sm cursor-pointer"
              >
                儲存設定
              </button>
              <button
                type="button"
                onClick={() => setEditingProfile(false)}
                className="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-sm cursor-pointer"
              >
                取消
              </button>
            </div>
          </form>
        )}
      </section>

      <SiteHistory/>
      <MissionBoard start={mode=>mode==='mistake'?onOpenMistakes():onStartQuiz({mode,subjectId:'all',autoStart:true,mission:true})}/>
      {/* 24-Paper Full Practice Highlight Card */}
      <section className="bg-white rounded-3xl border-2 border-blue-200 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-xs font-extrabold">
              <ClipboardList className="w-3.5 h-3.5" />
              全卷收錄・一題不漏
            </span>
            <span className="text-xs font-mono-num font-bold text-slate-500">
              {EXAM_PAPERS.length} 份考卷・共 {PAPER_QUESTIONS.length} 題
            </span>
          </div>
          <h3 className="text-lg font-extrabold text-slate-900">
            安博安筑雲端期末考卷全刷專區
          </h3>
          <p className="text-xs text-slate-600">
            依原考卷順序逐題作答，包含{paperCountSummary}。{state.studentName} 目前已完成{' '}
            <strong className="font-mono-num text-blue-700">
              {masteredPaperCount} / {PAPER_QUESTIONS.length} 題 ({paperPct}%)
            </strong>
            。
          </p>
          <div className="h-2 bg-slate-100 rounded-full overflow-hidden max-w-md pt-0">
            <div
              className="h-full bg-blue-600 rounded-full transition-all duration-500"
              style={{ width: `${paperPct}%` }}
            />
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenPapers}
          className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-sm shadow-md shadow-blue-600/20 cursor-pointer transition-all"
        >
          進入考卷全刷
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>

      {/* Weakness & Mistake Action Callout */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-[#E7E2D8] p-5 flex items-center justify-between gap-4 shadow-xs">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700">
              <AlertTriangle className="w-3.5 h-3.5" />
              錯題本狀態
            </div>
            <h3 className="font-bold text-slate-900 text-base">
              {activeMistakeCount > 0
                ? `目前有 ${activeMistakeCount} 題待訂正錯題`
                : '太棒了！目前沒有待訂正的錯題'}
            </h3>
            <p className="text-xs text-slate-500">
              {activeMistakeCount > 0
                ? '答錯的題目會自動收錄，考前重練效率最高！'
                : '做測驗或模擬考時，系統會自動幫你記錄需加強的題目。'}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenMistakes}
            className="shrink-0 px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-sm transition-colors cursor-pointer"
          >
            前往錯題本
          </button>
        </div>

        <div className="bg-white rounded-2xl border border-[#E7E2D8] p-5 flex items-center justify-between gap-4 shadow-xs">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
              <Sparkles className="w-3.5 h-3.5" />
              考前弱點建議
            </div>
            {weakestUnit ? (
              <>
                <h3 className="font-bold text-slate-900 text-base line-clamp-1">
                  優先補強：{weakestUnit.unit.title}
                </h3>
                <p className="text-xs text-slate-500">
                  {weakestUnit.subject.name}（{weakestUnit.subject.publisher}）
                  {weakestUnit.activeMistakes > 0
                    ? `・累積 ${weakestUnit.activeMistakes} 題待訂正`
                    : ''}
                  {weakestUnit.accuracyPct !== null
                    ? `・正確率 ${weakestUnit.accuracyPct}%`
                    : ''}
                </p>
              </>
            ) : (
              <>
                <h3 className="font-bold text-slate-900 text-base">
                  先從重點閃卡或小測驗暖身吧！
                </h3>
                <p className="text-xs text-slate-500">
                  完成幾題測驗後，這裡會自動分析你最需要加強的單元。
                </p>
              </>
            )}
          </div>
          {weakestUnit ? (
            <button
              type="button"
              onClick={() =>
                onStartQuiz({
                  mode: 'practice',
                  subjectId: weakestUnit.subject.id,
                  unitIds: [weakestUnit.unit.id],
                })
              }
              className="shrink-0 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm transition-colors cursor-pointer"
            >
              特訓這單元
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onOpenFlashcards({ subjectId: 'all' })}
              className="shrink-0 px-4 py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-sm transition-colors cursor-pointer"
            >
              瀏覽重點閃卡
            </button>
          )}
        </div>
      </div>

      {/* Five Subjects Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-extrabold text-slate-900">五大必考科目總覽</h3>
            <p className="text-xs text-slate-500">已依照 108 課綱六上期末考進度與指定出版社編排</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {subjectStats.map((stat) => {
            const { subject } = stat;
            return (
              <div
                key={subject.id}
                className="bg-white rounded-2xl border border-[#E7E2D8] overflow-hidden shadow-xs hover:shadow-md transition-shadow flex flex-col"
              >
                <div className="h-1.5" style={{ backgroundColor: subject.color }} />
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                          style={{ backgroundColor: subject.bgSoft }}
                        >
                          <SubjectIcon
                            iconName={subject.iconName}
                            className="w-6 h-6"
                            color={subject.color}
                          />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="font-extrabold text-slate-900 text-lg">
                              {subject.name}
                            </h4>
                            <span
                              className="text-[11px] font-bold px-2 py-0.5 rounded-md border"
                              style={{
                                backgroundColor: subject.bgSoft,
                                borderColor: subject.borderSoft,
                                color: subject.textAccent,
                              }}
                            >
                              {subject.publisher}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {subject.examRangeLabel}
                          </p>
                        </div>
                      </div>

                      {stat.activeMistakes > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-xs font-bold font-mono-num">
                          {stat.activeMistakes} 錯題
                        </span>
                      )}
                    </div>

                    {/* Mastery Progress */}
                    <div className="mt-4 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-500 font-medium">期末熟練度</span>
                        <span className="font-mono-num font-bold text-slate-700">
                          {stat.masteryPct}%
                        </span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${stat.masteryPct}%`,
                            backgroundColor: subject.color,
                          }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                        <span>題庫 {stat.totalQuestions} 題</span>
                        <span>
                          閃卡熟記 {stat.masteredFlashcards}/{stat.totalFlashcards}
                        </span>
                        <span>
                          均分 {stat.averageScore !== null ? `${stat.averageScore} 分` : '未測驗'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Quick Actions */}
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() =>
                        onStartQuiz({ mode: 'practice', subjectId: subject.id })
                      }
                      className="inline-flex items-center justify-center gap-1 py-2 px-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      練習
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onStartQuiz({ mode: 'mock', subjectId: subject.id })
                      }
                      className="inline-flex items-center justify-center gap-1 py-2 px-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors cursor-pointer"
                    >
                      <Clock className="w-3.5 h-3.5" />
                      模擬考
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenFlashcards({ subjectId: subject.id })}
                      className="inline-flex items-center justify-center gap-1 py-2 px-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      閃卡
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recent Quiz History */}
      <section className="bg-white rounded-2xl border border-[#E7E2D8] p-5 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-blue-600" />
            <h3 className="font-extrabold text-slate-900 text-base">最近測驗紀錄</h3>
          </div>
          <span className="text-xs text-slate-400">保留最近 60 筆紀錄</span>
        </div>

        {state.quizHistory.length === 0 ? (
          <div className="text-center py-8 text-sm text-slate-500">
            還沒有測驗紀錄，點擊上方任一科目的「練習」或「模擬考」開始你的第一場衝刺吧！
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {state.quizHistory.slice(0, 6).map((attempt) => {
              const subjectMeta =
                attempt.subjectId === 'all'
                  ? null
                  : subjectsWithOverrides.find((s) => s.id === attempt.subjectId);
              const modeLabel =
                attempt.mode === 'mock'
                  ? '計時模擬考'
                  : attempt.mode === 'mistake'
                    ? '錯題特訓'
                    : '單元練習';
              return (
                <div
                  key={attempt.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="px-2.5 py-1 rounded-lg text-xs font-bold"
                      style={{
                        backgroundColor: subjectMeta?.bgSoft ?? '#F1F5F9',
                        color: subjectMeta?.textAccent ?? '#334155',
                      }}
                    >
                      {subjectMeta ? `${subjectMeta.name} (${subjectMeta.publisher})` : '五科綜合'}
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="font-semibold text-slate-800">
                          {attempt.paperTitle ? `${modeLabel}｜${attempt.paperTitle}` : modeLabel}
                        </p>
                        {typeof attempt.wrongCount === 'number' && (
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                              attempt.wrongCount === 0
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {attempt.wrongCount === 0 ? '🏆 一次全對' : `錯 ${attempt.wrongCount} 題`}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400">
                        {new Date(attempt.completedAt).toLocaleString('zh-TW', {
                          month: 'numeric',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                        ・共 {attempt.totalQuestions} 題（對 {attempt.correctCount} 題）
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-xs font-mono-num text-amber-600 font-bold">
                      +{attempt.earnedXp} XP
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-mono-num font-extrabold ${
                        attempt.score >= 90
                          ? 'bg-emerald-50 text-emerald-700'
                          : attempt.score >= 70
                            ? 'bg-blue-50 text-blue-700'
                            : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {attempt.score >= 90 && <CheckCircle2 className="w-3.5 h-3.5" />}
                      {attempt.score} 分
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

function AuditCard({a}:{a:import('../utils/reconcile').Audit}){
 const signed=(n:number)=>n>0?'+'+n:String(n);
 return <details className="rounded-2xl border border-indigo-200 bg-white p-4 text-sm text-slate-700">
  <summary className="font-bold cursor-pointer text-indigo-900">獎勵回溯明細 · {signed(a.afterStars-a.beforeStars)} 星 · {signed(a.afterXP-a.beforeXP)} XP · 移出 {a.repaired} 題已訂正</summary>
  <div className="space-y-2 pt-3">
   <p>台灣時間 12/28 18:00 後 · 核對 {a.checked} 場。累計星星 {a.beforeStars} → {a.afterStars}，XP {a.beforeXP} → {a.afterXP}。重算升級扣回 {a.levelDebit} 星。</p>
   <p>確認至少 {a.totalRepeat} 次重複答對，單題測驗 {a.singles} 場，至少重複 {a.singleRepeats} 次。跨場另扣 {a.extraXP} XP、{a.extraStars} 星。{a.valid?'逐題累計吻合。':'逐題累計不足，未推算重複題。'}未套用現行公式的舊場次 {a.missing} 場。</p>
   {!!(a.restoreXP||a.restoreStars)&&<p>已先沖回前版調整 {signed(a.restoreStars)} 星、{signed(a.restoreXP)} XP。</p>}
   <p>舊版只保留最近 60 場，無法確定的獎勵保留。原始成績、兌換與贈星不變。歷史場次顯示原發放金額。</p>
   <div className="max-h-48 overflow-auto">{a.rows.map(r=><p key={r.id}>{new Date(Number(r.id.replace('quiz-',''))).toLocaleString('zh-TW')} · 重複 {r.repeat} 題 · 扣回 {r.stars} 星、{r.xp} XP</p>)}</div>
  </div>
 </details>;
}
