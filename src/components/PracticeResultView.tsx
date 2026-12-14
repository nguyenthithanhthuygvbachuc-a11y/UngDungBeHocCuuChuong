import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
} from 'lucide-react';
import type { MathOperation, PracticeConfig, PracticeSession } from '../types';
import { MEDAL_INFO, formatDuration, formatTableKeyLabel } from '../utils/mathEngine';
import { soundManager } from '../utils/sound';
import { MedalBadge } from './MedalBadge';

interface PracticeResultViewProps {
  session: PracticeSession;
  isGuestTrial: boolean;
  onHandToParent: () => void;
  onPracticeAgain: () => void;
  onRetryMistakes: (config: PracticeConfig) => void;
}

export function PracticeResultView({
  session,
  isGuestTrial,
  onHandToParent,
  onPracticeAgain,
  onRetryMistakes,
}: PracticeResultViewProps) {
  const medal = MEDAL_INFO[session.medalTier];
  const hasMistakes = session.weakFacts.length > 0;

  const handleRetryMistakes = () => {
    soundManager.playClick();
    const opsSet = new Set<MathOperation>();
    const tablesSet = new Set<number>();

    session.tablesPracticed.forEach((key) => {
      const [opRaw, numRaw] = key.split('-');
      if (opRaw === 'mul' || opRaw === 'div') {
        opsSet.add(opRaw);
      }
      const num = Number(numRaw);
      if (num >= 2 && num <= 9) {
        tablesSet.add(num);
      }
    });

    const operations: MathOperation[] = opsSet.size > 0 ? Array.from(opsSet) : ['mul'];
    const tables = tablesSet.size > 0 ? Array.from(tablesSet).sort((a, b) => a - b) : [6, 7];
    const questionCount = Math.max(8, Math.min(12, session.weakFacts.length * 2));

    onRetryMistakes({
      assignmentId: 'weak-retry',
      title: `Ôn tập ${session.weakFacts.length} phép tính vừa làm nhầm`,
      operations,
      tables,
      questionCount,
      targetSeconds: Math.max(120, Math.min(180, questionCount * 15)),
      priorityFacts: session.weakFacts,
    });
  };

  const headline =
    session.medalTier === 'diamond'
      ? `Xuất sắc tuyệt đối! ${session.studentName} đạt Huy chương Kim Cương!`
      : session.medalTier === 'gold'
      ? `Tuyệt vời! ${session.studentName} đạt Huy chương Vàng!`
      : session.medalTier === 'silver'
      ? `Làm rất tốt! ${session.studentName} đạt Huy chương Bạc!`
      : session.medalTier === 'bronze'
      ? `Cố gắng rất đáng khen! ${session.studentName} đạt Huy chương Đồng!`
      : `Hoàn thành bài luyện rồi! Con ôn lại vài phép tính bên dưới nhé!`;

  return (
    <section className="max-w-3xl mx-auto space-y-6 py-2">
      {/* Celebratory Medal & Score Card */}
      <div className="bg-white border-2 border-sky-200 rounded-3xl p-6 sm:p-8 text-center space-y-6 shadow-xs">
        <div className="inline-flex items-center gap-2 text-xs font-bold text-sky-700">
          <Sparkles className="w-4 h-4 text-amber-500" />
          <span>Hoàn thành bài luyện: {session.assignmentTitle}</span>
        </div>

        <div className="flex flex-col items-center gap-4">
          <MedalBadge tier={session.medalTier} size="lg" showLabel={false} />
          <div className="space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 [text-wrap:balance]">
              {headline}
            </h1>
            <p className="text-sm text-slate-600">
              {medal.label} · Mã phiếu:{' '}
              <strong className="font-mono-num text-slate-900">{session.confirmCode}</strong>
            </p>
          </div>
        </div>

        {/* 3-Metric Score Strip */}
        <div className="grid grid-cols-3 gap-3 max-w-xl mx-auto">
          <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200">
            <div className="text-xs text-slate-600 mb-1">Số câu đúng</div>
            <div className="font-mono-num text-2xl font-extrabold text-emerald-700">
              {session.correctAnswers}/{session.totalQuestions}
            </div>
            <div className="text-xs font-semibold text-emerald-700 font-mono-num">
              {session.accuracy}%
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-200">
            <div className="text-xs text-slate-600 mb-1">Thời gian</div>
            <div className="font-mono-num text-2xl font-extrabold text-sky-700 inline-flex items-center gap-1">
              <Clock className="w-5 h-5" />
              {formatDuration(session.durationSeconds)}
            </div>
            <div className="text-xs text-slate-500">rất tập trung</div>
          </div>

          <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200">
            <div className="text-xs text-slate-600 mb-1">Sao vừa tích</div>
            <div className="font-mono-num text-2xl font-extrabold text-amber-600 inline-flex items-center gap-1">
              <Star className="w-5 h-5 fill-amber-400 text-amber-500" />+{session.starsEarned}
            </div>
            <div className="text-xs text-amber-700 font-medium">chờ Bố/Mẹ duyệt</div>
          </div>
        </div>

        {isGuestTrial && (
          <div className="p-3.5 rounded-2xl border border-amber-200 bg-amber-50 text-xs font-semibold text-amber-900">
            Đây là lượt làm thử (chưa chọn tên trong danh sách lớp) nên kết quả không lưu vào Sổ huy
            chương. Lần sau con hãy chọn tên của mình trước khi bắt đầu nhé!
          </div>
        )}
      </div>

      {/* Missed Facts Review Card (Self-Study Before Parent Recitation) */}
      {hasMistakes ? (
        <div className="bg-white border-2 border-rose-200 rounded-3xl p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5 text-rose-600" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Ôn nhẩm lại {session.weakFacts.length} phép tính con vừa làm nhầm
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Con hãy đọc to, rõ từng phép tính đúng dưới đây 3 lần cho thật thuộc trước khi đọc
                bảng cho Bố/Mẹ nghe nhé!
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {session.weakFacts.map((fact) => (
              <div
                key={fact}
                className="p-4 rounded-2xl bg-rose-50/60 border border-rose-200 text-center font-mono-num text-xl font-extrabold text-rose-900"
              >
                {fact}
              </div>
            ))}
          </div>

          <div className="pt-1 flex flex-wrap items-center justify-between gap-3 border-t border-rose-100">
            <p className="text-xs text-slate-600">
              Luyện nhanh một lượt ngắn có ưu tiên các phép tính vừa nhầm để ghi nhớ chắc chắn hơn!
            </p>
            <button
              type="button"
              onClick={handleRetryMistakes}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              <Target className="w-4 h-4" />
              Ôn ngay {session.weakFacts.length} phép tính vừa nhầm
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-emerald-50/70 border-2 border-emerald-200 rounded-3xl p-5 flex items-center gap-3.5">
          <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0" />
          <div>
            <h2 className="text-base font-extrabold text-emerald-950">
              Tuyệt đỉnh! Con không làm sai phép tính nào!
            </h2>
            <p className="text-sm text-emerald-800">
              Con đã sẵn sàng đọc thuộc lòng lại {session.tablesPracticed.map(formatTableKeyLabel).join(', ')} cho Bố/Mẹ nghe để nhận huy chương chính thức.
            </p>
          </div>
        </div>
      )}

      {/* Next Step Callout: Hand Device to Parent */}
      <div className="bg-white border-2 border-emerald-200 rounded-3xl p-6 space-y-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              Bước tiếp theo để được cộng sao vào Bảng xếp hạng:
            </h3>
            <p className="text-sm text-slate-600 mt-0.5">
              Con đưa điện thoại/máy tính cho Bố/Mẹ, đọc thuộc lại{' '}
              <strong className="text-slate-900">
                {session.tablesPracticed.map(formatTableKeyLabel).join(', ')}
              </strong>{' '}
              và nhờ Bố/Mẹ nhập Mã PIN Phụ huynh xác nhận nhé!
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => {
              soundManager.playClick();
              onHandToParent();
            }}
            className="flex-1 min-w-[240px] min-h-[54px] px-6 py-3.5 text-base font-extrabold text-white bg-emerald-600 hover:bg-emerald-700 rounded-2xl transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
          >
            Đưa máy cho Bố/Mẹ nghe đọc & Xác nhận
            <ArrowRight className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => {
              soundManager.playClick();
              onPracticeAgain();
            }}
            className="min-h-[54px] px-5 py-3.5 text-sm font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-2xl transition-colors cursor-pointer inline-flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <RefreshCw className="w-4 h-4" />
            Luyện thêm bài khác
          </button>
        </div>
      </div>
    </section>
  );
}
