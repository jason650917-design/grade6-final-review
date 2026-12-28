import { MistakeRecord, Question, QuestionAttemptStat, QuestionType, SubjectId } from '../types/study';

/** Convert full-width ASCII characters & full-width space to half-width. */
export function toHalfWidth(str: string): string {
  return str
    .replace(/\u3000/g, ' ')
    .replace(/[\uFF01-\uFF5E]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0));
}

/** Normalize an answer string for forgiving comparison (whitespace, full-width, casing). */
export function normalizeAnswer(input: string): string {
  return toHalfWidth(input).replace(/[‘’]/g, "'").trim().replace(/\s+/g, ' ').toLowerCase();
}

function normalizeBooleanAnswer(input: string): string {
  const norm = normalizeAnswer(input);
  if (norm === 'o' || norm === '對' || norm === '正確' || norm === 'true' || norm === '是') {
    return 'o';
  }
  if (norm === 'x' || norm === '錯' || norm === '錯誤' || norm === 'false' || norm === '否') {
    return 'x';
  }
  return norm;
}

export const MULTI_DELIM = '|||';
export const SELF_PASS_TOKEN = '__SELF_PASS__';
export const SELF_FAIL_TOKEN = '__SELF_FAIL__';

export function parseMultiSelection(userAnswer: string): string[] {
  if (!userAnswer || !userAnswer.trim()) return [];
  const trimmed = userAnswer.trim();
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) return parsed.map(String);
    } catch {
      // fall back to delimiter split
    }
  }
  return trimmed
    .split(MULTI_DELIM)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function encodeMultiSelection(items: string[]): string {
  return items.join(MULTI_DELIM);
}

/** Check whether userAnswer matches the question's answer or acceptedAnswers. */
export function checkAnswer(question: Question, userAnswer: string): boolean {
  if (!userAnswer || !userAnswer.trim()) return false;

  if (question.type === 'selfcheck') {
    return userAnswer.trim() === SELF_PASS_TOKEN;
  }

  if (question.type === 'multi') {
    const expected = (question.answers ?? []).map((s) => normalizeAnswer(s)).filter(Boolean);
    if (expected.length === 0) return false;
    const selected = parseMultiSelection(userAnswer).map((s) => normalizeAnswer(s));
    const expectedSet = new Set(expected);
    const selectedSet = new Set(selected);
    if (expectedSet.size !== selectedSet.size) return false;
    for (const item of expectedSet) {
      if (!selectedSet.has(item)) return false;
    }
    return true;
  }

  if (question.type === 'boolean') {
    return normalizeBooleanAnswer(userAnswer) === normalizeBooleanAnswer(question.answer);
  }

  if (question.type === 'fill' && question.subjectId === 'english') {
    const clean = (s: string) => {
      if (/注意大小寫與標點/.test(question.prompt)) {
        return toHalfWidth(s).replace(/[‘’]/g, "'").trim().replace(/\s+/g,' ');
      }
      let t = normalizeAnswer(s);
      if (!/標點/.test(question.prompt)) t = t.replace(/[.!?。]$/, '');
      if (/^\d{1,2}:\d{2}$/.test(question.answer)) t = t.replace(/^0(?=\d:)/, '');
      if (/^\d(?:、\d)+$/.test(question.answer)) t = t.replace(/[、,;\s]+/g, '');
      return t;
    };
    return [question.answer, ...(question.acceptedAnswers ?? [])].some(a => clean(a) === clean(userAnswer));
  }
  if(question.type==='fill' && question.subjectId==='math'){
    const clean=(s:string)=>normalizeAnswer(s).replace(/\s*([:/])\s*/g,'$1')
      .replace(/^(\d+)\.0+$/, '$1');
    return [question.answer,...(question.acceptedAnswers??[])].some(a=>clean(a)===clean(userAnswer));
  }
  const normalizedUser = normalizeAnswer(userAnswer);
  if (normalizedUser === normalizeAnswer(question.answer)) {
    return true;
  }

  if (question.type === 'fill' && question.acceptedAnswers && question.acceptedAnswers.length > 0) {
    return question.acceptedAnswers.some((accepted) => normalizeAnswer(accepted) === normalizedUser);
  }

  return false;
}

