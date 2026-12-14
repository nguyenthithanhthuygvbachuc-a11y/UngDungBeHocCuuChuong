import { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Flame,
  HelpCircle,
  Keyboard,
  LayoutGrid,
  Star,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import type { MathQuestion, MedalTier, PracticeConfig } from '../types';
import { calculateMedalTier, formatDuration, generateQuestions } from '../utils/mathEngine';
import { soundManager } from '../utils/sound';
import { speechHelper } from '../utils/speech';

export interface CompletedQuizOutput {
  config: PracticeConfig;
  totalQuestions: number;
  correctAnswers: number;
  accuracy: number;
  starsEarned: number;
  durationSeconds: number;
  medalTier: MedalTier;
  tablesPracticed: string[];
  weakFacts: string[];
  maxStreak: number;
}

interface PracticeArenaProps {
  config: PracticeConfig;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onExit: () => void;
  onComplete: (result: CompletedQuizOutput) => void;
}

export function PracticeArena({
  config,
  soundEnabled,
  onToggleSound,
  onExit,
  onComplete,
}: PracticeArenaProps) {
  const questions: MathQuestion[] = useMemo(() => generateQuestions(config), [config]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [stars, setStars] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [weakFacts, setWeakFacts] = useState<string[]>([]);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [inputMode, setInputMode] = useState<'choices' | 'keypad'>('choices');
  const [typedValue, setTypedValue] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [loadingSpeech, setLoadingSpeech] = useState(false);
  const [speechError, setSpeechError] = useState('');
  const [feedback, setFeedback] = useState<{
    status: 'idle' | 'correct' | 'wrong';
    chosen: number | null;
    starBonus: number;
  }>({ status: 'idle', chosen: null, starBonus: 0 });
  const [starPopKey, setStarPopKey] = useState(0);

  const startTimeRef = useRef<number>(Date.now());
  const lockedRef = useRef<boolean>(false);

  const currentQuestion = questions[currentIndex];
  const progressPct = Math.round(((currentIndex + (feedback.status !== 'idle' ? 1 : 0)) / questions.length) * 100);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setElapsedSec(Math.max(1, Math.floor((Date.now() - startTimeRef.current) / 1000)));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    speechHelper.stop();
    setIsSpeaking(false);
    setLoadingSpeech(false);
    setSpeechError('');
    return () => {
      speechHelper.stop();
    };
  }, [currentIndex]);

  const submitAnswer = (value: number) => {
    if (lockedRef.current || !currentQuestion) return;
    lockedRef.current = true;

    const isCorrect = value === currentQuestion.answer;
    const nextCorrect = isCorrect ? correctCount + 1 : correctCount;
    const nextStreak = isCorrect ? streak + 1 : 0;
    const nextMaxStreak = Math.max(maxStreak, nextStreak);
    const bonusStars = isCorrect ? (nextStreak >= 3 ? 2 : 1) : 0;
    const nextStars = stars + bonusStars;
    const nextWeakFacts = isCorrect
      ? weakFacts
      : Array.from(new Set([...weakFacts, currentQuestion.factLabel]));

    setCorrectCount(nextCorrect);
    setStreak(nextStreak);
    setMaxStreak(nextMaxStreak);
    setStars(nextStars);
    setWeakFacts(nextWeakFacts);
    setFeedback({
      status: isCorrect ? 'correct' : 'wrong',
      chosen: value,
      starBonus: bonusStars,
    });

    if (isCorrect) {
      setStarPopKey((k) => k + 1);
      soundManager.playCorrect(nextStreak);
    } else {
      soundManager.playWrong();
    }

    const delayMs = isCorrect ? 680 : 1250;
    window.setTimeout(() => {
      if (currentIndex + 1 >= questions.length) {
        const finalDuration = Math.max(1, Math.floor((Date.now() - startTimeRef.current) / 1000));
        const accuracy = Math.round((nextCorrect / questions.length) * 100);
        const medalTier = calculateMedalTier(accuracy, finalDuration, config.targetSeconds);

        soundManager.playMedalFanfare(medalTier);
        if (medalTier !== 'none') {
          void confetti({
            particleCount: medalTier === 'diamond' ? 110 : medalTier === 'gold' ? 85 : 55,
            spread: 72,
            origin: { y: 0.6 },
            colors: ['#0284C7', '#F59E0B', '#059669', '#EA580C', '#4F46E5'],
          });
        }

        const tablesPracticed = Array.from(
          new Set(questions.map((q) => `${q.operation}-${q.table}`))
        );

        onComplete({
          config,
          totalQuestions: questions.length,
          correctAnswers: nextCorrect,
          accuracy,
          starsEarned: nextStars,
          durationSeconds: finalDuration,
          medalTier,
          tablesPracticed,
          weakFacts: nextWeakFacts,
          maxStreak: nextMaxStreak,
        });
      } else {
        setCurrentIndex((idx) => idx + 1);
        setFeedback({ status: 'idle', chosen: null, starBonus: 0 });
        setTypedValue('');
        setShowHint(false);
        lockedRef.current = false;
      }
    }, delayMs);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (inputMode !== 'keypad' || lockedRef.current) return;
      if (e.key >= '0' && e.key <= '9') {
        setTypedValue((prev) => (prev.length < 3 ? prev + e.key : prev));
      } else if (e.key === 'Backspace') {
        setTypedValue((prev) => prev.slice(0, -1));
      } else if (e.key === 'Enter' && typedValue.length > 0) {
        submitAnswer(Number(typedValue));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!currentQuestion) return null;

  const isOverTarget = elapsedSec > config.targetSeconds;

  return (
    <section className="max-w-4xl mx-auto py-4">
      {/* Top Arena Control Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <button
          type="button"
          onClick={() => {
            soundManager.playClick();
            onExit();
          }}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" />
          Quay lại
        </button>

        <div className="flex items-center gap-5 text-sm">
          <div className="flex items-center gap-1.5 font-semibold text-amber-600">
            <Star className="w-5 h-5 fill-amber-400 text-amber-500" />
            <span className="font-mono-num text-base">{stars}</span>
            <span className="text-xs font-medium text-slate-500">sao</span>
          </div>

          <span className="text-slate-300" aria-hidden="true">
            |
          </span>

          <div className="flex items-center gap-1.5 font-semibold text-orange-600">
            <Flame className="w-4 h-4 fill-orange-400 text-orange-500" />
            <span className="font-mono-num">{streak}</span>
            <span className="text-xs font-medium text-slate-500">liên tiếp</span>
          </div>

          <span className="text-slate-300" aria-hidden="true">
            |
          </span>

          <div
            className={`flex items-center gap-1.5 font-semibold ${
              isOverTarget ? 'text-rose-600' : 'text-sky-700'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span className="font-mono-num">{formatDuration(elapsedSec)}</span>
            <span className="text-xs font-normal text-slate-500">
              / {formatDuration(config.targetSeconds)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => {
                soundManager.playClick();
                setInputMode('choices');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                inputMode === 'choices'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Chọn đáp án
            </button>
            <button
              type="button"
              onClick={() => {
                soundManager.playClick();
                setInputMode('keypad');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                inputMode === 'keypad'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Keyboard className="w-3.5 h-3.5" />
              Nhập số
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            className="p-2.5 bg-white border border-slate-200 rounded-xl text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-sky-600" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
          </button>
        </div>
      </div>

      {/* Progress Track */}
      <div className="mb-6">
        <div className="flex items-center justify-between text-xs font-medium text-slate-600 mb-2">
          <span>
            {config.title} · Câu{' '}
            <strong className="font-mono-num text-slate-900">
              {currentIndex + 1}/{questions.length}
            </strong>
          </span>
          <span className="font-mono-num">{progressPct}%</span>
        </div>
        <div className="w-full h-3 bg-slate-200/80 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-sky-500 via-emerald-500 to-amber-400 rounded-full transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Main Question Stage */}
      <div
        className={`relative bg-white border border-slate-200 rounded-3xl p-6 sm:p-10 shadow-sm ${
          feedback.status === 'wrong' ? 'animate-gentle-shake border-rose-300' : ''
        } ${feedback.status === 'correct' ? 'border-emerald-300' : ''}`}
      >
        {/* Floating Star Pop Animation */}
        {feedback.status === 'correct' && (
          <div
            key={starPopKey}
            className="animate-star-pop pointer-events-none absolute top-6 right-8 flex items-center gap-1.5 text-amber-500 font-display font-extrabold text-2xl"
          >
            <Star className="w-7 h-7 fill-amber-400 text-amber-500" />
            <span>+{feedback.starBonus} sao!</span>
          </div>
        )}

        <div className="flex items-center justify-between text-xs text-slate-500 mb-4">
          <span>
            {currentQuestion.operation === 'mul'
              ? `Bảng nhân ${currentQuestion.table}`
              : `Bảng chia ${currentQuestion.table}`}
            {' · '}
            Mục tiêu Kim Cương: đúng 100% trong ≤ {formatDuration(config.targetSeconds)}
          </span>

          <div className="flex items-center gap-3">
            {speechHelper.isAvailable() && (
              <button
                type="button"
                onClick={() => {
                  if (isSpeaking || loadingSpeech) {
                    speechHelper.stop();
                    setIsSpeaking(false);
                    setLoadingSpeech(false);
                  } else {
                    setSpeechError('');
                    void speechHelper.speak(speechHelper.formatQuestionSpeech(currentQuestion), {
                      onLoadingChange: (loading) => setLoadingSpeech(loading),
                      onStart: () => setIsSpeaking(true),
                      onEnd: () => {
                        setIsSpeaking(false);
                        setLoadingSpeech(false);
                      },
                      onError: (msg) => setSpeechError(msg),
                    });
                  }
                }}
                className={`inline-flex items-center gap-1 font-semibold hover:underline cursor-pointer whitespace-nowrap ${
                  isSpeaking || loadingSpeech ? 'text-emerald-700' : 'text-sky-700'
                }`}
              >
                <Volume2 className="w-4 h-4" />
                {loadingSpeech ? 'Đang tải giọng...' : isSpeaking ? 'Đang đọc...' : 'Nghe đọc'}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                soundManager.playClick();
                setShowHint((v) => !v);
              }}
              className="inline-flex items-center gap-1 text-sky-700 font-semibold hover:underline cursor-pointer whitespace-nowrap"
            >
              <HelpCircle className="w-4 h-4" />
              {showHint ? 'Ẩn gợi ý' : 'Xem gợi ý'}
            </button>
          </div>
        </div>

        {/* Equation Display */}
        <div className="text-center py-6 sm:py-8">
          <div className="font-mono-num text-5xl sm:text-7xl font-bold tracking-tight text-slate-900 select-none">
            {currentQuestion.prompt}
          </div>

          {speechError && (
            <p className="mt-3 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2 inline-block">
              {speechError}
            </p>
          )}

          {showHint && (
            <div className="mt-5 max-w-lg mx-auto bg-sky-50 border border-sky-200 rounded-2xl p-4 space-y-3 text-left">
              <p className="text-sm font-medium text-sky-900 text-center">
                {currentQuestion.hint}
              </p>

              {/* Visual Dot-Grouping Diagram */}
              <div className="bg-white border border-sky-100 rounded-xl p-3 space-y-2">
                <div className="text-[11px] font-semibold text-slate-600 text-center">
                  {currentQuestion.operation === 'mul'
                    ? currentQuestion.prompt.includes('? =')
                      ? `Mô hình chấm tròn: xếp ${currentQuestion.table * currentQuestion.factor} chấm thành từng hàng ${currentQuestion.table} chấm — con đếm xem có mấy hàng nhé!`
                      : `Mô hình chấm tròn: ${currentQuestion.factor} nhóm, mỗi nhóm ${currentQuestion.table} chấm tròn`
                    : currentQuestion.prompt.startsWith('?')
                    ? `Mô hình chấm tròn: ${currentQuestion.factor} nhóm, mỗi nhóm ${currentQuestion.table} chấm — con tính tổng số chấm nhé!`
                    : `Mô hình chấm tròn: chia ${currentQuestion.table * currentQuestion.factor} chấm thành các hàng ${currentQuestion.table} chấm — con đếm xem được mấy hàng nhé!`}
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  {Array.from({ length: currentQuestion.factor }, (_, groupIdx) => {
                    const dotColors = [
                      'bg-sky-500',
                      'bg-emerald-500',
                      'bg-amber-500',
                      'bg-indigo-500',
                    ];
                    const dotColor = dotColors[groupIdx % dotColors.length];
                    return (
                      <div
                        key={groupIdx}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-50 border border-slate-200"
                      >
                        {Array.from({ length: currentQuestion.table }, (_, dotIdx) => (
                          <span
                            key={dotIdx}
                            className={`w-2.5 h-2.5 rounded-full ${dotColor}`}
                          />
                        ))}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Feedback Banner */}
        <div className="min-h-10 flex items-center justify-center mb-6">
          {feedback.status === 'correct' && (
            <div className="inline-flex items-center gap-2 text-emerald-700 font-semibold text-base">
              <CheckCircle2 className="w-5 h-5" />
              <span>
                {streak >= 3
                  ? `Tuyệt vời! Chuỗi ${streak} câu đúng liên tiếp (+2 sao thưởng)!`
                  : `Chính xác! ${currentQuestion.factLabel}`}
              </span>
            </div>
          )}
          {feedback.status === 'wrong' && (
            <div className="inline-flex items-center gap-2 text-rose-700 font-semibold text-base">
              <XCircle className="w-5 h-5" />
              <span>
                Chưa chính xác nhé! Đáp án đúng là{' '}
                <strong className="font-mono-num">{currentQuestion.factLabel}</strong>
              </span>
            </div>
          )}
        </div>

        {/* Choices or Keypad */}
        {inputMode === 'choices' ? (
          <div className="grid grid-cols-2 gap-4 max-w-xl mx-auto">
            {currentQuestion.choices.map((choice, idx) => {
              const colors = [
                'border-sky-200 bg-sky-50/70 hover:bg-sky-100/90 text-sky-950',
                'border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/90 text-emerald-950',
                'border-amber-200 bg-amber-50/70 hover:bg-amber-100/90 text-amber-950',
                'border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100/90 text-indigo-950',
              ];
              let stateStyle = colors[idx % colors.length];
              if (feedback.status !== 'idle') {
                if (choice === currentQuestion.answer) {
                  stateStyle = 'border-emerald-500 bg-emerald-500 text-white shadow-sm';
                } else if (choice === feedback.chosen) {
                  stateStyle = 'border-rose-400 bg-rose-100 text-rose-800';
                } else {
                  stateStyle = 'border-slate-200 bg-slate-50 text-slate-400';
                }
              }

              return (
                <button
                  key={choice}
                  type="button"
                  disabled={feedback.status !== 'idle'}
                  onClick={() => submitAnswer(choice)}
                  className={`min-h-[76px] sm:min-h-[88px] rounded-2xl border-2 font-mono-num text-3xl sm:text-4xl font-bold transition-transform active:scale-95 cursor-pointer disabled:cursor-default ${stateStyle}`}
                >
                  {choice}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="max-w-sm mx-auto">
            <div className="mb-4 h-16 rounded-2xl border-2 border-sky-300 bg-sky-50/40 flex items-center justify-center font-mono-num text-4xl font-bold text-slate-900">
              {typedValue || <span className="text-slate-300">?</span>}
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Xóa', '0', 'Trả lời'].map((key) => {
                const isSubmit = key === 'Trả lời';
                const isClear = key === 'Xóa';
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={feedback.status !== 'idle' || (isSubmit && !typedValue)}
                    onClick={() => {
                      soundManager.playClick();
                      if (isClear) {
                        setTypedValue((p) => p.slice(0, -1));
                      } else if (isSubmit) {
                        submitAnswer(Number(typedValue));
                      } else {
                        setTypedValue((p) => (p.length < 3 ? p + key : p));
                      }
                    }}
                    className={`h-14 rounded-xl font-bold text-lg transition-colors cursor-pointer disabled:opacity-50 ${
                      isSubmit
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : isClear
                        ? 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                        : 'bg-white border border-slate-200 hover:bg-sky-50 text-slate-900 font-mono-num text-xl'
                    }`}
                  >
                    {key}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
