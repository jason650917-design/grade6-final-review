import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flag,
  Flame,
  HelpCircle,
  Lightbulb,
  Play,
  RotateCcw,
  Star,
  Trophy,
  XCircle,
} from 'lucide-react';
import { useStudy } from '../context/StudyContext';
import {
  Question,
  QuestionType,
  QuizAttempt,
  QuizLaunchConfig,
  SubjectId,
} from '../types/study';
import {
  SELF_FAIL_TOKEN,
  SELF_PASS_TOKEN,
  calculateQuizRewards,
  checkAnswer,
  encodeMultiSelection,
  parseMultiSelection,
  selectQuestions,
} from '../utils/quizEngine';

interface QuizPageProps {
  launchConfig: QuizLaunchConfig | null;
  onClearLaunchConfig: () => void;
  onBackDashboard: () => void;
}

type QuizPhase = 'setup' | 'active' | 'summary';

const TYPE_LABELS: Record<QuestionType, string> = {
  single: '單選題',
  boolean: '是非題',
  multi: '複選題',
  fill: '填空題',
  selfcheck: '手寫自評',
};

function formatUserAnswer(q: Question, raw: string): string {
  if (!raw || !raw.trim()) return '（未作答）';
  if (q.type === 'selfcheck') {
    if (raw === SELF_PASS_TOKEN) return '自我檢核：已學會 ✓';
    if (raw === SELF_FAIL_TOKEN) return '自我檢核：待加強 ✗';
  }
  if (q.type === 'multi') {
    const items = parseMultiSelection(raw);
    return items.length > 0 ? items.join('、') : '（未作答）';
  }
  return raw;
}