/** Fisher-Yates shuffle returning a new array. */
export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export interface SelectQuestionsOptions {
  subjectId: SubjectId | 'all';
  unitIds?: string[];
  types?: QuestionType[];
  count: number; // <= 0 means all matching
  mistakes?: Record<string, MistakeRecord>;
  prioritizeWeak?: boolean;
  preserveOrder?: boolean;
}

/** Filter and select questions for a quiz session. */
export function selectQuestions(pool: Question[], opts: SelectQuestionsOptions): Question[] {
  let filtered = pool.filter((q) => {
    if (opts.subjectId !== 'all' && q.subjectId !== opts.subjectId) return false;
    if (opts.unitIds && opts.unitIds.length > 0 && !opts.unitIds.includes(q.unitId)) return false;
    if (opts.types && opts.types.length > 0 && !opts.types.includes(q.type)) return false;
    return true;
  });

  if (opts.preserveOrder) {
    // Keep original order
  } else if (opts.prioritizeWeak && opts.mistakes) {
    const mistakes = opts.mistakes;
    const activeWeak: Question[] = [];
    const others: Question[] = [];
    for (const q of filtered) {
      const m = mistakes[q.id];
      if (m && !m.mastered) {
        activeWeak.push(q);
      } else {
        others.push(q);
      }
    }
    filtered = [...shuffleArray(activeWeak), ...shuffleArray(others)];
  } else {
    filtered = shuffleArray(filtered);
  }

  if (opts.count > 0) {
    return filtered.slice(0, opts.count);
  }
  return filtered;
}

export interface QuizRewardParams {
  mode: 'practice' | 'mock' | 'mistake';
  totalQuestions: number;
  correctCount: number;
  maxCombo: number;
}

/** Compute score (0-100), earned XP, and earned stars for a completed quiz. */
export function calculateQuizRewards(params: QuizRewardParams): {
  score: number;
  earnedXp: number;
  earnedStars: number;
} {
  const { mode, totalQuestions, correctCount, maxCombo } = params;
  if (totalQuestions <= 0) {
    return { score: 0, earnedXp: 0, earnedStars: 0 };
  }

  const score = Math.round((correctCount / totalQuestions) * 100);
  const baseXp = correctCount * 10;
  const comboXp = Math.floor(maxCombo / 3) * 15;
  const mockBonusXp = mode === 'mock' ? 25 : 0;
  const perfectBonusXp = score === 100 && totalQuestions >= 5 ? 30 : 0;
  const mistakeBonusXp = mode === 'mistake' ? correctCount * 5 : 0;

  const earnedXp = baseXp + comboXp + mockBonusXp + perfectBonusXp + mistakeBonusXp;

  let earnedStars = 0;
  if (score >= 90) earnedStars = 3;
  else if (score >= 75) earnedStars = 2;
  else if (score >= 50) earnedStars = 1;

  if (mode === 'mock' && score === 100 && totalQuestions >= 5) {
    earnedStars += 1;
  } else if (mode === 'mistake' && correctCount >= 3) {
    earnedStars += 1;
  }

  return { score, earnedXp, earnedStars };
}

/** Update per-question attempt stats while permanently preserving the very first-try result. */
export function updateQuestionAttemptStat(
  prev: QuestionAttemptStat | undefined,
  isCorrect: boolean,
  now = Date.now(),
): QuestionAttemptStat {
  if (!prev) {
    return {
      attempts: 1,
      correctCount: isCorrect ? 1 : 0,
      wrongCount: isCorrect ? 0 : 1,
      firstTryCorrect: isCorrect,
      lastCorrect: isCorrect,
      consecutiveCorrect: isCorrect ? 1 : 0,
      firstAttemptAt: now,
      lastAttemptAt: now,
    };
  }
  return {
    attempts: prev.attempts + 1,
    correctCount: prev.correctCount + (isCorrect ? 1 : 0),
    wrongCount: prev.wrongCount + (isCorrect ? 0 : 1),
    firstTryCorrect: prev.firstTryCorrect,
    lastCorrect: isCorrect,
    consecutiveCorrect: isCorrect ? prev.consecutiveCorrect + 1 : 0,
    firstAttemptAt: prev.firstAttemptAt,
    lastAttemptAt: now,
  };
}
