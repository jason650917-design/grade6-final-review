import React, { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ClipboardList,
  Layers,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { EXAM_PAPERS, PAPER_QUESTIONS } from '../data';
import { useStudy } from '../context/StudyContext';
import { QuizLaunchConfig, SubjectId } from '../types/study';

interface PapersPageProps {
  onStartQuiz: (config: QuizLaunchConfig) => void;
}

export const PapersPage: React.FC<PapersPageProps> = ({ onStartQuiz }) => {
  const {
    state,
    subjectsWithOverrides,
    masteredQuestionSet,
    firstTryCorrectSet,
    perfectPaperSet,
  } = useStudy();
  const [subjectFilter, setSubjectFilter] = useState<SubjectId | 'all'>('all');

  const questionsByPaper = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const q of PAPER_QUESTIONS) {
      if (!q.paperId) continue;
      const list = map.get(q.paperId) ?? [];
      list.push(q.id);
      map.set(q.paperId, list);
    }
    return map;
  }, []);

  const totalPaperQuestions = PAPER_QUESTIONS.length;
  const { totalFirstTryPaperQuestions, totalCorrectedOnlyPaperQuestions, totalMasteredPaperQuestions } =
    useMemo(() => {
      let firstTry = 0;
      let correctedOnly = 0;
      for (const q of PAPER_QUESTIONS) {
        if (firstTryCorrectSet.has(q.id)) {
          firstTry += 1;
        } else if (masteredQuestionSet.has(q.id)) {
          correctedOnly += 1;
        }
      }
      return {
        totalFirstTryPaperQuestions: firstTry,
        totalCorrectedOnlyPaperQuestions: correctedOnly,
        totalMasteredPaperQuestions: firstTry + correctedOnly,
      };
    }, [firstTryCorrectSet, masteredQuestionSet]);

  const firstTryOverallPct =
    totalPaperQuestions > 0
      ? Math.round((totalFirstTryPaperQuestions / totalPaperQuestions) * 100)
      : 0;
  const correctedOnlyOverallPct =
    totalPaperQuestions > 0
      ? Math.round((totalCorrectedOnlyPaperQuestions / totalPaperQuestions) * 100)
      : 0;
  const overallPct =
    totalPaperQuestions > 0
      ? Math.round((totalMasteredPaperQuestions / totalPaperQuestions) * 100)
      : 0;

  const filteredPapers = useMemo(() => {
    if (subjectFilter === 'all') return EXAM_PAPERS;
    return EXAM_PAPERS.filter((p) => p.subjectId === subjectFilter);
  }, [subjectFilter]);

  const subjectCounts = useMemo(() => {
    const counts: Record<string, number> = { all: EXAM_PAPERS.length };
    for (const p of EXAM_PAPERS) {
      counts[p.subjectId] = (counts[p.subjectId] ?? 0) + 1;
    }
    return counts;
  }, []);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-blue-950 text-white p-6 sm:p-7 shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-bold text-amber-300">
              <Sparkles className="w-3.5 h-3.5" />
              {state.studentName} 專屬全刷進度追蹤
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {EXAM_PAPERS.length} 份雲端期末考卷全刷專區
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              完整收錄雲端硬碟「安博安筑／期末考」全部 {EXAM_PAPERS.length} 份試卷共{' '}
              <strong className="font-mono-num text-white">{totalPaperQuestions}</strong>{' '}
              道題目，每題僅限作答一次、按原卷順序逐題作答！
            </p>
          </div>

          <div className="bg-white/10 border border-white/15 rounded-2xl p-4 sm:p-5 min-w-[260px] space-y-2">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-slate-200">首刷一次答對率</span>
              <span className="font-mono-num text-emerald-300">
                {firstTryOverallPct}%（合計 {overallPct}%）
              </span>
            </div>
            <p className="text-2xl font-black font-mono-num">
              {totalFirstTryPaperQuestions}{' '}
              <span className="text-sm font-semibold text-slate-300">
                / {totalPaperQuestions} 題
              </span>
            </p>
            <div className="h-2.5 bg-white/15 rounded-full overflow-hidden flex">
              <div
                className="h-full bg-emerald-400 transition-all duration-500"
                style={{ width: `${firstTryOverallPct}%` }}
                title={`一次答對 ${totalFirstTryPaperQuestions} 題`}
              />
              <div
                className="h-full bg-amber-400 transition-all duration-500"
                style={{ width: `${correctedOnlyOverallPct}%` }}
                title={`錯後訂正 ${totalCorrectedOnlyPaperQuestions} 題`}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-300 pt-0.5">
              <span>🟢 一次對 {totalFirstTryPaperQuestions} 題</span>
              <span>🟡 訂正對 {totalCorrectedOnlyPaperQuestions} 題</span>
            </div>
          </div>
        </div>
      </section>

      {/* Subject Filter Pills */}
      <div className="bg-white rounded-2xl border border-[#E7E2D8] p-3.5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSubjectFilter('all')}
          className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
            subjectFilter === 'all'
              ? 'bg-slate-900 text-white'
              : 'bg-[#FAF8F4] text-slate-700 hover:bg-slate-100'
          }`}
        >
          全部試卷 ({subjectCounts.all ?? 0} 份)
        </button>
        {subjectsWithOverrides
          .filter((s) => (subjectCounts[s.id] ?? 0) > 0)
          .map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSubjectFilter(s.id)}
              className="px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors"
              style={
                subjectFilter === s.id
                  ? { backgroundColor: s.color, color: '#FFFFFF' }
                  : { backgroundColor: s.bgSoft, color: s.textAccent }
              }
            >
              {s.name}・{s.publisher} ({subjectCounts[s.id]} 份)
            </button>
          ))}
      </div>

      {/* Papers Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredPapers.map((paper) => {
          const sub = subjectsWithOverrides.find((s) => s.id === paper.subjectId);
          const qIds = questionsByPaper.get(paper.id) ?? [];
          const firstTryCount = qIds.filter((id) => firstTryCorrectSet.has(id)).length;
          const correctedOnlyCount = qIds.filter(
            (id) => !firstTryCorrectSet.has(id) && masteredQuestionSet.has(id),
          ).length;
          const unmasteredIds = qIds.filter((id) => !masteredQuestionSet.has(id));
          const pendingCorrectionCount = qIds.filter((id) => {
            const m = state.mistakes[id];
            return Boolean(m && !m.mastered);
          }).length;
          const firstTryPct =
            qIds.length > 0 ? Math.round((firstTryCount / qIds.length) * 100) : 0;
          const correctedOnlyPct =
            qIds.length > 0 ? Math.round((correctedOnlyCount / qIds.length) * 100) : 0;
          const isAllFirstTry = qIds.length > 0 && firstTryCount === qIds.length;
          const isSinglePassPerfect = perfectPaperSet.has(paper.id);
          const isComplete = qIds.length > 0 && unmasteredIds.length === 0;

          return (
            <div
              key={paper.id}
              className="bg-white rounded-2xl border border-[#E7E2D8] overflow-hidden shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between"
            >
              <div className="h-1.5" style={{ backgroundColor: sub?.color ?? '#2563EB' }} />
              <div className="p-5 space-y-4 flex-1 flex flex-col justify-between">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {sub && (
                        <span
                          className="text-[11px] font-bold px-2.5 py-0.5 rounded-md"
                          style={{ backgroundColor: sub.bgSoft, color: sub.textAccent }}
                        >
                          {sub.name}・{sub.publisher}
                        </span>
                      )}
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-600">
                        {paper.category}
                      </span>
                      <span className="text-[11px] font-medium text-slate-500">
                        {paper.rangeLabel}
                      </span>
                    </div>

                    {isAllFirstTry ? (
                      <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                        <Trophy className="w-3.5 h-3.5" />
                        首刷一次全對制霸
                      </span>
                    ) : isSinglePassPerfect ? (
                      <span className="inline-flex items-center gap-1 text-xs font-extrabold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full">
                        <Award className="w-3.5 h-3.5" />
                        整卷一次全對通關
                      </span>
                    ) : isComplete ? (
                      <span className="inline-flex items-center gap-1 text-xs font-extrabold text-amber-800 bg-amber-50 px-2.5 py-0.5 rounded-full">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        已訂正完成（首刷 {firstTryCount}/{qIds.length}）
                      </span>
                    ) : (
                      <span className="text-xs font-mono-num font-bold text-slate-500">
                        共 {qIds.length} 題
                      </span>
                    )}
                  </div>

                  <h3 className="font-extrabold text-slate-900 text-base leading-snug flex items-start gap-2">
                    <ClipboardList className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                    <span>{paper.title}</span>
                  </h3>

                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 font-medium">首刷一次答對</span>
                      <span className="font-mono-num font-bold text-slate-800">
                        {firstTryCount} / {qIds.length} 題 ({firstTryPct}%)
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden flex">
                      <div
                        className="h-full bg-emerald-500 transition-all duration-500"
                        style={{ width: `${firstTryPct}%` }}
                      />
                      <div
                        className="h-full bg-amber-400 transition-all duration-500"
                        style={{ width: `${correctedOnlyPct}%` }}
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 font-mono-num">
                      <span>一次對 {firstTryCount} 題</span>
                      <span>錯後訂正 {correctedOnlyCount} 題</span>
                      <span>
                        待完成 {unmasteredIds.length} 題
                        {pendingCorrectionCount > 0 ? `（含待訂正 ${pendingCorrectionCount}）` : ''}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    disabled={qIds.length === 0}
                    onClick={() =>
                      onStartQuiz({
                        mode: 'practice',
                        subjectId: paper.subjectId,
                        customQuestionIds: qIds,
                        paperId: paper.id,
                        paperTitle: paper.title,
                        isFullPaperRun: true,
                        preserveOrder: true,
                        autoStart: true,
                      })
                    }
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer transition-colors"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    依序全刷 ({qIds.length} 題)
                  </button>

                  {isComplete ? (
                    <button
                      type="button"
                      onClick={() =>
                        onStartQuiz({
                          mode: 'practice',
                          subjectId: paper.subjectId,
                          customQuestionIds: qIds,
                          paperId: paper.id,
                          paperTitle: `${paper.title}（整卷重考挑戰）`,
                          isFullPaperRun: true,
                          preserveOrder: true,
                          autoStart: true,
                        })
                      }
                      className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold cursor-pointer transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      整卷重考挑戰
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        onStartQuiz({
                          mode: 'practice',
                          subjectId: paper.subjectId,
                          customQuestionIds: unmasteredIds,
                          paperId: paper.id,
                          paperTitle: `${paper.title}（未答對精選）`,
                          preserveOrder: true,
                          autoStart: true,
                        })
                      }
                      className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-[#E7E2D8] hover:bg-[#FAF8F4] text-slate-800 text-xs font-bold cursor-pointer transition-colors"
                    >
                      <Layers className="w-3.5 h-3.5 text-amber-600" />
                      只練未答對 ({unmasteredIds.length})
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
