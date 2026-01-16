import { HighScore } from '../types';

const HIGH_SCORES_KEY = 'mathGameHighScores';
const UNLOCKED_LEVELS_KEY = 'mathGameUnlockedLevels';

/**
 * Loads high scores from localStorage.
 * @returns An array of HighScore objects.
 */
export const loadHighScores = (): HighScore[] => {
  try {
    const json = localStorage.getItem(HIGH_SCORES_KEY);
    return json ? JSON.parse(json) : [];
  } catch (error) {
    console.error('Error loading high scores from localStorage:', error);
    return [];
  }
};

/**
 * Saves high scores to localStorage.
 * @param highScores The array of HighScore objects to save.
 */
export const saveHighScores = (highScores: HighScore[]): void => {
  try {
    localStorage.setItem(HIGH_SCORES_KEY, JSON.stringify(highScores));
  } catch (error) {
    console.error('Error saving high scores to localStorage:', error);
  }
};

/**
 * Loads unlocked levels from localStorage.
 * @returns An array of numbers representing unlocked level IDs.
 */
export const loadUnlockedLevels = (): number[] => {
  try {
    const json = localStorage.getItem(UNLOCKED_LEVELS_KEY);
    // Initialize levels as a number array
    let levels: number[] = [];
    if (json) {
      const parsed = JSON.parse(json);
      // Validate that parsed is an array and all its elements are numbers
      if (Array.isArray(parsed) && parsed.every(item => typeof item === 'number')) {
        levels = parsed as number[]; // Safe to cast after validation
      } else {
        console.warn('Invalid data found in localStorage for unlocked levels. Resetting to default.');
      }
    }

    // Ensure level 2 is always unlocked by default
    if (!levels.includes(2)) {
      levels.push(2);
    }
    // Filter out any non-numeric values that might have slipped through (though `every` check should prevent this)
    // and sort the unique levels
    return [...new Set(levels.filter(item => typeof item === 'number'))].sort((a, b) => a - b);
  } catch (error) {
    console.error('Error loading unlocked levels from localStorage:', error);
    return [2]; // Default to level 2 if error
  }
};

/**
 * Saves unlocked levels to localStorage.
 * @param unlockedLevels The array of unlocked level IDs to save.
 */
export const saveUnlockedLevels = (unlockedLevels: number[]): void => {
  try {
    localStorage.setItem(UNLOCKED_LEVELS_KEY, JSON.stringify(unlockedLevels));
  } catch (error) {
    console.error('Error saving unlocked levels to localStorage:', error);
  }
};