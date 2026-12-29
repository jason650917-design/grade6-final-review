import { Gallery, OutfitShop } from './pages/Characters';
import React, { useEffect, useState } from 'react';
import { Download, Sparkles, X } from 'lucide-react';
import {StudyDesk} from './components/StudyTools';
import { StudyProvider, useStudy } from './context/StudyContext';
import { Admission } from './pages/Admission';
import { Layout, NavTab } from './components/Layout';
import { BadgeToastContainer } from './components/BadgeToast';
import { DashboardPage } from './pages/DashboardPage';
import { PapersPage } from './pages/PapersPage';
import { QuizPage } from './pages/QuizPage';
import { MistakePage } from './pages/MistakePage';
import { FlashcardPage } from './pages/FlashcardPage';
import { AchievementsPage } from './pages/AchievementsPage';
import { ManagePage } from './pages/ManagePage';
import { FlashcardLaunchConfig, QuizLaunchConfig } from './types/study';
import { SharePackData, decodeSharePack } from './utils/githubSync';

const SharePackBanner: React.FC = () => {
  const { importSharePack, pushInfoToast } = useStudy();
  const [incomingPack, setIncomingPack] = useState<SharePackData | null>(null);

  useEffect(() => {
    const decoded = decodeSharePack(window.location.hash);
    if (decoded) {
      setIncomingPack(decoded);
    }
  }, []);

  if (!incomingPack) return null;

  const clearHash = () => {
    try {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    } catch {
      window.location.hash = '';
    }
    setIncomingPack(null);
  };

  const handleImport = () => {
    importSharePack(incomingPack.q, incomingPack.f);
    pushInfoToast(
      '題目包匯入成功！',
      `已加入 ${incomingPack.q.length} 題題目與 ${incomingPack.f.length} 張閃卡。`,
    );
    clearHash();
  };

  return (
    <div className="no-print mb-5 p-4 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-lg flex flex-wrap items-center justify-between gap-3 animate-pop-in">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
          <Sparkles className="w-5 h-5" />
        </div>
        <div>
          <p className="font-extrabold text-sm">
            收到老師分享的複習題目包！（{incomingPack.q.length} 題題目、{incomingPack.f.length} 張閃卡）
          </p>
          <p className="text-xs text-blue-100">點擊右側按鈕即可立刻加入你的練習題庫與閃卡</p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleImport}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-900 font-extrabold text-xs cursor-pointer"
        >
          <Download className="w-4 h-4" />
          立即匯入題庫
        </button>
        <button
          type="button"
          onClick={clearHash}
          className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          aria-label="略過"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export const App: React.FC = () => <StudyProvider><ProfileScreen /></StudyProvider>;

function ProfileScreen() {
  const {activeProfileId} = useStudy();
  return <Session key={activeProfileId} />;
}

const Session: React.FC = () => {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [quizLaunchConfig, setQuizLaunchConfig] = useState<QuizLaunchConfig | null>(null);
  const [flashcardLaunchConfig, setFlashcardLaunchConfig] =
    useState<FlashcardLaunchConfig | null>(null);

  useEffect(()=>{
    if (['gallery','gear','achievements','plan'].includes(activeTab)) window.scrollTo(0,0);
  },[activeTab]);

  const handleStartQuiz = (config: QuizLaunchConfig) => {
    setQuizLaunchConfig(config);
    setActiveTab('quiz');
  };

  const handleOpenFlashcards = (config: FlashcardLaunchConfig) => {
    setFlashcardLaunchConfig(config);
    setActiveTab('flashcards');
  };

  return (
    <>
      <Layout activeTab={activeTab} onSelectTab={setActiveTab}>
        <SharePackBanner />
        {activeTab === 'dashboard' && (
          <DashboardPage
            onGallery={()=>setActiveTab('gallery')}
            onStartQuiz={handleStartQuiz}
            onOpenFlashcards={handleOpenFlashcards}
            onOpenMistakes={() => setActiveTab('mistakes')}
            onOpenPapers={() => setActiveTab('papers')}
          />
        )}
        {activeTab === 'plan' && <StudyDesk standalone launch={handleStartQuiz}/>}
        {activeTab === 'prep' && <Admission onStartQuiz={handleStartQuiz} />}
        {activeTab === 'papers' && <PapersPage onStartQuiz={handleStartQuiz} />}
        {activeTab === 'quiz' && (
          <QuizPage
            launchConfig={quizLaunchConfig}
            onClearLaunchConfig={() => setQuizLaunchConfig(null)}
            onBackDashboard={() => setActiveTab('dashboard')}
          />
        )}
        {activeTab === 'mistakes' && (
          <MistakePage onStartMistakeDrill={handleStartQuiz} />
        )}
        {activeTab === 'flashcards' && (
          <FlashcardPage
            launchConfig={flashcardLaunchConfig}
            onClearLaunchConfig={() => setFlashcardLaunchConfig(null)}
          />
        )}
        {activeTab === 'achievements' && <AchievementsPage onShop={()=>setActiveTab('gear')} onView={()=>setActiveTab('gallery')} />}
        {activeTab === 'gallery' && <Gallery onShop={()=>setActiveTab('gear')}/>}
        {activeTab === 'gear' && <OutfitShop onView={()=>setActiveTab('gallery')}/>}
        {activeTab === 'manage' && <ManagePage />}
      </Layout>
      <BadgeToastContainer />
    </>
  );
};

export default App;
