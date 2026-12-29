export type SubjectId = 'chinese' | 'math' | 'science' | 'social' | 'english';
export type QuestionType = 'single' | 'boolean' | 'multi' | 'fill' | 'selfcheck';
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
  scan?: {key:string;page:number;start:number;end:number};
  id: string;
  subjectId: SubjectId;
  unitId: string;
  paperId?: string;
  paperQuestionNo?: string;
  section?: string;
  type: QuestionType;
  difficulty: Difficulty;
  passage?: string;
  imageUrl?: string;
  speakText?: string;
  audioUrl?: string;
  prompt: string;
  options?: string[];
  answer: string;
  answers?: string[];
  acceptedAnswers?: string[];
  explanation: string;
  hint?: string;
  source: 'builtin' | 'custom';
  createdAt?: number;
}

export interface ExamPaper {
  id: string;
  subjectId: SubjectId;
  title: string;
  category: string;
  rangeLabel: string;
  questionCount: number;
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
  reviewStep?:number;
  reviewedDay?:number;
  questionId: string;
  wrongCount: number;
  correctStreak: number;
  lastWrongAt: number;
  lastUserAnswer: string;
  mastered: boolean;
  note?: string;
}

export interface QuestionAttemptStat {
  ungraded?:boolean;
  attempts: number;
  correctCount: number;
  wrongCount: number;
  firstTryCorrect: boolean;
  lastCorrect: boolean;
  consecutiveCorrect: number;
  firstAttemptAt: number;
  lastAttemptAt: number;
}

export interface QuizAttempt {
  credits?:string[];
  questionIds?:string[];
  correctIds?:string[];
  planId?:string;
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
  partial?: boolean;
  gradedCount?: number;
  gradedCorrect?: number;
  maxCombo: number;
  completedAt: number;
  unitBreakdown: Record<string, { correct: number; total: number }>;
  paperId?: string;
  paperTitle?: string;
  firstTryCorrectCount?: number;
  wrongCount?: number;
  isFullPaperRun?: boolean;
  isPerfectSinglePass?: boolean;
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

export type Member='person'|'guardian'|'friend'|'spirit'|'pet';
export type Placement={x?:number;y?:number;zoom?:number};
export type Formation={placements?:Partial<Record<Member,Placement>>;order?:Member[];offsets?:Partial<Record<"person"|"guardian"|"friend"|"pet",number>>;person:number;guardian:number;friend:number;pet:number};
export type KeyFix=Pick<Question,'answer'|'answers'|'acceptedAnswers'|'explanation'>;
export type PlanItem={id:string;day:string;title:string;subject:SubjectId|'all';count:number;done:boolean};
export interface StudyState {
  positions?:Partial<Record<import("../utils/gear").Hero,Formation>>;
  fixes?: Record<string,KeyFix>;
  plan?: PlanItem[];
  reports?:Record<string,{at:number;reason:string}>;
  version: number;
  studentName: string;
  examDate: string;
  dailyGoalQuestions: number;
  xp: number;
  stars: number;
  avatarId?: string;
  hero?: import('../utils/gear').Hero;
  outfits?: Partial<Record<import('../utils/gear').Hero,import('../utils/gear').Outfit>>;
  gearLog?: import('../utils/gear').Purchase[];
  prizeList?: import('../utils/family').Prize[];
  familyCoupons?: import('../utils/family').Coupon[];
  missions?: import('../utils/missions').DayProgress;
  guardians?: import("../utils/guardians").GuardData;
  journey?: import("../utils/party").Journey;
  party?: import("../utils/party").Party;
  medals?: Partial<Record<import("../utils/missions").TaskId,boolean>>;
  bonusHistory?: import('../utils/missions').Bonus[];
  rewardedLevel?: number;
  rewardAudit?:import("../utils/reconcile").Audit;
  masteryBonuses?: string[];
  starGifts?: import('../utils/family').Gift[];
  paidAnswers?:string[];
  paidSessions?:string[];
  completedMocks?:string[];
  draws?: import('../utils/wheel').Draw[];
  redemptions?: import('../utils/rewards').Redemption[];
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
  questionStats: Record<string, QuestionAttemptStat>;
  perfectPaperIds: string[];
  masteredQuestionIds: string[];
  masteredFlashcardIds: string[];
  quizHistory: QuizAttempt[];
}

export interface QuizLaunchConfig {
  minutes?: number;
  planId?:string;
  mode: 'practice' | 'mock' | 'mistake';
  subjectId: SubjectId | 'all';
  unitIds?: string[];
  customQuestionIds?: string[];
  paperId?: string;
  paperTitle?: string;
  isFullPaperRun?: boolean;
  preserveOrder?: boolean;
  autoStart?: boolean;
  mission?: boolean;
}

export interface FlashcardLaunchConfig {
  subjectId: SubjectId | 'all';
  unitId?: string;
}

