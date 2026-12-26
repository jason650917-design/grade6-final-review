import { describe, expect, it } from 'vitest';
import {
  evaluateNewBadges,
  getDaysUntilExam,
  getLevelInfo,
  levelAt,
  updateDailyStreak,
} from './gamification';
import { createInitialState } from '../context/StudyContext';

describe('gamification', () => {
  it('computes level info and progress percentage', () => {
    const lv1 = getLevelInfo(75);
    expect(lv1.level).toBe(1);
    expect(lv1.nextLevelXp).toBe(150);
    expect(lv1.progressPct).toBe(50);

    const lv6 = getLevelInfo(3000);
    expect(lv6.level).toBe(6);
    expect(lv6.nextLevelXp).toBe(3200);
    expect(lv6.progressPct).toBe(80);
  });

  it('preserves all existing levels and increases the XP gap at every step',()=>{
    expect(Array.from({length:10},(_,i)=>levelAt(i+1).minXp))
      .toEqual([0,150,400,800,1400,2200,3200,4400,5800,7400]);
    let cost = 0;
    for (let n=2;n<=1000;n++) {
      const threshold = levelAt(n).minXp;
      const before = getLevelInfo(threshold-1);
      const at = getLevelInfo(threshold);
      expect(before.level).toBe(n-1);
      expect(before.progressPct).toBeLessThan(100);
      expect(at.level).toBe(n);
      expect(at.progressPct).toBe(0);
      expect(threshold-before.currentTierMinXp).toBeGreaterThan(cost);
      cost = threshold-before.currentTierMinXp;
    }
    expect(getLevelInfo(levelAt(1000000).minXp).level).toBe(1000000);
  });

  it('updates daily streak on consecutive, same, and missed days', () => {
    expect(updateDailyStreak('2026-12-15', 3, '2026-12-15')).toEqual({
      dailyStreak: 3,
      lastStudyDate: '2026-12-15',
    });
    expect(updateDailyStreak('2026-12-15', 3, '2026-12-16')).toEqual({
      dailyStreak: 4,
      lastStudyDate: '2026-12-16',
    });
    expect(updateDailyStreak('2026-12-10', 3, '2026-12-16')).toEqual({
      dailyStreak: 1,
      lastStudyDate: '2026-12-16',
    });
  });

  it('computes days until exam', () => {
    const now = new Date(2026, 11, 16); // Dec 16, 2026
    expect(getDaysUntilExam('2026-12-26', now)).toBe(10);
    expect(getDaysUntilExam('2026-12-01', now)).toBe(0);
  });

  it('unlocks appropriate badges from study state', () => {
    const state = createInitialState();
    state.bestCombo = 5;
    state.quizHistory = [
      {
        id: 'a1',
        mode: 'mock',
        subjectId: 'math',
        unitIds: ['ma-u5'],
        totalQuestions: 5,
        correctCount: 5,
        score: 100,
        durationSeconds: 120,
        earnedXp: 120,
        earnedStars: 4,
        maxCombo: 5,
        completedAt: Date.now(),
        unitBreakdown: {},
      },
    ];
    const badges = evaluateNewBadges(state);
    expect(badges).toContain('first_quiz');
    expect(badges).toContain('combo_5');
    expect(badges).toContain('perfect_mock');
    expect(badges).toContain('math_ace');
  });
});
