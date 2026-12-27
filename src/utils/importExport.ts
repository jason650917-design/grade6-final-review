import { Difficulty, Question, QuestionType, StudyState, SubjectId } from '../types/study';

const CSV_HEADERS = [
  'subjectId',
  'unitId',
  'type',
  'difficulty',
  'prompt',
  'optionA',
  'optionB',
  'optionC',
  'optionD',
  'answer',
  'acceptedAnswers',
  'hint',
  'explanation',
] as const;

const VALID_SUBJECTS: Set<string> = new Set(['chinese', 'math', 'science', 'social', 'english']);
const VALID_TYPES: Set<string> = new Set(['single', 'boolean', 'multi', 'fill', 'selfcheck']);
const VALID_DIFFICULTIES: Set<string> = new Set(['easy', 'medium', 'hard']);

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/** Export questions to RFC-4180 CSV with UTF-8 BOM for clean Excel opening. */
export function exportQuestionsToCsv(questions: Question[]): string {
  const lines: string[] = [CSV_HEADERS.join(',')];

  for (const q of questions) {
    const opts = q.options ?? [];
    const row = [
      q.subjectId,
      q.unitId,
      q.type,
      q.difficulty,
      q.prompt,
      opts[0] ?? '',
      opts[1] ?? '',
      opts[2] ?? '',
      opts[3] ?? '',
      q.answer,
      (q.acceptedAnswers ?? []).join('|'),
      q.hint ?? '',
      q.explanation,
    ].map((cell) => escapeCsvCell(String(cell)));
    lines.push(row.join(','));
  }

  return `\uFEFF${lines.join('\r\n')}`;
}

/** Parse RFC-4180 CSV text (handles BOM, quoted fields, embedded commas/newlines, CRLF/LF). */
export function parseCsvRows(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          currentCell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        currentCell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentCell);
      currentCell = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') {
        i += 1;
      }
      currentRow.push(currentCell);
      rows.push(currentRow);
      currentRow = [];
      currentCell = '';
    } else if (ch === '\n') {
      currentRow.push(currentCell);
      rows.push(currentRow);
      currentRow = [];
      currentCell = '';
    } else {
      currentCell += ch;
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell);
    rows.push(currentRow);
  }

  return rows.filter((row) => row.some((cell) => cell.trim() !== ''));
}

export interface CsvParseError {
  row: number;
  message: string;
}

export interface ParseQuestionsResult {
  valid: Question[];
  errors: CsvParseError[];
}

