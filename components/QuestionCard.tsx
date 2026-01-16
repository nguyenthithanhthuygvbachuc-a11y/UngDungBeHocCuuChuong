import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Question } from '../types';
import Button from './Button';
import Timer from './Timer';
import {
  QUESTION_TIME_LIMIT,
  SOUND_CORRECT_ANSWER,
  SOUND_WRONG_ANSWER,
  FEEDBACK_CORRECT,
  FEEDBACK_WRONG,
  FEEDBACK_TIMEOUT,
} from '../constants';

interface QuestionCardProps {
  question: Question;
  onAnswer: (isCorrect: boolean) => void;
  onNextQuestion: () => void;
  isGameRunning: boolean;
}

const QuestionCard: React.FC<QuestionCardProps> = ({ question, onAnswer, onNextQuestion, isGameRunning }) => {
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isAnswered, setIsAnswered] = useState<boolean>(false);
  const [isCorrectFeedback, setIsCorrectFeedback] = useState<boolean>(false);
  const [timerResetTrigger, setTimerResetTrigger] = useState<number>(0);
  const [showNextButton, setShowNextButton] = useState<boolean>(false);

  const correctAnswerSound = useRef(new Audio(SOUND_CORRECT_ANSWER));
  const wrongAnswerSound = useRef(new Audio(SOUND_WRONG_ANSWER));

  // Reset state when question changes
  useEffect(() => {
    setSelectedOption(null);
    setFeedback(null);
    setIsAnswered(false);
    setIsCorrectFeedback(false);
    setShowNextButton(false);
    setTimerResetTrigger((prev) => prev + 1); // Trigger timer reset
  }, [question]);

  const handleTimeout = useCallback(() => {
    if (!isAnswered) {
      setIsAnswered(true);
      setFeedback(FEEDBACK_TIMEOUT);
      setIsCorrectFeedback(false);
      wrongAnswerSound.current.play();
      onAnswer(false);
      // Automatically advance after a short delay for timeout
      setTimeout(() => {
        onNextQuestion();
      }, 1500); // Give user time to see timeout feedback
    }
  }, [isAnswered, onAnswer, onNextQuestion]);


  const handleOptionClick = useCallback((option: string) => {
    if (isAnswered) return; // Prevent multiple answers

    setSelectedOption(option);
    setIsAnswered(true);

    const isCorrect = option === question.correctAnswer;
    onAnswer(isCorrect); // Notify parent component about the answer

    if (isCorrect) {
      setFeedback(FEEDBACK_CORRECT);
      setIsCorrectFeedback(true);
      correctAnswerSound.current.play();
      setShowNextButton(true); // Show "Next" button only for correct answers
    } else {
      setFeedback(FEEDBACK_WRONG);
      setIsCorrectFeedback(false);
      wrongAnswerSound.current.play();
      // For incorrect answers, automatically advance after a short delay
      setTimeout(() => {
        onNextQuestion();
      }, 1500); // Give user time to see feedback
    }
  }, [isAnswered, question.correctAnswer, onAnswer, onNextQuestion]);

  return (
    <div className="bg-white p-6 md:p-8 rounded-2xl shadow-xl border-4 border-blue-400 flex flex-col items-center max-w-lg mx-auto w-full transition-all duration-300">
      <div className="w-full">
        <Timer
          initialTime={QUESTION_TIME_LIMIT}
          onTimeout={handleTimeout}
          resetTrigger={timerResetTrigger}
          isRunning={isGameRunning && !isAnswered}
        />
      </div>

      <h2 className="text-3xl md:text-4xl font-extrabold text-blue-800 mb-6 text-center">
        {question.questionText}
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
        {question.options.map((option, index) => {
          const isSelected = selectedOption === option;
          const isCorrectOption = option === question.correctAnswer;
          const isWrongSelection = isSelected && !isCorrectOption;

          let optionClasses = `
            p-4 rounded-xl text-lg md:text-xl font-semibold text-center
            transition-all duration-300 transform hover:scale-105
            border-2 border-gray-300
          `;

          if (isAnswered) {
            if (isCorrectOption) {
              optionClasses += ' bg-green-200 border-green-500 text-green-800';
            } else if (isWrongSelection) {
              optionClasses += ' bg-red-200 border-red-500 text-red-800 shake';
            } else {
              optionClasses += ' bg-gray-100 text-gray-600 opacity-70 cursor-not-allowed';
            }
          } else {
            optionClasses += ' bg-blue-100 hover:bg-blue-200 text-blue-800 cursor-pointer';
          }

          return (
            <button
              key={index}
              onClick={() => handleOptionClick(option)}
              disabled={isAnswered || !isGameRunning}
              className={optionClasses}
            >
              {option}
            </button>
          );
        })}
      </div>

      {feedback && (
        <p
          className={`mt-6 text-2xl font-bold ${
            isCorrectFeedback ? 'text-green-600' : 'text-red-600'
          }`}
        >
          {feedback}
        </p>
      )}

      {showNextButton && (
        <div className="mt-8">
          <Button onClick={onNextQuestion} variant="success" size="lg">
            Tiếp theo 👉
          </Button>
        </div>
      )}
    </div>
  );
};

export default QuestionCard;
