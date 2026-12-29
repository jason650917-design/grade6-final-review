import type { ExamPaper, Question, SubjectId, Unit } from '../types/study';

interface AdmissionBank {
  questions: Question[];
  papers: ExamPaper[];
  extras: {subjectId: SubjectId; title: string; reason: string; detail: string; scan: NonNullable<Question['scan']>}[];
}
export const prep = (globalThis as typeof globalThis & {__prep?: AdmissionBank}).__prep
  ?? {questions: [], papers: [], extras: []};
export const prepUnits: Unit[] = [...new Set(prep.questions.map(q=>q.subjectId))]
  .map(subjectId=>({id:'prep-'+subjectId, subjectId, title:'升私中 · 模考與入班檢測'}));
