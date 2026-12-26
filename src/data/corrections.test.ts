import { it, expect } from 'vitest';
import { BUILTIN_QUESTIONS as bank } from './index';
import { checkAnswer, encodeMultiSelection, SELF_FAIL_TOKEN, SELF_PASS_TOKEN } from '../utils/quizEngine';

it('checks every built-in grading path, including distractors and incomplete selections', () => {
  for (const q of bank) {
    const grade = (s: string, expected: boolean) => expect(checkAnswer(q,s), q.id + ' ' + s).toBe(expected);
    grade('', false);
    if (q.type === 'selfcheck') {
      grade(SELF_PASS_TOKEN,true);
      grade(SELF_FAIL_TOKEN,false);
    } else if (q.type === 'multi') {
      const keys = [...q.answers!].reverse();
      grade(encodeMultiSelection(keys),true);
      for (const o of q.options!) grade(encodeMultiSelection(keys.includes(o) ? keys.filter(x=>x!==o) : [...keys,o]),false);
    } else {
      grade(q.answer,true);
      if (q.type === 'fill') for (const a of q.acceptedAnswers ?? []) grade(a,true);
      if (q.type === 'single') for (const o of q.options!) grade(o,o === q.answer);
      if (q.type === 'boolean') grade(q.answer === 'X' ? 'O' : 'X',false);
    }
    expect(JSON.stringify(q),q.id).not.toMatch(/IMG:|[\uE000-\uF8FF]/);
  }
});

it('resolves every recording and retains all listening subquestions', () => {
  const files = Object.keys(import.meta.glob('../../public/listening/**/*.mp3')).map(p=>p.replace('../../public/','./'));
  const urls = bank.map(q=>q.audioUrl).filter(Boolean);
  expect(urls).toHaveLength(175);
  expect(new Set(urls)).toEqual(new Set(files));
  expect(files).toHaveLength(160);
});
it.each([
  [
    "en115-01a-058",
    "She goes jogging."
  ],
  [
    "en115-01a-059",
    "She takes a shower at 8:30."
  ],
  [
    "en115-01a-060",
    "He studies English."
  ],
  [
    "en115-01b-060",
    "get At That's out"
  ],
  [
    "en115-02a-043",
    "She gets up at 6:00."
  ],
  [
    "en115-02b-059",
    "does goes surfs He's"
  ],
  [
    "en115-03a-002",
    "oi"
  ],
  [
    "en115-03b-055",
    "I go to bed at 10:20."
  ],
  [
    "en115-03b-057",
    "I do my homework at 5:15."
  ],
  [
    "en115-03b-060",
    "He has lunch at 12:00."
  ],
  [
    "en115-03b-080",
    "He goes to bed at ten o'clock."
  ]
])('accepts corrected English response %s', (id, answer) => {expect(checkAnswer(bank.find(q=>q.id===id)!,answer)).toBe(true)});
