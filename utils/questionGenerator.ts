import { Question } from '../types';

/**
 * Generates a random integer within a specified range.
 * @param min The minimum value (inclusive).
 * @param max The maximum value (inclusive).
 * @returns A random integer.
 */
const getRandomInt = (min: number, max: number): number => {
  min = Math.ceil(min);
  max = Math.floor(max);
  return Math.floor(Math.random() * (max - min + 1)) + min;
};

/**
 * Shuffles an array in place.
 * @param array The array to shuffle.
 */
const shuffleArray = <T>(array: T[]): T[] => {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
};

/**
 * Generates unique incorrect options for a multiple-choice question.
 * @param correctAnswer The correct numerical answer.
 * @returns An array of three unique incorrect numerical options.
 */
const generateIncorrectOptions = (correctAnswer: number): number[] => {
  const incorrectOptions: Set<number> = new Set();
  const range = Math.max(5, Math.ceil(correctAnswer * 0.2)); // Dynamic range based on answer
  const minVal = Math.max(0, correctAnswer - range);
  const maxVal = correctAnswer + range;

  while (incorrectOptions.size < 3) {
    let option = getRandomInt(minVal, maxVal);
    // Ensure option is not the correct answer and is unique
    if (option !== correctAnswer && !incorrectOptions.has(option)) {
      incorrectOptions.add(option);
    }
    // If the answer is small, provide options like +/- 1, 2, 5
    if (correctAnswer < 10) {
      if (!incorrectOptions.has(correctAnswer + 1) && correctAnswer + 1 !== correctAnswer) incorrectOptions.add(correctAnswer + 1);
      if (!incorrectOptions.has(correctAnswer - 1) && correctAnswer - 1 !== correctAnswer && correctAnswer - 1 >= 0) incorrectOptions.add(correctAnswer - 1);
      if (!incorrectOptions.has(correctAnswer + 2) && correctAnswer + 2 !== correctAnswer) incorrectOptions.add(correctAnswer + 2);
    }
  }
  return shuffleArray(Array.from(incorrectOptions)).slice(0, 3);
};

/**
 * Generates a multiplication question.
 * @param table The multiplication table (e.g., 2 for 2xN).
 * @returns A Question object.
 */
export const generateMultiplicationQuestion = (table: number): Question => {
  const multiplier = getRandomInt(1, 10);
  const questionText = `${table} x ${multiplier} = ?`;
  const correctAnswer = table * multiplier;

  const incorrectOptions = generateIncorrectOptions(correctAnswer);
  const options = shuffleArray([
    correctAnswer,
    ...incorrectOptions,
  ]).map(String);

  return {
    id: `mul-${table}-${multiplier}`,
    questionText,
    options,
    correctAnswer: String(correctAnswer),
  };
};

/**
 * Generates a division question.
 * @param table The division table (e.g., 2 for N:2).
 * @returns A Question object.
 */
export const generateDivisionQuestion = (table: number): Question => {
  const factor = getRandomInt(1, 10);
  const dividend = table * factor;
  const questionText = `${dividend} : ${table} = ?`;
  const correctAnswer = factor;

  const incorrectOptions = generateIncorrectOptions(correctAnswer);
  const options = shuffleArray([
    correctAnswer,
    ...incorrectOptions,
  ]).map(String);

  return {
    id: `div-${table}-${dividend}`,
    questionText,
    options,
    correctAnswer: String(correctAnswer),
  };
};

/**
 * Generates an array of unique questions for a specific table.
 * @param table The multiplication/division table number.
 * @param count The number of questions to generate.
 * @returns An array of Question objects.
 */
export const generateUniqueQuestionsForLevel = (table: number, count: number): Question[] => {
  const questions: Question[] = [];
  const generatedIds: Set<string> = new Set();

  while (questions.length < count) {
    let newQuestion: Question;
    // Alternate between multiplication and division
    if (questions.length % 2 === 0) {
      newQuestion = generateMultiplicationQuestion(table);
    } else {
      newQuestion = generateDivisionQuestion(table);
    }

    if (!generatedIds.has(newQuestion.id)) {
      questions.push(newQuestion);
      generatedIds.add(newQuestion.id);
    }
  }
  return questions;
};
