export interface Question {
  id: string;
  questionText: string;
  options: string[];
  correctAnswer: string;
}

export interface LevelInfo {
  id: number;
  name: string;
  minMultiplier: number;
  maxMultiplier: number; // For division, it's the divisor
  rewardTitle: string;
}

export interface GameResult {
  totalQuestions: number;
  correctAnswers: number;
  score: number;
  levelCompletedTitle?: string;
}

export type GamePage = 'start' | 'instructions' | 'levels' | 'game' | 'end';

export interface HighScore {
  level: number;
  score: number;
}
