import { describe, expect, it } from 'vitest';
import {
  BUILTIN_FLASHCARDS,
  BUILTIN_QUESTIONS,
  BUILTIN_UNITS,
  SUBJECTS,
} from './index';

describe('seedValidation', () => {
  it('has all 5 subjects with exact requested publishers', () => {
    const pubMap = Object.fromEntries(SUBJECTS.map((s) => [s.id, s.publisher]));
    expect(pubMap).toEqual({
      chinese: '翰林版',
      math: '南一版',
      science: '康軒版',
      social: '康軒版',
      english: '翰林版',
    });
  });

  it('contains >= 20 questions and >= 12 flashcards per subject with unique IDs', () => {
    const qIds = new Set<string>();
    const fcIds = new Set<string>();
    const unitIds = new Set(BUILTIN_UNITS.map((u) => u.id));

    for (const q of BUILTIN_QUESTIONS) {
      expect(qIds.has(q.id)).toBe(false);
      qIds.add(q.id);
      expect(unitIds.has(q.unitId)).toBe(true);
      expect(q.prompt.trim().length).toBeGreaterThan(0);
      expect(q.explanation.trim().length).toBeGreaterThan(0);
      expect(q.answer.trim().length).toBeGreaterThan(0);

      if (q.type === 'single') {
        expect(q.options?.length).toBeGreaterThanOrEqual(4);
        expect(q.options).toContain(q.answer);
      } else if (q.type === 'boolean') {
        expect(['O', 'X']).toContain(q.answer);
      }
    }

    for (const fc of BUILTIN_FLASHCARDS) {
      expect(fcIds.has(fc.id)).toBe(false);
      fcIds.add(fc.id);
      expect(unitIds.has(fc.unitId)).toBe(true);
      expect(fc.front.trim().length).toBeGreaterThan(0);
      expect(fc.back.trim().length).toBeGreaterThan(0);
    }

    for (const sub of SUBJECTS) {
      const subQ = BUILTIN_QUESTIONS.filter((q) => q.subjectId === sub.id);
      const subFc = BUILTIN_FLASHCARDS.filter((fc) => fc.subjectId === sub.id);
      expect(subQ.length).toBeGreaterThanOrEqual(20);
      expect(subFc.length).toBeGreaterThanOrEqual(12);
    }
  });
});
