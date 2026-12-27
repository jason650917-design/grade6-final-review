import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildProfileBackup,
  downloadTextFile,
  exportQuestionsToCsv,
  exportQuestionsToJson,
  generateSampleCsv,
  parseCsvRows,
  parseFullBackupJson,
  parseQuestionsFromCsv,
  parseQuestionsFromJson,
} from './importExport';
import { Question, StudyState } from '../types/study';

describe('importExport', () => {
  it('round-trips CSV with UTF-8 BOM, commas, and quotes', () => {
    const questions: Question[] = [
      {
        id: 't1',
        subjectId: 'chinese',
        unitId: 'zh-l10',
        type: 'single',
        difficulty: 'medium',
        prompt: '孟浩然〈過故人莊〉：「綠樹村邊合，青山郭外斜」，其中「郭」的意思是？',
        options: ['外城', '房子', '河流', '樹木'],
        answer: '外城',
        hint: '城郭的郭',
        explanation: '「郭」指外城牆。',
        source: 'custom',
      },
      {
        id: 't2',
        subjectId: 'math',
        unitId: 'ma-u6',
        type: 'fill',
        difficulty: 'medium',
        prompt: '圓心角90度、半徑10公分扇形面積？',
        answer: '78.5',
        acceptedAnswers: ['78.5', '78.5平方公分'],
        explanation: '10*10*3.14/4=78.5',
        source: 'custom',
      },
    ];

    const csv = exportQuestionsToCsv(questions);
    expect(csv.startsWith('\uFEFF')).toBe(true);

    const parsed = parseQuestionsFromCsv(csv);
    expect(parsed.errors).toHaveLength(0);
    expect(parsed.valid).toHaveLength(2);
    expect(parsed.valid[0].prompt).toBe(questions[0].prompt);
    expect(parsed.valid[0].options).toEqual(questions[0].options);
    expect(parsed.valid[1].acceptedAnswers).toEqual(['78.5', '78.5平方公分']);
  });

  it('accepts sample CSV and A/B/C/D answer shorthand', () => {
    const sample = generateSampleCsv();
    const res = parseQuestionsFromCsv(sample);
    expect(res.errors).toHaveLength(0);
    expect(res.valid).toHaveLength(3);

    const shorthandCsv = [
      'subjectId,unitId,type,difficulty,prompt,optionA,optionB,optionC,optionD,answer,acceptedAnswers,hint,explanation',
      'english,en-u3,single,easy,"What does he do?",goes,go,going,to go,A,,三單加es,主詞為he',
    ].join('\n');
    const shorthandRes = parseQuestionsFromCsv(shorthandCsv);
    expect(shorthandRes.errors).toHaveLength(0);
    expect(shorthandRes.valid[0].answer).toBe('goes');
  });

  it('reports row-level validation errors on invalid CSV rows', () => {
    const badCsv = [
      'subjectId,unitId,type,difficulty,prompt,optionA,optionB,optionC,optionD,answer,acceptedAnswers,hint,explanation',
      'invalid_sub,ma-u5,single,easy,測試,1,2,3,4,1,,,詳解',
      'math,ma-u5,boolean,easy,測試是非,,,,,Z,,,詳解',
    ].join('\n');
    const res = parseQuestionsFromCsv(badCsv);
    expect(res.valid).toHaveLength(0);
    expect(res.errors).toHaveLength(2);
    expect(res.errors[0].row).toBe(2);
    expect(res.errors[1].row).toBe(3);
  });

  it('handles quoted newlines in CSV parser and JSON round-trip', () => {
    const rows = parseCsvRows('a,b\n"line1\nline2","val,with,comma"');
    expect(rows).toHaveLength(2);
    expect(rows[1][0]).toBe('line1\nline2');
    expect(rows[1][1]).toBe('val,with,comma');

    const sampleValid = parseQuestionsFromCsv(generateSampleCsv()).valid;
    const json = exportQuestionsToJson(sampleValid);
    const jsonRes = parseQuestionsFromJson(json);
    expect(jsonRes.errors).toHaveLength(0);
    expect(jsonRes.valid).toHaveLength(3);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('builds profile backup with sourceProfile and removes teacherPinHash', () => {
    const sampleState = {
      version: 1,
      studentName: '安筑',
      examDate: '2027-01-14',
      dailyGoalQuestions: 15,
      xp: 320,
      stars: 24,
      dailyStreak: 3,
      lastStudyDate: '2026-12-27',
      todayDate: '2026-12-27',
      todayAnswered: 5,
      totalAnswered: 18,
      totalCorrect: 15,
      bestCombo: 6,
      unlockedBadges: [],
      teacherPinHash: 'secret-hash',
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
    } as StudyState;

    const { filename, text } = buildProfileBackup('anzhu', sampleState);
    expect(filename).toMatch(/^anzhu-\d+\.json$/);

    const parsedRaw = JSON.parse(text) as Record<string, unknown>;
    expect(parsedRaw.sourceProfile).toBe('anzhu');
    expect('teacherPinHash' in parsedRaw).toBe(false);

    const restored = parseFullBackupJson(text);
    expect(restored.error).toBeUndefined();
    expect(restored.state?.studentName).toBe('安筑');
    expect(restored.state?.xp).toBe(320);
    expect(restored.state?.totalAnswered).toBe(18);
  });

  it('delays URL.revokeObjectURL during downloadTextFile for iPad Safari compatibility', () => {
    vi.useFakeTimers();
    const createObjectURL = vi.fn(() => 'blob:mock-url');
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: createObjectURL, configurable: true, writable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectURL, configurable: true, writable: true });

    downloadTextFile('anzhu.json', '{"ok":true}', 'application/json;charset=utf-8');
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).not.toHaveBeenCalled();

    vi.advanceTimersByTime(60_000);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-url');
  });
});