export const QuizPage: React.FC<QuizPageProps> = ({
  launchConfig,
  onClearLaunchConfig,
  onBackDashboard,
}) => {
  const {
    state,
    subjectsWithOverrides,
    allUnits,
    activeQuestions,
    recordAnswer,
    completeQuizSession,
    toggleMistakeMastered,
  } = useStudy();

  // Setup state
  const [mode, setMode] = useState<'practice' | 'mock' | 'mistake'>('practice');
  const [subjectId, setSubjectId] = useState<SubjectId | 'all'>('math');
  const [selectedUnitIds, setSelectedUnitIds] = useState<string[]>([]);
  const [selectedTypes, setSelectedTypes] = useState<QuestionType[]>([
    'single',
    'boolean',
    'multi',
    'fill',
    'selfcheck',
  ]);
  const [questionCount, setQuestionCount] = useState<number>(10);
  const [mockMinutes, setMockMinutes] = useState<number>(15);
  const [prioritizeWeak, setPrioritizeWeak] = useState<boolean>(true);

  // Active session state
  const [phase, setPhase] = useState<QuizPhase>('setup');
  const [sessionTitle, setSessionTitle] = useState<string | null>(null);
  const [sessionQuestions, setSessionQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [selfDrafts, setSelfDrafts] = useState<Record<string, string>>({});
  const [revealedSelfIds, setRevealedSelfIds] = useState<Set<string>>(new Set());
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({});
  const [flaggedIds, setFlaggedIds] = useState<Set<string>>(new Set());
  const [showHint, setShowHint] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [currentCombo, setCurrentCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [lastResult, setLastResult] = useState<QuizAttempt | null>(null);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'wrong'>('all');

  const fillInputRef = useRef<HTMLInputElement | null>(null);

  const availableUnits = useMemo(() => {
    if (subjectId === 'all') return allUnits;
    return allUnits.filter((u) => u.subjectId === subjectId);
  }, [allUnits, subjectId]);

  // Apply external launchConfig
  useEffect(() => {
    if (!launchConfig) return;
    setMode(launchConfig.mode);
    setSubjectId(launchConfig.subjectId);
    if (launchConfig.unitIds && launchConfig.unitIds.length > 0) {
      setSelectedUnitIds(launchConfig.unitIds);
    } else if (launchConfig.subjectId === 'all') {
      setSelectedUnitIds([]);
    } else {
      setSelectedUnitIds(
        allUnits.filter((u) => u.subjectId === launchConfig.subjectId).map((u) => u.id),
      );
    }

    if (launchConfig.customQuestionIds && launchConfig.customQuestionIds.length > 0) {
      const qMap = new Map(activeQuestions.map((q) => [q.id, q]));
      const picked = launchConfig.preserveOrder
        ? launchConfig.customQuestionIds
            .map((id) => qMap.get(id))
            .filter((q): q is Question => Boolean(q))
        : activeQuestions.filter((q) => launchConfig.customQuestionIds!.includes(q.id));
      if (picked.length > 0) {
        startQuizWithQuestions(picked, launchConfig.mode, launchConfig.paperTitle ?? null);
      }
    } else if (launchConfig.autoStart) {
      const picked = selectQuestions(activeQuestions, {
        subjectId: launchConfig.subjectId,
        unitIds: launchConfig.unitIds,
        count: 10,
        mistakes: state.mistakes,
        prioritizeWeak: true,
        preserveOrder: launchConfig.preserveOrder,
      });
      if (picked.length > 0) {
        startQuizWithQuestions(picked, launchConfig.mode, launchConfig.paperTitle ?? null);
      }
    }

    onClearLaunchConfig();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [launchConfig]);

  // Keep selectedUnitIds synced when user changes subject in setup
  const handleSelectSubject = (nextSubject: SubjectId | 'all') => {
    setSubjectId(nextSubject);
    if (nextSubject === 'all') {
      setSelectedUnitIds([]);
    } else {
      setSelectedUnitIds(
        allUnits.filter((u) => u.subjectId === nextSubject).map((u) => u.id),
      );
    }
  };

  const matchingPoolCount = useMemo(() => {
    return selectQuestions(activeQuestions, {
      subjectId,
      unitIds: subjectId === 'all' ? undefined : selectedUnitIds,
      types: selectedTypes,
      count: 0,
    }).length;
  }, [activeQuestions, subjectId, selectedUnitIds, selectedTypes]);

  const startQuizWithQuestions = (
    questions: Question[],
    targetMode: 'practice' | 'mock' | 'mistake',
    title: string | null = null,
  ) => {
    setSessionTitle(title);
    setSessionQuestions(questions);
    setMode(targetMode);
    setCurrentIndex(0);
    setAnswers({});
    setSelfDrafts({});
    setRevealedSelfIds(new Set());
    setCheckedMap({});
    setFlaggedIds(new Set());
    setShowHint(false);
    setCurrentCombo(0);
    setMaxCombo(0);
    setElapsedSeconds(0);
    setSecondsLeft(targetMode === 'mock' ? mockMinutes * 60 : 0);
    setLastResult(null);
    setReviewFilter('all');
    setPhase('active');
  };

  const handleStartFromSetup = () => {
    const picked = selectQuestions(activeQuestions, {
      subjectId,
      unitIds: subjectId === 'all' ? undefined : selectedUnitIds,
      types: selectedTypes,
      count: questionCount,
      mistakes: state.mistakes,
      prioritizeWeak,
    });
    if (picked.length === 0) return;
    startQuizWithQuestions(picked, mode);
  };

  const finishQuiz = () => {
    let correctCount = 0;
    let runningCombo = 0;
    let bestSessionCombo = maxCombo;
    const unitBreakdown: Record<string, { correct: number; total: number }> = {};

    sessionQuestions.forEach((q) => {
      const userAns = answers[q.id] ?? '';
      const isRight = checkAnswer(q, userAns);

      if (!unitBreakdown[q.unitId]) {
        unitBreakdown[q.unitId] = { correct: 0, total: 0 };
      }
      unitBreakdown[q.unitId].total += 1;

      if (isRight) {
        correctCount += 1;
        unitBreakdown[q.unitId].correct += 1;
        runningCombo += 1;
        if (runningCombo > bestSessionCombo) bestSessionCombo = runningCombo;
      } else {
        runningCombo = 0;
      }

      // In mock mode, record all answers upon submission
      if (mode === 'mock') {
        recordAnswer(q.id, userAns, isRight);
      } else if (!checkedMap[q.id]) {
        // In practice/mistake mode, record any unsubmitted answer on early finish
        recordAnswer(q.id, userAns, isRight);
      }
    });

    const rewards = calculateQuizRewards({
      mode,
      totalQuestions: sessionQuestions.length,
      correctCount,
      maxCombo: bestSessionCombo,
    });

    const attempt: QuizAttempt = {
      id: `quiz-${Date.now()}`,
      mode,
      subjectId,
      unitIds: Array.from(new Set(sessionQuestions.map((q) => q.unitId))),
      totalQuestions: sessionQuestions.length,
      correctCount,
      score: rewards.score,
      durationSeconds: elapsedSeconds,
      earnedXp: rewards.earnedXp,
      earnedStars: rewards.earnedStars,
      maxCombo: bestSessionCombo,
      completedAt: Date.now(),
      unitBreakdown,
    };

    completeQuizSession(attempt);
    setLastResult(attempt);
    setPhase('summary');
  };

  // Timer tick during active quiz
  useEffect(() => {
    if (phase !== 'active') return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
      if (mode === 'mock') {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            window.clearInterval(timer);
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, mode]);

  // Auto-submit when mock timer hits 0
  useEffect(() => {
    if (phase === 'active' && mode === 'mock' && secondsLeft === 0 && elapsedSeconds > 0) {
      finishQuiz();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, phase, mode, elapsedSeconds]);

  const currentQuestion = sessionQuestions[currentIndex];
  const currentAnswer = currentQuestion ? answers[currentQuestion.id] ?? '' : '';
  const isCurrentChecked = currentQuestion ? Boolean(checkedMap[currentQuestion.id]) : false;

  const handleSelectOption = (value: string) => {
    if (!currentQuestion) return;
    if (mode !== 'mock' && isCurrentChecked) return;
    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: value }));
  };

  const handleToggleMultiOption = (opt: string) => {
    if (!currentQuestion) return;
    if (mode !== 'mock' && isCurrentChecked) return;
    const current = parseMultiSelection(currentAnswer);
    const exists = current.includes(opt);
    const next = exists ? current.filter((x) => x !== opt) : [...current, opt];
    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: encodeMultiSelection(next),
    }));
  };

  const handleSelfGrade = (passed: boolean) => {
    if (!currentQuestion || isCurrentChecked) return;
    const token = passed ? SELF_PASS_TOKEN : SELF_FAIL_TOKEN;
    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: token }));
    if (mode !== 'mock') {
      setCheckedMap((prev) => ({ ...prev, [currentQuestion.id]: true }));
      recordAnswer(currentQuestion.id, token, passed);
      if (passed) {
        setCurrentCombo((prev) => {
          const next = prev + 1;
          setMaxCombo((m) => Math.max(m, next));
          return next;
        });
        if (mode === 'mistake' && state.mistakes[currentQuestion.id]) {
          toggleMistakeMastered(currentQuestion.id, true);
        }
      } else {
        setCurrentCombo(0);
      }
    }
  };

  const handleSubmitCurrentPractice = () => {
    if (!currentQuestion || !currentAnswer.trim() || isCurrentChecked) return;
    const isRight = checkAnswer(currentQuestion, currentAnswer);
    setCheckedMap((prev) => ({ ...prev, [currentQuestion.id]: true }));
    recordAnswer(currentQuestion.id, currentAnswer, isRight);

    if (isRight) {
      setCurrentCombo((prev) => {
        const next = prev + 1;
        setMaxCombo((m) => Math.max(m, next));
        return next;
      });
      if (mode === 'mistake' && state.mistakes[currentQuestion.id]) {
        // Auto-mark mastered when solved in mistake drill!
        toggleMistakeMastered(currentQuestion.id, true);
      }
    } else {
      setCurrentCombo(0);
    }
  };

  const handleNext = () => {
    setShowHint(false);
    if (currentIndex < sessionQuestions.length - 1) {
      setCurrentIndex((i) => i + 1);
    } else {
      finishQuiz();
    }
  };

  const toggleFlag = (qId: string) => {
    setFlaggedIds((prev) => {
      const next = new Set(prev);
      if (next.has(qId)) next.delete(qId);
      else next.add(qId);
      return next;
    });
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // ==================== SETUP VIEW ====================
  if (phase === 'setup') {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-900">測驗與計時模擬考</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              自由搭配科目與單元，立即檢驗複習成果
            </p>
          </div>
          <div className="inline-flex p-1 rounded-xl bg-white border border-[#E7E2D8]">
            <button
              type="button"
              onClick={() => setMode('practice')}
              className={`px-4 py-2 rounded-lg text-sm font-bold transition-all cursor-pointer ${
                mode === 'practice'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              單元即時練習
            </button>
            <button
              type="button"
              onClick={() => setMode('mock')}
              className={`px-4 py-2 rounded-lg text-sm font-bold transition-all cursor-pointer ${
                mode === 'mock'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              計時模擬考
            </button>
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-[#E7E2D8] p-6 space-y-6 shadow-xs">
          {/* Subject Picker */}
          <div className="space-y-2.5">
            <label className="block text-sm font-bold text-slate-800">1. 選擇考試科目</label>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleSelectSubject('all')}
                className={`px-4 py-2.5 rounded-xl text-sm font-bold border transition-all cursor-pointer ${
                  subjectId === 'all'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-[#FAF8F4] text-slate-700 border-[#E7E2D8] hover:border-slate-400'
                }`}
              >
                五科綜合總複習
              </button>
              {subjectsWithOverrides.map((s) => {
                const active = subjectId === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleSelectSubject(s.id)}
                    className="px-4 py-2.5 rounded-xl text-sm font-bold border transition-all cursor-pointer flex items-center gap-2"
                    style={
                      active
                        ? {
                            backgroundColor: s.color,
                            borderColor: s.color,
                            color: '#FFFFFF',
                          }
                        : {
                            backgroundColor: s.bgSoft,
                            borderColor: s.borderSoft,
                            color: s.textAccent,
                          }
                    }
                  >
                    <span>{s.name}</span>
                    <span className="text-[11px] opacity-85">({s.publisher})</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Unit Picker */}
          {subjectId !== 'all' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-sm font-bold text-slate-800">2. 選擇複習單元</label>
                <div className="flex gap-2 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setSelectedUnitIds(availableUnits.map((u) => u.id))}
                    className="text-blue-600 hover:underline cursor-pointer"
                  >
                    全選
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={() => setSelectedUnitIds([])}
                    className="text-slate-500 hover:underline cursor-pointer"
                  >
                    取消全選
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {availableUnits.map((unit) => {
                  const checked = selectedUnitIds.includes(unit.id);
                  return (
                    <label
                      key={unit.id}
                      className={`flex items-start gap-3 p-3.5 rounded-2xl border cursor-pointer transition-all ${
                        checked
                          ? 'border-blue-500 bg-blue-50/50'
                          : 'border-[#E7E2D8] bg-[#FAF8F4]/60 hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedUnitIds((prev) => [...prev, unit.id]);
                          } else {
                            setSelectedUnitIds((prev) => prev.filter((id) => id !== unit.id));
                          }
                        }}
                        className="mt-1 w-4 h-4 accent-blue-600 rounded"
                      />
                      <div>
                        <p className="text-sm font-bold text-slate-800">{unit.title}</p>
                        {unit.subtitle && (
                          <p className="text-xs text-slate-500 mt-0.5">{unit.subtitle}</p>
                        )}
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* Question Type & Count & Timer */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2 border-t border-slate-100">
            <div className="space-y-2">
              <label className="block text-sm font-bold text-slate-800">題型篩選</label>
              <div className="flex flex-wrap gap-2">
                {(['single', 'boolean', 'multi', 'fill', 'selfcheck'] as QuestionType[]).map((t) => {
                  const active = selectedTypes.includes(t);
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setSelectedTypes((prev) =>
                          prev.includes(t)
                            ? prev.length > 1
                              ? prev.filter((x) => x !== t)
                              : prev
                            : [...prev, t],
                        );
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {TYPE_LABELS[t]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-bold text-slate-800">測驗題數</label>
              <div className="flex flex-wrap gap-1.5">
                {[5, 10, 15, 20, 0].map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => setQuestionCount(cnt)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border font-mono-num cursor-pointer ${
                      questionCount === cnt
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {cnt === 0 ? '全部' : `${cnt} 題`}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              {mode === 'mock' ? (
                <>
                  <label className="block text-sm font-bold text-slate-800">模擬考時間</label>
                  <div className="flex flex-wrap gap-1.5">
                    {[10, 15, 20, 30].map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => setMockMinutes(mins)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border font-mono-num cursor-pointer ${
                          mockMinutes === mins
                            ? 'bg-amber-500 text-white border-amber-500'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        {mins} 分鐘
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <label className="block text-sm font-bold text-slate-800">智慧出題偏好</label>
                  <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={prioritizeWeak}
                      onChange={(e) => setPrioritizeWeak(e.target.checked)}
                      className="w-4 h-4 accent-blue-600 rounded"
                    />
                    優先抽出曾答錯的弱點題目
                  </label>
                </>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-sm text-slate-600">
              符合條件題庫共{' '}
              <strong className="font-mono-num text-slate-900">{matchingPoolCount}</strong> 題
              {mode === 'mock' && '（交卷後統一計分與查看詳解）'}
              {mode === 'practice' && '（每題即時批改並顯示詳細解析）'}
            </p>
            <button
              type="button"
              disabled={matchingPoolCount === 0}
              onClick={handleStartFromSetup}
              className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:opacity-40 text-white font-extrabold text-sm shadow-lg shadow-blue-600/20 transition-all cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              {mode === 'mock' ? '開始計時模擬考' : '開始單元練習'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==================== SUMMARY VIEW ====================
  if (phase === 'summary' && lastResult) {
    const wrongQuestions = sessionQuestions.filter(
      (q) => !checkAnswer(q, answers[q.id] ?? ''),
    );
    const displayedReview =
      reviewFilter === 'wrong' ? wrongQuestions : sessionQuestions;

    return (
      <div className="max-w-4xl mx-auto space-y-6 animate-pop-in">
        <div className="bg-white rounded-3xl border border-[#E7E2D8] p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              <div
                className={`w-24 h-24 rounded-3xl flex flex-col items-center justify-center border-4 font-mono-num ${
                  lastResult.score >= 90
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-700'
                    : lastResult.score >= 70
                      ? 'bg-blue-50 border-blue-400 text-blue-700'
                      : 'bg-rose-50 border-rose-300 text-rose-700'
                }`}
              >
                <span className="text-3xl font-black leading-none">{lastResult.score}</span>
                <span className="text-xs font-bold mt-1">分</span>
              </div>
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                  <Trophy className="w-3.5 h-3.5" />
                  {lastResult.score === 100
                    ? '滿分大滿貫！太強了！'
                    : lastResult.score >= 80
                      ? '表現很穩健，繼續保持！'
                      : '錯題就是進步的起點，再衝一次！'}
                </span>
                <h2 className="text-2xl font-extrabold text-slate-900">
                  答對 {lastResult.correctCount} / {lastResult.totalQuestions} 題
                </h2>
                <p className="text-xs text-slate-500">
                  耗時 {formatTimer(lastResult.durationSeconds)} ・最高連對{' '}
                  <span className="font-mono-num font-bold">{lastResult.maxCombo}</span> 題
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="px-4 py-3 rounded-2xl bg-amber-50 border border-amber-200 text-center">
                <p className="text-xs text-amber-700 font-semibold">獲得經驗值</p>
                <p className="text-xl font-black font-mono-num text-amber-800">
                  +{lastResult.earnedXp} XP
                </p>
              </div>
              <div className="px-4 py-3 rounded-2xl bg-yellow-50 border border-yellow-200 text-center">
                <p className="text-xs text-yellow-700 font-semibold">獎勵星星</p>
                <p className="text-xl font-black font-mono-num text-yellow-700 flex items-center justify-center gap-1">
                  +{lastResult.earnedStars}
                  <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
                </p>
              </div>
            </div>
          </div>

          {/* Per-unit breakdown */}
          <div className="mt-6 pt-5 border-t border-slate-100 space-y-2.5">
            <h3 className="text-sm font-bold text-slate-800">各單元答對率分布</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {Object.entries(lastResult.unitBreakdown).map(([uId, stats]) => {
                const unit = allUnits.find((u) => u.id === uId);
                const pct = Math.round((stats.correct / stats.total) * 100);
                return (
                  <div key={uId} className="p-3 rounded-xl bg-[#FAF8F4] border border-[#E7E2D8]">
                    <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                      <span className="text-slate-700 truncate pr-2">
                        {unit?.title ?? uId}
                      </span>
                      <span className="font-mono-num text-slate-900 shrink-0">
                        {stats.correct}/{stats.total} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          pct >= 80
                            ? 'bg-emerald-500'
                            : pct >= 60
                              ? 'bg-amber-500'
                              : 'bg-rose-500'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            {wrongQuestions.length > 0 && (
              <button
                type="button"
                onClick={() => startQuizWithQuestions(wrongQuestions, 'mistake')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                立即重練本次錯題 ({wrongQuestions.length} 題)
              </button>
            )}
            <button
              type="button"
              onClick={() => setPhase('setup')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm cursor-pointer"
            >
              再來一局新測驗
            </button>
            <button
              type="button"
              onClick={onBackDashboard}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-sm cursor-pointer"
            >
              返回總覽
            </button>
          </div>
        </div>

        {/* Review Questions */}
        <div className="bg-white rounded-3xl border border-[#E7E2D8] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-slate-900 text-lg">逐題檢討與詳解</h3>
            <div className="inline-flex p-1 rounded-xl bg-[#FAF8F4] border border-[#E7E2D8] text-xs font-bold">
              <button
                type="button"
                onClick={() => setReviewFilter('all')}
                className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                  reviewFilter === 'all' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-500'
                }`}
              >
                全部 ({sessionQuestions.length})
              </button>
              <button
                type="button"
                onClick={() => setReviewFilter('wrong')}
                className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                  reviewFilter === 'wrong'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                只看錯題 ({wrongQuestions.length})
              </button>
            </div>
          </div>

          {displayedReview.length === 0 ? (
            <p className="text-center py-6 text-sm text-emerald-700 font-semibold">
              本次全部答對，沒有任何錯題！
            </p>
          ) : (
            <div className="space-y-4">
              {displayedReview.map((q, idx) => {
                const userAns = answers[q.id] ?? '';
                const isRight = checkAnswer(q, userAns);
                const sub = subjectsWithOverrides.find((s) => s.id === q.subjectId);
                return (
                  <div
                    key={q.id}
                    className={`p-4 rounded-2xl border ${
                      isRight
                        ? 'border-emerald-200 bg-emerald-50/30'
                        : 'border-rose-200 bg-rose-50/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2 text-xs font-bold">
                        <span className="font-mono-num text-slate-500">#{idx + 1}</span>
                        {sub && (
                          <span
                            className="px-2 py-0.5 rounded-md"
                            style={{ backgroundColor: sub.bgSoft, color: sub.textAccent }}
                          >
                            {sub.name}
                          </span>
                        )}
                        <span className="text-slate-400">{TYPE_LABELS[q.type]}</span>
                      </div>
                      {isRight ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                          <CheckCircle2 className="w-4 h-4" />
                          答對
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-700">
                          <XCircle className="w-4 h-4" />
                          答錯（已收入錯題本）
                        </span>
                      )}
                    </div>
                    {q.passage && (
                      <div className="mt-2.5 p-3 rounded-xl bg-white/80 border border-slate-200 text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                        {q.passage}
                      </div>
                    )}
                    {q.imageUrl && (
                      <div className="mt-2.5 p-2 rounded-xl bg-white border border-slate-200 inline-block">
                        <img
                          src={q.imageUrl}
                          alt="題目附圖"
                          className="max-h-44 object-contain"
                        />
                      </div>
                    )}
                    <p className="mt-2 font-bold text-slate-900 whitespace-pre-line">{q.prompt}</p>
                    <div className="mt-2.5 flex flex-wrap gap-4 text-xs">
                      <span className={isRight ? 'text-emerald-700 font-bold' : 'text-rose-700 font-bold'}>
                        你的作答：{formatUserAnswer(q, userAns)}
                      </span>
                      {!isRight && (
                        <span className="text-emerald-700 font-bold">
                          正確答案：{q.answer}
                        </span>
                      )}
                    </div>
                    <div className="mt-3 p-3 rounded-xl bg-white border border-slate-200/80 text-xs text-slate-700 leading-relaxed">
                      <strong className="text-slate-900">詳解：</strong>
                      {q.explanation}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==================== ACTIVE QUIZ VIEW ====================
  if (!currentQuestion) {
    return null;
  }

  const currentSubject = subjectsWithOverrides.find(
    (s) => s.id === currentQuestion.subjectId,
  );
  const currentUnit = allUnits.find((u) => u.id === currentQuestion.unitId);
  const progressPct = Math.round(((currentIndex + 1) / sessionQuestions.length) * 100);
  const currentIsCorrect = isCurrentChecked
    ? checkAnswer(currentQuestion, currentAnswer)
    : false;
  const answeredCount = sessionQuestions.filter((q) => (answers[q.id] ?? '').trim() !== '').length;

  return (
    <div className="max-w-4xl w-full min-w-0 mx-auto space-y-5">
      {/* Top Bar */}
      <div className="bg-white rounded-2xl border border-[#E7E2D8] p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setPhase('setup')}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer"
            title="離開測驗"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-extrabold px-2 py-0.5 rounded-md bg-slate-900 text-white">
                {mode === 'mock' ? '計時模擬考' : mode === 'mistake' ? '錯題特訓' : '單元練習'}
              </span>
              {sessionTitle && (
                <span className="text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md truncate max-w-[240px]">
                  {sessionTitle}
                </span>
              )}
              <span className="text-xs font-mono-num font-bold text-slate-500">
                第 {currentIndex + 1} / {sessionQuestions.length} 題
              </span>
            </div>
            <div className="mt-1.5 w-40 sm:w-56 h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-600 rounded-full transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {mode !== 'mock' && currentCombo >= 2 && (
            <span className="animate-pop-in inline-flex items-center gap-1 px-3 py-1 rounded-full bg-orange-100 text-orange-700 text-xs font-extrabold">
              <Flame className="w-3.5 h-3.5 fill-orange-500" />
              {currentCombo} 連對！
            </span>
          )}
          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-mono-num text-sm font-bold ${
              mode === 'mock' && secondsLeft <= 60
                ? 'bg-rose-100 text-rose-700 animate-pulse'
                : 'bg-[#FAF8F4] text-slate-700 border border-[#E7E2D8]'
            }`}
          >
            <Clock className="w-4 h-4" />
            {mode === 'mock' ? formatTimer(secondsLeft) : formatTimer(elapsedSeconds)}
          </div>
          {mode === 'mock' && (
            <button
              type="button"
              onClick={finishQuiz}
              className="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
            >
              交卷 ({answeredCount}/{sessionQuestions.length})
            </button>
          )}
        </div>
      </div>

      {/* Question Navigator Strip */}
      <div className="bg-white rounded-2xl border border-[#E7E2D8] p-3 flex items-center gap-1.5 w-full min-w-0 overflow-x-auto">
        {sessionQuestions.map((q, idx) => {
          const isCurr = idx === currentIndex;
          const isAnswered = (answers[q.id] ?? '').trim() !== '';
          const isFlagged = flaggedIds.has(q.id);
          const isChecked = checkedMap[q.id];
          const isRight = isChecked ? checkAnswer(q, answers[q.id] ?? '') : false;

          let btnStyle = 'bg-slate-100 text-slate-600 border-transparent';
          if (isChecked) {
            btnStyle = isRight
              ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
              : 'bg-rose-100 text-rose-800 border-rose-300';
          } else if (isAnswered) {
            btnStyle = 'bg-blue-100 text-blue-800 border-blue-300';
          }
          if (isCurr) {
            btnStyle += ' ring-2 ring-slate-900';
          }

          return (
            <button
              key={q.id}
              type="button"
              onClick={() => {
                setShowHint(false);
                setCurrentIndex(idx);
              }}
              className={`relative w-9 h-9 rounded-xl border text-xs font-mono-num font-bold shrink-0 cursor-pointer transition-all ${btnStyle}`}
            >
              {idx + 1}
              {isFlagged && (
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-500 border border-white" />
              )}
            </button>
          );
        })}
      </div>

      {/* Question Card */}
      <div className="bg-white rounded-3xl border border-[#E7E2D8] p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {currentSubject && (
              <span
                className="text-xs font-bold px-2.5 py-1 rounded-lg border"
                style={{
                  backgroundColor: currentSubject.bgSoft,
                  borderColor: currentSubject.borderSoft,
                  color: currentSubject.textAccent,
                }}
              >
                {currentSubject.name}（{currentSubject.publisher}）
              </span>
            )}
            {currentUnit && (
              <span className="text-xs font-medium text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg">
                {currentUnit.title}
              </span>
            )}
            {(currentQuestion.section || currentQuestion.paperQuestionNo) && (
              <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg">
                {[currentQuestion.section, currentQuestion.paperQuestionNo]
                  .filter(Boolean)
                  .join(' ・ ')}
              </span>
            )}
            <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg">
              {TYPE_LABELS[currentQuestion.type]}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {mode !== 'mock' && currentQuestion.hint && !isCurrentChecked && (
              <button
                type="button"
                onClick={() => setShowHint((v) => !v)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold cursor-pointer"
              >
                <Lightbulb className="w-3.5 h-3.5" />
                {showHint ? '隱藏提示' : '看提示'}
              </button>
            )}
            <button
              type="button"
              onClick={() => toggleFlag(currentQuestion.id)}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                flaggedIds.has(currentQuestion.id)
                  ? 'bg-amber-100 border-amber-300 text-amber-800'
                  : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
              }`}
            >
              <Flag className="w-3.5 h-3.5" />
              {flaggedIds.has(currentQuestion.id) ? '已標記檢查' : '標記檢查'}
            </button>
          </div>
        </div>

        {currentQuestion.passage && (
          <div className="p-4 rounded-2xl bg-[#FAF8F4] border-l-4 border-amber-400 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
            {currentQuestion.passage}
          </div>
        )}

        {currentQuestion.imageUrl && (
          <div className="p-3 rounded-2xl bg-white border border-[#E7E2D8] flex justify-center">
            <img
              src={currentQuestion.imageUrl}
              alt="考卷題目圖形"
              className="max-h-72 w-auto object-contain rounded-lg"
            />
          </div>
        )}

        <h3 className="text-lg sm:text-xl font-bold text-slate-900 leading-relaxed whitespace-pre-line">
          {currentQuestion.prompt}
        </h3>

        {showHint && currentQuestion.hint && (
          <div className="animate-pop-in p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-sm text-amber-900 flex items-start gap-2.5">
            <HelpCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              <strong>小提示：</strong>
              {currentQuestion.hint}
            </span>
          </div>
        )}

        {/* Answer Input Area */}
        {currentQuestion.type === 'single' && currentQuestion.options && (
          <div className="space-y-2.5">
            {currentQuestion.options.map((opt, idx) => {
              const selected = currentAnswer === opt;
              const letter = ['A', 'B', 'C', 'D'][idx] ?? String(idx + 1);
              let optionClass =
                'border-[#E7E2D8] bg-[#FAF8F4]/50 hover:border-blue-400 hover:bg-blue-50/40 text-slate-800';

              if (mode !== 'mock' && isCurrentChecked) {
                const isThisAnswer = checkAnswer(currentQuestion, opt);
                if (isThisAnswer) {
                  optionClass =
                    'border-emerald-500 bg-emerald-50 text-emerald-900 font-bold';
                } else if (selected) {
                  optionClass =
                    'border-rose-400 bg-rose-50 text-rose-900 animate-shake';
                } else {
                  optionClass = 'border-slate-200 bg-slate-50/50 text-slate-400 opacity-70';
                }
              } else if (selected) {
                optionClass = 'border-blue-600 bg-blue-50 text-blue-900 font-bold ring-2 ring-blue-600/20';
              }

              return (
                <button
                  key={opt}
                  type="button"
                  disabled={mode !== 'mock' && isCurrentChecked}
                  onClick={() => handleSelectOption(opt)}
                  className={`w-full text-left p-4 rounded-2xl border-2 flex items-center gap-3.5 transition-all cursor-pointer disabled:cursor-default ${optionClass}`}
                >
                  <span
                    className={`w-8 h-8 rounded-xl flex items-center justify-center text-sm font-mono-num font-bold shrink-0 ${
                      selected ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200 text-slate-600'
                    }`}
                  >
                    {letter}
                  </span>
                  <span className="text-base leading-snug">{opt}</span>
                </button>
              );
            })}
          </div>
        )}

        {currentQuestion.type === 'boolean' && (
          <div className="grid grid-cols-2 gap-4">
            {[
              { value: 'O', label: 'O（正確）' },
              { value: 'X', label: 'X（錯誤）' },
            ].map((item) => {
              const selected = currentAnswer === item.value;
              let btnClass =
                'border-[#E7E2D8] bg-[#FAF8F4]/50 hover:border-blue-400 text-slate-800';
              if (mode !== 'mock' && isCurrentChecked) {
                if (currentQuestion.answer === item.value) {
                  btnClass = 'border-emerald-500 bg-emerald-50 text-emerald-900';
                } else if (selected) {
                  btnClass = 'border-rose-400 bg-rose-50 text-rose-900 animate-shake';
                }
              } else if (selected) {
                btnClass = 'border-blue-600 bg-blue-50 text-blue-900 ring-2 ring-blue-600/20';
              }

              return (
                <button
                  key={item.value}
                  type="button"
                  disabled={mode !== 'mock' && isCurrentChecked}
                  onClick={() => handleSelectOption(item.value)}
                  className={`p-5 rounded-2xl border-2 font-extrabold text-lg transition-all cursor-pointer disabled:cursor-default ${btnClass}`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        )}

        {currentQuestion.type === 'fill' && (
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-500">
              請在下方輸入答案（自動忽略前後空白與大小寫）：
            </label>
            <input
              ref={fillInputRef}
              type="text"
              value={currentAnswer}
              disabled={mode !== 'mock' && isCurrentChecked}
              onChange={(e) => handleSelectOption(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  if (mode !== 'mock' && !isCurrentChecked) {
                    handleSubmitCurrentPractice();
                  } else {
                    handleNext();
                  }
                }
              }}
              placeholder="輸入答案..."
              className="w-full px-4 py-3.5 rounded-2xl border-2 border-[#E7E2D8] focus:border-blue-600 focus:outline-none text-base font-bold text-slate-900 bg-[#FAF8F4]/50"
            />
          </div>
        )}

        {currentQuestion.type === 'multi' && currentQuestion.options && (
          <div className="space-y-2.5">
            <p className="text-xs font-bold text-indigo-700">
              本題為複選題，請點選所有符合題意的選項（可多選）：
            </p>
            {currentQuestion.options.map((opt, idx) => {
              const selectedList = parseMultiSelection(currentAnswer);
              const selected = selectedList.includes(opt);
              const isExpected = (currentQuestion.answers ?? []).includes(opt);
              const letter = ['A', 'B', 'C', 'D', 'E', 'F'][idx] ?? String(idx + 1);
              let optionClass =
                'border-[#E7E2D8] bg-[#FAF8F4]/50 hover:border-blue-400 hover:bg-blue-50/40 text-slate-800';

              if (mode !== 'mock' && isCurrentChecked) {
                if (isExpected && selected) {
                  optionClass = 'border-emerald-500 bg-emerald-50 text-emerald-900 font-bold';
                } else if (isExpected && !selected) {
                  optionClass = 'border-amber-400 bg-amber-50 text-amber-900 font-bold';
                } else if (!isExpected && selected) {
                  optionClass = 'border-rose-400 bg-rose-50 text-rose-900 animate-shake';
                } else {
                  optionClass = 'border-slate-200 bg-slate-50/50 text-slate-400 opacity-70';
                }
              } else if (selected) {
                optionClass = 'border-blue-600 bg-blue-50 text-blue-900 font-bold ring-2 ring-blue-600/20';
              }

              return (
                <button
                  key={opt}
                  type="button"
                  disabled={mode !== 'mock' && isCurrentChecked}
                  onClick={() => handleToggleMultiOption(opt)}
                  className={`w-full text-left p-4 rounded-2xl border-2 flex items-center gap-3.5 transition-all cursor-pointer disabled:cursor-default ${optionClass}`}
                >
                  <span
                    className={`w-8 h-8 rounded-xl flex items-center justify-center text-sm font-mono-num font-bold shrink-0 ${
                      selected
                        ? 'bg-blue-600 text-white'
                        : 'bg-white border border-slate-200 text-slate-600'
                    }`}
                  >
                    {selected ? '✓' : letter}
                  </span>
                  <span className="text-base leading-snug">{opt}</span>
                </button>
              );
            })}
          </div>
        )}

        {currentQuestion.type === 'selfcheck' && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-500">
                先在心裡作答或於下方練習區寫下你的造句／算式／想法：
              </label>
              <textarea
                rows={3}
                value={selfDrafts[currentQuestion.id] ?? ''}
                disabled={mode !== 'mock' && isCurrentChecked}
                onChange={(e) =>
                  setSelfDrafts((prev) => ({
                    ...prev,
                    [currentQuestion.id]: e.target.value,
                  }))
                }
                placeholder="輸入你的造詞、造句或計算過程（選填，方便對照參考答案）..."
                className="w-full px-4 py-3 rounded-2xl border-2 border-[#E7E2D8] focus:border-blue-600 focus:outline-none text-sm text-slate-900 bg-[#FAF8F4]/50"
              />
            </div>

            {!revealedSelfIds.has(currentQuestion.id) && !isCurrentChecked ? (
              <button
                type="button"
                onClick={() =>
                  setRevealedSelfIds((prev) => new Set([...prev, currentQuestion.id]))
                }
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold cursor-pointer"
              >
                核對官方參考解答
              </button>
            ) : (
              !isCurrentChecked && (
                <div className="animate-pop-in p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-3">
                  <div className="text-sm text-slate-800 space-y-1">
                    <p className="font-extrabold text-indigo-900">參考解答：</p>
                    <p className="font-bold whitespace-pre-line">{currentQuestion.answer}</p>
                    <p className="text-xs text-slate-600 pt-1">
                      <strong>重點說明：</strong>
                      {currentQuestion.explanation}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => handleSelfGrade(true)}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold text-xs cursor-pointer ${
                        currentAnswer === SELF_PASS_TOKEN
                          ? 'bg-emerald-700 text-white ring-2 ring-emerald-400'
                          : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      我寫對／會了
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelfGrade(false)}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold text-xs cursor-pointer ${
                        currentAnswer === SELF_FAIL_TOKEN
                          ? 'bg-rose-700 text-white ring-2 ring-rose-400'
                          : 'bg-rose-600 hover:bg-rose-700 text-white'
                      }`}
                    >
                      <XCircle className="w-4 h-4" />
                      還不熟，收入錯題本
                    </button>
                  </div>
                </div>
              )
            )}
          </div>
        )}

        {/* Instant Practice Feedback */}
        {mode !== 'mock' && isCurrentChecked && (
          <div
            className={`animate-pop-in p-4 rounded-2xl border ${
              currentIsCorrect
                ? 'bg-emerald-50 border-emerald-200'
                : 'bg-rose-50 border-rose-200'
            }`}
          >
            <div className="flex items-center gap-2 font-extrabold text-sm">
              {currentIsCorrect ? (
                <>
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  <span className="text-emerald-800">答對了！表現很棒！</span>
                  {mode === 'mistake' && (
                    <span className="ml-auto text-xs bg-emerald-600 text-white px-2.5 py-0.5 rounded-full">
                      已標記為學會 +10 XP
                    </span>
                  )}
                </>
              ) : (
                <>
                  <AlertCircle className="w-5 h-5 text-rose-600" />
                  <span className="text-rose-800">
                    差一點！正確答案是：{currentQuestion.answer}（已收錄至錯題本）
                  </span>
                </>
              )}
            </div>
            <p className="mt-2 text-sm text-slate-700 leading-relaxed">
              <strong>詳解：</strong>
              {currentQuestion.explanation}
            </p>
          </div>
        )}

        {/* Bottom Action Buttons */}
        <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={currentIndex === 0}
            onClick={() => {
              setShowHint(false);
              setCurrentIndex((i) => Math.max(0, i - 1));
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 text-sm font-bold cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            上一題
          </button>

          {mode === 'mock' ? (
            currentIndex < sessionQuestions.length - 1 ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold cursor-pointer"
              >
                下一題
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={finishQuiz}
                className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold cursor-pointer"
              >
                完成並交卷
                <CheckCircle2 className="w-4 h-4" />
              </button>
            )
          ) : !isCurrentChecked ? (
            currentQuestion.type === 'selfcheck' ? (
              <span className="text-xs font-semibold text-slate-400">
                請先核對上方解答並點選自評結果
              </span>
            ) : (
              <button
                type="button"
                disabled={!currentAnswer.trim()}
                onClick={handleSubmitCurrentPractice}
                className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-sm font-bold cursor-pointer"
              >
                送出對答案
              </button>
            )
          ) : (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold cursor-pointer"
            >
              {currentIndex < sessionQuestions.length - 1 ? '下一題' : '查看測驗結果'}
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
