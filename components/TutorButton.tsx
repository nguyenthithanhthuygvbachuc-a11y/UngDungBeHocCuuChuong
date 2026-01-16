import React, { useState, useCallback, useEffect } from 'react';
import { TUTOR_LINK } from '../constants';
import { GamePage } from '../types';

interface TutorButtonProps {
  onBackToGame: () => void;
  currentPage: GamePage;
}

const TutorButton: React.FC<TutorButtonProps> = ({ onBackToGame, currentPage }) => {
  const [isTutorOpen, setIsTutorOpen] = useState<boolean>(false);

  const handleOpenTutor = useCallback(() => {
    window.open(TUTOR_LINK, '_blank', 'noopener,noreferrer');
    setIsTutorOpen(true);
  }, []);

  // Reset isTutorOpen when page changes, assuming it's closed then
  useEffect(() => {
    setIsTutorOpen(false);
  }, [currentPage]);


  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end">
      {isTutorOpen && (
        <button
          onClick={onBackToGame}
          className="bg-green-500 hover:bg-green-600 text-white font-bold py-2 px-4 rounded-full mb-2 shadow-lg transition-all duration-300 transform hover:scale-105"
        >
          Trở về câu hỏi
        </button>
      )}
      <button
        onClick={handleOpenTutor}
        className="bg-yellow-500 hover:bg-yellow-600 text-white font-bold py-3 px-6 rounded-full shadow-xl transition-all duration-300 transform hover:scale-105 text-lg"
      >
        Gia sư tiểu học 🧑‍🏫
      </button>
    </div>
  );
};

export default TutorButton;
