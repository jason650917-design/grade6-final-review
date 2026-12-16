import { BUILTIN_UNITS, SUBJECTS, SUBJECT_MAP } from './subjects';
import { BADGES, LEVELS } from './badges';
import { CHINESE_FLASHCARDS, CHINESE_QUESTIONS } from './chinese';
import { MATH_FLASHCARDS, MATH_QUESTIONS } from './math';
import { SCIENCE_FLASHCARDS, SCIENCE_QUESTIONS } from './science';
import { SOCIAL_FLASHCARDS, SOCIAL_QUESTIONS } from './social';
import { ENGLISH_FLASHCARDS, ENGLISH_QUESTIONS } from './english';
import { Flashcard, Question } from '../types/study';

export const BUILTIN_QUESTIONS: Question[] = [
  ...CHINESE_QUESTIONS,
  ...MATH_QUESTIONS,
  ...SCIENCE_QUESTIONS,
  ...SOCIAL_QUESTIONS,
  ...ENGLISH_QUESTIONS,
];

export const BUILTIN_FLASHCARDS: Flashcard[] = [
  ...CHINESE_FLASHCARDS,
  ...MATH_FLASHCARDS,
  ...SCIENCE_FLASHCARDS,
  ...SOCIAL_FLASHCARDS,
  ...ENGLISH_FLASHCARDS,
];

export { SUBJECTS, SUBJECT_MAP, BUILTIN_UNITS, BADGES, LEVELS };
