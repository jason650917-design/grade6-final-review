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
  nextLevelXp: number;
  progressPct: number;
}

// Preserve all six original thresholds. After Lv.6 each step costs 200 XP
// more than the previous one: 1000, 1200, 1400, ...
const base = LEVELS[LEVELS.length - 1];
const titles = ['解題高手', '知識探險家', '五科達人', '學習大師', '智慧領航員'];

export function levelAt(level: number) {
  if (level <= base.level) return LEVELS[level - 1];
  const n = level - base.level;
  const round = Math.floor((n - 1) / titles.length) + 1;
  const title = titles[(n - 1) % titles.length] + (round > 1 ? ' ' + round : '');
  return { level, title, minXp: base.minXp + 100 * n * (n + 9) };
}

export function getLevelInfo(xp: number): LevelInfo {
  const safeXp = Number.isFinite(xp) ? Math.max(0, xp) : 0;
  // Invert the cumulative cost, then check the exact integer boundaries.
  let level = safeXp < base.minXp
    ? LEVELS.filter(l => l.minXp <= safeXp).length
    : base.level + Math.floor(Math.sqrt((safeXp - base.minXp) / 100 + 20.25) - 4.5);
  if (levelAt(level).minXp > safeXp) level--;
  if (levelAt(level + 1).minXp <= safeXp) level++;
  const current = levelAt(level);
  const next = levelAt(level + 1);
  return {
    level,
    title: current.title,
    currentXp: safeXp,
    currentTierMinXp: current.minXp,
    nextLevelXp: next.minXp,
    progressPct: Math.floor(100 * (safeXp-current.minXp) / (next.minXp-current.minXp)),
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
