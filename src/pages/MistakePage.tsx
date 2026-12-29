import {Sheet} from '../components/Sheet';
import {AnswerFix,StudyDesk,Report} from '../components/StudyTools';
import { ListeningAudio } from '../components/ListeningAudio';
import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  NotebookPen,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { useStudy } from '../context/StudyContext';
import { QuizLaunchConfig, SubjectId } from '../types/study';
import { checkAnswer, SELF_FAIL_TOKEN, SELF_PASS_TOKEN, parseMultiSelection } from '../utils/quizEngine';
import { speakEnglish } from '../utils/speech';

interface MistakePageProps {
  onStartMistakeDrill: (config: QuizLaunchConfig) => void;
}

export const MistakePage: React.FC<MistakePageProps> = ({ onStartMistakeDrill }) => {
  const {
    state,
    allQuestions,activeQuestions,
    allUnits,
    subjectsWithOverrides,
    updateMistakeNote,
    toggleMistakeMastered,
  } = useStudy();

  const [subjectFilter, setSubjectFilter] = useState<SubjectId | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'active' | 'mastered' | 'all'>('active');
  const [sortBy, setSortBy] = useState<'wrongCount' | 'recent'>('wrongCount');

  const questionMap = useMemo(() => {
    const map = new Map(allQuestions.map((q) => [q.id, q]));
    return map;
  }, [allQuestions]);

  const enrichedMistakes = useMemo(() => {
    return Object.values(state.mistakes)
      .map((record) => ({
        record,
        question: questionMap.get(record.questionId),
      }))
      .filter((item): item is { record: typeof item.record; question: NonNullable<typeof item.question> } =>
        Boolean(item.question),
      );
  }, [state.mistakes, questionMap]);

  const available=useMemo(()=>new Set(activeQuestions.map(q=>q.id)),[activeQuestions]);
  const activeCount = enrichedMistakes.filter(m=>!m.record.mastered && available.has(m.question.id)).length;
  const masteredCount = enrichedMistakes.filter((m) => m.record.mastered).length;

  const filteredMistakes = useMemo(() => {
    return enrichedMistakes
      .filter(({ record, question }) => {
        if (subjectFilter !== 'all' && question.subjectId !== subjectFilter) return false;
        if (statusFilter === 'active' && (record.mastered || !available.has(question.id))) return false;
        if (statusFilter === 'mastered' && !record.mastered) return false;
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'wrongCount') {
          return b.record.wrongCount - a.record.wrongCount || b.record.lastWrongAt - a.record.lastWrongAt;
        }
        return b.record.lastWrongAt - a.record.lastWrongAt;
      });
  }, [enrichedMistakes, subjectFilter, statusFilter, sortBy,available]);


  const activeIdsInFilter = filteredMistakes
    .filter((m) => !m.record.mastered&&available.has(m.question.id))
    .map((m) => m.question.id);

  return (
    <div className="space-y-6">
      <StudyDesk launch={onStartMistakeDrill}/>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">錯題本與弱點特訓</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            自動收錄測驗答錯題目，寫下錯因筆記並一鍵重練克服弱點
          </p>
        </div>

        <button
          type="button"
          disabled={activeIdsInFilter.length === 0}
          onClick={() =>
            onStartMistakeDrill({
              mode: 'mistake',
              subjectId: subjectFilter,
              customQuestionIds: activeIdsInFilter,
            })
          }
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white font-bold text-sm shadow-md shadow-rose-600/20 cursor-pointer transition-all"
        >
          <Play className="w-4 h-4 fill-current" />
          一鍵錯題特訓 ({activeIdsInFilter.length} 題)
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-[#E7E2D8] p-4">
          <p className="text-xs font-bold text-slate-500">待訂正錯題</p>
          <p className="text-2xl font-black font-mono-num text-rose-600 mt-1">{activeCount} 題</p>
        </div>
        <div className="bg-white rounded-2xl border border-[#E7E2D8] p-4">
          <p className="text-xs font-bold text-slate-500">已訂正</p>
          <p className="text-2xl font-black font-mono-num text-emerald-600 mt-1">{masteredCount} 題</p>
        </div>
        <div className="col-span-2 sm:col-span-1 bg-white rounded-2xl border border-[#E7E2D8] p-4">
          <p className="text-xs font-bold text-slate-500">特訓獎勵</p>
          <p className="text-sm font-bold text-slate-800 mt-1.5 flex items-center gap-1">
            <Sparkles className="w-4 h-4 text-amber-500" />
            首次訂正答對另加 10 XP
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-[#E7E2D8] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSubjectFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
              subjectFilter === 'all'
                ? 'bg-slate-900 text-white'
                : 'bg-[#FAF8F4] text-slate-600 hover:bg-slate-100'
            }`}
          >
            全部科目
          </button>
          {subjectsWithOverrides.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSubjectFilter(s.id)}
              className="px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors"
              style={
                subjectFilter === s.id
                  ? { backgroundColor: s.color, color: '#FFFFFF' }
                  : { backgroundColor: s.bgSoft, color: s.textAccent }
              }
            >
              {s.name}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 rounded-xl bg-[#FAF8F4] border border-[#E7E2D8] text-xs font-bold">
            {(
              [
                { id: 'active', label: '待訂正' },
                { id: 'mastered', label: '已訂正' },
                { id: 'all', label: '全部' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1 rounded-lg cursor-pointer ${
                  statusFilter === tab.id ? 'bg-white shadow-xs text-slate-900' : 'text-slate-500'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'wrongCount' | 'recent')}
            className="px-3 py-1.5 rounded-xl border border-[#E7E2D8] bg-white text-xs font-bold text-slate-700 focus:outline-none"
          >
            <option value="wrongCount">錯最多次優先</option>
            <option value="recent">最新答錯優先</option>
          </select>
        </div>
      </div>

      {/* Mistake List */}
      {filteredMistakes.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#E7E2D8] p-12 text-center space-y-2">
          <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
          <h3 className="font-extrabold text-slate-900 text-lg">
            {statusFilter === 'active' ? '目前篩選條件下沒有待訂正的錯題！' : '還沒有符合條件的紀錄'}
          </h3>
          <p className="text-sm text-slate-500">
            去做幾題測驗挑戰自己，答錯的題目會自動出現在這裡幫助你複習。
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredMistakes.map(({ record, question }) => {
            const rechecked = question.type !== 'selfcheck' && checkAnswer(question, record.lastUserAnswer);
            const sub = subjectsWithOverrides.find((s) => s.id === question.subjectId);
            const unit = allUnits.find((u) => u.id === question.unitId);

            return (
              <div
                key={question.id}
                className="bg-white rounded-2xl border border-[#E7E2D8] p-5 space-y-4 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {sub && (
                      <span
                        className="text-xs font-bold px-2.5 py-1 rounded-lg"
                        style={{ backgroundColor: sub.bgSoft, color: sub.textAccent }}
                      >
                        {sub.name}（{sub.publisher}）
                      </span>
                    )}
                    {unit && (
                      <span className="text-xs text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg">
                        {unit.title}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 text-xs font-bold font-mono-num px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700">
                      <AlertCircle className="w-3.5 h-3.5" />
                      歷史錯題紀錄 {record.wrongCount} 次
                    </span>
                  </div>

                  {record.mastered ? (
                    <button
                      type="button"
                      onClick={() => toggleMistakeMastered(question.id, false)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors bg-slate-100 hover:bg-slate-200 text-slate-700"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      放回待訂正
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        onStartMistakeDrill({
                          mode: 'mistake',
                          subjectId: question.subjectId,
                          customQuestionIds: [question.id],
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors bg-rose-600 hover:bg-rose-700 text-white"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      重測這題（答對即移出）
                    </button>
                  )}
                </div>

                {question.scan && <Sheet key={question.id} scan={question.scan} fold/>}
                {question.passage && (
                  <div className="p-3.5 rounded-xl bg-[#FAF8F4] border-l-4 border-amber-400 text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                    {question.passage}
                  </div>
                )}

                {question.imageUrl && (
                  <div className="p-2.5 rounded-xl bg-white border border-[#E7E2D8] inline-block">
                    <img
                      src={question.imageUrl}
                      alt="錯題附圖"
                      className="max-h-52 object-contain"
                    />
                  </div>
                )}

                {(question.audioUrl || question.speakText) && (
                  <div className="p-3 rounded-xl bg-violet-50 border border-violet-200 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-violet-900 inline-flex items-center gap-1.5">
                      <Volume2 className="w-4 h-4 text-violet-600" />
                      英聽音檔
                    </span>
                    {question.audioUrl ? (
                      <ListeningAudio key={question.id} src={question.audioUrl} />
                    ) : (
                      question.speakText && (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => speakEnglish(question.speakText!, 0.9)}
                            className="px-3 py-1 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold cursor-pointer"
                          >
                            🔊 播放英聽題目
                          </button>
                          <button
                            type="button"
                            onClick={() => speakEnglish(question.speakText!, 0.72)}
                            className="px-3 py-1 rounded-lg bg-white border border-violet-300 hover:bg-violet-100 text-violet-800 text-xs font-bold cursor-pointer"
                          >
                            🐢 慢速 (0.72x)
                          </button>
                        </div>
                      )
                    )}
                  </div>
                )}

                <p className="font-bold text-slate-900 text-base whitespace-pre-line leading-relaxed">
                  {question.prompt}
                </p>

                <div className="flex flex-wrap gap-4 text-xs">
                  <span className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 font-bold">
                    {rechecked ? "依新版答案重核正確，保留原紀錄：" : "上次作答："}
                    <span className={rechecked ? "text-emerald-800" : ""}>
                      {record.lastUserAnswer === SELF_FAIL_TOKEN
                        ? '手寫自評：待加強'
                        : record.lastUserAnswer === SELF_PASS_TOKEN
                          ? '手寫自評：已訂正'
                          : question.type === 'multi' && record.lastUserAnswer
                            ? parseMultiSelection(record.lastUserAnswer).join('、')
                            : record.lastUserAnswer || '（未作答）'}
                    </span>
                  </span>
                  <span className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 font-bold">
                    正確答案：{question.answer}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-[#FAF8F4] border border-[#E7E2D8] text-xs text-slate-700 leading-relaxed">
                  <strong className="text-slate-900">解析：</strong>
                  {question.explanation}
                </div>
                <Report q={question}/><AnswerFix q={question}/>

                <div className="space-y-1.5">
                  <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
                    <NotebookPen className="w-3.5 h-3.5 text-amber-600" />
                    我的錯因筆記（自動儲存）
                  </label>
                  <input
                    type="text"
                    value={record.note ?? ''}
                    onChange={(e) => updateMistakeNote(question.id, e.target.value)}
                    placeholder="寫下提醒自己的話，例如：扇形周長記得加兩條半徑！"
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E7E2D8] focus:border-blue-500 focus:outline-none text-xs text-slate-800 bg-white"
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
