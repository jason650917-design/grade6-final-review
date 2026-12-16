export type SubjectId = 'chinese' | 'math' | 'science' | 'social' | 'english';
export type QuestionType = 'single' | 'boolean' | 'fill';
export type Difficulty = 'easy' | 'medium' | 'hard';

export interface Unit {
  id: string;
  subjectId: SubjectId;
  title: string;
  subtitle?: string;
  isCustom?: boolean;
}

export interface SubjectMeta {
  id: SubjectId;
  name: string;
  publisher: string;
  color: string;
  bgSoft: string;
  borderSoft: string;
  textAccent: string;
  examRangeLabel: string;
  iconName: 'BookOpen' | 'Calculator' | 'FlaskConical' | 'Globe2' | 'Languages';
}

export interface Question {
  id: string;
  subjectId: SubjectId;
  unitId: string;
  type: QuestionType;
  difficulty: Difficulty;
  prompt: string;
  options?: string[];
  answer: string;
  acceptedAnswers?: string[];
  explanation: string;
  hint?: string;
  source: 'builtin' | 'custom';
  createdAt?: number;
}

export interface Flashcard {
  id: string;
  subjectId: SubjectId;
  unitId: string;
  category: string;
  front: string;
  back: string;
  example?: string;
  speakText?: string;
  source: 'builtin' | 'custom';
}

export interface MistakeRecord {
  questionId: string;
  wrongCount: number;
  correctStreak: number;
  lastWrongAt: number;
  lastUserAnswer: string;
  mastered: boolean;
  note?: string;
}

export interface QuizAttempt {
  id: string;
  mode: 'practice' | 'mock' | 'mistake';
  subjectId: SubjectId | 'all';
  unitIds: string[];
  totalQuestions: number;
  correctCount: number;
  score: number;
  durationSeconds: number;
  earnedXp: number;
  earnedStars: number;
  maxCombo: number;
  completedAt: number;
  unitBreakdown: Record<string, { correct: number; total: number }>;
}

export interface BadgeDef {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  conditionLabel: string;
}

export interface LevelDef {
  level: number;
  title: string;
  minXp: number;
}

export interface ToastNotification {
  id: string;
  kind: 'badge' | 'level' | 'info';
  title: string;
  subtitle: string;
  icon?: string;
  color?: string;
}

export interface ClassContentPayload {
  version: number;
  updatedAt: number;
  teacherPinHash?: string;
  customUnits: Unit[];
  customQuestions: Question[];
  customFlashcards: Flashcard[];
  hiddenBuiltinQuestionIds: string[];
  customPublisherOverrides: Partial<Record<SubjectId, string>>;
}

export interface StudyState {
  version: number;
  studentName: string;
  examDate: string;
  dailyGoalQuestions: number;
  xp: number;
  stars: number;
  dailyStreak: number;
  lastStudyDate: string;
  todayDate: string;
  todayAnswered: number;
  totalAnswered: number;
  totalCorrect: number;
  bestCombo: number;
  unlockedBadges: string[];
  teacherPinHash?: string;
  customPublisherOverrides: Partial<Record<SubjectId, string>>;
  customUnits: Unit[];
  customQuestions: Question[];
  hiddenBuiltinQuestionIds: string[];
  customFlashcards: Flashcard[];
  deletedRemoteQuestionIds: string[];
  deletedRemoteFlashcardIds: string[];
  deletedRemoteUnitIds: string[];
  mistakes: Record<string, MistakeRecord>;
  masteredFlashcardIds: string[];
  quizHistory: QuizAttempt[];
}

export interface QuizLaunchConfig {
  mode: 'practice' | 'mock' | 'mistake';
  subjectId: SubjectId | 'all';
  unitIds?: string[];
  customQuestionIds?: string[];
  autoStart?: boolean;
}

export interface FlashcardLaunchConfig {
  subjectId: SubjectId | 'all';
  unitId?: string;
}

