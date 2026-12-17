import { BUILTIN_UNITS, SUBJECTS, SUBJECT_MAP } from './subjects';
import { BADGES, LEVELS } from './badges';
import { CHINESE_FLASHCARDS, CHINESE_QUESTIONS } from './chinese';
import { MATH_FLASHCARDS, MATH_QUESTIONS } from './math';
import { SCIENCE_FLASHCARDS, SCIENCE_QUESTIONS } from './science';
import { SOCIAL_FLASHCARDS, SOCIAL_QUESTIONS } from './social';
import { ENGLISH_FLASHCARDS, ENGLISH_QUESTIONS } from './english';
import paperManifestJson from './papers/manifest.json';
import paperChineseJson from './papers/chinese.json';
import paperMathJson from './papers/math.json';
import paperScienceJson from './papers/science.json';
import paperSocialJson from './papers/social.json';
import paperEnglishJson from './papers/english.json';
import { ExamPaper, Flashcard, Question } from '../types/study';

export const EXAM_PAPERS: ExamPaper[] = paperManifestJson as ExamPaper[];

export const PAPER_QUESTIONS: Question[] = [
  ...(paperChineseJson as Question[]),
  ...(paperMathJson as Question[]),
  ...(paperScienceJson as Question[]),
  ...(paperSocialJson as Question[]),
  ...(paperEnglishJson as Question[]),
];

export const BUILTIN_QUESTIONS: Question[] = [
  ...PAPER_QUESTIONS,
  ...ENGLISH_QUESTIONS,
  ...CHINESE_QUESTIONS,
  ...MATH_QUESTIONS,
  ...SCIENCE_QUESTIONS,
  ...SOCIAL_QUESTIONS,
];

export const BUILTIN_FLASHCARDS: Flashcard[] = [
  ...CHINESE_FLASHCARDS,
  ...MATH_FLASHCARDS,
  ...SCIENCE_FLASHCARDS,
  ...SOCIAL_FLASHCARDS,
  ...ENGLISH_FLASHCARDS,
];

export { SUBJECTS, SUBJECT_MAP, BUILTIN_UNITS, BADGES, LEVELS };
