import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  BADGES,
  BUILTIN_FLASHCARDS,
  BUILTIN_QUESTIONS,
  BUILTIN_UNITS,
  SUBJECTS,
} from '../data';
import {
  Flashcard,
  Question,
  QuizAttempt,
  StudyState,
  SubjectId,
  SubjectMeta,
  ToastNotification,
  Unit,
} from '../types/study';
import {
  evaluateNewBadges,
  getLevelInfo,
  getTodayDateString,
  updateDailyStreak,
} from '../utils/gamification';

export const STORAGE_KEY = 'g6_review_v1';

export function createInitialState(): StudyState {
  const today = getTodayDateString();
  return {
    version: 1,
    studentName: '小六衝刺王',
    examDate: '2027-01-14',
    dailyGoalQuestions: 15,
    xp: 0,
    stars: 0,
    dailyStreak: 1,
    lastStudyDate: today,
    todayDate: today,
    todayAnswered: 0,
    totalAnswered: 0,
    totalCorrect: 0,
    bestCombo: 0,
    unlockedBadges: [],
    customPublisherOverrides: {},
    customUnits: [],
    customQuestions: [],
    hiddenBuiltinQuestionIds: [],
    customFlashcards: [],
    mistakes: {},
    masteredFlashcardIds: [],
    quizHistory: [],
  };
}

function loadStateFromStorage(): StudyState {
  const fallback = createInitialState();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StudyState>;
    const today = getTodayDateString();
    const isSameDay = parsed.todayDate === today;

    return {
      ...fallback,
      ...parsed,
      todayDate: today,
      todayAnswered: isSameDay ? (parsed.todayAnswered ?? 0) : 0,
      customPublisherOverrides: parsed.customPublisherOverrides ?? {},
      customUnits: Array.isArray(parsed.customUnits) ? parsed.customUnits : [],
      customQuestions: Array.isArray(parsed.customQuestions) ? parsed.customQuestions : [],
      hiddenBuiltinQuestionIds: Array.isArray(parsed.hiddenBuiltinQuestionIds)
        ? parsed.hiddenBuiltinQuestionIds
        : [],
      customFlashcards: Array.isArray(parsed.customFlashcards) ? parsed.customFlashcards : [],
      mistakes: parsed.mistakes ?? {},
      masteredFlashcardIds: Array.isArray(parsed.masteredFlashcardIds)
        ? parsed.masteredFlashcardIds
        : [],
      quizHistory: Array.isArray(parsed.quizHistory) ? parsed.quizHistory : [],
      unlockedBadges: Array.isArray(parsed.unlockedBadges) ? parsed.unlockedBadges : [],
    };
  } catch {
    return fallback;
  }
}

export interface SubjectStat {
  subject: SubjectMeta;
  totalQuestions: number;
  activeMistakes: number;
  masteredFlashcards: number;
  totalFlashcards: number;
  averageScore: number | null;
  masteryPct: number;
}

export interface WeakUnitSuggestion {
  unit: Unit;
  subject: SubjectMeta;
  activeMistakes: number;
  accuracyPct: number | null;
}

interface StudyContextValue {
  state: StudyState;
  subjectsWithOverrides: SubjectMeta[];
  allUnits: Unit[];
  allQuestions: Question[];
  activeQuestions: Question[];
  allFlashcards: Flashcard[];
  activeMistakeCount: number;
  subjectStats: SubjectStat[];
  weakestUnit: WeakUnitSuggestion | null;
  toasts: ToastNotification[];
  dismissToast: (id: string) => void;
  pushInfoToast: (title: string, subtitle: string) => void;
  updateProfile: (patch: {
    studentName?: string;
    examDate?: string;
    dailyGoalQuestions?: number;
  }) => void;
  recordAnswer: (questionId: string, userAnswer: string, isCorrect: boolean) => void;
  completeQuizSession: (attempt: QuizAttempt) => void;
  updateMistakeNote: (questionId: string, note: string) => void;
  toggleMistakeMastered: (questionId: string, mastered: boolean) => void;
  toggleFlashcardMastered: (flashcardId: string) => void;
  addCustomQuestion: (question: Omit<Question, 'id' | 'source' | 'createdAt'>) => void;
  updateCustomQuestion: (question: Question) => void;
  deleteCustomQuestion: (questionId: string) => void;
  importCustomQuestions: (questions: Question[]) => void;
  toggleHideBuiltinQuestion: (questionId: string) => void;
  addCustomUnit: (unit: Omit<Unit, 'id' | 'isCustom'>) => Unit;
  updatePublisherOverride: (subjectId: SubjectId, publisher: string) => void;
  restoreFullBackup: (nextState: StudyState) => void;
  resetProgressOnly: () => void;
  resetAllData: () => void;
}