export function parseQuestionsFromCsv(
  csvText: string,
  validUnitIds?: Set<string>,
): ParseQuestionsResult {
  const rows = parseCsvRows(csvText);
  if (rows.length === 0) {
    return { valid: [], errors: [{ row: 1, message: 'CSV 內容為空' }] };
  }

  const header = rows[0].map((h) => h.trim());
  const headerIndex = new Map<string, number>();
  header.forEach((col, idx) => headerIndex.set(col, idx));

  const requiredCols = ['subjectId', 'unitId', 'type', 'prompt', 'answer', 'explanation'];
  const missingCols = requiredCols.filter((c) => !headerIndex.has(c));
  if (missingCols.length > 0) {
    return {
      valid: [],
      errors: [{ row: 1, message: `缺少必要欄位表頭：${missingCols.join(', ')}` }],
    };
  }

  const getCol = (row: string[], name: string): string => {
    const idx = headerIndex.get(name);
    if (idx === undefined) return '';
    return (row[idx] ?? '').trim();
  };

  const valid: Question[] = [];
  const errors: CsvParseError[] = [];

  for (let i = 1; i < rows.length; i += 1) {
    const rowNum = i + 1;
    const row = rows[i];

    const subjectId = getCol(row, 'subjectId');
    const unitId = getCol(row, 'unitId');
    const type = getCol(row, 'type');
    const difficultyRaw = getCol(row, 'difficulty') || 'medium';
    const prompt = getCol(row, 'prompt');
    const optA = getCol(row, 'optionA');
    const optB = getCol(row, 'optionB');
    const optC = getCol(row, 'optionC');
    const optD = getCol(row, 'optionD');
    const rawAnswer = getCol(row, 'answer');
    const acceptedRaw = getCol(row, 'acceptedAnswers');
    const hint = getCol(row, 'hint');
    const explanation = getCol(row, 'explanation');

    if (!VALID_SUBJECTS.has(subjectId)) {
      errors.push({ row: rowNum, message: `subjectId 無效（應為 chinese/math/science/social/english）：${subjectId}` });
      continue;
    }
    if (!unitId) {
      errors.push({ row: rowNum, message: 'unitId 不可為空' });
      continue;
    }
    if (validUnitIds && !validUnitIds.has(unitId)) {
      errors.push({ row: rowNum, message: `找不到對應單元 unitId：${unitId}` });
      continue;
    }
    if (!VALID_TYPES.has(type)) {
      errors.push({ row: rowNum, message: `type 無效（應為 single/boolean/fill）：${type}` });
      continue;
    }
    if (!prompt) {
      errors.push({ row: rowNum, message: '題目內容 prompt 不可為空' });
      continue;
    }
    if (!rawAnswer) {
      errors.push({ row: rowNum, message: '標準答案 answer 不可為空' });
      continue;
    }
    if (!explanation) {
      errors.push({ row: rowNum, message: '詳解 explanation 不可為空' });
      continue;
    }

    const difficulty: Difficulty = VALID_DIFFICULTIES.has(difficultyRaw)
      ? (difficultyRaw as Difficulty)
      : 'medium';

    let options: string[] | undefined;
    let resolvedAnswer = rawAnswer;

    if (type === 'single') {
      options = [optA, optB, optC, optD].filter((o) => o.length > 0);
      if (options.length < 2) {
        errors.push({ row: rowNum, message: '單選題至少需填寫 2 個選項（optionA～optionD）' });
        continue;
      }
      const letterMap: Record<string, number> = { A: 0, B: 1, C: 2, D: 3 };
      const upper = rawAnswer.toUpperCase();
      if (upper in letterMap && options[letterMap[upper]] !== undefined) {
        resolvedAnswer = options[letterMap[upper]];
      } else if (!options.includes(rawAnswer)) {
        errors.push({
          row: rowNum,
          message: `單選題答案「${rawAnswer}」必須與其中一個選項完全相同（或填寫 A/B/C/D）`,
        });
        continue;
      }
    } else if (type === 'boolean') {
      const upper = rawAnswer.toUpperCase();
      if (upper === 'O' || rawAnswer === '對' || rawAnswer === '正確') {
        resolvedAnswer = 'O';
      } else if (upper === 'X' || rawAnswer === '錯' || rawAnswer === '錯誤') {
        resolvedAnswer = 'X';
      } else {
        errors.push({ row: rowNum, message: `是非題答案必須為 O 或 X（收到：${rawAnswer}）` });
        continue;
      }
    }

    const acceptedAnswers =
      type === 'fill' && acceptedRaw
        ? acceptedRaw
            .split('|')
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined;

    valid.push({
      id: `custom-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      subjectId: subjectId as SubjectId,
      unitId,
      type: type as QuestionType,
      difficulty,
      prompt,
      options,
      answer: resolvedAnswer,
      acceptedAnswers,
      hint: hint || undefined,
      explanation,
      source: 'custom',
      createdAt: Date.now(),
    });
  }

  return { valid, errors };
}

/** Generate ready-to-use UTF-8 BOM CSV template with 3 sample questions. */
export function generateSampleCsv(): string {
  const sampleQuestions: Question[] = [
    {
      id: 'sample-1',
      subjectId: 'math',
      unitId: 'ma-u5',
      type: 'single',
      difficulty: 'easy',
      prompt: '範例題：將 15：25 化成最簡整數比是多少？',
      options: ['3：5', '5：3', '1：5', '3：4'],
      answer: '3：5',
      hint: '前後項同除以最大公因數 5。',
      explanation: '15 和 25 的最大公因數為 5，15÷5=3，25÷5=5，最簡整數比為 3：5。',
      source: 'custom',
    },
    {
      id: 'sample-2',
      subjectId: 'science',
      unitId: 'sc-u4',
      type: 'boolean',
      difficulty: 'easy',
      prompt: '範例題：串聯越多顆電池，電磁鐵的磁力通常會越強。',
      answer: 'O',
      explanation: '串聯電池能增加電流，使線圈產生的磁場變強。',
      source: 'custom',
    },
    {
      id: 'sample-3',
      subjectId: 'english',
      unitId: 'en-u4',
      type: 'fill',
      difficulty: 'medium',
      prompt: '範例題：I get up ______ six thirty every morning.（填時間介系詞）',
      answer: 'at',
      acceptedAnswers: ['at'],
      explanation: '幾點幾分的時刻前面固定搭配介系詞 at。',
      source: 'custom',
    },
  ];
  return exportQuestionsToCsv(sampleQuestions);
}

export function exportQuestionsToJson(questions: Question[]): string {
  return JSON.stringify(questions, null, 2);
}

export function parseQuestionsFromJson(jsonText: string): ParseQuestionsResult {
  try {
    const parsed = JSON.parse(jsonText);
    if (!Array.isArray(parsed)) {
      return { valid: [], errors: [{ row: 1, message: 'JSON 最外層必須為題目陣列 [...]' }] };
    }

    const valid: Question[] = [];
    const errors: CsvParseError[] = [];

    parsed.forEach((item, idx) => {
      const rowNum = idx + 1;
      if (!item || typeof item !== 'object') {
        errors.push({ row: rowNum, message: '格式錯誤，非有效物件' });
        return;
      }
      const { subjectId, unitId, type, difficulty, prompt, options, answer, acceptedAnswers, hint, explanation } =
        item as Partial<Question>;

      if (!subjectId || !VALID_SUBJECTS.has(subjectId)) {
        errors.push({ row: rowNum, message: 'subjectId 無效' });
        return;
      }
      if (!unitId || typeof unitId !== 'string') {
        errors.push({ row: rowNum, message: 'unitId 不可為空' });
        return;
      }
      if (!type || !VALID_TYPES.has(type)) {
        errors.push({ row: rowNum, message: 'type 無效' });
        return;
      }
      if (!prompt || !answer || !explanation) {
        errors.push({ row: rowNum, message: 'prompt、answer、explanation 不可為空' });
        return;
      }
      if (type === 'single' && (!Array.isArray(options) || options.length < 2 || !options.includes(answer))) {
        errors.push({ row: rowNum, message: '單選題需有 options 陣列且 answer 需在 options 內' });
        return;
      }

      valid.push({
        id: `custom-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        subjectId,
        unitId,
        type,
        difficulty: difficulty && VALID_DIFFICULTIES.has(difficulty) ? difficulty : 'medium',
        prompt,
        options: type === 'single' ? options : undefined,
        answer,
        acceptedAnswers: Array.isArray(acceptedAnswers) ? acceptedAnswers : undefined,
        hint,
        explanation,
        source: 'custom',
        createdAt: Date.now(),
      });
    });

    return { valid, errors };
  } catch (err) {
    return {
      valid: [],
      errors: [{ row: 1, message: `JSON 解析失敗：${err instanceof Error ? err.message : '格式錯誤'}` }],
    };
  }
}

export function exportFullBackupJson(state: StudyState): string {
  return JSON.stringify(state, null, 2);
}

export function parseFullBackupJson(jsonText: string): { state: StudyState | null; error?: string } {
  try {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object' || typeof parsed.version !== 'number') {
      return { state: null, error: '無效的備份檔案格式（缺少 version 欄位）' };
    }
    if (!Array.isArray(parsed.customQuestions) || !Array.isArray(parsed.quizHistory)) {
      return { state: null, error: '備份檔案結構不完整' };
    }
    return { state: parsed as StudyState };
  } catch {
    return { state: null, error: 'JSON 解析失敗，請確認檔案未損毀' };
  }
}

export function buildProfileBackup(
  id: string,
  state: StudyState,
): { filename: string; text: string } {
  return {
    filename: `${id}-${Date.now()}.json`,
    text: JSON.stringify({ ...state, teacherPinHash: undefined, sourceProfile: id }),
  };
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  if (typeof window !== 'undefined' && typeof window.setTimeout === 'function') {
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } else {
    URL.revokeObjectURL(url);
  }
}
