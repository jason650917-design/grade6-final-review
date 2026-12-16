import { LEVELS } from '../data/badges';
import { QuizAttempt, StudyState, SubjectId } from '../types/study';

/** Return local date string in YYYY-MM-DD format. */
export function getTodayDateString(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Compute whole days remaining until examDate (clamped at 0 if past). */
export function getDaysUntilExam(examDate: string, now = new Date()): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(examDate.trim());
  if (!match) return 0;
  const target = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = target.getTime() - today.getTime();
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

export interface LevelInfo {
  level: number;
  title: string;
  currentXp: number;
  currentTierMinXp: number;
  nextLevelXp: number | null;
  progressPct: number;
  isMaxLevel: boolean;
}

/** Determine level tier and progress bar percentage from total XP. */
export function getLevelInfo(xp: number): LevelInfo {
  const safeXp = Math.max(0, xp);
  let current = LEVELS[0];
  let next: (typeof LEVELS)[number] | null = null;

  for (let i = 0; i < LEVELS.length; i += 1) {
    if (safeXp >= LEVELS[i].minXp) {
      current = LEVELS[i];
      next = i + 1 < LEVELS.length ? LEVELS[i + 1] : null;
    }
  }

  if (!next) {
    return {
      level: current.level,
      title: current.title,
      currentXp: safeXp,
      currentTierMinXp: current.minXp,
      nextLevelXp: null,
      progressPct: 100,
      isMaxLevel: true,
    };
  }

  const span = next.minXp - current.minXp;
  const gained = safeXp - current.minXp;
  const progressPct = Math.min(100, Math.max(0, Math.round((gained / span) * 100)));

  return {
    level: current.level,
    title: current.title,
    currentXp: safeXp,
    currentTierMinXp: current.minXp,
    nextLevelXp: next.minXp,
    progressPct,
    isMaxLevel: false,
  };
}

/** Update daily study streak based on lastStudyDate and todayStr (YYYY-MM-DD). */
export function updateDailyStreak(
  lastStudyDate: string,
  currentStreak: number,
  todayStr: string,
): { dailyStreak: number; lastStudyDate: string } {
  if (!lastStudyDate) {
    return { dailyStreak: 1, lastStudyDate: todayStr };
  }
  if (lastStudyDate === todayStr) {
    return { dailyStreak: Math.max(1, currentStreak), lastStudyDate: todayStr };
  }

  const prev = new Date(`${lastStudyDate}T00:00:00`);
  const today = new Date(`${todayStr}T00:00:00`);
  const diffDays = Math.round((today.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays === 1) {
    return { dailyStreak: currentStreak + 1, lastStudyDate: todayStr };
  }
  return { dailyStreak: 1, lastStudyDate: todayStr };
}

/** Check which new badge IDs should be unlocked given the updated state. */
export function evaluateNewBadges(
  state: StudyState,
  latestAttempt?: QuizAttempt,
): string[] {
  const already = new Set(state.unlockedBadges);
  const newlyUnlocked: string[] = [];

  const grant = (id: string, condition: boolean) => {
    if (!already.has(id) && condition) {
      newlyUnlocked.push(id);
    }
  };

  const history = state.quizHistory;
  const masteredMistakes = Object.values(state.mistakes).filter((m) => m.mastered).length;
  const subjectsPracticed = new Set<SubjectId>(
    history
      .map((a) => a.subjectId)
      .filter((s): s is SubjectId => s !== 'all'),
  );

  grant('first_quiz', history.length >= 1);
  grant('combo_5', state.bestCombo >= 5 || (latestAttempt?.maxCombo ?? 0) >= 5);
  grant('combo_10', state.bestCombo >= 10 || (latestAttempt?.maxCombo ?? 0) >= 10);
  grant(
    'perfect_mock',
    history.some((a) => a.mode === 'mock' && a.score === 100 && a.totalQuestions >= 5),
  );
  grant('mistake_cleaner', masteredMistakes >= 5);
  grant(
    'all_rounder',
    (['chinese', 'math', 'science', 'social', 'english'] as SubjectId[]).every((s) =>
      subjectsPracticed.has(s),
    ),
  );
  grant('flashcard_master', state.masteredFlashcardIds.length >= 15);
  grant('streak_3', state.dailyStreak >= 3);
  grant('century_scholar', state.totalAnswered >= 100);
  grant('custom_author', state.customQuestions.length >= 1);
  grant(
    'math_ace',
    history.some((a) => a.subjectId === 'math' && a.score >= 90 && a.totalQuestions >= 5),
  );
  grant(
    'language_star',
    history.some((a) => a.subjectId === 'chinese' && a.score >= 85 && a.totalQuestions >= 5) &&
      history.some((a) => a.subjectId === 'english' && a.score >= 85 && a.totalQuestions >= 5),
  );

  return newlyUnlocked;
}