const StudyContext = createContext<StudyContextValue | null>(null);

export const StudyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<StudyState>(loadStateFromStorage);
  const [toasts, setToasts] = useState<ToastNotification[]>([]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [state]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const enqueueToasts = useCallback((newToasts: ToastNotification[]) => {
    if (newToasts.length === 0) return;
    setToasts((prev) => [...prev, ...newToasts]);
    newToasts.forEach((toast) => {
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== toast.id));
      }, 5000);
    });
  }, []);

  const pushInfoToast = useCallback(
    (title: string, subtitle: string) => {
      enqueueToasts([
        {
          id: `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          kind: 'info',
          title,
          subtitle,
          color: '#2563EB',
        },
      ]);
    },
    [enqueueToasts],
  );

  const prevUnlockedRef = useRef<Set<string>>(new Set(state.unlockedBadges));
  const prevLevelRef = useRef<number>(getLevelInfo(state.xp).level);

  useEffect(() => {
    const newToasts: ToastNotification[] = [];
    const currentLevel = getLevelInfo(state.xp);
    if (currentLevel.level > prevLevelRef.current) {
      newToasts.push({
        id: `lvl-${currentLevel.level}-${Date.now()}`,
        kind: 'level',
        title: `升級啦！Lv.${currentLevel.level} ${currentLevel.title}`,
        subtitle: `累積經驗值達到 ${state.xp} XP，繼續朝期末考滿分前進！`,
        color: '#D97706',
      });
    }
    prevLevelRef.current = currentLevel.level;

    state.unlockedBadges.forEach((badgeId) => {
      if (!prevUnlockedRef.current.has(badgeId)) {
        const badge = BADGES.find((b) => b.id === badgeId);
        if (badge) {
          newToasts.push({
            id: `badge-${badgeId}-${Date.now()}`,
            kind: 'badge',
            title: `解鎖成就：${badge.name}`,
            subtitle: badge.description,
            icon: badge.icon,
            color: badge.color,
          });
        }
        prevUnlockedRef.current.add(badgeId);
      }
    });
    prevUnlockedRef.current = new Set(state.unlockedBadges);

    if (newToasts.length > 0) {
      enqueueToasts(newToasts);
    }
  }, [state.unlockedBadges, state.xp, enqueueToasts]);

  const applyBadgeAndLevelCheck = useCallback(
    (_prevXp: number, nextState: StudyState, latestAttempt?: QuizAttempt): StudyState => {
      const newBadgeIds = evaluateNewBadges(nextState, latestAttempt);
      if (newBadgeIds.length === 0) return nextState;
      return {
        ...nextState,
        unlockedBadges: [...nextState.unlockedBadges, ...newBadgeIds],
      };
    },
    [],
  );

  const updateProfile = useCallback(
    (patch: { studentName?: string; examDate?: string; dailyGoalQuestions?: number }) => {
      setState((prev) => ({
        ...prev,
        ...patch,
      }));
    },
    [],
  );

  const recordAnswer = useCallback((questionId: string, userAnswer: string, isCorrect: boolean) => {
    setState((prev) => {
      const today = getTodayDateString();
      const prevTodayAnswered = prev.todayDate === today ? prev.todayAnswered : 0;
      const existingMistake = prev.mistakes[questionId];
      const nextMistakes = { ...prev.mistakes };

      if (!isCorrect) {
        nextMistakes[questionId] = {
          questionId,
          wrongCount: (existingMistake?.wrongCount ?? 0) + 1,
          correctStreak: 0,
          lastWrongAt: Date.now(),
          lastUserAnswer: userAnswer,
          mastered: false,
          note: existingMistake?.note,
        };
      } else if (existingMistake) {
        nextMistakes[questionId] = {
          ...existingMistake,
          correctStreak: existingMistake.correctStreak + 1,
        };
      }

      return {
        ...prev,
        todayDate: today,
        todayAnswered: prevTodayAnswered + 1,
        totalAnswered: prev.totalAnswered + 1,
        totalCorrect: prev.totalCorrect + (isCorrect ? 1 : 0),
        mistakes: nextMistakes,
      };
    });
  }, []);

  const completeQuizSession = useCallback(
    (attempt: QuizAttempt) => {
      setState((prev) => {
        const today = getTodayDateString();
        const streakUpdate = updateDailyStreak(prev.lastStudyDate, prev.dailyStreak, today);
        const nextState: StudyState = {
          ...prev,
          xp: prev.xp + attempt.earnedXp,
          stars: prev.stars + attempt.earnedStars,
          bestCombo: Math.max(prev.bestCombo, attempt.maxCombo),
          dailyStreak: streakUpdate.dailyStreak,
          lastStudyDate: streakUpdate.lastStudyDate,
          quizHistory: [attempt, ...prev.quizHistory].slice(0, 60),
        };
        return applyBadgeAndLevelCheck(prev.xp, nextState, attempt);
      });
    },
    [applyBadgeAndLevelCheck],
  );

  const updateMistakeNote = useCallback((questionId: string, note: string) => {
    setState((prev) => {
      const target = prev.mistakes[questionId];
      if (!target) return prev;
      return {
        ...prev,
        mistakes: {
          ...prev.mistakes,
          [questionId]: { ...target, note },
        },
      };
    });
  }, []);

  const toggleMistakeMastered = useCallback(
    (questionId: string, mastered: boolean) => {
      setState((prev) => {
        const target = prev.mistakes[questionId];
        if (!target) return prev;
        const bonusXp = mastered && !target.mastered ? 10 : 0;
        const nextState: StudyState = {
          ...prev,
          xp: prev.xp + bonusXp,
          mistakes: {
            ...prev.mistakes,
            [questionId]: {
              ...target,
              mastered,
              correctStreak: mastered ? Math.max(1, target.correctStreak) : 0,
            },
          },
        };
        return applyBadgeAndLevelCheck(prev.xp, nextState);
      });
    },
    [applyBadgeAndLevelCheck],
  );

  const toggleFlashcardMastered = useCallback(
    (flashcardId: string) => {
      setState((prev) => {
        const exists = prev.masteredFlashcardIds.includes(flashcardId);
        const nextIds = exists
          ? prev.masteredFlashcardIds.filter((id) => id !== flashcardId)
          : [...prev.masteredFlashcardIds, flashcardId];
        const bonusXp = exists ? 0 : 5;
        const nextState: StudyState = {
          ...prev,
          xp: prev.xp + bonusXp,
          masteredFlashcardIds: nextIds,
        };
        return applyBadgeAndLevelCheck(prev.xp, nextState);
      });
    },
    [applyBadgeAndLevelCheck],
  );

  const addCustomQuestion = useCallback(
    (question: Omit<Question, 'id' | 'source' | 'createdAt'>) => {
      setState((prev) => {
        const created: Question = {
          ...question,
          id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          source: 'custom',
          createdAt: Date.now(),
        };
        const nextState: StudyState = {
          ...prev,
          customQuestions: [created, ...prev.customQuestions],
        };
        return applyBadgeAndLevelCheck(prev.xp, nextState);
      });
    },
    [applyBadgeAndLevelCheck],
  );

  const updateCustomQuestion = useCallback((question: Question) => {
    setState((prev) => ({
      ...prev,
      customQuestions: prev.customQuestions.map((q) => (q.id === question.id ? question : q)),
    }));
  }, []);

  const deleteCustomQuestion = useCallback((questionId: string) => {
    setState((prev) => {
      const nextMistakes = { ...prev.mistakes };
      delete nextMistakes[questionId];
      return {
        ...prev,
        customQuestions: prev.customQuestions.filter((q) => q.id !== questionId),
        mistakes: nextMistakes,
      };
    });
  }, []);

  const importCustomQuestions = useCallback(
    (questions: Question[]) => {
      setState((prev) => {
        const nextState: StudyState = {
          ...prev,
          customQuestions: [...questions, ...prev.customQuestions],
        };
        return applyBadgeAndLevelCheck(prev.xp, nextState);
      });
    },
    [applyBadgeAndLevelCheck],
  );

  const toggleHideBuiltinQuestion = useCallback((questionId: string) => {
    setState((prev) => {
      const hidden = prev.hiddenBuiltinQuestionIds.includes(questionId);
      return {
        ...prev,
        hiddenBuiltinQuestionIds: hidden
          ? prev.hiddenBuiltinQuestionIds.filter((id) => id !== questionId)
          : [...prev.hiddenBuiltinQuestionIds, questionId],
      };
    });
  }, []);

  const addCustomUnit = useCallback((unit: Omit<Unit, 'id' | 'isCustom'>): Unit => {
    const newUnit: Unit = {
      ...unit,
      id: `custom-unit-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      isCustom: true,
    };
    setState((prev) => ({
      ...prev,
      customUnits: [...prev.customUnits, newUnit],
    }));
    return newUnit;
  }, []);

  const updatePublisherOverride = useCallback((subjectId: SubjectId, publisher: string) => {
    setState((prev) => ({
      ...prev,
      customPublisherOverrides: {
        ...prev.customPublisherOverrides,
        [subjectId]: publisher.trim() || undefined,
      },
    }));
  }, []);

  const restoreFullBackup = useCallback((nextState: StudyState) => {
    setState(nextState);
  }, []);

  const resetProgressOnly = useCallback(() => {
    setState((prev) => {
      const fresh = createInitialState();
      return {
        ...fresh,
        studentName: prev.studentName,
        examDate: prev.examDate,
        dailyGoalQuestions: prev.dailyGoalQuestions,
        customPublisherOverrides: prev.customPublisherOverrides,
        customUnits: prev.customUnits,
        customQuestions: prev.customQuestions,
        hiddenBuiltinQuestionIds: prev.hiddenBuiltinQuestionIds,
        customFlashcards: prev.customFlashcards,
      };
    });
  }, []);

  const resetAllData = useCallback(() => {
    setState(createInitialState());
  }, []);

  const subjectsWithOverrides = useMemo(
    () =>
      SUBJECTS.map((s) => ({
        ...s,
        publisher: state.customPublisherOverrides[s.id] || s.publisher,
      })),
    [state.customPublisherOverrides],
  );

  const allUnits = useMemo(
    () => [...BUILTIN_UNITS, ...state.customUnits],
    [state.customUnits],
  );

  const allQuestions = useMemo(
    () => [...state.customQuestions, ...BUILTIN_QUESTIONS],
    [state.customQuestions],
  );

  const activeQuestions = useMemo(() => {
    const hiddenSet = new Set(state.hiddenBuiltinQuestionIds);
    return allQuestions.filter((q) => q.source === 'custom' || !hiddenSet.has(q.id));
  }, [allQuestions, state.hiddenBuiltinQuestionIds]);

  const allFlashcards = useMemo(
    () => [...state.customFlashcards, ...BUILTIN_FLASHCARDS],
    [state.customFlashcards],
  );

  const activeMistakeCount = useMemo(
    () => Object.values(state.mistakes).filter((m) => !m.mastered).length,
    [state.mistakes],
  );

  const subjectStats = useMemo<SubjectStat[]>(() => {
    const masteredSet = new Set(state.masteredFlashcardIds);
    const questionMap = new Map<string, Question>();
    activeQuestions.forEach((q) => questionMap.set(q.id, q));

    return subjectsWithOverrides.map((subject) => {
      const qs = activeQuestions.filter((q) => q.subjectId === subject.id);
      const fcs = allFlashcards.filter((f) => f.subjectId === subject.id);
      const masteredFcs = fcs.filter((f) => masteredSet.has(f.id)).length;
      const activeMistakes = Object.values(state.mistakes).filter((m) => {
        if (m.mastered) return false;
        const q = questionMap.get(m.questionId);
        return q?.subjectId === subject.id;
      }).length;

      const attempts = state.quizHistory.filter((a) => a.subjectId === subject.id);
      const averageScore =
        attempts.length > 0
          ? Math.round(attempts.reduce((sum, a) => sum + a.score, 0) / attempts.length)
          : null;

      const fcPct = fcs.length > 0 ? (masteredFcs / fcs.length) * 100 : 0;
      const masteryPct =
        averageScore !== null
          ? Math.round(averageScore * 0.7 + fcPct * 0.3)
          : Math.round(fcPct * 0.5);

      return {
        subject,
        totalQuestions: qs.length,
        activeMistakes,
        masteredFlashcards: masteredFcs,
        totalFlashcards: fcs.length,
        averageScore,
        masteryPct: Math.min(100, Math.max(0, masteryPct)),
      };
    });
  }, [
    subjectsWithOverrides,
    activeQuestions,
    allFlashcards,
    state.masteredFlashcardIds,
    state.mistakes,
    state.quizHistory,
  ]);

  const weakestUnit = useMemo<WeakUnitSuggestion | null>(() => {
    const unitMistakes = new Map<string, number>();
    const questionMap = new Map<string, Question>();
    activeQuestions.forEach((q) => questionMap.set(q.id, q));

    Object.values(state.mistakes).forEach((m) => {
      if (m.mastered) return;
      const q = questionMap.get(m.questionId);
      if (q) {
        unitMistakes.set(q.unitId, (unitMistakes.get(q.unitId) ?? 0) + m.wrongCount);
      }
    });

    const unitAcc = new Map<string, { correct: number; total: number }>();
    state.quizHistory.forEach((attempt) => {
      Object.entries(attempt.unitBreakdown ?? {}).forEach(([uId, stats]) => {
        const prev = unitAcc.get(uId) ?? { correct: 0, total: 0 };
        unitAcc.set(uId, {
          correct: prev.correct + stats.correct,
          total: prev.total + stats.total,
        });
      });
    });

    let bestCandidate: WeakUnitSuggestion | null = null;
    let highestPriority = -1;

    for (const unit of allUnits) {
      const mCount = unitMistakes.get(unit.id) ?? 0;
      const acc = unitAcc.get(unit.id);
      const accuracyPct = acc && acc.total > 0 ? Math.round((acc.correct / acc.total) * 100) : null;
      const priority = mCount * 30 + (accuracyPct !== null ? 100 - accuracyPct : 0);

      if (priority > highestPriority && (mCount > 0 || (accuracyPct !== null && accuracyPct < 90))) {
        highestPriority = priority;
        const subject = subjectsWithOverrides.find((s) => s.id === unit.subjectId);
        if (subject) {
          bestCandidate = { unit, subject, activeMistakes: mCount, accuracyPct };
        }
      }
    }

    return bestCandidate;
  }, [activeQuestions, state.mistakes, state.quizHistory, allUnits, subjectsWithOverrides]);

  const value: StudyContextValue = {
    state,
    subjectsWithOverrides,
    allUnits,
    allQuestions,
    activeQuestions,
    allFlashcards,
    activeMistakeCount,
    subjectStats,
    weakestUnit,
    toasts,
    dismissToast,
    pushInfoToast,
    updateProfile,
    recordAnswer,
    completeQuizSession,
    updateMistakeNote,
    toggleMistakeMastered,
    toggleFlashcardMastered,
    addCustomQuestion,
    updateCustomQuestion,
    deleteCustomQuestion,
    importCustomQuestions,
    toggleHideBuiltinQuestion,
    addCustomUnit,
    updatePublisherOverride,
    restoreFullBackup,
    resetProgressOnly,
    resetAllData,
  };

  return <StudyContext.Provider value={value}>{children}</StudyContext.Provider>;
};

export function useStudy(): StudyContextValue {
  const ctx = useContext(StudyContext);
  if (!ctx) throw new Error('useStudy must be used within StudyProvider');
  return ctx;
}
