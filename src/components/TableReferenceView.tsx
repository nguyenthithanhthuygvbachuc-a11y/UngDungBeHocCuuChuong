import { useEffect, useState } from 'react';
import { Eye, EyeOff, Play, Square, Volume2 } from 'lucide-react';
import { ALL_TABLES, type MathOperation, type PracticeConfig } from '../types';
import { soundManager } from '../utils/sound';
import { speechHelper } from '../utils/speech';

interface TableReferenceViewProps {
  onStartTablePractice: (config: PracticeConfig) => void;
}

export function TableReferenceView({ onStartTablePractice }: TableReferenceViewProps) {
  const [operation, setOperation] = useState<MathOperation>('mul');
  const [hideAnswers, setHideAnswers] = useState(false);
  const [revealedCells, setRevealedCells] = useState<Record<string, boolean>>({});
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const [loadingKey, setLoadingKey] = useState<string | null>(null);
  const [speechError, setSpeechError] = useState('');

  useEffect(() => {
    return () => {
      speechHelper.stop();
    };
  }, []);

  const toggleReveal = (key: string) => {
    soundManager.playClick();
    setRevealedCells((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleToggleReadTable = (table: number) => {
    const key = `${operation}-${table}`;
    if (speakingKey === key || loadingKey === key) {
      speechHelper.stop();
      setSpeakingKey(null);
      setLoadingKey(null);
      return;
    }
    setSpeechError('');
    setSpeakingKey(null);
    setLoadingKey(key);
    void speechHelper.speak(speechHelper.formatTableSpeech(operation, table), {
      onLoadingChange: (loading) => {
        setLoadingKey((prev) => (loading ? key : prev === key ? null : prev));
      },
      onStart: () => {
        setLoadingKey(null);
        setSpeakingKey(key);
      },
      onEnd: () => {
        setLoadingKey((prev) => (prev === key ? null : prev));
        setSpeakingKey((prev) => (prev === key ? null : prev));
      },
      onError: (msg) => setSpeechError(msg),
    });
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">
            Bảng Cửu Chương Nhân & Chia (2 đến 9)
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Ôn nhẩm nhanh trước khi luyện tập hoặc mở bảng để đọc thuộc lòng cho bố/mẹ nghe kiểm tra.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => {
                soundManager.playClick();
                speechHelper.stop();
                setSpeakingKey(null);
                setLoadingKey(null);
                setOperation('mul');
                setRevealedCells({});
              }}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                operation === 'mul'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Bảng nhân 2–9
            </button>
            <button
              type="button"
              onClick={() => {
                soundManager.playClick();
                speechHelper.stop();
                setSpeakingKey(null);
                setLoadingKey(null);
                setOperation('div');
                setRevealedCells({});
              }}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                operation === 'div'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Bảng chia 2–9
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              soundManager.playClick();
              setHideAnswers((v) => !v);
              setRevealedCells({});
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl border transition-colors cursor-pointer whitespace-nowrap ${
              hideAnswers
                ? 'bg-amber-50 border-amber-300 text-amber-900'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {hideAnswers ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            {hideAnswers ? 'Hiện lại tất cả kết quả' : 'Che kết quả để tự nhẩm'}
          </button>
        </div>
      </div>

      {speechError && (
        <div className="p-3 rounded-xl border border-rose-200 bg-rose-50 text-xs font-medium text-rose-800">
          {speechError}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {ALL_TABLES.map((table) => {
          const headerAccents = [
            'bg-sky-50 text-sky-900 border-sky-100',
            'bg-emerald-50 text-emerald-900 border-emerald-100',
            'bg-amber-50 text-amber-900 border-amber-100',
            'bg-indigo-50 text-indigo-900 border-indigo-100',
            'bg-orange-50 text-orange-900 border-orange-100',
            'bg-teal-50 text-teal-900 border-teal-100',
            'bg-rose-50 text-rose-900 border-rose-100',
            'bg-cyan-50 text-cyan-900 border-cyan-100',
          ];
          const accent = headerAccents[(table - 2) % headerAccents.length];

          return (
            <div
              key={`${operation}-${table}`}
              className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col"
            >
              <div className={`px-4 py-3 border-b flex items-center justify-between gap-2 ${accent}`}>
                <h3 className="font-bold text-sm whitespace-nowrap">
                  {operation === 'mul' ? `Bảng nhân ${table}` : `Bảng chia ${table}`}
                </h3>
                <div className="flex items-center gap-1.5">
                  {speechHelper.isAvailable() && (
                    <button
                      type="button"
                      onClick={() => handleToggleReadTable(table)}
                      title={
                        speakingKey === `${operation}-${table}` ||
                        loadingKey === `${operation}-${table}`
                          ? 'Dừng đọc bảng'
                          : 'Nghe đọc mẫu Tiếng Việt bảng này'
                      }
                      className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                        speakingKey === `${operation}-${table}` ||
                        loadingKey === `${operation}-${table}`
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white/90 hover:bg-white text-slate-800 border-slate-200/80'
                      }`}
                    >
                      {loadingKey === `${operation}-${table}` ? (
                        <>
                          <Volume2 className="w-3.5 h-3.5" />
                          Đang tải...
                        </>
                      ) : speakingKey === `${operation}-${table}` ? (
                        <>
                          <Square className="w-3 h-3 fill-current" />
                          Dừng
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5" />
                          Nghe
                        </>
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      soundManager.playClick();
                      speechHelper.stop();
                      setSpeakingKey(null);
                      onStartTablePractice({
                        assignmentId: 'free',
                        title:
                          operation === 'mul'
                            ? `Luyện nhanh Bảng nhân ${table}`
                            : `Luyện nhanh Bảng chia ${table}`,
                        operations: [operation],
                        tables: [table],
                        questionCount: 10,
                        targetSeconds: 180,
                      });
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-white/90 hover:bg-white text-slate-900 rounded-lg border border-slate-200/80 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    Luyện
                  </button>
                </div>
              </div>

              <div className="p-4 space-y-1.5 flex-1">
                {Array.from({ length: 10 }, (_, idx) => {
                  const factor = idx + 1;
                  const cellKey = `${operation}-${table}-${factor}`;
                  const leftText =
                    operation === 'mul'
                      ? `${table} × ${factor} =`
                      : `${table * factor} : ${table} =`;
                  const ans = operation === 'mul' ? table * factor : factor;
                  const isHidden = hideAnswers && !revealedCells[cellKey];

                  return (
                    <button
                      key={cellKey}
                      type="button"
                      onClick={() => hideAnswers && toggleReveal(cellKey)}
                      className={`w-full flex items-center justify-between px-2.5 py-1 rounded-lg font-mono-num text-sm transition-colors ${
                        hideAnswers ? 'hover:bg-slate-50 cursor-pointer' : 'cursor-default'
                      }`}
                    >
                      <span className="text-slate-600">{leftText}</span>
                      <span
                        className={`font-bold px-2 py-0.5 rounded ${
                          isHidden
                            ? 'bg-slate-200 text-slate-500 text-xs'
                            : 'text-slate-900'
                        }`}
                      >
                        {isHidden ? '?' : ans}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
