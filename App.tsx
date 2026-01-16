import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { GamePage, Question, GameResult, HighScore, LevelInfo } from './types';
import { generateUniqueQuestionsForLevel } from './utils/questionGenerator';
import { loadHighScores, saveHighScores, loadUnlockedLevels, saveUnlockedLevels } from './utils/localStorageManager';
import { LEVELS, TOTAL_QUESTIONS_PER_LEVEL, SCORE_PER_QUESTION } from './constants';

import StartScreen from './components/StartScreen';
import InstructionsScreen from './components/InstructionsScreen';
import LevelSelection from './components/LevelSelection';
import QuestionCard from './components/QuestionCard';
import ProgressBar from './components/ProgressBar';
import EndScreen from './components/EndScreen';
import TutorButton from './components/TutorButton';
import MusicPlayer from './components/MusicPlayer';
import Button from './components/Button'; // Assuming you have a reusable Button component

const App: React.FC = () => {
  const [currentPage, setCurrentPage] = useState<GamePage>('start');
  const [currentLevelId, setCurrentLevelId] = useState<number | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState<number>(0);
  const [score, setScore] = useState<number>(0);
  const [correctAnswersCount, setCorrectAnswersCount] = useState<number>(0);
  const [gameResult, setGameResult] = useState<GameResult | null>(null);
  const [highScores, setHighScores] = useState<HighScore[]>([]);
  const [unlockedLevels, setUnlockedLevels] = useState<number[]>([]);
  const [isGameRunning, setIsGameRunning] = useState<boolean>(false);

  // Load initial data from localStorage on component mount
  useEffect(() => {
    setHighScores(loadHighScores());
    setUnlockedLevels(loadUnlockedLevels());
  }, []);

  // Update localStorage whenever highScores or unlockedLevels change
  useEffect(() => {
    saveHighScores(highScores);
  }, [highScores]);

  useEffect(() => {
    saveUnlockedLevels(unlockedLevels);
  }, [unlockedLevels]);

  const currentLevelInfo = useMemo(() => {
    return LEVELS.find((level) => level.id === currentLevelId);
  }, [currentLevelId]);

  const handlePageChange = useCallback((page: GamePage) => {
    setCurrentPage(page);
    if (page === 'game') {
      setIsGameRunning(true);
    } else {
      setIsGameRunning(false);
    }
  }, []);

  const handleSelectLevel = useCallback((levelId: number) => {
    setCurrentLevelId(levelId);
    setQuestions(generateUniqueQuestionsForLevel(levelId, TOTAL_QUESTIONS_PER_LEVEL));
    setCurrentQuestionIndex(0);
    setScore(0);
    setCorrectAnswersCount(0);
    setGameResult(null);
    handlePageChange('game');
  }, [handlePageChange]);

  const handleAnswer = useCallback((isCorrect: boolean) => {
    if (isCorrect) {
      setScore((prevScore) => prevScore + SCORE_PER_QUESTION);
      setCorrectAnswersCount((prevCount) => prevCount + 1);
    }
  }, []);

  const handleNextQuestion = useCallback(() => {
    const nextIndex = currentQuestionIndex + 1;
    if (nextIndex < questions.length) {
      setCurrentQuestionIndex(nextIndex);
    } else {
      // Game over for this level
      setIsGameRunning(false);
      const result: GameResult = {
        totalQuestions: questions.length,
        correctAnswers: correctAnswersCount,
        score: score,
      };

      if (currentLevelInfo) {
        result.levelCompletedTitle = currentLevelInfo.rewardTitle;

        // Check and update high score
        const existingHighScoreIndex = highScores.findIndex(hs => hs.level === currentLevelInfo.id);
        if (existingHighScoreIndex !== -1) {
          if (score > highScores[existingHighScoreIndex].score) {
            const newHighScores = [...highScores];
            newHighScores[existingHighScoreIndex] = { level: currentLevelInfo.id, score: score };
            setHighScores(newHighScores);
          }
        } else {
          setHighScores((prev) => [...prev, { level: currentLevelInfo.id, score: score }]);
        }

        // Unlock next level if not already unlocked
        const nextLevelId = currentLevelInfo.id + 1;
        if (nextLevelId <= 9 && !unlockedLevels.includes(nextLevelId)) {
          setUnlockedLevels((prev) => [...prev, nextLevelId].sort((a, b) => a - b));
        }
      }

      setGameResult(result);
      handlePageChange('end');
    }
  }, [currentQuestionIndex, questions.length, correctAnswersCount, score, currentLevelInfo, highScores, unlockedLevels, handlePageChange]);

  const handleRestartLevel = useCallback(() => {
    if (currentLevelId !== null) {
      handleSelectLevel(currentLevelId);
    } else {
      handlePageChange('levels');
    }
  }, [currentLevelId, handleSelectLevel, handlePageChange]);

  const renderPage = () => {
    switch (currentPage) {
      case 'start':
        return <StartScreen onPageChange={handlePageChange} />;
      case 'instructions':
        return <InstructionsScreen onPageChange={handlePageChange} />;
      case 'levels':
        return <LevelSelection
          unlockedLevels={unlockedLevels}
          highScores={highScores} // Pass highScores here
          onSelectLevel={handleSelectLevel}
          onPageChange={handlePageChange}
        />;
      case 'game':
        if (!currentLevelInfo || questions.length === 0) {
          return (
            <div className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-br from-blue-200 to-purple-200 p-4 text-center">
              <p className="text-xl text-gray-700 mb-4">Đang tải cấp độ...</p>
              <Button onClick={() => handlePageChange('levels')}>Quay lại chọn cấp độ</Button>
            </div>
          );
        }
        return (
          <div className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-br from-blue-200 to-purple-200 p-4">
            <h1 className="text-4xl md:text-5xl font-extrabold text-blue-700 mb-6 text-center">
              {currentLevelInfo.name}
            </h1>
            <ProgressBar current={currentQuestionIndex + 1} total={questions.length} />
            <QuestionCard
              question={questions[currentQuestionIndex]}
              onAnswer={handleAnswer}
              onNextQuestion={handleNextQuestion}
              isGameRunning={isGameRunning}
            />
          </div>
        );
      case 'end':
        if (!gameResult) {
          return (
            <div className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-br from-purple-200 to-pink-200 p-4 text-center">
              <p className="text-xl text-gray-700 mb-4">Không có kết quả trò chơi...</p>
              <Button onClick={() => handlePageChange('levels')}>Quay lại chọn cấp độ</Button>
            </div>
          );
        }
        return (
          <EndScreen
            result={gameResult}
            highScores={highScores}
            onRestart={handleRestartLevel}
            onGoToLevels={() => handlePageChange('levels')}
          />
        );
      default:
        return <StartScreen onPageChange={handlePageChange} />;
    }
  };

  return (
    <>
      {renderPage()}
      <MusicPlayer />
      <TutorButton onBackToGame={() => { /* No specific action for now, but can be used to resume game state */ }} currentPage={currentPage} />
    </>
  );
};

export default App;