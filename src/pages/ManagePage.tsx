import {intact} from '../utils/settlement';
import {cloud} from "../utils/cloud";
import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudUpload,
  Copy,
  Download,
  Edit2,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FolderPlus,
  KeyRound,
  Layers,
  Link2,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Unlock,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { useStudy } from '../context/StudyContext';
import {
  ClassContentPayload,
  Difficulty,
  Flashcard,
  Question,
  QuestionType,
  SubjectId,
} from '../types/study';
import {
  CsvParseError,
  downloadTextFile,
  exportFullBackupJson,
  exportQuestionsToCsv,
  exportQuestionsToJson,
  generateSampleCsv,
  parseFullBackupJson,
  parseQuestionsFromCsv,
  parseQuestionsFromJson,
} from '../utils/importExport';
import {
  DEFAULT_GITHUB_CONFIG,
  TEACHER_SESSION_KEY,
  TEACHER_TOKEN_STORAGE_KEY,
  encodeSharePack,
  hashPin,
  publishClassContentToGithub,
  testGithubToken,
  verifyTeacherPin,
} from '../utils/githubSync';
import { isSpeechSupported, speakEnglish } from '../utils/speech';

type SubTab = 'questions' | 'flashcards' | 'publish' | 'importBackup';

export const ManagePage: React.FC = () => {
  const {
    state,
    subjectsWithOverrides,
    allUnits,
    allQuestions,
    allFlashcards,
    remoteContent,
    syncStatus,
    hasUnpublishedChanges,
    pendingChangeCount,
    remoteQuestionIds,
    remoteFlashcardIds,
    localDraftQuestionIds,
    localDraftFlashcardIds,
    mergedClassContent,
    effectiveTeacherPinHash,
    refreshRemoteContent,
    markPublishedToCloud,
    updateTeacherPinHash,
    addCustomQuestion,
    updateCustomQuestion,
    deleteCustomQuestion,
    importCustomQuestions,
    addCustomFlashcard,
    updateCustomFlashcard,
    deleteCustomFlashcard,
    toggleHideBuiltinQuestion,
    addCustomUnit,
    updatePublisherOverride,
    restoreFullBackup,
    resetProgressOnly,
    resetAllData,
    pushInfoToast,
  } = useStudy();

  // Teacher PIN lock state
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.sessionStorage.getItem(TEACHER_SESSION_KEY) === '1';
  });
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [verifyingPin, setVerifyingPin] = useState(false);

  const [subTab, setSubTab] = useState<SubTab>('questions');
  const [searchTerm, setSearchTerm] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<SubjectId | 'all'>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'builtin' | 'custom'>('all');

  // Question Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formSubject, setFormSubject] = useState<SubjectId>('math');
  const [formUnitId, setFormUnitId] = useState<string>('ma-u5');
  const [formType, setFormType] = useState<QuestionType>('single');
  const [formDifficulty, setFormDifficulty] = useState<Difficulty>('medium');
  const [formPrompt, setFormPrompt] = useState('');
  const [formOptions, setFormOptions] = useState<string[]>(['', '', '', '']);
  const [formAnswer, setFormAnswer] = useState('');
  const [formAccepted, setFormAccepted] = useState('');
  const [formHint, setFormHint] = useState('');
  const [formExplanation, setFormExplanation] = useState('');
  const [formError, setFormError] = useState('');

  // Flashcard Modal State
  const [fcModalOpen, setFcModalOpen] = useState(false);
  const [fcEditingId, setFcEditingId] = useState<string | null>(null);
  const [fcSubject, setFcSubject] = useState<SubjectId>('english');
  const [fcUnitId, setFcUnitId] = useState<string>('en-u3');
  const [fcCategory, setFcCategory] = useState('補充重點');
  const [fcFront, setFcFront] = useState('');
  const [fcBack, setFcBack] = useState('');
  const [fcExample, setFcExample] = useState('');
  const [fcSpeakText, setFcSpeakText] = useState('');
  const [fcError, setFcError] = useState('');

  // Custom Unit Form
  const [newUnitTitle, setNewUnitTitle] = useState('');
  const [newUnitSubject, setNewUnitSubject] = useState<SubjectId>('math');

  // Publish / GitHub Sync State
  const [ghToken, setGhToken] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return window.localStorage.getItem(TEACHER_TOKEN_STORAGE_KEY) ?? '';
  });
  const [showToken, setShowToken] = useState(false);
  const [testingConn, setTestingConn] = useState(false);
  const [connStatus, setConnStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [publishResult, setPublishResult] = useState<{
    ok: boolean;
    message: string;
    commitUrl?: string;
  } | null>(null);

  // Change PIN State
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinChangeMsg, setPinChangeMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Import/Export State
  const [importMode, setImportMode] = useState<'csv' | 'json'>('csv');
  const [importText, setImportText] = useState('');
  const [previewValid, setPreviewValid] = useState<Question[]>([]);
  const [previewErrors, setPreviewErrors] = useState<CsvParseError[]>([]);
  const [hasValidated, setHasValidated] = useState(false);
  const [backupError, setBackupError] = useState('');
  const [pastedBackup, setPastedBackup] = useState('');

  const hiddenSet = useMemo(
    () => new Set(mergedClassContent.hiddenBuiltinQuestionIds),
    [mergedClassContent.hiddenBuiltinQuestionIds],
  );

  const filteredQuestions = useMemo(() => {
    const qLower = searchTerm.trim().toLowerCase();
    return allQuestions.filter((q) => {
      if (subjectFilter !== 'all' && q.subjectId !== subjectFilter) return false;
      if (sourceFilter !== 'all' && q.source !== sourceFilter) return false;
      if (qLower) {
        const matchPrompt = q.prompt.toLowerCase().includes(qLower);
        const matchAnswer = q.answer.toLowerCase().includes(qLower);
        if (!matchPrompt && !matchAnswer) return false;
      }
      return true;
    });
  }, [allQuestions, subjectFilter, sourceFilter, searchTerm]);

  const filteredFlashcards = useMemo(() => {
    const qLower = searchTerm.trim().toLowerCase();
    return allFlashcards.filter((fc) => {
      if (subjectFilter !== 'all' && fc.subjectId !== subjectFilter) return false;
      if (sourceFilter !== 'all' && fc.source !== sourceFilter) return false;
      if (qLower) {
        const mFront = fc.front.toLowerCase().includes(qLower);
        const mBack = fc.back.toLowerCase().includes(qLower);
        if (!mFront && !mBack) return false;
      }
      return true;
    });
  }, [allFlashcards, subjectFilter, sourceFilter, searchTerm]);

  const formUnits = useMemo(
    () => allUnits.filter((u) => u.subjectId === formSubject),
    [allUnits, formSubject],
  );

  const fcUnits = useMemo(
    () => allUnits.filter((u) => u.subjectId === fcSubject),
    [allUnits, fcSubject],
  );

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinInput.trim()) {
      setPinError('請輸入老師密碼');
      return;
    }
    setVerifyingPin(true);
    setPinError('');
    const ok = await verifyTeacherPin(pinInput, effectiveTeacherPinHash);
    setVerifyingPin(false);
    if (ok) {
      window.sessionStorage.setItem(TEACHER_SESSION_KEY, '1');
      setIsUnlocked(true);
      setPinInput('');
    } else {
      setPinError('密碼不正確，請再試一次（初次使用預設密碼為 1234）');
    }
  };

  const handleLock = () => {
    window.sessionStorage.removeItem(TEACHER_SESSION_KEY);
    setIsUnlocked(false);
  };

  // ==================== QUESTION MODAL HANDLERS ====================
  const resetQuestionFieldsKeepUnit = () => {
    setEditingId(null);
    setFormPrompt('');
    setFormOptions(['', '', '', '']);
    setFormAnswer(formType === 'boolean' ? 'O' : '');
    setFormAccepted('');
    setFormHint('');
    setFormExplanation('');
    setFormError('');
  };

  const openNewQuestionModal = () => {
    const defaultSub: SubjectId = subjectFilter === 'all' ? 'math' : subjectFilter;
    const firstUnit = allUnits.find((u) => u.subjectId === defaultSub)?.id ?? 'ma-u5';
    setEditingId(null);
    setFormSubject(defaultSub);
    setFormUnitId(firstUnit);
    setFormType('single');
    setFormDifficulty('medium');
    setFormPrompt('');
    setFormOptions(['', '', '', '']);
    setFormAnswer('');
    setFormAccepted('');
    setFormHint('');
    setFormExplanation('');
    setFormError('');
    setModalOpen(true);
  };

  const openEditQuestionModal = (q: Question) => {
    setEditingId(q.id);
    setFormSubject(q.subjectId);
    setFormUnitId(q.unitId);
    setFormType(q.type);
    setFormDifficulty(q.difficulty);
    setFormPrompt(q.prompt);
    const padded = [...(q.options ?? []), '', '', '', ''].slice(0, 4);
    setFormOptions(padded);
    setFormAnswer(q.answer);
    setFormAccepted((q.acceptedAnswers ?? []).join(' | '));
    setFormHint(q.hint ?? '');
    setFormExplanation(q.explanation);
    setFormError('');
    setModalOpen(true);
  };

  const saveQuestionInternal = (keepOpenForNext: boolean) => {
    setFormError('');

    if (!formPrompt.trim() || !formExplanation.trim()) {
      setFormError('請填寫完整的題目內容與詳解。');
      return;
    }

    let finalOptions: string[] | undefined;
    let finalAnswer = formAnswer.trim();

    if (formType === 'single') {
      finalOptions = formOptions.map((o) => o.trim()).filter(Boolean);
      if (finalOptions.length < 2) {
        setFormError('單選題至少需要填寫 2 個選項。');
        return;
      }
      if (!finalAnswer || !finalOptions.includes(finalAnswer)) {
        setFormError('請點選其中一個選項作為標準答案。');
        return;
      }
    } else if (formType === 'boolean') {
      if (finalAnswer !== 'O' && finalAnswer !== 'X') {
        setFormError('是非題請選擇 O 或 X 作為標準答案。');
        return;
      }
    } else if (!finalAnswer) {
      setFormError('請填寫填空題的標準答案。');
      return;
    }

    const acceptedList =
      formType === 'fill' && formAccepted.trim()
        ? formAccepted
            .split('|')
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined;

    if (editingId) {
      updateCustomQuestion({
        id: editingId,
        subjectId: formSubject,
        unitId: formUnitId,
        type: formType,
        difficulty: formDifficulty,
        prompt: formPrompt.trim(),
        options: finalOptions,
        answer: finalAnswer,
        acceptedAnswers: acceptedList,
        hint: formHint.trim() || undefined,
        explanation: formExplanation.trim(),
        source: 'custom',
        createdAt: Date.now(),
      });
      pushInfoToast('已更新題目', '記得至「發佈給全班」同步，學生才會看到更新！');
      setModalOpen(false);
    } else {
      addCustomQuestion({
        subjectId: formSubject,
        unitId: formUnitId,
        type: formType,
        difficulty: formDifficulty,
        prompt: formPrompt.trim(),
        options: finalOptions,
        answer: finalAnswer,
        acceptedAnswers: acceptedList,
        hint: formHint.trim() || undefined,
        explanation: formExplanation.trim(),
      });
      if (keepOpenForNext) {
        pushInfoToast('已新增 1 題', '可以繼續輸入下一題！');
        resetQuestionFieldsKeepUnit();
      } else {
        pushInfoToast('新增題目成功', '已存為本機草稿，發佈給全班後所有學生都看得到！');
        setModalOpen(false);
      }
    }
  };

  // ==================== FLASHCARD MODAL HANDLERS ====================
  const openNewFlashcardModal = () => {
    const defaultSub: SubjectId = subjectFilter === 'all' ? 'english' : subjectFilter;
    const firstUnit = allUnits.find((u) => u.subjectId === defaultSub)?.id ?? 'en-u3';
    setFcEditingId(null);
    setFcSubject(defaultSub);
    setFcUnitId(firstUnit);
    setFcCategory('補充重點');
    setFcFront('');
    setFcBack('');
    setFcExample('');
    setFcSpeakText('');
    setFcError('');
    setFcModalOpen(true);
  };

  const openEditFlashcardModal = (fc: Flashcard) => {
    setFcEditingId(fc.id);
    setFcSubject(fc.subjectId);
    setFcUnitId(fc.unitId);
    setFcCategory(fc.category);
    setFcFront(fc.front);
    setFcBack(fc.back);
    setFcExample(fc.example ?? '');
    setFcSpeakText(fc.speakText ?? '');
    setFcError('');
    setFcModalOpen(true);
  };

  const handleSaveFlashcard = (e: React.FormEvent) => {
    e.preventDefault();
    setFcError('');
    if (!fcFront.trim() || !fcBack.trim()) {
      setFcError('請填寫閃卡正面與背面內容。');
      return;
    }

    if (fcEditingId) {
      updateCustomFlashcard({
        id: fcEditingId,
        subjectId: fcSubject,
        unitId: fcUnitId,
        category: fcCategory.trim() || '補充重點',
        front: fcFront.trim(),
        back: fcBack.trim(),
        example: fcExample.trim() || undefined,
        speakText: fcSpeakText.trim() || undefined,
        source: 'custom',
      });
      pushInfoToast('已更新閃卡', '修改已儲存。');
    } else {
      addCustomFlashcard({
        subjectId: fcSubject,
        unitId: fcUnitId,
        category: fcCategory.trim() || '補充重點',
        front: fcFront.trim(),
        back: fcBack.trim(),
        example: fcExample.trim() || undefined,
        speakText: fcSpeakText.trim() || undefined,
      });
      pushInfoToast('新增閃卡成功', '閃卡已加入複習清單，發佈給全班後全班皆可使用！');
    }
    setFcModalOpen(false);
  };

  // ==================== PUBLISH & SHARE HANDLERS ====================
  const handleTokenChange = (val: string) => {
    setGhToken(val);
    setConnStatus(null);
    try {
      if (val.trim()) {
        window.localStorage.setItem(TEACHER_TOKEN_STORAGE_KEY, val.trim());
      } else {
        window.localStorage.removeItem(TEACHER_TOKEN_STORAGE_KEY);
      }
    } catch {
      // Ignore storage error
    }
  };

  const handleTestConnection = async () => {
    setTestingConn(true);
    setConnStatus(null);
    const res = await testGithubToken(ghToken, DEFAULT_GITHUB_CONFIG);
    setConnStatus(res);
    setTestingConn(false);
  };

  const handlePublishToClass = async () => {
    setPublishing(true);
    setPublishResult(null);
    try {
      const payload: ClassContentPayload = {
        version: 1,
        updatedAt: Date.now(),
        teacherPinHash: effectiveTeacherPinHash,
        customUnits: mergedClassContent.customUnits,
        customQuestions: mergedClassContent.customQuestions,
        customFlashcards: mergedClassContent.customFlashcards,
        hiddenBuiltinQuestionIds: mergedClassContent.hiddenBuiltinQuestionIds,
        customPublisherOverrides: mergedClassContent.customPublisherOverrides,
      };
      const res = await publishClassContentToGithub(payload, ghToken, DEFAULT_GITHUB_CONFIG);
      markPublishedToCloud(payload);
      setPublishResult({
        ok: true,
        message: `發佈成功！共同步 ${payload.customQuestions.length} 題自訂題目、${payload.customFlashcards.length} 張閃卡給全班。學生打開或重新整理網站即可看到！`,
        commitUrl: res.commitUrl,
      });
      pushInfoToast('已發佈給全班！', '全班學生現在打開網站都會載入最新題庫。');
    } catch (err) {
      setPublishResult({
        ok: false,
        message: err instanceof Error ? err.message : '發佈失敗，請檢查網路或 Token 權限。',
      });
    } finally {
      setPublishing(false);
    }
  };

  const handleCopyShareLink = async () => {
    if (
      mergedClassContent.customQuestions.length === 0 &&
      mergedClassContent.customFlashcards.length === 0
    ) {
      pushInfoToast('目前沒有自訂題目或閃卡', '請先新增至少 1 題題目或閃卡再產生分享連結。');
      return;
    }
    const encoded = encodeSharePack(
      mergedClassContent.customQuestions,
      mergedClassContent.customFlashcards,
    );
    const baseUrl =
      window.location.origin === 'http://localhost:5173'
        ? window.location.origin + window.location.pathname
        : `https://${DEFAULT_GITHUB_CONFIG.owner}.github.io/${DEFAULT_GITHUB_CONFIG.repo}/`;
    const fullUrl = `${baseUrl}#pack=${encoded}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
      pushInfoToast(
        '分享連結已複製！',
        `已複製包含 ${mergedClassContent.customQuestions.length} 題的專屬網址，可直接貼到 LINE 群組或 Classroom。`,
      );
    } catch {
      window.prompt('請複製下方分享連結傳給學生：', fullUrl);
    }
  };

  const handleUpdatePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinChangeMsg(null);
    if (newPin.trim().length < 4) {
      setPinChangeMsg({ ok: false, text: '密碼長度至少需要 4 個字元。' });
      return;
    }
    if (newPin.trim() !== confirmPin.trim()) {
      setPinChangeMsg({ ok: false, text: '兩次輸入的密碼不一致。' });
      return;
    }
    const hashed = await hashPin(newPin.trim());
    updateTeacherPinHash(hashed);
    setNewPin('');
    setConfirmPin('');
    setPinChangeMsg({
      ok: true,
      text: '老師密碼已更新！若希望在其他裝置也使用新密碼，請按上方「一鍵發佈給全班」同步。',
    });
  };

  // ==================== OTHER HANDLERS ====================
  const handleAddUnit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUnitTitle.trim()) return;
    addCustomUnit({
      subjectId: newUnitSubject,
      title: newUnitTitle.trim(),
      subtitle: '老師自訂補充單元',
    });
    setNewUnitTitle('');
    pushInfoToast('已新增單元', `「${newUnitTitle.trim()}」已加入單元選單。`);
  };

  const handleValidateImport = (rawText = importText) => {
    const validIds = new Set(allUnits.map((u) => u.id));
    const result =
      importMode === 'csv'
        ? parseQuestionsFromCsv(rawText, validIds)
        : parseQuestionsFromJson(rawText);
    setPreviewValid(result.valid);
    setPreviewErrors(result.errors);
    setHasValidated(true);
  };

  const handleConfirmImport = () => {
    if (previewValid.length === 0) return;
    importCustomQuestions(previewValid);
    pushInfoToast(
      `成功匯入 ${previewValid.length} 題`,
      '題目已加入草稿題庫，記得到「發佈給全班」同步給學生！',
    );
    setImportText('');
    setPreviewValid([]);
    setPreviewErrors([]);
    setHasValidated(false);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result ?? '');
      setImportText(content);
      handleValidateImport(content);
    };
    reader.readAsText(file, 'UTF-8');
    e.target.value = '';
  };

  const applyBackupText = (content: string) => {
    setBackupError('');
    const { state: parsed, error } = parseFullBackupJson(content.trim());
    if (!parsed) {
      setBackupError(error ?? '還原失敗');
      return;
    }
    if(cloud&&!intact(state,parsed)){setBackupError('這份備份會覆蓋已領獎紀錄，已停止還原。');return}
    if(cloud && (parsed.studentName!==state.studentName || (parsed.totalAnswered===0 && state.totalAnswered>0))){setBackupError("孩子不符或備份是空白，已停止還原。");return}
    const summary=(s:typeof state)=>s.studentName+' · '+s.totalAnswered+' 題 · '+s.xp+' XP';
    if(!window.confirm('還原將覆蓋目前紀錄，無法合併。\\n目前　'+summary(state)+'\\n備份　'+summary(parsed)+'\\n確定要覆蓋嗎？'))return;
    restoreFullBackup(parsed);
    setPastedBackup('');
    pushInfoToast('備份還原成功', '已恢復所有學習紀錄與自訂題庫。');
  };

  const handleBackupFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      applyBackupText(String(reader.result ?? ''));
    };
    reader.readAsText(file, 'UTF-8');
    e.target.value = '';
  };

  // ==================== RENDER: PIN LOCK GATE ====================
  if (!isUnlocked) {
    return (
      <div className="max-w-md mx-auto mt-8 bg-white rounded-3xl border border-[#E7E2D8] p-8 shadow-sm text-center space-y-5 animate-pop-in">
        <div className="w-16 h-16 rounded-2xl bg-slate-900 text-white flex items-center justify-center mx-auto shadow-md">
          <Lock className="w-8 h-8" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-xl font-extrabold text-slate-900">老師／家長題庫管理已上鎖</h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            為避免學生誤刪題目或重設成績，請輸入老師管理密碼解鎖後再新增題目、閃卡或發佈給全班。
          </p>
        </div>

        <form onSubmit={handleUnlock} className="space-y-3 text-left">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">管理密碼</label>
            <input
              type="password"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="輸入密碼（預設：1234）"
              autoFocus
              className="w-full px-4 py-3 rounded-xl border border-[#E7E2D8] focus:border-blue-600 focus:outline-none text-base font-mono-num tracking-widest"
            />
          </div>
          {pinError && <p className="text-xs font-bold text-rose-600">{pinError}</p>}
          <button
            type="submit"
            disabled={verifyingPin}
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm cursor-pointer disabled:opacity-50"
          >
            <Unlock className="w-4 h-4" />
            {verifyingPin ? '驗證中...' : '解鎖進入題庫管理'}
          </button>
        </form>

        <p className="text-[11px] text-slate-400">
          初次使用預設密碼為 <code className="font-mono-num font-bold text-slate-600">1234</code>
          ，解鎖後可在「發佈給全班」分頁修改密碼。
        </p>
      </div>
    );
  }

  // ==================== RENDER: UNLOCKED TEACHER CONSOLE ====================
  return (
    <div className="space-y-6">
      {/* Header + Sync Status + Lock Button */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-2xl font-extrabold text-slate-900">老師／家長題庫管理</h2>
            {hasUnpublishedChanges ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
                有 {pendingChangeCount} 項變更尚未發佈
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                <Cloud className="w-3.5 h-3.5" />
                雲端全班同步中
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            新增題目與閃卡後，點擊「發佈給全班」即可讓學生打開同一個網址立即練習
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('publish')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-all ${
              hasUnpublishedChanges
                ? 'bg-amber-400 hover:bg-amber-300 text-slate-900 shadow-sm'
                : 'bg-blue-600 hover:bg-blue-700 text-white'
            }`}
          >
            <CloudUpload className="w-4 h-4" />
            {hasUnpublishedChanges ? `發佈變更給全班 (${pendingChangeCount})` : '發佈給全班'}
          </button>
          <button
            type="button"
            onClick={handleLock}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E7E2D8] hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            鎖定老師模式
          </button>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="inline-flex flex-wrap p-1 rounded-xl bg-white border border-[#E7E2D8]">
        {(
          [
            { id: 'questions', label: '題目管理' },
            { id: 'flashcards', label: '閃卡管理' },
            { id: 'publish', label: '發佈給全班' },
            { id: 'importBackup', label: '匯入匯出與備份' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors flex items-center gap-1.5 ${
              subTab === tab.id ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
            {tab.id === 'publish' && hasUnpublishedChanges && (
              <span className="w-2 h-2 rounded-full bg-amber-400" />
            )}
          </button>
        ))}
      </div>

      {/* ==================== TAB 1: QUESTIONS & UNITS ==================== */}
      {subTab === 'questions' && (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-[#E7E2D8] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="搜尋題目關鍵字或答案..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E7E2D8] text-sm focus:outline-none focus:border-blue-500"
                />
              </div>

              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value as SubjectId | 'all')}
                className="px-3 py-2 rounded-xl border border-[#E7E2D8] text-xs font-bold text-slate-700 bg-white"
              >
                <option value="all">全部科目</option>
                {subjectsWithOverrides.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.publisher})
                  </option>
                ))}
              </select>

              <select
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value as 'all' | 'builtin' | 'custom')}
                className="px-3 py-2 rounded-xl border border-[#E7E2D8] text-xs font-bold text-slate-700 bg-white"
              >
                <option value="all">全部來源 ({allQuestions.length})</option>
                <option value="custom">
                  自訂／雲端題目 ({mergedClassContent.customQuestions.length})
                </option>
                <option value="builtin">內建題庫</option>
              </select>
            </div>

            <button
              type="button"
              onClick={openNewQuestionModal}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              新增自訂題目
            </button>
          </div>

          {/* Add Custom Unit & Publisher Override */}
          <details className="bg-white rounded-2xl border border-[#E7E2D8] p-4">
            <summary className="cursor-pointer font-bold text-sm text-slate-800 flex items-center gap-2">
              <FolderPlus className="w-4 h-4 text-blue-600" />
              進階設定：新增自訂單元 / 調整各科課本版本名稱
            </summary>
            <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-1 lg:grid-cols-2 gap-6">
              <form onSubmit={handleAddUnit} className="space-y-3">
                <p className="text-xs font-bold text-slate-600">新增自訂單元（如校內補充講義）</p>
                <div className="flex flex-wrap gap-2">
                  <select
                    value={newUnitSubject}
                    onChange={(e) => setNewUnitSubject(e.target.value as SubjectId)}
                    className="px-3 py-2 rounded-xl border border-[#E7E2D8] text-xs font-bold"
                  >
                    {subjectsWithOverrides.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={newUnitTitle}
                    onChange={(e) => setNewUnitTitle(e.target.value)}
                    placeholder="輸入單元名稱，如：考前總複習補充卷"
                    className="flex-1 min-w-[180px] px-3 py-2 rounded-xl border border-[#E7E2D8] text-xs"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
                  >
                    新增單元
                  </button>
                </div>
              </form>

              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-600">課本版本名稱微調</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {subjectsWithOverrides.map((s) => (
                    <div key={s.id} className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-slate-600 w-9 shrink-0">
                        {s.name}
                      </span>
                      <input
                        type="text"
                        value={s.publisher}
                        onChange={(e) => updatePublisherOverride(s.id, e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[#E7E2D8] text-xs font-semibold"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </details>

          {/* Question List */}
          <div className="space-y-3">
            <p className="text-xs font-bold text-slate-500">
              共顯示 <span className="font-mono-num text-slate-900">{filteredQuestions.length}</span> 題
            </p>
            {filteredQuestions.map((q) => {
              const sub = subjectsWithOverrides.find((s) => s.id === q.subjectId);
              const unit = allUnits.find((u) => u.id === q.unitId);
              const isHidden = q.source === 'builtin' && hiddenSet.has(q.id);
              const isLocalDraft = localDraftQuestionIds.has(q.id);
              const isCloudPublished = remoteQuestionIds.has(q.id) && !isLocalDraft;

              return (
                <div
                  key={q.id}
                  className={`bg-white rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    isHidden ? 'border-slate-200 opacity-55' : 'border-[#E7E2D8]'
                  }`}
                >
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {q.source === 'custom' ? (
                        isCloudPublished ? (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800">
                            雲端已發佈
                          </span>
                        ) : (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-100 text-amber-800">
                            本機草稿（待發佈）
                          </span>
                        )
                      ) : (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                          內建
                        </span>
                      )}
                      {sub && (
                        <span
                          className="text-[11px] font-bold px-2 py-0.5 rounded-md"
                          style={{ backgroundColor: sub.bgSoft, color: sub.textAccent }}
                        >
                          {sub.name}
                        </span>
                      )}
                      {unit && (
                        <span className="text-[11px] text-slate-400 truncate max-w-[260px]">
                          {unit.title}
                        </span>
                      )}
                      {isHidden && (
                        <span className="text-[11px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-md">
                          已隱藏（不出題）
                        </span>
                      )}
                    </div>
                    <p className="font-bold text-slate-900 text-sm line-clamp-2">{q.prompt}</p>
                    <p className="text-xs text-emerald-700 font-semibold">
                      標準答案：{q.answer}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {q.source === 'custom' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditQuestionModal(q)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          編輯
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteCustomQuestion(q.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-xs font-bold text-rose-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          刪除
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => toggleHideBuiltinQuestion(q.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-600 cursor-pointer"
                      >
                        {isHidden ? (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            恢復出題
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            暫時隱藏
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== TAB 2: FLASHCARDS MANAGEMENT ==================== */}
      {subTab === 'flashcards' && (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-[#E7E2D8] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="搜尋閃卡正反面內容..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E7E2D8] text-sm focus:outline-none focus:border-blue-500"
                />
              </div>

              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value as SubjectId | 'all')}
                className="px-3 py-2 rounded-xl border border-[#E7E2D8] text-xs font-bold text-slate-700 bg-white"
              >
                <option value="all">全部科目</option>
                {subjectsWithOverrides.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.publisher})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={openNewFlashcardModal}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              新增自訂閃卡
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredFlashcards.map((fc) => {
              const sub = subjectsWithOverrides.find((s) => s.id === fc.subjectId);
              const unit = allUnits.find((u) => u.id === fc.unitId);
              const isLocalDraft = localDraftFlashcardIds.has(fc.id);
              const isCloudPublished = remoteFlashcardIds.has(fc.id) && !isLocalDraft;

              return (
                <div
                  key={fc.id}
                  className="bg-white rounded-2xl border border-[#E7E2D8] p-4 space-y-2.5 flex flex-col justify-between"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {fc.source === 'custom' ? (
                          isCloudPublished ? (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800">
                              雲端已發佈
                            </span>
                          ) : (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-100 text-amber-800">
                              本機草稿
                            </span>
                          )
                        ) : (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                            內建
                          </span>
                        )}
                        {sub && (
                          <span
                            className="text-[11px] font-bold px-2 py-0.5 rounded-md"
                            style={{ backgroundColor: sub.bgSoft, color: sub.textAccent }}
                          >
                            {sub.name}
                          </span>
                        )}
                        <span className="text-[11px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                          {fc.category}
                        </span>
                      </div>

                      {fc.source === 'custom' && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditFlashcardModal(fc)}
                            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                            title="編輯閃卡"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteCustomFlashcard(fc.id)}
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                            title="刪除閃卡"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400">{unit?.title}</p>
                    <h4 className="font-extrabold text-slate-900 text-sm">{fc.front}</h4>
                    <p className="text-xs text-slate-600 whitespace-pre-line line-clamp-3">
                      {fc.back}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== TAB 3: PUBLISH TO CLASS ==================== */}
      {subTab === 'publish' && (
        <div className="space-y-6">
          {/* Section A: GitHub One-Click Publish */}
          <div className="bg-white rounded-3xl border border-[#E7E2D8] p-6 space-y-5 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700">
                  <CloudUpload className="w-3.5 h-3.5" />
                  一鍵雲端發佈給全班
                </div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  同步題庫到 GitHub（學生打開原網址直接生效）
                </h3>
                <p className="text-xs text-slate-600">
                  目標檔案：
                  <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded text-slate-800">
                    {DEFAULT_GITHUB_CONFIG.owner}/{DEFAULT_GITHUB_CONFIG.repo}/
                    {DEFAULT_GITHUB_CONFIG.path}
                  </code>
                </p>
              </div>

              <button
                type="button"
                onClick={() => void refreshRemoteContent(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E7E2D8] hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
                />
                重新從雲端拉取最新題庫
              </button>
            </div>

            {/* Summary Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-2xl bg-[#FAF8F4] border border-[#E7E2D8]">
                <p className="text-xs text-slate-500 font-semibold">全班自訂題目</p>
                <p className="text-xl font-black font-mono-num text-slate-900 mt-0.5">
                  {mergedClassContent.customQuestions.length} 題
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-[#FAF8F4] border border-[#E7E2D8]">
                <p className="text-xs text-slate-500 font-semibold">全班自訂閃卡</p>
                <p className="text-xl font-black font-mono-num text-slate-900 mt-0.5">
                  {mergedClassContent.customFlashcards.length} 張
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-[#FAF8F4] border border-[#E7E2D8]">
                <p className="text-xs text-slate-500 font-semibold">自訂單元／隱藏題</p>
                <p className="text-xl font-black font-mono-num text-slate-900 mt-0.5">
                  {mergedClassContent.customUnits.length} /{' '}
                  {mergedClassContent.hiddenBuiltinQuestionIds.length}
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-[#FAF8F4] border border-[#E7E2D8]">
                <p className="text-xs text-slate-500 font-semibold">待發佈變更</p>
                <p
                  className={`text-xl font-black font-mono-num mt-0.5 ${
                    pendingChangeCount > 0 ? 'text-amber-600' : 'text-emerald-600'
                  }`}
                >
                  {pendingChangeCount} 項
                </p>
              </div>
            </div>

            {/* GitHub Token Input */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-amber-600" />
                  老師專用 GitHub Token（僅儲存在你這台電腦的瀏覽器中，不會外流）
                </label>
                <a
                  href="https://github.com/settings/personal-access-tokens/new"
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-bold text-blue-600 hover:underline"
                >
                  前往 GitHub 申請 Token →
                </a>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <input
                    type={showToken ? 'text' : 'password'}
                    value={ghToken}
                    onChange={(e) => handleTokenChange(e.target.value)}
                    placeholder="貼上 Fine-grained Token (github_pat_...)"
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-[#E7E2D8] font-mono text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowToken((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label="切換顯示 Token"
                  >
                    {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!ghToken.trim() || testingConn}
                  onClick={() => void handleTestConnection()}
                  className="px-4 py-2.5 rounded-xl border border-[#E7E2D8] hover:bg-slate-50 disabled:opacity-40 text-xs font-bold text-slate-800 cursor-pointer shrink-0"
                >
                  {testingConn ? '檢查中...' : '測試連線'}
                </button>

                <button
                  type="button"
                  disabled={!ghToken.trim() || publishing}
                  onClick={() => void handlePublishToClass()}
                  className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:opacity-40 text-white text-xs font-extrabold shadow-md shadow-blue-600/20 cursor-pointer shrink-0"
                >
                  <Send className="w-4 h-4" />
                  {publishing ? '發佈中...' : '一鍵發佈給全班'}
                </button>
              </div>

              {connStatus && (
                <p
                  className={`text-xs font-bold ${
                    connStatus.ok ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  {connStatus.message}
                </p>
              )}

              {publishResult && (
                <div
                  className={`p-4 rounded-2xl border text-xs space-y-1.5 ${
                    publishResult.ok
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  <p className="font-bold">{publishResult.message}</p>
                  {publishResult.commitUrl && (
                    <a
                      href={publishResult.commitUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-block font-bold underline text-emerald-700"
                    >
                      查看 GitHub 更新紀錄 →
                    </a>
                  )}
                </div>
              )}

              <details className="rounded-2xl bg-[#FAF8F4] border border-[#E7E2D8] p-3.5 text-xs text-slate-600">
                <summary className="cursor-pointer font-bold text-slate-800">
                  第一次設定看這裡：3 步驟取得免費 GitHub Token（約 1 分鐘）
                </summary>
                <ol className="mt-2.5 space-y-1.5 list-decimal list-inside leading-relaxed">
                  <li>
                    點擊右上角「前往 GitHub 申請 Token」，登入帳號{' '}
                    <strong>{DEFAULT_GITHUB_CONFIG.owner}</strong>。
                  </li>
                  <li>
                    Repository access 選擇 <strong>Only select repositories</strong> → 勾選{' '}
                    <strong>{DEFAULT_GITHUB_CONFIG.repo}</strong>。
                  </li>
                  <li>
                    在 Permissions → Repository permissions 中將 <strong>Contents</strong> 設為{' '}
                    <strong>Read and write</strong>，按 Generate token 後貼回上方欄位即可永久使用！
                  </li>
                </ol>
              </details>

              {remoteContent && remoteContent.updatedAt > 0 && (
                <p className="text-[11px] text-slate-400">
                  上次雲端發佈時間：{new Date(remoteContent.updatedAt).toLocaleString('zh-TW')}
                </p>
              )}
            </div>
          </div>

          {/* Section B: Zero-setup Share Pack Link & Section C: Teacher PIN */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-3xl border border-[#E7E2D8] p-6 space-y-4 shadow-xs">
              <div className="flex items-center gap-2">
                <Link2 className="w-5 h-5 text-indigo-600" />
                <h3 className="font-extrabold text-slate-900 text-base">
                  免設定備用方案：產生題目包分享連結
                </h3>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                如果還沒設定 GitHub Token，也可以把目前的自訂題目與閃卡打包成一串網址，直接傳到 LINE 或 Google Classroom，學生點擊後即可一鍵匯入！
              </p>
              <button
                type="button"
                onClick={() => void handleCopyShareLink()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-xs font-bold cursor-pointer"
              >
                <Copy className="w-4 h-4" />
                複製題目包分享連結（{mergedClassContent.customQuestions.length} 題／
                {mergedClassContent.customFlashcards.length} 閃卡）
              </button>
            </div>

            <div className="bg-white rounded-3xl border border-[#E7E2D8] p-6 space-y-4 shadow-xs">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                <h3 className="font-extrabold text-slate-900 text-base">更改老師管理密碼</h3>
              </div>
              <form onSubmit={handleUpdatePin} className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="password"
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value)}
                    placeholder="新密碼（至少 4 碼）"
                    className="px-3 py-2 rounded-xl border border-[#E7E2D8] text-xs"
                  />
                  <input
                    type="password"
                    value={confirmPin}
                    onChange={(e) => setConfirmPin(e.target.value)}
                    placeholder="再輸入一次新密碼"
                    className="px-3 py-2 rounded-xl border border-[#E7E2D8] text-xs"
                  />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                  >
                    更新老師密碼
                  </button>
                  <span className="text-[11px] text-slate-400">更新後記得發佈給全班同步</span>
                </div>
                {pinChangeMsg && (
                  <p
                    className={`text-xs font-bold ${
                      pinChangeMsg.ok ? 'text-emerald-700' : 'text-rose-600'
                    }`}
                  >
                    {pinChangeMsg.text}
                  </p>
                )}
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 4: IMPORT / EXPORT & BACKUP ==================== */}
      {subTab === 'importBackup' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Export & Templates */}
            <div className="bg-white rounded-3xl border border-[#E7E2D8] p-6 space-y-5 shadow-xs">
              <div className="flex items-center gap-2.5">
                <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                <h3 className="font-extrabold text-slate-900 text-lg">下載範本與匯出題庫</h3>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                CSV 檔案已自動加入 UTF-8 BOM，使用 Excel 或 Google 試算表開啟皆不會亂碼。
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile(
                      'grade6_question_template.csv',
                      generateSampleCsv(),
                      'text/csv;charset=utf-8',
                    )
                  }
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  下載 CSV 範本（含 3 題範例）
                </button>

                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile(
                      'grade6_custom_questions.csv',
                      exportQuestionsToCsv(
                        mergedClassContent.customQuestions.length > 0
                          ? mergedClassContent.customQuestions
                          : allQuestions,
                      ),
                      'text/csv;charset=utf-8',
                    )
                  }
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  匯出目前{mergedClassContent.customQuestions.length > 0 ? '自訂' : '全部'}題庫
                  (CSV)
                </button>

                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile(
                      'grade6_all_questions.json',
                      exportQuestionsToJson(allQuestions),
                      'application/json;charset=utf-8',
                    )
                  }
                  className="sm:col-span-2 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#E7E2D8] hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  匯出完整題庫 (JSON)
                </button>
              </div>

              <div className="pt-3 border-t border-slate-100">
                <p className="text-xs font-bold text-slate-700 mb-2">單元代碼對照表 (unitId)</p>
                <div className="max-h-48 overflow-y-auto rounded-xl bg-[#FAF8F4] border border-[#E7E2D8] p-3 space-y-1.5 text-xs">
                  {allUnits.map((u) => (
                    <div key={u.id} className="flex items-center justify-between gap-2">
                      <span className="font-mono-num font-bold text-blue-700 shrink-0">
                        {u.id}
                      </span>
                      <span className="text-slate-600 truncate">{u.title}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Import Area */}
            <div className="bg-white rounded-3xl border border-[#E7E2D8] p-6 space-y-4 shadow-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Upload className="w-5 h-5 text-blue-600" />
                  <h3 className="font-extrabold text-slate-900 text-lg">批量匯入題目</h3>
                </div>
                <div className="inline-flex p-1 rounded-lg bg-[#FAF8F4] border border-[#E7E2D8] text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      setImportMode('csv');
                      setHasValidated(false);
                    }}
                    className={`px-3 py-1 rounded-md cursor-pointer ${
                      importMode === 'csv'
                        ? 'bg-white shadow-xs text-slate-900'
                        : 'text-slate-500'
                    }`}
                  >
                    CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setImportMode('json');
                      setHasValidated(false);
                    }}
                    className={`px-3 py-1 rounded-md cursor-pointer ${
                      importMode === 'json'
                        ? 'bg-white shadow-xs text-slate-900'
                        : 'text-slate-500'
                    }`}
                  >
                    JSON
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  選擇 {importMode.toUpperCase()} 檔案上傳
                  <input
                    type="file"
                    accept={importMode === 'csv' ? '.csv,text/csv' : '.json,application/json'}
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => {
                    const sample =
                      importMode === 'csv'
                        ? generateSampleCsv()
                        : exportQuestionsToJson(parseQuestionsFromCsv(generateSampleCsv()).valid);
                    setImportText(sample);
                    setHasValidated(false);
                  }}
                  className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-bold cursor-pointer"
                >
                  填入範例內容測試
                </button>
              </div>

              <textarea
                rows={7}
                value={importText}
                onChange={(e) => {
                  setImportText(e.target.value);
                  setHasValidated(false);
                }}
                placeholder={`在此貼上 ${importMode.toUpperCase()} 內容，或點擊上方按鈕上傳檔案...`}
                className="w-full p-3 rounded-2xl border border-[#E7E2D8] font-mono text-xs text-slate-800 focus:outline-none focus:border-blue-500 bg-[#FAF8F4]/60"
              />

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!importText.trim()}
                  onClick={() => handleValidateImport()}
                  className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
                >
                  檢查格式與預覽
                </button>

                {hasValidated && previewValid.length > 0 && (
                  <button
                    type="button"
                    onClick={handleConfirmImport}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    確認匯入 {previewValid.length} 題
                  </button>
                )}
              </div>

              {hasValidated && (
                <div className="space-y-2 text-xs">
                  <p className="font-bold text-emerald-700">
                    驗證通過：{previewValid.length} 題可匯入
                  </p>
                  {previewErrors.length > 0 && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 space-y-1 max-h-36 overflow-y-auto">
                      <p className="font-bold">發現 {previewErrors.length} 筆格式錯誤：</p>
                      {previewErrors.map((err, i) => (
                        <p key={i}>
                          第 {err.row} 行：{err.message}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white rounded-3xl border border-[#E7E2D8] p-6 space-y-4 shadow-xs">
              <h3 className="font-extrabold text-slate-900 text-lg">整站資料備份與還原</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                請先確認目前選擇的孩子。還原會覆蓋這個檔案的進度，不會合併。更換瀏覽器或裝置前，請先各自下載備份。
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile(
                      `grade6_backup_${new Date().toISOString().slice(0, 10)}.json`,
                      exportFullBackupJson(state),
                      'application/json;charset=utf-8',
                    )
                  }
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  下載完整備份檔 (.json)
                </button>

                <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-bold cursor-pointer">
                  <Upload className="w-4 h-4" />
                  從備份檔還原
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={handleBackupFileUpload}
                    className="hidden"
                  />
                </label>
              </div>
              {backupError && <p className="text-xs font-bold text-rose-600">{backupError}</p>}
              <details className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                <summary className="cursor-pointer text-xs font-bold text-slate-700">或貼上備份文字還原</summary>
                <textarea
                  rows={4}
                  value={pastedBackup}
                  onChange={(e) => setPastedBackup(e.target.value)}
                  placeholder="請貼上從「複製備份文字」取得的完整內容..."
                  className="mt-2 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs font-mono text-slate-900"
                />
                <button
                  type="button"
                  disabled={!pastedBackup.trim()}
                  onClick={() => applyBackupText(pastedBackup)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
                >
                  從文字還原
                </button>
              </details>
            </div>

            <div className="bg-white rounded-3xl border border-rose-200 p-6 space-y-4 shadow-xs">
              <h3 className="font-extrabold text-rose-700 text-lg flex items-center gap-2">
                <AlertTriangle className="w-5 h-5" />
                重設學習紀錄
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                可選擇「僅清除學習進度（保留自訂題庫）」或「全部恢復原廠預設」。
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (
                      window.confirm('確定要清除經驗值、錯題本與測驗紀錄嗎？（自訂題庫會保留）')
                    ) {
                      if(cloud&&!intact(state,{...state,quizHistory:[],draws:[],paidAnswers:[],paidSessions:[],completedMocks:[]}))return alert('私人站保留領獎紀錄，已停止清除。');
                      resetProgressOnly();
                      pushInfoToast('已重設學習進度', '經驗值與測驗紀錄已歸零，自訂題庫已保留。');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-bold cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  僅清除學習進度
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (
                      window.confirm('確定要清除所有資料（包含本機草稿）並恢復預設嗎？此動作無法復原。')
                    ) {
                      if(cloud&&!intact(state,{...state,quizHistory:[],draws:[],paidAnswers:[],paidSessions:[],completedMocks:[]}))return alert('私人站保留領獎紀錄，已停止重置。');
                      resetAllData();
                      pushInfoToast('已恢復原廠設定', '本機資料已重置為初始狀態。');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  全部恢復預設
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: ADD / EDIT CUSTOM QUESTION ==================== */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E7E2D8] max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl animate-pop-in">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-slate-900">
                {editingId ? '編輯自訂題目' : '新增自訂題目'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveQuestionInternal(false);
              }}
              className="space-y-4"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">科目</label>
                  <select
                    value={formSubject}
                    onChange={(e) => {
                      const nextSub = e.target.value as SubjectId;
                      setFormSubject(nextSub);
                      const first = allUnits.find((u) => u.subjectId === nextSub)?.id ?? '';
                      setFormUnitId(first);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-[#E7E2D8] text-sm font-semibold"
                  >
                    {subjectsWithOverrides.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.publisher})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">單元</label>
                  <select
                    value={formUnitId}
                    onChange={(e) => setFormUnitId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E7E2D8] text-sm font-semibold"
                  >
                    {formUnits.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">題型</label>
                  <select
                    value={formType}
                    onChange={(e) => {
                      const nextType = e.target.value as QuestionType;
                      setFormType(nextType);
                      setFormAnswer(nextType === 'boolean' ? 'O' : '');
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-[#E7E2D8] text-sm font-semibold"
                  >
                    <option value="single">單選題</option>
                    <option value="boolean">是非題</option>
                    <option value="fill">填空題</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">難度</label>
                  <select
                    value={formDifficulty}
                    onChange={(e) => setFormDifficulty(e.target.value as Difficulty)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E7E2D8] text-sm font-semibold"
                  >
                    <option value="easy">基礎</option>
                    <option value="medium">中等</option>
                    <option value="hard">進階挑戰</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">題目內容</label>
                <textarea
                  rows={3}
                  value={formPrompt}
                  onChange={(e) => setFormPrompt(e.target.value)}
                  placeholder="輸入考題題幹..."
                  className="w-full px-3 py-2 rounded-xl border border-[#E7E2D8] text-sm"
                />
              </div>

              {formType === 'single' && (
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-700">
                    選項內容（請勾選右側圓鈕指定標準答案）
                  </label>
                  {formOptions.map((opt, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="text-xs font-mono-num font-bold text-slate-500 w-5">
                        {['A', 'B', 'C', 'D'][idx]}
                      </span>
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) => {
                          const val = e.target.value;
                          const prevVal = formOptions[idx];
                          setFormOptions((prev) => prev.map((x, i) => (i === idx ? val : x)));
                          if (formAnswer === prevVal) {
                            setFormAnswer(val);
                          }
                        }}
                        placeholder={`選項 ${idx + 1}`}
                        className="flex-1 px-3 py-2 rounded-xl border border-[#E7E2D8] text-sm"
                      />
                      <input
                        type="radio"
                        name="correct-option"
                        checked={Boolean(opt.trim()) && formAnswer === opt.trim()}
                        onChange={() => setFormAnswer(opt.trim())}
                        className="w-4 h-4 accent-emerald-600"
                        title="設為正解"
                      />
                    </div>
                  ))}
                </div>
              )}

              {formType === 'boolean' && (
                <div className="flex gap-3">
                  {(['O', 'X'] as const).map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setFormAnswer(val)}
                      className={`flex-1 py-2.5 rounded-xl border-2 font-bold text-sm cursor-pointer ${
                        formAnswer === val
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                          : 'border-[#E7E2D8] text-slate-600'
                      }`}
                    >
                      {val === 'O' ? 'O（正確）' : 'X（錯誤）'}
                    </button>
                  ))}
                </div>
              )}

              {formType === 'fill' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">標準答案</label>
                    <input
                      type="text"
                      value={formAnswer}
                      onChange={(e) => setFormAnswer(e.target.value)}
                      placeholder="例：78.5"
                      className="w-full px-3 py-2 rounded-xl border border-[#E7E2D8] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      其他可接受寫法（選填，用 | 分隔）
                    </label>
                    <input
                      type="text"
                      value={formAccepted}
                      onChange={(e) => setFormAccepted(e.target.value)}
                      placeholder="例：78.5 | 78.5平方公分"
                      className="w-full px-3 py-2 rounded-xl border border-[#E7E2D8] text-sm"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  作答提示（選填）
                </label>
                <input
                  type="text"
                  value={formHint}
                  onChange={(e) => setFormHint(e.target.value)}
                  placeholder="練習模式中給學生的小提示..."
                  className="w-full px-3 py-2 rounded-xl border border-[#E7E2D8] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">白話詳解</label>
                <textarea
                  rows={2}
                  value={formExplanation}
                  onChange={(e) => setFormExplanation(e.target.value)}
                  placeholder="寫下解題步驟或觀念說明..."
                  className="w-full px-3 py-2 rounded-xl border border-[#E7E2D8] text-sm"
                />
              </div>

              {formError && <p className="text-xs font-bold text-rose-600">{formError}</p>}

              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-600 cursor-pointer"
                >
                  取消
                </button>
                {!editingId && (
                  <button
                    type="button"
                    onClick={() => saveQuestionInternal(true)}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer"
                  >
                    儲存並繼續新增下一題
                  </button>
                )}
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold cursor-pointer"
                >
                  {editingId ? '儲存修改' : '完成儲存'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: ADD / EDIT CUSTOM FLASHCARD ==================== */}
      {fcModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E7E2D8] max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl animate-pop-in">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="w-5 h-5 text-indigo-600" />
                <h3 className="text-lg font-extrabold text-slate-900">
                  {fcEditingId ? '編輯自訂閃卡' : '新增自訂閃卡'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setFcModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveFlashcard} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">科目</label>
                  <select
                    value={fcSubject}
                    onChange={(e) => {
                      const nextSub = e.target.value as SubjectId;
                      setFcSubject(nextSub);
                      const first = allUnits.find((u) => u.subjectId === nextSub)?.id ?? '';
                      setFcUnitId(first);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-[#E7E2D8] text-sm font-semibold"
                  >
                    {subjectsWithOverrides.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.publisher})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">單元</label>
                  <select
                    value={fcUnitId}
                    onChange={(e) => setFcUnitId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E7E2D8] text-sm font-semibold"
                  >
                    {fcUnits.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">分類標籤</label>
                <input
                  type="text"
                  value={fcCategory}
                  onChange={(e) => setFcCategory(e.target.value)}
                  placeholder="例：必考單字、數學公式、成語重點"
                  className="w-full px-3 py-2 rounded-xl border border-[#E7E2D8] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  正面（題目／單字／公式名稱）
                </label>
                <textarea
                  rows={2}
                  value={fcFront}
                  onChange={(e) => setFcFront(e.target.value)}
                  placeholder="顯示在閃卡正面的文字..."
                  className="w-full px-3 py-2 rounded-xl border border-[#E7E2D8] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  背面（重點解析／答案）
                </label>
                <textarea
                  rows={3}
                  value={fcBack}
                  onChange={(e) => setFcBack(e.target.value)}
                  placeholder="翻面後顯示的解答與重點..."
                  className="w-full px-3 py-2 rounded-xl border border-[#E7E2D8] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  補充例句或考點（選填）
                </label>
                <input
                  type="text"
                  value={fcExample}
                  onChange={(e) => setFcExample(e.target.value)}
                  placeholder="例句或提醒事項..."
                  className="w-full px-3 py-2 rounded-xl border border-[#E7E2D8] text-sm"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700">
                    英文朗讀文字（選填，提供發音按鈕）
                  </label>
                  {fcSpeakText.trim() && isSpeechSupported() && (
                    <button
                      type="button"
                      onClick={() => speakEnglish(fcSpeakText.trim())}
                      className="inline-flex items-center gap-1 text-xs font-bold text-violet-700 hover:underline cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      試聽發音
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={fcSpeakText}
                  onChange={(e) => setFcSpeakText(e.target.value)}
                  placeholder="例：play basketball"
                  className="w-full px-3 py-2 rounded-xl border border-[#E7E2D8] text-sm"
                />
              </div>

              {fcError && <p className="text-xs font-bold text-rose-600">{fcError}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFcModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-600 cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold cursor-pointer"
                >
                  {fcEditingId ? '儲存修改' : '確認新增閃卡'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
