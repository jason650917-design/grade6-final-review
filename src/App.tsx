import React, { useState } from 'react';
import { StudyProvider } from './context/StudyContext';
import { Layout, NavTab } from './components/Layout';
import { BadgeToastContainer } from './components/BadgeToast';
import { DashboardPage } from './pages/DashboardPage';
import { QuizPage } from './pages/QuizPage';
import { MistakePage } from './pages/MistakePage';
import { FlashcardPage } from './pages/FlashcardPage';
import { AchievementsPage } from './pages/AchievementsPage';
import { ManagePage } from './pages/ManagePage';
import { FlashcardLaunchConfig, QuizLaunchConfig } from './types/study';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [quizLaunchConfig, setQuizLaunchConfig] = useState<QuizLaunchConfig | null>(null);
  const [flashcardLaunchConfig, setFlashcardLaunchConfig] =
    useState<FlashcardLaunchConfig | null>(null);

  const handleStartQuiz = (config: QuizLaunchConfig) => {
    setQuizLaunchConfig(config);
    setActiveTab('quiz');
  };

  const handleOpenFlashcards = (config: FlashcardLaunchConfig) => {
    setFlashcardLaunchConfig(config);
    setActiveTab('flashcards');
  };

  return (
    <StudyProvider>
      <Layout activeTab={activeTab} onSelectTab={setActiveTab}>
        {activeTab === 'dashboard' && (
          <DashboardPage
            onStartQuiz={handleStartQuiz}
            onOpenFlashcards={handleOpenFlashcards}
            onOpenMistakes={() => setActiveTab('mistakes')}
          />
        )}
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
        {activeTab === 'achievements' && <AchievementsPage />}
        {activeTab === 'manage' && <ManagePage />}
      </Layout>
      <BadgeToastContainer />
    </StudyProvider>
  );
};

export default App;
