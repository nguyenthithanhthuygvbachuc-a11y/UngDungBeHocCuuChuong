import React from 'react';
import Button from './Button';
import { GamePage, LevelInfo, HighScore } from '../types';
import { LEVELS } from '../constants';

interface LevelSelectionProps {
  unlockedLevels: number[];
  highScores: HighScore[]; // Added highScores prop
  onSelectLevel: (levelId: number) => void;
  onPageChange: (page: GamePage) => void;
}

const LevelSelection: React.FC<LevelSelectionProps> = ({ unlockedLevels, highScores, onSelectLevel, onPageChange }) => {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-br from-yellow-100 to-red-100 p-4 scroll-container">
      <div className="bg-white p-6 md:p-8 rounded-2xl shadow-xl border-4 border-yellow-500 max-w-3xl w-full text-center">
        <h1 className="text-4xl md:text-5xl font-extrabold text-red-700 mb-8">
          Chọn Cấp độ
        </h1>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-8 max-h-[60vh] overflow-y-auto scroll-container">
          {LEVELS.map((level) => {
            const isUnlocked = unlockedLevels.includes(level.id);
            const isCompleted = highScores.some(hs => hs.level === level.id); // Check if a high score exists for this level
            return (
              <div
                key={level.id}
                className={`p-5 rounded-xl shadow-lg transition-all duration-300 transform
                  ${isUnlocked
                    ? 'bg-gradient-to-br from-blue-100 to-purple-100 hover:scale-105 border-blue-400'
                    : 'bg-gray-100 cursor-not-allowed opacity-70 border-gray-300'
                  } border-2
                `}
              >
                <h3 className="text-2xl font-bold mb-2 flex items-center justify-center">
                  {level.name} (Bảng {level.minMultiplier})
                  {isCompleted && ( // Display completion badge if completed
                    <span className="ml-2 px-2 py-1 bg-green-200 text-green-700 text-sm font-semibold rounded-full flex items-center">
                      ✅ Đã hoàn thành
                    </span>
                  )}
                </h3>
                <p className="text-gray-600 mb-4">{isUnlocked ? level.rewardTitle : 'Cần hoàn thành cấp độ trước'}</p>
                <Button
                  onClick={() => onSelectLevel(level.id)}
                  disabled={!isUnlocked}
                  variant={isUnlocked ? 'primary' : 'secondary'}
                  size="md"
                  className="w-full"
                >
                  {isUnlocked ? 'Chơi ngay! ▶️' : 'Khóa 🔒'}
                </Button>
              </div>
            );
          })}
        </div>
        <Button onClick={() => onPageChange('start')} variant="info" size="lg">
          Trở về Trang chủ 🏡
        </Button>
      </div>
    </div>
  );
};

export default LevelSelection;