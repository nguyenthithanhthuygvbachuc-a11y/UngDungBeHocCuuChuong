import { useState } from 'react';
import confetti from 'canvas-confetti';
import {
  CheckCircle2,
  ClipboardCheck,
  Copy,
  MessageCircle,
  Send,
  ShieldCheck,
  Star,
  Clock,
  BookOpen,
  X,
} from 'lucide-react';
import type { MathOperation, ParentFluency, PracticeSession } from '../types';
import {
  ASSET_PATHS,
  MEDAL_INFO,
  buildZaloParentTicketMessage,
  formatDuration,
  formatTableKeyLabel,
  getTableRecitationRows,
} from '../utils/mathEngine';
import { soundManager } from '../utils/sound';
import { MedalBadge } from './MedalBadge';

interface ParentConfirmModalProps {
  session: PracticeSession;
  defaultParentName: string;
  isDemoLocal?: boolean;
  onClose: () => void;
  onConfirm: (payload: {
    parentConfirmedBy: string;
    parentFluency: Exclude<ParentFluency, ''>;
    parentNote: string;
  }) => Promise<void>;
}

export function ParentConfirmModal({
  session,
  defaultParentName,
  isDemoLocal = false,
  onClose,
  onConfirm,
}: ParentConfirmModalProps) {
  const [heardRecitation, setHeardRecitation] = useState(false);
  const [parentName, setParentName] = useState(defaultParentName || '');
  const [fluency, setFluency] = useState<Exclude<ParentFluency, ''>>('fluent');
  const [parentNote, setParentNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedZalo, setCopiedZalo] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const isConfirmed = session.status === 'confirmed';
  const zaloMessage = buildZaloParentTicketMessage(session);

  // Parse tables for child recitation chart (show up to 2 primary tables clearly)
  const recitationTables = session.tablesPracticed
    .slice(0, 2)
    .map((key) => {
      const [opRaw, numRaw] = key.split('-');
      const op: MathOperation = opRaw === 'div' ? 'div' : 'mul';
      const num = Number(numRaw) || 2;
      return {
        key,
        label: formatTableKeyLabel(key),
        rows: getTableRecitationRows(op, num),
      };
    });

  const handleCopyZalo = async () => {
    soundManager.playClick();
    try {
      await navigator.clipboard.writeText(zaloMessage);
      setCopiedZalo(true);
      window.setTimeout(() => setCopiedZalo(false), 3000);
    } catch {
      setErrorMsg('Không thể tự sao chép, bạn hãy chọn và sao chép đoạn tin nhắn Zalo bên dưới.');
    }
  };

  const handleShareNative = async () => {
    soundManager.playClick();
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `Phiếu xác nhận Toán Lớp 3 — ${session.studentName}`,
          text: zaloMessage,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    await handleCopyZalo();
  };

  const handleSubmitConfirm = async () => {
    setErrorMsg('');
    if (!heardRecitation) {
      setErrorMsg('Vui lòng tích chọn xác nhận đã trực tiếp nghe con đọc thuộc lại bảng.');
      return;
    }
    if (parentName.trim().length < 2) {
      setErrorMsg('Vui lòng nhập họ tên phụ huynh (ít nhất 2 ký tự).');
      return;
    }

    setSubmitting(true);
    try {
      await onConfirm({
        parentConfirmedBy: parentName.trim(),
        parentFluency: fluency,
        parentNote: parentNote.trim(),
      });
      soundManager.playConfirmChime();
      void confetti({
        particleCount: 90,
        spread: 75,
        origin: { y: 0.55 },
        colors: ['#059669', '#0284C7', '#F59E0B'],
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể lưu xác nhận. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="parent-confirm-title"
    >
      <div className="bg-white border border-slate-200 rounded-3xl max-w-4xl w-full my-6 overflow-hidden shadow-xl">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div>
            <h2 id="parent-confirm-title" className="text-lg font-bold text-slate-900">
              {isConfirmed
                ? 'Phiếu kết quả đã được Phụ huynh xác nhận chính thức'
                : 'Bước 2: Đọc bảng cho Phụ huynh nghe & Xác nhận qua Zalo'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Học sinh {session.studentName} · {session.groupName} · Mã phiếu{' '}
              <span className="font-mono-num font-semibold text-slate-700">
                {session.confirmCode}
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng phiếu xác nhận"
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 max-h-[82vh] overflow-y-auto">
          {/* Left Column: Result Summary + Recitation Table + Zalo Share */}
          <div className="lg:col-span-6 space-y-5">
            {/* Medal & Score Banner */}
            <div className="p-5 rounded-2xl border border-slate-200 bg-slate-50/70">
              <div className="flex items-center justify-between gap-4 mb-4">
                <MedalBadge tier={session.medalTier} size="md" showLabel />
                <div className="text-right">
                  <div className="inline-flex items-center gap-1 text-amber-600 font-bold text-xl font-mono-num">
                    <Star className="w-5 h-5 fill-amber-400 text-amber-500" />+
                    {session.starsEarned}
                  </div>
                  <div className="text-xs text-slate-500">sao dự kiến</div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-200 text-center">
                <div>
                  <div className="text-xs text-slate-500">Chính xác</div>
                  <div className="font-mono-num font-bold text-lg text-emerald-700">
                    {session.accuracy}%
                  </div>
                  <div className="text-xs text-slate-500 font-mono-num">
                    {session.correctAnswers}/{session.totalQuestions} câu
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Thời gian</div>
                  <div className="font-mono-num font-bold text-lg text-sky-700 inline-flex items-center gap-1">
                    <Clock className="w-4 h-4" />
                    {formatDuration(session.durationSeconds)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Trạng thái</div>
                  <div
                    className={`font-semibold text-xs mt-1 ${
                      isConfirmed ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {isConfirmed ? 'Đã ghi nhận chính thức' : 'Chờ phụ huynh xác nhận'}
                  </div>
                </div>
              </div>

              {session.weakFacts.length > 0 && (
                <div className="mt-4 pt-3 border-t border-slate-200">
                  <div className="text-xs font-semibold text-rose-700 mb-1.5">
                    Phép tính con cần đọc kỹ lại cùng bố/mẹ:
                  </div>
                  <div className="text-xs font-mono-num text-slate-700 leading-relaxed">
                    {session.weakFacts.join('  ·  ')}
                  </div>
                </div>
              )}
            </div>

            {/* Child Recitation Chart */}
            <div className="p-5 rounded-2xl border border-sky-200 bg-sky-50/40">
              <div className="flex items-center gap-2 text-sm font-bold text-sky-900 mb-3">
                <BookOpen className="w-4 h-4 text-sky-700" />
                Bảng để con đọc to cho Bố/Mẹ nghe kiểm tra
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {recitationTables.map((tb) => (
                  <div key={tb.key} className="bg-white rounded-xl border border-sky-100 p-3.5">
                    <div className="text-xs font-bold text-sky-800 mb-2">{tb.label}</div>
                    <ul className="space-y-1 font-mono-num text-xs text-slate-700">
                      {tb.rows.map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>

            {/* Zalo Ticket Share Box */}
            {!isConfirmed && (
              <div className="p-4 rounded-2xl border border-slate-200 bg-white">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <MessageCircle className="w-4 h-4 text-sky-600" />
                    Gửi phiếu xác nhận qua Zalo
                  </div>
                  <span className="text-xs text-slate-500">Zalo nhóm lớp / Bố mẹ</span>
                </div>

                <textarea
                  readOnly
                  rows={5}
                  value={zaloMessage}
                  className="w-full text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-700 resize-none focus:outline-none"
                />

                <div className="flex flex-wrap items-center gap-2.5 mt-3">
                  <button
                    type="button"
                    onClick={handleCopyZalo}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {copiedZalo ? (
                      <>
                        <ClipboardCheck className="w-4 h-4" />
                        Đã chép tin nhắn Zalo!
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        Sao chép gửi Zalo
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleShareNative}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-sky-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Chia sẻ nhanh
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Parent Illustration & Official Confirmation Form */}
          <div className="lg:col-span-6 flex flex-col justify-between space-y-5">
            <div className="rounded-2xl overflow-hidden border border-slate-200 bg-amber-50/40">
              {!imgFailed ? (
                <img
                  src={ASSET_PATHS.parentReading}
                  alt="Học sinh lớp 3 đọc lại bảng nhân chia cho phụ huynh nghe và xác nhận"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-44 object-cover"
                />
              ) : (
                <div className="w-full h-44 flex items-center justify-center bg-gradient-to-br from-amber-50 to-sky-50 text-sky-800 font-semibold text-sm">
                  Gia đình đồng hành cùng con đọc thuộc bảng nhân, bảng chia
                </div>
              )}
              <div className="px-4 py-3 text-xs text-slate-600 bg-white border-t border-slate-100">
                Kết quả luyện tập chỉ được tính vào <strong>Bảng xếp hạng thi đua</strong> và{' '}
                <strong>Sổ huy chương điện tử</strong> sau khi phụ huynh nghe con đọc lại bảng và
                xác nhận.
              </div>
            </div>

            {isConfirmed ? (
              <div className="p-6 rounded-2xl border border-emerald-200 bg-emerald-50/70 space-y-3">
                <div className="flex items-center gap-2 text-emerald-800 font-bold text-base">
                  <CheckCircle2 className="w-5 h-5" />
                  Đã xác nhận & Ghi nhận chính thức
                </div>
                <p className="text-sm text-emerald-900">
                  Phụ huynh <strong>{session.parentConfirmedBy}</strong> đã nghe con đọc bảng và
                  xác nhận kết quả <strong>{MEDAL_INFO[session.medalTier].label}</strong> (+
                  {session.starsEarned} sao).
                </p>
                <div className="text-xs text-emerald-800 space-y-1 pt-2 border-t border-emerald-200/80">
                  <div>
                    Mức độ đọc thuộc:{' '}
                    <strong>
                      {session.parentFluency === 'fluent'
                        ? 'Đọc trôi chảy, thuộc lòng'
                        : session.parentFluency === 'good'
                        ? 'Đọc tốt, còn ngập ngừng nhẹ'
                        : 'Cần ôn thêm cùng gia đình'}
                    </strong>
                  </div>
                  {session.parentNote && <div>Lời nhắn gia đình: “{session.parentNote}”</div>}
                </div>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors cursor-pointer"
                  >
                    Hoàn tất & Xem Bảng xếp hạng
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-5 rounded-2xl border border-slate-200 bg-white space-y-4">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  Xác nhận trực tiếp của Phụ huynh
                </div>

                {isDemoLocal && (
                  <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
                    Bạn đang ở chế độ dùng thử nhanh (chưa đăng nhập Google). Xác nhận vẫn hoạt
                    động ngay trên máy; hãy đăng nhập Google để đồng bộ lên Sổ huy chương của lớp!
                  </p>
                )}

                <label className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={heardRecitation}
                    onChange={(e) => setHeardRecitation(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                  />
                  <span className="text-xs text-slate-800 leading-relaxed">
                    <strong>Tôi xác nhận đã trực tiếp nghe con đọc thuộc lại</strong> các bảng vừa
                    luyện ({session.tablesPracticed.map(formatTableKeyLabel).join(', ')}).
                  </span>
                </label>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Mức độ đọc thuộc của con
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {[
                      { id: 'fluent' as const, label: 'Đọc trôi chảy' },
                      { id: 'good' as const, label: 'Còn ngập ngừng nhẹ' },
                      { id: 'needs_practice' as const, label: 'Cần ôn thêm' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          soundManager.playClick();
                          setFluency(opt.id);
                        }}
                        className={`px-3 py-2 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
                          fluency === opt.id
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="parent-name-input"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Họ tên phụ huynh xác nhận
                  </label>
                  <input
                    id="parent-name-input"
                    type="text"
                    maxLength={80}
                    value={parentName}
                    onChange={(e) => setParentName(e.target.value)}
                    placeholder="Ví dụ: Mẹ Nguyễn Thị Lan"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="parent-note-input"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Lời nhắn gửi con hoặc cô giáo (không bắt buộc)
                  </label>
                  <input
                    id="parent-note-input"
                    type="text"
                    maxLength={300}
                    value={parentNote}
                    onChange={(e) => setParentNote(e.target.value)}
                    placeholder="Ví dụ: Con đọc rất tự tin, tối nay ôn thêm phép chia 7."
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                {errorMsg && (
                  <p className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                    {errorMsg}
                  </p>
                )}

                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSubmitConfirm}
                  className="w-full py-3 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
                >
                  {submitting
                    ? 'Đang ghi nhận vào Sổ huy chương...'
                    : 'Xác nhận & Ghi nhận chính thức'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
