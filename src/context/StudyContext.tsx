import {changeGuard,grade,type Guardian,type GuardAction} from '../utils/guardians';
import {useRules} from '../utils/rules';
import {review,pending} from '../utils/learning';
import {cloud,profile,settleWheel,saveCloud,switchCloud} from "../utils/cloud";
import {gain,select,type Slot} from "../utils/party";
import {prepMock} from '../utils/legend';
import {cutoff,reconcile,newRewards} from '../utils/reconcile';
import {answerMission,mockMission,payLevels} from '../utils/missions';
import { familyUpdate, type FamilyAction } from '../utils/family';
import { changeGear, type GearId, type Hero, heroIds } from '../utils/gear';
import {useSharedWheel} from '../utils/sharedWheel';
import { recordDraw, newDraw, usePrize, type Draw, type SpinSource } from '../utils/wheel';
import { applyReward, type RewardAction } from '../utils/rewards';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  BADGES,
  BUILTIN_FLASHCARDS,
  BUILTIN_QUESTIONS,
  BUILTIN_UNITS,
  SUBJECTS,
} from '../data';
import {
  ClassContentPayload,
  Flashcard,
  Question,
  QuestionAttemptStat,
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
import {
  REMOTE_CACHE_STORAGE_KEY,
  fetchClassContent,
  mergeClassContent,
  normalizeClassContent,
} from '../utils/githubSync';
import { updateQuestionAttemptStat } from '../utils/quizEngine';

export const STORAGE_KEY = 'g6_review_v1';
export const ACTIVE_PROFILE_KEY = 'g6_active_profile_v1';

export interface StudentProfileMeta {
  id: string;
  name: string;
}

export const STUDENT_PROFILES: StudentProfileMeta[] = [
  { id: 'anbo', name: '安博' },
  { id: 'anzhu', name: '安筑' },
];

export function createInitialState(defaultName = '安博'): StudyState {
  const today = getTodayDateString();
  return {
    version: 1,
    studentName: defaultName,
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
    deletedRemoteQuestionIds: [],
    deletedRemoteFlashcardIds: [],
    deletedRemoteUnitIds: [],
    mistakes: {},
    questionStats: {},
    perfectPaperIds: [],
    masteredQuestionIds: [],
    masteredFlashcardIds: [],
    quizHistory: [],
  };
}

function getProfileStorageKey(profileId: string): string {
  return `${STORAGE_KEY}_${profileId}`;
}

function loadActiveProfileId(): string {
  if(cloud)return profile;
  if (typeof window === 'undefined') return 'anbo';
  try {
    const saved = window.localStorage.getItem(ACTIVE_PROFILE_KEY);
    if (saved && STUDENT_PROFILES.some((p) => p.id === saved)) return saved;
  } catch {
    // ignore
  }
  return 'anbo';
}

function loadStateFromStorage(profileId = loadActiveProfileId()): StudyState {
  const profileName = STUDENT_PROFILES.find((p) => p.id === profileId)?.name ?? '安博';
  const fallback = createInitialState(profileName);
  if (typeof window === 'undefined') return fallback;
  try {
    let raw = window.localStorage.getItem(getProfileStorageKey(profileId));
    if (!raw && profileId === 'anbo') {
      raw = window.localStorage.getItem(STORAGE_KEY);
    }
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StudyState>;
    const today = getTodayDateString();
    const isSameDay = parsed.todayDate === today;

    const masteredList = Array.isArray(parsed.masteredQuestionIds)
      ? parsed.masteredQuestionIds
      : [];
    const rawMistakes = parsed.mistakes ?? {};
    let migratedQuestionStats = parsed.questionStats;
    if (!migratedQuestionStats || typeof migratedQuestionStats !== 'object') {
      const builtStats: Record<string, QuestionAttemptStat> = {};
      const now = Date.now();
      for (const qId of masteredList) {
        if (!rawMistakes[qId]) {
          builtStats[qId] = {
            attempts: 1,
            correctCount: 1,
            wrongCount: 0,
            firstTryCorrect: true,
            lastCorrect: true,
            consecutiveCorrect: 1,
            firstAttemptAt: now,
            lastAttemptAt: now,
          };
        }
      }
      for (const m of Object.values(rawMistakes)) {
        if (!m || !m.questionId) continue;
        builtStats[m.questionId] = {
          attempts: m.wrongCount + (m.mastered ? 1 : 0),
          correctCount: m.mastered ? 1 : 0,
          wrongCount: m.wrongCount,
          firstTryCorrect: false,
          lastCorrect: Boolean(m.mastered),
          consecutiveCorrect: m.mastered ? Math.max(1, m.correctStreak) : 0,
          firstAttemptAt: m.lastWrongAt || now,
          lastAttemptAt: m.lastWrongAt || now,
        };
      }
      migratedQuestionStats = builtStats;
    }

    return {
      ...fallback,
      ...parsed,
      studentName:
        parsed.studentName && parsed.studentName !== '小六衝刺王'
          ? parsed.studentName
          : profileName,
      todayDate: today,
      todayAnswered: isSameDay ? (parsed.todayAnswered ?? 0) : 0,
      customPublisherOverrides: parsed.customPublisherOverrides ?? {},
      customUnits: Array.isArray(parsed.customUnits) ? parsed.customUnits : [],
      customQuestions: Array.isArray(parsed.customQuestions) ? parsed.customQuestions : [],
      hiddenBuiltinQuestionIds: Array.isArray(parsed.hiddenBuiltinQuestionIds)
        ? parsed.hiddenBuiltinQuestionIds
        : [],
      customFlashcards: Array.isArray(parsed.customFlashcards) ? parsed.customFlashcards : [],
      deletedRemoteQuestionIds: Array.isArray(parsed.deletedRemoteQuestionIds)
        ? parsed.deletedRemoteQuestionIds
        : [],
      deletedRemoteFlashcardIds: Array.isArray(parsed.deletedRemoteFlashcardIds)
        ? parsed.deletedRemoteFlashcardIds
        : [],
      deletedRemoteUnitIds: Array.isArray(parsed.deletedRemoteUnitIds)
        ? parsed.deletedRemoteUnitIds
        : [],
      mistakes: rawMistakes,
      questionStats: migratedQuestionStats,
      perfectPaperIds: Array.isArray(parsed.perfectPaperIds) ? parsed.perfectPaperIds : [],
      masteredQuestionIds: masteredList,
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

function loadRemoteCache(): ClassContentPayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(REMOTE_CACHE_STORAGE_KEY);
    if (!raw) return null;
    return normalizeClassContent(JSON.parse(raw));
  } catch {
    return null;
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
  rules:ReturnType<typeof useRules>;
  saveStudyTools:(patch:Pick<StudyState,'fixes'|'plan'|'positions'|'reports'|'draws'>)=>boolean;
  state: StudyState;
  activeProfileId: string;
  profiles: StudentProfileMeta[];
  wheel: ReturnType<typeof useSharedWheel>;
  manageFamily: (action:Exclude<FamilyAction,{type:'prizes'}>)=>boolean;
  guard: (id:Guardian,action:GuardAction)=>boolean;
  follow: (slot:Slot,index?:number)=>boolean;
  selectHero: (hero:Hero)=>boolean;
  equip: (id:GearId,action:'buy'|'wear'|'remove')=>boolean;
  spin: (source?:SpinSource|'legend') => Draw | undefined;
  wheelCommit:(action:{source?:SpinSource|'legend';redeem?:Draw})=>Promise<boolean>;
  redeemPrize: (record:Draw) => boolean;
  reward: (action: RewardAction) => void;
  switchProfile: (profileId: string) => void;
  masteredQuestionSet: Set<string>;
  firstTryCorrectSet: Set<string>;
  perfectPaperSet: Set<string>;
  subjectsWithOverrides: SubjectMeta[];
  allUnits: Unit[];
  allQuestions: Question[];
  activeQuestions: Question[];
  allFlashcards: Flashcard[];
  activeMistakeCount: number;
  subjectStats: SubjectStat[];
  weakestUnit: WeakUnitSuggestion | null;
  remoteContent: ClassContentPayload | null;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  lastSyncedAt: number | null;
  hasUnpublishedChanges: boolean;
  pendingChangeCount: number;
  remoteQuestionIds: Set<string>;
  remoteFlashcardIds: Set<string>;
  localDraftQuestionIds: Set<string>;
  localDraftFlashcardIds: Set<string>;
  mergedClassContent: {
    customUnits: Unit[];
    customQuestions: Question[];
    customFlashcards: Flashcard[];
    hiddenBuiltinQuestionIds: string[];
    customPublisherOverrides: Partial<Record<SubjectId, string>>;
  };
  effectiveTeacherPinHash: string | undefined;
  toasts: ToastNotification[];
  dismissToast: (id: string) => void;
  pushInfoToast: (title: string, subtitle: string) => void;
  refreshRemoteContent: (showToast?: boolean) => Promise<void>;
  markPublishedToCloud: (publishedPayload: ClassContentPayload) => void;
  updateTeacherPinHash: (hash: string) => void;
  updateProfile: (patch: {
    studentName?: string;
    examDate?: string;
    dailyGoalQuestions?: number;
  }) => void;
  recordAnswer: (questionId: string, userAnswer: string, isCorrect: boolean, selfCheck?:boolean) => void;
  completeQuizSession: (attempt: QuizAttempt) => void;
  updateMistakeNote: (questionId: string, note: string) => void;
  toggleMistakeMastered: (questionId: string, mastered: boolean) => void;
  toggleFlashcardMastered: (flashcardId: string) => void;
  addCustomQuestion: (question: Omit<Question, 'id' | 'source' | 'createdAt'>) => void;
  updateCustomQuestion: (question: Question) => void;
  deleteCustomQuestion: (questionId: string) => void;
  importCustomQuestions: (questions: Question[]) => void;
  addCustomFlashcard: (flashcard: Omit<Flashcard, 'id' | 'source'>) => void;
  updateCustomFlashcard: (flashcard: Flashcard) => void;
  deleteCustomFlashcard: (flashcardId: string) => void;
  importSharePack: (questions: Question[], flashcards: Flashcard[]) => void;
  toggleHideBuiltinQuestion: (questionId: string) => void;
  addCustomUnit: (unit: Omit<Unit, 'id' | 'isCustom'>) => Unit;
  updatePublisherOverride: (subjectId: SubjectId, publisher: string) => void;
  restoreFullBackup: (nextState: StudyState) => void;
  resetProgressOnly: () => void;
  resetAllData: () => void;
}

const StudyContext = createContext<StudyContextValue | null>(null);

function readProfileRaw(profileId: string) {
  try { return localStorage.getItem(getProfileStorageKey(profileId)); }
  catch { return undefined; }
}

export const StudyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeProfileId, setActiveProfileId] = useState<string>(loadActiveProfileId);
  const [state, setState] = useState<StudyState>(() => loadStateFromStorage(loadActiveProfileId()));
  // Visiting the updated site or switching profiles must not rewrite saved progress.
  const loadedSnapshot = useRef(state);
  const [initialRaw] = useState(() => readProfileRaw(activeProfileId));
  const lastSavedRaw = useRef(initialRaw);
  const [saveError, setSaveError] = useState(false);
  const [remoteContent, setRemoteContent] = useState<ClassContentPayload | null>(loadRemoteCache);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [toasts, setToasts] = useState<ToastNotification[]>([]);

  useEffect(() => {
    try {
      window.localStorage.setItem(ACTIVE_PROFILE_KEY, activeProfileId);
      if (loadedSnapshot.current === state) return;
      const key = getProfileStorageKey(activeProfileId);
      const previous = window.localStorage.getItem(key);
      if (previous) {
        const saved = JSON.parse(previous);
        if (!saved || typeof saved !== 'object' || Array.isArray(saved)) throw new Error('Invalid profile');
        if (['rewardAudit','starGifts','familyCoupons','prizeList','journey','guardians','positions','fixes','plan','reports'].some(k=>
          JSON.stringify(saved[k])!==JSON.stringify(loadedSnapshot.current[k as keyof StudyState]))) {
          throw new Error('Profile rewards changed in another tab');
        }
        if (JSON.stringify(saved.bonusHistory??[])!==JSON.stringify(loadedSnapshot.current.bonusHistory??[])) {
          throw new Error('Bonus history changed in another tab');
        }
        if (saved.hero !== loadedSnapshot.current.hero || JSON.stringify(saved.gearLog ?? []) !== JSON.stringify(loadedSnapshot.current.gearLog ?? []) ||
            JSON.stringify(saved.outfits ?? {}) !== JSON.stringify(loadedSnapshot.current.outfits ?? {})) {
          throw new Error('Outfit changed in another tab');
        }
        if (JSON.stringify(saved.draws ?? []) !== JSON.stringify(loadedSnapshot.current.draws ?? [])) {
          throw new Error('Prize history changed in another tab');
        }
      }
      if(previous!==lastSavedRaw.current)throw Error('Another tab saved newer progress');
      const serialized = JSON.stringify(state);
      window.localStorage.setItem(key, serialized);
      saveCloud(activeProfileId,state);
      lastSavedRaw.current = serialized;
      loadedSnapshot.current = state;
      setSaveError(false);
    } catch {
      setSaveError(true);
    }
  }, [state, activeProfileId]);

  useEffect(()=>{
    if(state.rewardAudit?.cutoff===cutoff&&state.rewardAudit.matched)return;
    if(!state.rewardAudit&&!state.quizHistory.some(a=>!a.credits)&&!Object.values(state.mistakes).some(m=>m.correctStreak>0&&!m.mastered))return;
    setState(reconcile);
  },[activeProfileId,state.rewardAudit,state.quizHistory]);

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
  const prevAward=useRef(state.bonusHistory?.[0]);
  const prevLevelRef = useRef<number>(getLevelInfo(state.xp).level);

  useEffect(() => {
    const newToasts: ToastNotification[] = [];
    const bonuses=state.bonusHistory??[];
    const index=prevAward.current?bonuses.indexOf(prevAward.current):-1;
    const fresh=bonuses.slice(0,index<0?bonuses.length:index);
    prevAward.current=bonuses[0];
    if(fresh.length) newToasts.push({
      id:'bonus-'+Date.now(),kind:'info',title:'獎勵入帳 ★ +'+fresh.reduce((sum,b)=>sum+b.stars,0),
      subtitle:fresh.map(b=>b.label).join('、'),color:'#047857',
    });
    const currentLevel = getLevelInfo(state.xp);
    if (currentLevel.level > prevLevelRef.current) {
      newToasts.push({
        id: `lvl-${currentLevel.level}-${Date.now()}`,
        kind: 'level',
        title: `升級啦！Lv.${currentLevel.level} ${currentLevel.title}`,
        subtitle: `獲得 ${currentLevel.level-prevLevelRef.current} 次抽獎機會，快到星星商店轉一轉！`,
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
  }, [state.unlockedBadges, state.xp, state.bonusHistory, enqueueToasts]);

  const applyBadgeAndLevelCheck = useCallback(
    (_prevXp: number, nextState: StudyState, latestAttempt?: QuizAttempt): StudyState => {
      nextState=payLevels(gain(nextState,nextState.xp-_prevXp),_prevXp);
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

  const recordAnswer = useCallback((questionId: string, userAnswer: string, isCorrect: boolean, selfCheck=false) => {
    setState((prev) => {
      const today = getTodayDateString();
      const prevTodayAnswered = prev.todayDate === today ? prev.todayAnswered : 0;
      const existingMistake = prev.mistakes[questionId];
      const nextMistakes = { ...prev.mistakes };
      const now = Date.now();

      if (!isCorrect) {
        nextMistakes[questionId] = {
          questionId,
          wrongCount: (existingMistake?.wrongCount ?? 0) + 1,
          correctStreak: 0,
          lastWrongAt: now,
          lastUserAnswer: userAnswer,
          mastered: false,
          note: existingMistake?.note,
        };
      } else if (existingMistake) {
        nextMistakes[questionId] = review(existingMistake,now);
      }

      const nextQuestionStats: Record<string, QuestionAttemptStat> = {
        ...(prev.questionStats ?? {}),
        [questionId]: updateQuestionAttemptStat(prev.questionStats?.[questionId], isCorrect, now),
      };

      if(!prev.questionStats?.[questionId]&&(selfCheck||!userAnswer.trim()))nextQuestionStats[questionId].ungraded=true;
      if(prev.questionStats?.[questionId]?.ungraded)nextQuestionStats[questionId].ungraded=true;
      const nextMasteredQuestions = isCorrect
        ? prev.masteredQuestionIds.includes(questionId)
          ? prev.masteredQuestionIds
          : [...prev.masteredQuestionIds, questionId]
        : prev.masteredQuestionIds.filter((id) => id !== questionId);

      const updated = {
        ...prev,
        todayDate: today,
        todayAnswered: prevTodayAnswered + 1,
        totalAnswered: prev.totalAnswered + 1,
        totalCorrect: prev.totalCorrect + (isCorrect ? 1 : 0),
        mistakes: nextMistakes,
        questionStats: nextQuestionStats,
        masteredQuestionIds: nextMasteredQuestions,
      };
      if(selfCheck || !userAnswer.trim()) return updated;
      const old=prev.questionStats?.[questionId];
      if(old?.correctCount||(!isCorrect&&old?.attempts))return updated;
      const repair=!!existingMistake && !existingMistake.mastered && (existingMistake.correctStreak??0)===0;
      const mission=answerMission(updated,questionId,isCorrect,repair,today);
      const key='q:'+questionId;
      if(!isCorrect||!repair||prev.masteryBonuses?.includes(key))return mission;
      return applyBadgeAndLevelCheck(prev.xp,{...mission,xp:prev.xp+10,masteryBonuses:[...(prev.masteryBonuses??[]),key]});
    });
  }, [applyBadgeAndLevelCheck]);

  const completeQuizSession = useCallback(
    (attempt: QuizAttempt) => {
      setState((prev) => {
        const today = getTodayDateString();
        if(prev.paidSessions?.includes(attempt.id)||prev.quizHistory.some(q=>q.id===attempt.id))return prev;
        const paid=new Set(prev.paidAnswers??prev.quizHistory.flatMap(q=>q.credits??[]));
        let result=attempt;
        if(attempt.credits&&attempt.questionIds){
          const correct=new Set(attempt.correctIds),claimed=new Set(attempt.credits),credits:string[]=[];
          const reward=newRewards(attempt.mode,attempt.questionIds.map(id=>{
            if(!claimed.has(id)||!correct.has(id)||paid.has(id)||!prev.questionStats[id]?.correctCount)return false;
            credits.push(id);paid.add(id);return true;
          }));
          result={...attempt,credits,earnedXp:reward.earnedXp,earnedStars:reward.earnedStars};
        }
        const payable=!result.credits||result.credits.length===result.gradedCorrect;
        const completedMocks=new Set(prev.completedMocks??prev.quizHistory.filter(prepMock).map(a=>a.paperId!));
        if(prepMock(result))completedMocks.add(result.paperId!);
        const streakUpdate = updateDailyStreak(prev.lastStudyDate, prev.dailyStreak, today);
        const prevPerfectPapers = prev.perfectPaperIds ?? [];
        const nextPerfectPapers =
          attempt.paperId &&
          attempt.isFullPaperRun &&
          attempt.isPerfectSinglePass &&
          !prevPerfectPapers.includes(attempt.paperId)
            ? [...prevPerfectPapers, attempt.paperId]
            : prevPerfectPapers;

        const nextState: StudyState = {
          ...prev,
          plan:attempt.planId?prev.plan?.map(t=>t.id===attempt.planId&&attempt.totalQuestions>=t.count&&!attempt.partial?{...t,done:true}:t):prev.plan,
          paidSessions:[...new Set([...(prev.paidSessions??prev.quizHistory.map(q=>q.id)),attempt.id])],
          paidAnswers:[...paid],completedMocks:[...completedMocks],
          guardians:payable?grade(prev,result):prev.guardians,
          xp: prev.xp + result.earnedXp,
          stars: prev.stars + result.earnedStars,
          bestCombo: Math.max(prev.bestCombo, attempt.maxCombo),
          dailyStreak: streakUpdate.dailyStreak,
          lastStudyDate: streakUpdate.lastStudyDate,
          perfectPaperIds: nextPerfectPapers,
          quizHistory: [result, ...prev.quizHistory].slice(0, 60),
        };
        const settled=attempt.mode==='mock'&&!attempt.partial&&payable?mockMission(nextState,attempt.gradedCount??0,attempt.gradedCorrect??0,today):nextState;
        return applyBadgeAndLevelCheck(prev.xp, settled, result);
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
        const key='q:'+questionId;
        const paid=prev.masteryBonuses??[];
        const bonusXp = mastered && !target.mastered && !paid.includes(key) ? 10 : 0;
        const nextState: StudyState = {
          ...prev,
          xp: prev.xp + bonusXp,
          masteryBonuses: paid.includes(key)?paid:[...paid,key],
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
        const key='f:'+flashcardId;
        const paid=prev.masteryBonuses??[];
        const bonusXp = exists || paid.includes(key) ? 0 : 5;
        const nextState: StudyState = {
          ...prev,
          xp: prev.xp + bonusXp,
          masteryBonuses: paid.includes(key)?paid:[...paid,key],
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

  const refreshRemoteContent = useCallback(
    async (showToast = false) => {
      setSyncStatus('syncing');
      const fetched = await fetchClassContent();
      if (fetched) {
        setRemoteContent(fetched);
        setSyncStatus('synced');
        setLastSyncedAt(Date.now());
        try {
          window.localStorage.setItem(REMOTE_CACHE_STORAGE_KEY, JSON.stringify(fetched));
        } catch {
          // Ignore storage errors
        }
        if (showToast) {
          pushInfoToast(
            '雲端題庫已同步',
            `已取得最新班級題庫（自訂 ${fetched.customQuestions.length} 題・閃卡 ${fetched.customFlashcards.length} 張）`,
          );
        }
      } else {
        setSyncStatus('error');
        if (showToast) {
          pushInfoToast('無法取得雲端題庫', '目前僅使用內建與本機題庫，請稍後重試。');
        }
      }
    },
    [pushInfoToast],
  );

  const remoteContentRef = useRef<ClassContentPayload | null>(remoteContent);
  remoteContentRef.current = remoteContent;
  const lastAutoSyncCheckRef = useRef<number>(0);

  const checkRemoteSilentUpdate = useCallback(async () => {
    const now = Date.now();
    if (now - lastAutoSyncCheckRef.current < 60_000) return;
    lastAutoSyncCheckRef.current = now;
    const fetched = await fetchClassContent();
    if (!fetched) return;
    const current = remoteContentRef.current;
    const hasNew =
      !current ||
      fetched.updatedAt > current.updatedAt ||
      fetched.customQuestions.length !== current.customQuestions.length ||
      fetched.customFlashcards.length !== current.customFlashcards.length;
    if (hasNew) {
      setRemoteContent(fetched);
      setSyncStatus('synced');
      setLastSyncedAt(now);
      try {
        window.localStorage.setItem(REMOTE_CACHE_STORAGE_KEY, JSON.stringify(fetched));
      } catch {
        // Ignore storage errors
      }
      if (current && (fetched.customQuestions.length > current.customQuestions.length || fetched.customFlashcards.length > current.customFlashcards.length)) {
        pushInfoToast(
          '發現老師新題目，已自動同步最新題庫！',
          `最新班級題庫共 ${fetched.customQuestions.length} 題・閃卡 ${fetched.customFlashcards.length} 張`,
        );
      }
    }
  }, [pushInfoToast]);

  useEffect(() => {
    lastAutoSyncCheckRef.current = Date.now();
    void refreshRemoteContent(false);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void checkRemoteSilentUpdate();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void checkRemoteSilentUpdate();
      }
    }, 300_000);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.clearInterval(intervalId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const markPublishedToCloud = useCallback((publishedPayload: ClassContentPayload) => {
    setRemoteContent(publishedPayload);
    setSyncStatus('synced');
    setLastSyncedAt(Date.now());
    try {
      window.localStorage.setItem(REMOTE_CACHE_STORAGE_KEY, JSON.stringify(publishedPayload));
    } catch {
      // Ignore storage errors
    }
    setState((prev) => ({
      ...prev,
      customUnits: [],
      customQuestions: [],
      customFlashcards: [],
      deletedRemoteQuestionIds: [],
      deletedRemoteFlashcardIds: [],
      deletedRemoteUnitIds: [],
      hiddenBuiltinQuestionIds: publishedPayload.hiddenBuiltinQuestionIds,
      customPublisherOverrides: publishedPayload.customPublisherOverrides,
      teacherPinHash: publishedPayload.teacherPinHash ?? prev.teacherPinHash,
    }));
  }, []);

  const updateTeacherPinHash = useCallback((hash: string) => {
    setState((prev) => ({
      ...prev,
      teacherPinHash: hash,
    }));
  }, []);

  const updateCustomQuestion = useCallback((question: Question) => {
    setState((prev) => {
      const existsLocally = prev.customQuestions.some((q) => q.id === question.id);
      const nextCustomQuestions = existsLocally
        ? prev.customQuestions.map((q) => (q.id === question.id ? question : q))
        : [question, ...prev.customQuestions];
      return {
        ...prev,
        customQuestions: nextCustomQuestions,
      };
    });
  }, []);

  const deleteCustomQuestion = useCallback(
    (questionId: string) => {
      setState((prev) => {
        const nextMistakes = { ...prev.mistakes };
        delete nextMistakes[questionId];
        const existsRemote = remoteContent?.customQuestions.some((q) => q.id === questionId);
        const nextDeletedRemote =
          existsRemote && !prev.deletedRemoteQuestionIds.includes(questionId)
            ? [...prev.deletedRemoteQuestionIds, questionId]
            : prev.deletedRemoteQuestionIds;
        return {
          ...prev,
          customQuestions: prev.customQuestions.filter((q) => q.id !== questionId),
          deletedRemoteQuestionIds: nextDeletedRemote,
          mistakes: nextMistakes,
        };
      });
    },
    [remoteContent],
  );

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

  const addCustomFlashcard = useCallback((flashcard: Omit<Flashcard, 'id' | 'source'>) => {
    const created: Flashcard = {
      ...flashcard,
      id: `custom-fc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      source: 'custom',
    };
    setState((prev) => ({
      ...prev,
      customFlashcards: [created, ...prev.customFlashcards],
    }));
  }, []);

  const updateCustomFlashcard = useCallback((flashcard: Flashcard) => {
    setState((prev) => {
      const existsLocally = prev.customFlashcards.some((f) => f.id === flashcard.id);
      return {
        ...prev,
        customFlashcards: existsLocally
          ? prev.customFlashcards.map((f) => (f.id === flashcard.id ? flashcard : f))
          : [flashcard, ...prev.customFlashcards],
      };
    });
  }, []);

  const deleteCustomFlashcard = useCallback(
    (flashcardId: string) => {
      setState((prev) => {
        const existsRemote = remoteContent?.customFlashcards.some((f) => f.id === flashcardId);
        const nextDeletedRemote =
          existsRemote && !prev.deletedRemoteFlashcardIds.includes(flashcardId)
            ? [...prev.deletedRemoteFlashcardIds, flashcardId]
            : prev.deletedRemoteFlashcardIds;
        return {
          ...prev,
          customFlashcards: prev.customFlashcards.filter((f) => f.id !== flashcardId),
          deletedRemoteFlashcardIds: nextDeletedRemote,
        };
      });
    },
    [remoteContent],
  );

  const importSharePack = useCallback(
    (questions: Question[], flashcards: Flashcard[]) => {
      setState((prev) => {
        const existingQIds = new Set([
          ...prev.customQuestions.map((q) => q.id),
          ...(remoteContent?.customQuestions ?? []).map((q) => q.id),
        ]);
        const existingFIds = new Set([
          ...prev.customFlashcards.map((f) => f.id),
          ...(remoteContent?.customFlashcards ?? []).map((f) => f.id),
        ]);
        const newQs = questions
          .filter((q) => !existingQIds.has(q.id))
          .map((q) => ({ ...q, source: 'custom' as const }));
        const newFs = flashcards
          .filter((f) => !existingFIds.has(f.id))
          .map((f) => ({ ...f, source: 'custom' as const }));

        const nextState: StudyState = {
          ...prev,
          customQuestions: [...newQs, ...prev.customQuestions],
          customFlashcards: [...newFs, ...prev.customFlashcards],
        };
        return applyBadgeAndLevelCheck(prev.xp, nextState);
      });
    },
    [remoteContent, applyBadgeAndLevelCheck],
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
    prevAward.current=nextState.bonusHistory?.[0];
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
        teacherPinHash: prev.teacherPinHash,
        customPublisherOverrides: prev.customPublisherOverrides,
        customUnits: prev.customUnits,
        customQuestions: prev.customQuestions,
        hiddenBuiltinQuestionIds: prev.hiddenBuiltinQuestionIds,
        customFlashcards: prev.customFlashcards,
        deletedRemoteQuestionIds: prev.deletedRemoteQuestionIds,
        deletedRemoteFlashcardIds: prev.deletedRemoteFlashcardIds,
        deletedRemoteUnitIds: prev.deletedRemoteUnitIds,
      };
    });
  }, []);

  const resetAllData = useCallback(() => {
    const profileName =
      STUDENT_PROFILES.find((p) => p.id === activeProfileId)?.name ?? '安博';
    setState(createInitialState(profileName));
  }, [activeProfileId]);

  const merged = useMemo(
    () => mergeClassContent(remoteContent, state),
    [remoteContent, state],
  );

  const subjectsWithOverrides = useMemo(
    () =>
      SUBJECTS.map((s) => ({
        ...s,
        publisher: merged.customPublisherOverrides[s.id] || s.publisher,
      })),
    [merged.customPublisherOverrides],
  );

  const allUnits = useMemo(
    () => [...BUILTIN_UNITS, ...merged.customUnits],
    [merged.customUnits],
  );

  const rules=useRules();
  const allQuestions = useMemo(
    () => [...merged.customQuestions, ...BUILTIN_QUESTIONS].map(q=>{
      const fix=rules.items?.[q.id]?rules.items[q.id].fix:state.fixes?.[q.id];
      return fix?{...q,answer:fix.answer,answers:fix.answers,acceptedAnswers:fix.acceptedAnswers,explanation:fix.explanation,hint:undefined}:q;
    }),
    [merged.customQuestions,state.fixes,rules.items],
  );

  const activeQuestions = useMemo(() => {
    const hiddenSet = new Set(merged.hiddenBuiltinQuestionIds);
    return allQuestions.filter(q=>!pending(state,q.id,rules.items??{})&&(q.source==='custom'||!hiddenSet.has(q.id)));
  }, [allQuestions, merged.hiddenBuiltinQuestionIds,state.reports,rules.items]);

  const allFlashcards = useMemo(
    () => [...merged.customFlashcards, ...BUILTIN_FLASHCARDS],
    [merged.customFlashcards],
  );

  const effectiveTeacherPinHash = state.teacherPinHash ?? remoteContent?.teacherPinHash;

  const activeMistakeCount = useMemo(
    () => activeQuestions.filter(q=>state.mistakes[q.id]&&!state.mistakes[q.id].mastered).length,
    [state.mistakes,activeQuestions],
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
        unitMistakes.set(q.unitId, (unitMistakes.get(q.unitId) ?? 0) + 1);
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

  const switchProfile = useCallback(
    (nextProfileId: string) => {
      if (nextProfileId === activeProfileId) return;
      if(cloud)return switchCloud(nextProfileId);
      const nextState = loadStateFromStorage(nextProfileId);
      prevUnlockedRef.current = new Set(nextState.unlockedBadges);
      prevAward.current=nextState.bonusHistory?.[0];
      prevLevelRef.current = getLevelInfo(nextState.xp).level;
      loadedSnapshot.current = nextState;
      lastSavedRaw.current = readProfileRaw(nextProfileId);
      setActiveProfileId(nextProfileId);
      setState(nextState);
      const profileName =
        STUDENT_PROFILES.find((p) => p.id === nextProfileId)?.name ?? nextState.studentName;
      pushInfoToast(`已切換至「${profileName}」`, '各自獨立記錄刷題進度與錯題本。');
    },
    [activeProfileId, pushInfoToast],
  );

  const masteredQuestionSet = useMemo(
    () => new Set(state.masteredQuestionIds),
    [state.masteredQuestionIds],
  );

  const firstTryCorrectSet = useMemo(() => {
    const set = new Set<string>();
    for (const [qId, stat] of Object.entries(state.questionStats ?? {})) {
      if (stat.firstTryCorrect) {
        set.add(qId);
      }
    }
    return set;
  }, [state.questionStats]);

  const perfectPaperSet = useMemo(
    () => new Set(state.perfectPaperIds ?? []),
    [state.perfectPaperIds],
  );

  // Persist before animation. Reloading or leaving the shop must not allow a reroll.
  const saveShop = (next: StudyState) => {
    if (state !== loadedSnapshot.current || next === state) return false;
    try {
      const key = getProfileStorageKey(activeProfileId);
      const raw = localStorage.getItem(key);
      if (raw !== lastSavedRaw.current) return false;
      const saved = raw === null ? undefined : JSON.parse(raw);
      if (raw !== null && (!saved || typeof saved !== 'object' || Array.isArray(saved))) return false;
      if (JSON.stringify(saved?.draws ?? []) !== JSON.stringify(state.draws ?? [])) return false;
      if (saved && saved.xp !== state.xp) return false;
      const serialized = JSON.stringify(next);
      localStorage.setItem(key, serialized);
      saveCloud(activeProfileId,next);
      lastSavedRaw.current = serialized;
      loadedSnapshot.current = next;
      setState(next);
      setSaveError(false);
      return true;
    } catch {
      return false;
    }
  };

  const wheel=useSharedWheel();
  const value: StudyContextValue = {
    rules,
    saveStudyTools:patch=>saveShop({...state,...patch}),
    wheel,
    state,
    activeProfileId,
    profiles: STUDENT_PROFILES,
    switchProfile,
    manageFamily: action => saveShop(familyUpdate(state,action,Date.now())),
    guard: (id,action) => saveShop(changeGuard(state,id,action,Date.now())),
    follow: (slot,index) => saveShop(select(state,slot,index)),
    selectHero: hero => heroIds.includes(hero) && saveShop({...state,hero}),
    equip: (id,action) => saveShop(changeGear(state,id,action,Date.now())),
    wheelCommit:async action=>{
      if(!cloud||state!==loadedSnapshot.current||!wheel.current())return false;
      const key=getProfileStorageKey(activeProfileId);
      if(localStorage.getItem(key)!==lastSavedRaw.current)return false;
      const index=action.redeem?state.draws?.indexOf(action.redeem):-1;
      if(action.redeem&&(index==null||index<0))return false;
      const next=await settleWheel({source:action.source,index,wheelRevision:wheel.revision});
      if(!next||state!==loadedSnapshot.current||localStorage.getItem(key)!==lastSavedRaw.current)return false;
      try{
        const merged={...state,draws:next.draws,stars:next.stars};
        const serialized=JSON.stringify(merged);
        localStorage.setItem(key,serialized);
        lastSavedRaw.current=serialized;
        loadedSnapshot.current=merged;
        setState(merged);
        return true;
      }catch{return false}
    },
    spin: source => {
      if(cloud)return;
      if(!wheel.current())return;
      const draw = newDraw({...state,prizeList:wheel.items??state.prizeList},source);
      if(draw){
        const input={...state,prizeList:wheel.items??state.prizeList};
        const next=recordDraw(input,draw);
        if(next!==input&&saveShop({...next,prizeList:state.prizeList}))return draw;
      }
    },
    redeemPrize: record => !cloud&&saveShop(usePrize(state,record,Date.now())),
    reward: action => {
      const now = Date.now();
      setState(prev=>applyReward(prev,action,now));
    },
    masteredQuestionSet,
    firstTryCorrectSet,
    perfectPaperSet,
    subjectsWithOverrides,
    allUnits,
    allQuestions,
    activeQuestions,
    allFlashcards,
    activeMistakeCount,
    subjectStats,
    weakestUnit,
    remoteContent,
    syncStatus,
    lastSyncedAt,
    hasUnpublishedChanges: merged.hasUnpublishedChanges,
    pendingChangeCount: merged.pendingChangeCount,
    remoteQuestionIds: merged.remoteQuestionIds,
    remoteFlashcardIds: merged.remoteFlashcardIds,
    localDraftQuestionIds: merged.localDraftQuestionIds,
    localDraftFlashcardIds: merged.localDraftFlashcardIds,
    mergedClassContent: {
      customUnits: merged.customUnits,
      customQuestions: merged.customQuestions,
      customFlashcards: merged.customFlashcards,
      hiddenBuiltinQuestionIds: merged.hiddenBuiltinQuestionIds,
      customPublisherOverrides: merged.customPublisherOverrides,
    },
    effectiveTeacherPinHash,
    toasts,
    dismissToast,
    pushInfoToast,
    refreshRemoteContent,
    markPublishedToCloud,
    updateTeacherPinHash,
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
    addCustomFlashcard,
    updateCustomFlashcard,
    deleteCustomFlashcard,
    importSharePack,
    toggleHideBuiltinQuestion,
    addCustomUnit,
    updatePublisherOverride,
    restoreFullBackup,
    resetProgressOnly,
    resetAllData,
  };

  if(!rules.initial)return <div className="p-6">正在同步家庭更正答案。若無法載入，請確認網路後 <button className="underline" onClick={()=>location.reload()}>重新整理</button></div>;
  return <StudyContext.Provider value={value}>{cloud&&!rules.ready&&<div role="alert">家庭更正暫停同步，使用上次讀取的版本。</div>}{saveError && <div role="alert" className="bg-red-100 p-3 text-red-900">瀏覽器無法儲存最新紀錄。請先匯出備份，再切換帳號或關閉網頁。</div>}{children}</StudyContext.Provider>;
};

export function useStudy(): StudyContextValue {
  const ctx = useContext(StudyContext);
  if (!ctx) throw new Error('useStudy must be used within StudyProvider');
  return ctx;
}
