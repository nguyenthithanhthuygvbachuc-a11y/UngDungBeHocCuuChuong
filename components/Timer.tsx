import React, { useState, useEffect, useRef } from 'react';

interface TimerProps {
  initialTime: number; // in seconds
  onTimeout: () => void;
  resetTrigger: number; // A prop that changes to trigger a timer reset
  isRunning: boolean;
}

const Timer: React.FC<TimerProps> = ({ initialTime, onTimeout, resetTrigger, isRunning }) => {
  const [timeLeft, setTimeLeft] = useState<number>(initialTime);
  const timerId = useRef<number | null>(null);

  useEffect(() => {
    setTimeLeft(initialTime); // Reset time when resetTrigger changes
  }, [resetTrigger, initialTime]);

  useEffect(() => {
    if (isRunning && timeLeft > 0) {
      timerId.current = window.setInterval(() => {
        setTimeLeft((prevTime) => prevTime - 1);
      }, 1000);
    } else if (timeLeft === 0 && isRunning) {
      onTimeout();
      if (timerId.current) {
        window.clearInterval(timerId.current);
      }
    } else {
      if (timerId.current) {
        window.clearInterval(timerId.current);
      }
    }

    return () => {
      if (timerId.current) {
        window.clearInterval(timerId.current);
      }
    };
  }, [timeLeft, onTimeout, isRunning]); // Ensure initialTime is not in deps to avoid re-triggering on every render

  const progressBarWidth = (timeLeft / initialTime) * 100;
  const timerColor = timeLeft <= 5 ? 'bg-red-500' : 'bg-blue-500';

  return (
    <div className="w-full h-8 bg-gray-300 rounded-full overflow-hidden mb-4 relative">
      <div
        className={`h-full rounded-full transition-all duration-1000 ease-linear ${timerColor}`}
        style={{ width: `${progressBarWidth}%` }}
      ></div>
      <div className="absolute inset-0 flex items-center justify-center text-white font-bold text-lg md:text-xl">
        {timeLeft}s
      </div>
    </div>
  );
};

export default Timer;
