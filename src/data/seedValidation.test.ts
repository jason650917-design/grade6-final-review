import { describe, expect, it } from 'vitest';
import {
  BUILTIN_FLASHCARDS,
  BUILTIN_QUESTIONS,
  BUILTIN_UNITS,
  EXAM_PAPERS,
  PAPER_QUESTIONS,
  SUBJECTS,
} from './index';

const FIGURE_FILES = new Set(
  Object.keys(import.meta.glob('../../public/figures/*.png')).map((p) =>
    p.replace(/^.*\//, ''),
  ),
);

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

  it('validates all exam papers and all built-in questions & figures', () => {
    expect(EXAM_PAPERS.length).toBeGreaterThanOrEqual(24);
    expect(PAPER_QUESTIONS.length).toBeGreaterThanOrEqual(700);

    const paperIds = new Set(EXAM_PAPERS.map((p) => p.id));
    expect(paperIds.size).toBe(EXAM_PAPERS.length);

    const qIds = new Set<string>();
    const fcIds = new Set<string>();
    const unitIds = new Set(BUILTIN_UNITS.map((u) => u.id));

    for (const paper of EXAM_PAPERS) {
      const qs = PAPER_QUESTIONS.filter((q) => q.paperId === paper.id);
      expect(qs.length).toBe(paper.questionCount);
      expect(qs.length).toBeGreaterThan(0);
    }

    for (const q of BUILTIN_QUESTIONS) {
      expect(qIds.has(q.id)).toBe(false);
      qIds.add(q.id);
      expect(unitIds.has(q.unitId)).toBe(true);
      expect(q.prompt.trim().length).toBeGreaterThan(0);
      expect(q.explanation.trim().length).toBeGreaterThan(0);

      if (q.type === 'single') {
        expect(q.options?.length).toBeGreaterThanOrEqual(2);
        expect(q.options).toContain(q.answer);
      } else if (q.type === 'multi') {
        expect(q.options?.length).toBeGreaterThanOrEqual(2);
        expect(q.answers?.length).toBeGreaterThanOrEqual(1);
        for (const ans of q.answers ?? []) {
          expect(q.options).toContain(ans);
        }
      } else if (q.type === 'boolean') {
        expect(['O', 'X']).toContain(q.answer);
      } else {
        expect(q.answer.trim().length).toBeGreaterThan(0);
      }

      if (q.imageUrl) {
        const filename = q.imageUrl.replace(/^.*\//, '');
        expect(FIGURE_FILES.has(filename)).toBe(true);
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
