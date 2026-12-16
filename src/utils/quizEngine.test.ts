import { describe, expect, it } from 'vitest';
import {
  SELF_FAIL_TOKEN,
  SELF_PASS_TOKEN,
  calculateQuizRewards,
  checkAnswer,
  encodeMultiSelection,
  normalizeAnswer,
  selectQuestions,
  updateQuestionAttemptStat,
} from './quizEngine';
import { Question } from '../types/study';

const sampleSingle: Question = {
  id: 'q1',
  subjectId: 'math',
  unitId: 'ma-u5',
  type: 'single',
  difficulty: 'easy',
  prompt: '24:36 最簡整數比？',
  options: ['2：3', '3：2', '4：6', '6：9'],
  answer: '2：3',
  explanation: '同除 12',
  source: 'builtin',
};

const sampleBool: Question = {
  id: 'q2',
  subjectId: 'science',
  unitId: 'sc-u4',
  type: 'boolean',
  difficulty: 'easy',
  prompt: '電磁鐵可控制磁性開關',
  answer: 'O',
  explanation: '通電有磁性',
  source: 'builtin',
};

const sampleFill: Question = {
  id: 'q3',
  subjectId: 'math',
  unitId: 'ma-u6',
  type: 'fill',
  difficulty: 'medium',
  prompt: '半徑10圓心角90度扇形面積？',
  answer: '78.5',
  acceptedAnswers: ['78.5', '78.5平方公分'],
  explanation: '10*10*3.14/4',
  source: 'builtin',
};

describe('quizEngine', () => {
  it('normalizes whitespace, full-width characters, and casing', () => {
    expect(normalizeAnswer('  ７８．５  ')).toBe('78.5');
    expect(normalizeAnswer('  Studies  ')).toBe('studies');
  });

  it('checks single, boolean, and fill questions accurately', () => {
    expect(checkAnswer(sampleSingle, '2：3')).toBe(true);
    expect(checkAnswer(sampleSingle, '3：2')).toBe(false);

    expect(checkAnswer(sampleBool, 'O')).toBe(true);
    expect(checkAnswer(sampleBool, '對')).toBe(true);
    expect(checkAnswer(sampleBool, 'X')).toBe(false);

    expect(checkAnswer(sampleFill, ' ７８．５ ')).toBe(true);
    expect(checkAnswer(sampleFill, '78.5平方公分')).toBe(true);
    expect(checkAnswer(sampleFill, '31.4')).toBe(false);
    expect(checkAnswer(sampleFill, '')).toBe(false);
  });

  it('checks multi-choice and selfcheck questions accurately', () => {
    const sampleMulti: Question = {
      id: 'qm',
      subjectId: 'science',
      unitId: 'sc-u4',
      type: 'multi',
      difficulty: 'medium',
      prompt: '哪些方法可增強電磁鐵磁力？',
      options: ['增加串聯電池數', '增加線圈圈數', '改放木棒', '電池正負極反接'],
      answers: ['增加串聯電池數', '增加線圈圈數'],
      answer: '增加串聯電池數、增加線圈圈數',
      explanation: '串聯電池與線圈圈數可增強磁力',
      source: 'builtin',
    };
    expect(checkAnswer(sampleMulti, encodeMultiSelection(['增加線圈圈數', '增加串聯電池數']))).toBe(true);
    expect(checkAnswer(sampleMulti, encodeMultiSelection(['增加串聯電池數']))).toBe(false);
    expect(
      checkAnswer(
        sampleMulti,
        encodeMultiSelection(['增加串聯電池數', '增加線圈圈數', '改放木棒']),
      ),
    ).toBe(false);

    const sampleSelf: Question = {
      id: 'qs',
      subjectId: 'chinese',
      unitId: 'zh-l7',
      type: 'selfcheck',
      difficulty: 'medium',
      prompt: '用「若……就必須……」造句。',
      answer: '若想要擁有強健身體，就必須養成運動習慣。',
      explanation: '條件句練習',
      source: 'builtin',
    };
    expect(checkAnswer(sampleSelf, SELF_PASS_TOKEN)).toBe(true);
    expect(checkAnswer(sampleSelf, SELF_FAIL_TOKEN)).toBe(false);
  });

  it('prioritizes weak questions when prioritizeWeak is true', () => {
    const pool = [sampleSingle, sampleBool, sampleFill];
    const picked = selectQuestions(pool, {
      subjectId: 'all',
      count: 1,
      prioritizeWeak: true,
      mistakes: {
        q3: {
          questionId: 'q3',
          wrongCount: 2,
          correctStreak: 0,
          lastWrongAt: 1000,
          lastUserAnswer: '31.4',
          mastered: false,
        },
      },
    });
    expect(picked).toHaveLength(1);
    expect(picked[0].id).toBe('q3');
  });

  it('calculates score, XP, and stars correctly', () => {
    const mockPerfect = calculateQuizRewards({
      mode: 'mock',
      totalQuestions: 10,
      correctCount: 10,
      maxCombo: 10,
    });
    expect(mockPerfect.score).toBe(100);
    // 10*10 + floor(10/3)*15 (45) + 25 (mock) + 30 (perfect) = 200
    expect(mockPerfect.earnedXp).toBe(200);
    // 3 base + 1 mock perfect bonus
    expect(mockPerfect.earnedStars).toBe(4);
  });

  it('tracks first-try mastery strictly without overwriting a failed first attempt', () => {
    const firstRight = updateQuestionAttemptStat(undefined, true, 100);
    expect(firstRight.firstTryCorrect).toBe(true);
    expect(firstRight.lastCorrect).toBe(true);
    expect(firstRight.consecutiveCorrect).toBe(1);

    const firstWrong = updateQuestionAttemptStat(undefined, false, 200);
    expect(firstWrong.firstTryCorrect).toBe(false);
    expect(firstWrong.lastCorrect).toBe(false);
    expect(firstWrong.wrongCount).toBe(1);
    expect(firstWrong.consecutiveCorrect).toBe(0);

    const correctedLater = updateQuestionAttemptStat(firstWrong, true, 300);
    expect(correctedLater.firstTryCorrect).toBe(false);
    expect(correctedLater.lastCorrect).toBe(true);
    expect(correctedLater.attempts).toBe(2);
    expect(correctedLater.correctCount).toBe(1);
    expect(correctedLater.wrongCount).toBe(1);
    expect(correctedLater.consecutiveCorrect).toBe(1);

    const failedAgain = updateQuestionAttemptStat(firstRight, false, 400);
    expect(failedAgain.firstTryCorrect).toBe(true);
    expect(failedAgain.lastCorrect).toBe(false);
    expect(failedAgain.consecutiveCorrect).toBe(0);
    expect(failedAgain.wrongCount).toBe(1);
  });
});
