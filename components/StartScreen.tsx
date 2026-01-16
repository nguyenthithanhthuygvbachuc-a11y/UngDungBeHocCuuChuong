import React from 'react';
import Button from './Button';
import { GamePage } from '../types';

interface StartScreenProps {
  onPageChange: (page: GamePage) => void;
}

const StartScreen: React.FC<StartScreenProps> = ({ onPageChange }) => {
  // Base64 encoded SVG for a happy chibi face, used as an image source below.
  const chibiStartImage = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTAwIiBoZWlnaHQ9IjEwMCIgdmlld0JveD0iMCAwIDEwMCAxMDAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CiAgPGNpcmNsZSBjeD0iNTAiIGN5PSI1MCIgcj0iNDUiIGZpbGw9IiNGRkRBNDQiIHN0cm9rZT0iI0QzQTUwMCIgc3Ryb2tlLXdpZHRoPSIyIi8+CiAgPGNpcmNsZSBjeD0iMzUiIGN5PSI0MCIgcj0iOCIgZmlsbD0iIzMzMyIvPgogIDxjaXJjbGUgY3g9IjY1IiBjeT0iNDAiIHI9IjgiIGZpbGw9IiMzMzMiLz4KICA8cGF0aCBkPSJNNTAgNjUgQzY1IDY1IDY1IDc1IDUwIDc1IDM1IDc1IDM1IDY1IDUwIDY1WiIgZmlsbD0iIzMzMyIvPgo8L3N2Zz4=';

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-br from-purple-100 to-indigo-100 p-4">
      <div className="bg-white p-8 md:p-10 rounded-2xl shadow-xl border-4 border-purple-400 max-w-2xl w-full text-center">
        <h1 className="text-4xl md:text-6xl font-extrabold text-indigo-700 mb-6 drop-shadow-lg">
          Bé học Cửu chương!
        </h1>
        <img
          src={chibiStartImage}
          alt="Happy chibi face"
          className="mx-auto w-32 h-32 md:w-48 md:h-48 mb-8 animate-bounce"
        />
        <p className="text-xl md:text-2xl text-gray-700 mb-8 max-w-md mx-auto">
          Cùng Roboki khám phá thế giới phép nhân và phép chia đầy thú vị nhé!
        </p>
        <div className="flex flex-col space-y-4 max-w-xs mx-auto">
          <Button onClick={() => onPageChange('levels')} variant="primary" size="lg">
            Bắt đầu chơi ▶️
          </Button>
          <Button onClick={() => onPageChange('instructions')} variant="secondary" size="lg">
            Hướng dẫn chơi ❓
          </Button>
        </div>
      </div>
    </div>
  );
};

export default StartScreen;