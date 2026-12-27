import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Layers,
  List,
  Printer,
  RotateCw,
  Volume2,
} from 'lucide-react';
import { useStudy } from '../context/StudyContext';
import { FlashcardLaunchConfig, SubjectId } from '../types/study';
import { isSpeechSupported, speakEnglish } from '../utils/speech';

interface FlashcardPageProps {
  launchConfig: FlashcardLaunchConfig | null;
  onClearLaunchConfig: () => void;
}

export const FlashcardPage: React.FC<FlashcardPageProps> = ({
  launchConfig,
  onClearLaunchConfig,
}) => {
  const {
    state,
    subjectsWithOverrides,
    allUnits,
    allFlashcards,
    toggleFlashcardMastered,
    pushInfoToast,
  } = useStudy();

  const [subjectFilter, setSubjectFilter] = useState<SubjectId | 'all'>('all');
  const [unitFilter, setUnitFilter] = useState<string>('all');
  const [onlyUnmastered, setOnlyUnmastered] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<'cards' | 'notes'>('cards');
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  const masteredSet = useMemo(
    () => new Set(state.masteredFlashcardIds),
    [state.masteredFlashcardIds],
  );

  useEffect(() => {
    if (!launchConfig) return;
    setSubjectFilter(launchConfig.subjectId);
    setUnitFilter(launchConfig.unitId ?? 'all');
    setCardIndex(0);
    setIsFlipped(false);
    onClearLaunchConfig();
  }, [launchConfig, onClearLaunchConfig]);

  const availableUnits = useMemo(() => {
    if (subjectFilter === 'all') return allUnits;
    return allUnits.filter((u) => u.subjectId === subjectFilter);
  }, [allUnits, subjectFilter]);

  const filteredCards = useMemo(() => {
    return allFlashcards.filter((fc) => {
      if (subjectFilter !== 'all' && fc.subjectId !== subjectFilter) return false;
      if (unitFilter !== 'all' && fc.unitId !== unitFilter) return false;
      if (onlyUnmastered && masteredSet.has(fc.id)) return false;
      return true;
    });
  }, [allFlashcards, subjectFilter, unitFilter, onlyUnmastered, masteredSet]);

  useEffect(() => {
    setCardIndex(0);
    setIsFlipped(false);
  }, [subjectFilter, unitFilter, onlyUnmastered]);

  // Clamp index if filtering shrinks array
  const safeIndex = filteredCards.length > 0 ? Math.min(cardIndex, filteredCards.length - 1) : 0;
  const currentCard = filteredCards[safeIndex];

  // Keyboard shortcuts for flashcard view
  useEffect(() => {
    if (viewMode !== 'cards' || filteredCards.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        setIsFlipped((v) => !v);
      } else if (e.key === 'ArrowRight') {
        setIsFlipped(false);
        setCardIndex((i) => (i + 1) % filteredCards.length);
      } else if (e.key === 'ArrowLeft') {
        setIsFlipped(false);
        setCardIndex((i) => (i - 1 + filteredCards.length) % filteredCards.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode, filteredCards.length]);

  const totalForSubject = useMemo(() => {
    return allFlashcards.filter(
      (fc) => subjectFilter === 'all' || fc.subjectId === subjectFilter,
    );
  }, [allFlashcards, subjectFilter]);

  const masteredForSubject = totalForSubject.filter((fc) => masteredSet.has(fc.id)).length;
  const masteryPct =
    totalForSubject.length > 0
      ? Math.round((masteredForSubject / totalForSubject.length) * 100)
      : 0;

  const handleSpeak = (text: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const ok = speakEnglish(text);
    if (!ok) {
      pushInfoToast('無法播放語音', '目前瀏覽器環境不支援語音朗讀功能。');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">考前重點與知識閃卡</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            生字成語・數學公式・實驗結論・歷史脈絡・英語發音一次背熟
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex p-1 rounded-xl bg-white border border-[#E7E2D8]">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer ${
                viewMode === 'cards' ? 'bg-slate-900 text-white' : 'text-slate-600'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              3D 翻轉閃卡
            </button>
            <button
              type="button"
              onClick={() => setViewMode('notes')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer ${
                viewMode === 'notes' ? 'bg-slate-900 text-white' : 'text-slate-600'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              重點總覽清單
            </button>
          </div>
          {viewMode === 'notes' && (
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-[#E7E2D8] hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              列印重點單
            </button>
          )}
        </div>
      </div>

      {/* Filters & Mastery Bar */}
      <div className="no-print bg-white rounded-2xl border border-[#E7E2D8] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                setSubjectFilter('all');
                setUnitFilter('all');
              }}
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
                onClick={() => {
                  setSubjectFilter(s.id);
                  setUnitFilter('all');
                }}
                className="px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
                style={
                  subjectFilter === s.id
                    ? { backgroundColor: s.color, color: '#FFFFFF' }
                    : { backgroundColor: s.bgSoft, color: s.textAccent }
                }
              >
                {s.name} ({s.publisher})
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-[#E7E2D8] bg-white text-xs font-bold text-slate-700 max-w-[220px]"
            >
              <option value="all">全部單元</option>
              {availableUnits.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.title}
                </option>
              ))}
            </select>

            <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyUnmastered}
                onChange={(e) => setOnlyUnmastered(e.target.checked)}
                className="w-4 h-4 accent-blue-600 rounded"
              />
              只看尚未熟記
            </label>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs font-bold text-slate-500 shrink-0">
            熟記進度 {masteredForSubject}/{totalForSubject.length}
          </span>
          <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-500 rounded-full transition-all duration-500"
              style={{ width: `${masteryPct}%` }}
            />
          </div>
          <span className="text-xs font-mono-num font-bold text-emerald-700">
            {masteryPct}%
          </span>
        </div>
      </div>

      {/* Empty State */}
      {filteredCards.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#E7E2D8] p-12 text-center space-y-2">
          <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
          <h3 className="font-extrabold text-slate-900 text-lg">
            這個範圍的閃卡已經全部熟記完畢囉！
          </h3>
          <p className="text-sm text-slate-500">
            取消勾選「只看尚未熟記」就能重新複習所有卡片。
          </p>
        </div>
      ) : viewMode === 'cards' && currentCard ? (
        /* 3D Flashcard Deck View */
        <div className="max-w-2xl mx-auto space-y-5">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 px-1">
            <span>
              第 <strong className="font-mono-num text-slate-900">{safeIndex + 1}</strong> /{' '}
              {filteredCards.length} 張
            </span>
            <span className="hidden sm:inline">快捷鍵：空白鍵翻面 ・ 左右方向鍵切卡</span>
          </div>

          <div
            className="perspective-1000 cursor-pointer select-none"
            onClick={() => setIsFlipped((v) => !v)}
          >
            <div
              className={`relative w-full min-h-[320px] sm:min-h-[360px] transition-transform duration-500 transform-style-3d ${
                isFlipped ? 'rotate-y-180' : ''
              }`}
            >
              {/* Front Face */}
              {(() => {
                const sub = subjectsWithOverrides.find((s) => s.id === currentCard.subjectId);
                const unit = allUnits.find((u) => u.id === currentCard.unitId);
                const isMastered = masteredSet.has(currentCard.id);

                return (
                  <>
                    <div className="absolute inset-0 backface-hidden bg-white rounded-3xl border-2 border-[#E7E2D8] shadow-md p-6 sm:p-8 flex flex-col justify-between">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {sub && (
                            <span
                              className="text-xs font-bold px-2.5 py-1 rounded-lg"
                              style={{ backgroundColor: sub.bgSoft, color: sub.textAccent }}
                            >
                              {sub.name}
                            </span>
                          )}
                          <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600">
                            {currentCard.category}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          {currentCard.speakText && isSpeechSupported() && (
                            <button
                              type="button"
                              onClick={(e) => handleSpeak(currentCard.speakText!, e)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-100 hover:bg-violet-200 text-violet-700 text-xs font-bold cursor-pointer"
                              title="朗讀英文發音"
                            >
                              <Volume2 className="w-4 h-4" />
                              發音
                            </button>
                          )}
                          {isMastered && (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              已熟記
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="my-auto py-6 text-center space-y-3">
                        <p className="text-xs font-semibold text-slate-400">
                          {unit?.title}
                        </p>
                        <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-snug whitespace-pre-line">
                          {currentCard.front}
                        </h3>
                      </div>

                      <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-slate-400">
                        <RotateCw className="w-3.5 h-3.5" />
                        點擊卡片翻面看重點解析
                      </div>
                    </div>

                    {/* Back Face */}
                    <div
                      className="absolute inset-0 backface-hidden rotate-y-180 rounded-3xl border-2 shadow-md p-6 sm:p-8 flex flex-col justify-between bg-[#FFFDF8]"
                      style={{ borderColor: sub?.color ?? '#2563EB' }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="text-xs font-bold px-2.5 py-1 rounded-lg"
                          style={{
                            backgroundColor: sub?.bgSoft ?? '#EFF6FF',
                            color: sub?.textAccent ?? '#1D4ED8',
                          }}
                        >
                          重點解析 ・ {currentCard.category}
                        </span>
                        {currentCard.speakText && isSpeechSupported() && (
                          <button
                            type="button"
                            onClick={(e) => handleSpeak(currentCard.speakText!, e)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-100 hover:bg-violet-200 text-violet-700 text-xs font-bold cursor-pointer"
                          >
                            <Volume2 className="w-4 h-4" />
                            朗讀例句
                          </button>
                        )}
                      </div>

                      <div className="my-auto py-4 space-y-4">
                        <p className="text-base sm:text-lg font-bold text-slate-900 leading-relaxed whitespace-pre-line">
                          {currentCard.back}
                        </p>
                        {currentCard.example && (
                          <div className="p-3.5 rounded-2xl bg-white border border-[#E7E2D8] text-xs sm:text-sm text-slate-600 leading-relaxed">
                            <strong className="text-slate-800">補充例句／考點：</strong>
                            {currentCard.example}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-slate-400">
                        <RotateCw className="w-3.5 h-3.5" />
                        點擊翻回正面
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>

          {/* Card Controls */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setIsFlipped(false);
                setCardIndex(
                  (i) => (i - 1 + filteredCards.length) % filteredCards.length,
                );
              }}
              className="inline-flex items-center gap-1.5 px-4 py-3 rounded-2xl bg-white border border-[#E7E2D8] hover:bg-slate-50 text-slate-700 font-bold text-sm cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              上一張
            </button>

            <button
              type="button"
              onClick={() => {
                const already = masteredSet.has(currentCard.id);
                toggleFlashcardMastered(currentCard.id);
                if (!already && safeIndex < filteredCards.length - 1) {
                  setIsFlipped(false);
                  setCardIndex((i) => i + 1);
                }
              }}
              className={`inline-flex items-center gap-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all cursor-pointer ${
                masteredSet.has(currentCard.id)
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              {masteredSet.has(currentCard.id) ? '已熟記（點擊取消）' : state.masteryBonuses?.includes('f:'+currentCard.id) ? '標記為已熟記' : '首次熟記 +5 XP'}
            </button>

            <button
              type="button"
              onClick={() => {
                setIsFlipped(false);
                setCardIndex((i) => (i + 1) % filteredCards.length);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-3 rounded-2xl bg-white border border-[#E7E2D8] hover:bg-slate-50 text-slate-700 font-bold text-sm cursor-pointer"
            >
              下一張
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        /* Study Notes Printable List View */
        <div className="space-y-4">
          <div className="hidden print:block pb-3 border-b border-slate-300">
            <h1 className="text-xl font-bold">小六上期末考重點整理單</h1>
            <p className="text-xs text-slate-600">
              學生：{state.studentName} ・ 共 {filteredCards.length} 條重點
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredCards.map((fc) => {
              const sub = subjectsWithOverrides.find((s) => s.id === fc.subjectId);
              const unit = allUnits.find((u) => u.id === fc.unitId);
              const isMastered = masteredSet.has(fc.id);

              return (
                <div
                  key={fc.id}
                  className="print-card bg-white rounded-2xl border border-[#E7E2D8] p-5 space-y-3 shadow-xs flex flex-col justify-between"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {sub && (
                          <span
                            className="text-[11px] font-bold px-2 py-0.5 rounded-md"
                            style={{ backgroundColor: sub.bgSoft, color: sub.textAccent }}
                          >
                            {sub.name}
                          </span>
                        )}
                        <span className="text-[11px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                          {fc.category}
                        </span>
                      </div>

                      <div className="no-print flex items-center gap-1.5">
                        {fc.speakText && isSpeechSupported() && (
                          <button
                            type="button"
                            onClick={(e) => handleSpeak(fc.speakText!, e)}
                            className="p-1.5 rounded-lg bg-violet-50 hover:bg-violet-100 text-violet-700 cursor-pointer"
                            title="發音"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => toggleFlashcardMastered(fc.id)}
                          className={`text-[11px] font-bold px-2.5 py-1 rounded-lg cursor-pointer ${
                            isMastered
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                          }`}
                        >
                          {isMastered ? '已熟記' : '標記熟記'}
                        </button>
                      </div>
                    </div>

                    <p className="text-[11px] text-slate-400">{unit?.title}</p>
                    <h4 className="font-extrabold text-slate-900 text-base">{fc.front}</h4>
                    <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                      {fc.back}
                    </p>
                  </div>

                  {fc.example && (
                    <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
                      {fc.example}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
