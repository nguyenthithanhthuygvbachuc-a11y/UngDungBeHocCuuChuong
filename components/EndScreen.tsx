import React from 'react';
import Button from './Button';
import { GamePage, GameResult, HighScore, LevelInfo } from '../types';
import { LEVELS } from '../constants';

interface EndScreenProps {
  result: GameResult;
  highScores: HighScore[];
  onRestart: () => void;
  onGoToLevels: () => void;
}

const EndScreen: React.FC<EndScreenProps> = ({ result, highScores, onRestart, onGoToLevels }) => {
  const currentLevelInfo: LevelInfo | undefined = result.levelCompletedTitle
    ? LEVELS.find((level) => level.rewardTitle === result.levelCompletedTitle)
    : undefined;

  const currentLevelHighScore = highScores.find(hs => hs.level === currentLevelInfo?.id);
  const isNewHighScore = currentLevelHighScore && result.score > currentLevelHighScore.score;

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-br from-purple-200 to-pink-200 p-4">
      <div className="bg-white p-8 md:p-10 rounded-2xl shadow-xl border-4 border-pink-400 max-w-2xl w-full text-center">
        <h1 className="text-4xl md:text-5xl font-extrabold text-purple-700 mb-6">
          Kết thúc trò chơi! 🎉
        </h1>
        <img
          src="/images/chibi-student-end.png" // Placeholder for a celebratory chibi student image
          alt="Congratulations"
          className="mx-auto mb-6 rounded-xl shadow-md border-2 border-purple-300"
        />
        <p className="text-2xl md:text-3xl font-semibold text-gray-800 mb-4">
          Bạn đạt được <span className="text-pink-600 font-extrabold">{result.score}</span> điểm trên tổng số{' '}
          <span className="text-pink-600 font-extrabold">{result.totalQuestions * 10}</span> điểm!
        </p>
        <p className="text-xl md:text-2xl text-gray-700 mb-6">
          Bạn đã trả lời đúng <span className="font-bold text-green-600">{result.correctAnswers}</span> /{' '}
          <span className="font-bold text-blue-600">{result.totalQuestions}</span> câu hỏi.
        </p>

        {result.levelCompletedTitle && (
          <p className="text-2xl md:text-3xl font-bold text-indigo-700 mb-6">
            Chúc mừng bạn đã hoàn thành cấp độ {currentLevelInfo?.minMultiplier} và được vinh danh là{' '}
            <span className="text-yellow-500 italic">{result.levelCompletedTitle}</span>!
          </p>
        )}

        {isNewHighScore && (
          <p className="text-2xl md:text-3xl font-bold text-green-600 mb-6 animate-bounce">
            Kỷ lục mới! Tuyệt vời! 🏆
          </p>
        )}

        <div className="mt-8 flex flex-col md:flex-row justify-center space-y-4 md:space-y-0 md:space-x-4">
          <Button onClick={onRestart} variant="primary" size="lg">
            Chơi lại cấp độ này 🔁
          </Button>
          <Button onClick={onGoToLevels} variant="info" size="lg">
            Chọn cấp độ khác 🗺️
          </Button>
        </div>
      </div>
    </div>
  );
};

export default EndScreen;