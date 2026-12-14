import { useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  Eye,
  EyeOff,
  Heart,
  KeyRound,
  MessageCircle,
  ShieldCheck,
  Star,
} from 'lucide-react';
import {
  getClassNameForYear,
  type ClassSettings,
  type MathOperation,
  type ParentFluency,
  type PracticeSession,
  type StudentSummary,
  type TeacherPraise,
} from '../types';
import {
  ASSET_PATHS,
  MEDAL_INFO,
  buildZaloParentTicketMessage,
  formatDuration,
  formatTableKeyLabel,
  getTableRecitationRows,
} from '../utils/mathEngine';
import { verifyParentPin } from '../utils/pinHash';
import { soundManager } from '../utils/sound';
import { MedalBadge } from './MedalBadge';

interface ParentPageViewProps {
  yearStudents: StudentSummary[];
  selectedStudent: StudentSummary | null;
  selectedSchoolYear: string;
  classSettings: ClassSettings;
  sessions: PracticeSession[];
  praises: TeacherPraise[];
  highlightedSessionId: string | null;
  onSelectStudentId: (studentId: string) => void;
  onGoToStudentPage: () => void;
  onConfirmSession: (
    session: PracticeSession,
    payload: {
      parentConfirmedBy: string;
      parentFluency: Exclude<ParentFluency, ''>;
      parentNote: string;
    }
  ) => Promise<void>;
}

export function ParentPageView({
  yearStudents,
  selectedStudent,
  selectedSchoolYear,
  classSettings,
  sessions,
  praises,
  highlightedSessionId,
  onSelectStudentId,
  onGoToStudentPage,
  onConfirmSession,
}: ParentPageViewProps) {
  const yearClassName = useMemo(
    () => getClassNameForYear(classSettings, selectedSchoolYear),
    [classSettings, selectedSchoolYear]
  );
  const [selectedSessionId, setSelectedSessionId] = useState<string>('');
  const [selectedTableFilter, setSelectedTableFilter] = useState<string>('ALL');
  const [heardRecitation, setHeardRecitation] = useState(false);
  const [parentPinInput, setParentPinInput] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [fluency, setFluency] = useState<Exclude<ParentFluency, ''>>('fluent');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [justConfirmedBanner, setJustConfirmedBanner] = useState('');
  const [copiedZalo, setCopiedZalo] = useState(false);
  const [imgErr, setImgErr] = useState(false);

  const visibleSessions = useMemo(() => {
    if (!selectedStudent) return sessions;
    return sessions.filter((s) => s.studentId === selectedStudent.studentId);
  }, [sessions, selectedStudent]);

  const pendingSessions = useMemo(
    () => visibleSessions.filter((s) => s.status === 'pending_parent'),
    [visibleSessions]
  );
  const confirmedSessions = useMemo(
    () => visibleSessions.filter((s) => s.status === 'confirmed'),
    [visibleSessions]
  );

  useEffect(() => {
    if (highlightedSessionId) {
      setSelectedSessionId(highlightedSessionId);
      setSelectedTableFilter('ALL');
      setHeardRecitation(false);
      setParentPinInput('');
      setErrorMsg('');
    }
  }, [highlightedSessionId]);

  const activeSession = useMemo(() => {
    if (selectedSessionId) {
      const found = sessions.find((s) => s.sessionId === selectedSessionId);
      if (found) return found;
    }
    return pendingSessions[0] || null;
  }, [sessions, pendingSessions, selectedSessionId]);

  const recitationTables = useMemo(() => {
    if (!activeSession) return [];
    return activeSession.tablesPracticed.map((key) => {
      const [opRaw, numRaw] = key.split('-');
      const op: MathOperation = opRaw === 'div' ? 'div' : 'mul';
      const num = Number(numRaw) || 2;
      return {
        key,
        label: formatTableKeyLabel(key),
        rows: getTableRecitationRows(op, num),
      };
    });
  }, [activeSession]);

  const visibleRecitationTables = useMemo(() => {
    if (selectedTableFilter === 'ALL') return recitationTables;
    const filtered = recitationTables.filter((t) => t.key === selectedTableFilter);
    return filtered.length > 0 ? filtered : recitationTables;
  }, [recitationTables, selectedTableFilter]);

  const handleSubmitConfirm = async () => {
    if (!activeSession || activeSession.status === 'confirmed') return;
    setErrorMsg('');
    setJustConfirmedBanner('');

    if (!heardRecitation) {
      setErrorMsg('Bố/Mẹ vui lòng bấm vào ô vuông "Tôi đã nghe con đọc thuộc lại bảng" ở Bước 2 nhé.');
      return;
    }
    if (classSettings.parentPinEnabled) {
      const pinOk = verifyParentPin(
        classSettings.classCode,
        parentPinInput,
        classSettings.parentPinHash
      );
      if (!pinOk) {
        soundManager.playWrong();
        setErrorMsg(
          'Mã PIN Phụ huynh (4 chữ số) chưa đúng. Bố/mẹ xem lại mã PIN cô giáo đã gửi riêng trong nhóm Zalo lớp nhé!'
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      await onConfirmSession(activeSession, {
        parentConfirmedBy: 'Phụ huynh',
        parentFluency: fluency,
        parentNote: '',
      });
      soundManager.playConfirmChime();
      void confetti({
        particleCount: 95,
        spread: 75,
        origin: { y: 0.55 },
        colors: ['#059669', '#0284C7', '#F59E0B'],
      });
      setJustConfirmedBanner(
        `Đã xác nhận thành công! Kết quả ${MEDAL_INFO[activeSession.medalTier].label} (+${activeSession.starsEarned} sao) của bé ${activeSession.studentName} đã được ghi nhận chính thức vào Sổ huy chương.`
      );
      setHeardRecitation(false);
      setParentPinInput('');
      setSelectedSessionId('');
      setSelectedTableFilter('ALL');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Chưa lưu được xác nhận. Bố/mẹ vui lòng bấm thử lại.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyZaloReport = async (sess: PracticeSession) => {
    soundManager.playClick();
    const msg = buildZaloParentTicketMessage(sess, yearClassName);
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedZalo(true);
      window.setTimeout(() => setCopiedZalo(false), 3000);
    } catch {
      setErrorMsg('Không thể tự sao chép tin nhắn Zalo trên trình duyệt này.');
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Calm, Large-Print Parent Welcome Banner */}
      <section className="bg-white border-2 border-emerald-200 rounded-3xl p-6 sm:p-7 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        <div className="md:col-span-8 space-y-3">
          <div className="text-sm font-bold text-emerald-700">
            Trang Phụ huynh {yearClassName} · Năm học {selectedSchoolYear} · Không cần đăng nhập
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-tight [text-wrap:balance]">
            Nghe con đọc bảng & Bấm xác nhận kết quả chỉ với 3 bước
          </h1>
          <p className="text-base text-slate-600 leading-relaxed">
            Bố/mẹ không cần đăng nhập hay thao tác phức tạp: chỉ cần chọn tên con, nghe con đọc
            thuộc lại bảng nhân/chia ngay trên màn hình này và bấm nút xác nhận màu xanh lá bên dưới.
          </p>

          {yearStudents.length > 0 && (
            <div className="pt-1">
              <select
                id="parent-child-select"
                aria-label="Chọn tên con"
                value={selectedStudent?.studentId || ''}
                onChange={(e) => {
                  soundManager.playClick();
                  onSelectStudentId(e.target.value);
                  setSelectedSessionId('');
                }}
                className="min-h-[48px] w-full sm:w-auto sm:min-w-[280px] px-4 py-2.5 text-base font-bold text-slate-900 bg-emerald-50 border-2 border-emerald-300 rounded-2xl focus:outline-none focus:border-emerald-600 cursor-pointer"
              >
                <option value="">-- Chọn tên con --</option>
                {yearStudents.map((s) => (
                  <option key={s.studentId} value={s.studentId}>
                    {s.studentName} ({s.groupName})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="md:col-span-4 rounded-2xl overflow-hidden border border-emerald-100 bg-emerald-50 h-44">
          {!imgErr ? (
            <img
              src={ASSET_PATHS.parentReading}
              alt="Phụ huynh ngồi nghe con lớp 3 đọc lại bảng nhân chia"
              referrerPolicy="no-referrer"
              onError={() => setImgErr(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center p-4 text-center text-sm font-bold text-emerald-800">
              Gia đình đồng hành cùng con mỗi tối 5 phút
            </div>
          )}
        </div>
      </section>

      {/* Confirmation Success Message */}
      {justConfirmedBanner && (
        <div className="p-5 rounded-2xl border-2 border-emerald-300 bg-emerald-50 text-base font-semibold text-emerald-950 flex items-start gap-3">
          <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
          <span>{justConfirmedBanner}</span>
        </div>
      )}

      {/* Teacher Messages to Parents */}
      {praises.length > 0 && (
        <section className="bg-sky-50/70 border border-sky-200 rounded-2xl p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-base font-bold text-sky-950">
            <Heart className="w-5 h-5 fill-sky-500 text-sky-600" />
            Lời nhắn mới từ Cô giáo gửi gia đình
          </div>
          {praises.slice(0, 3).map((p) => (
            <div
              key={p.praiseId}
              className="bg-white border border-sky-100 rounded-xl p-4 text-base text-slate-800"
            >
              <p className="leading-relaxed">“{p.message}”</p>
              <div className="text-xs text-slate-500 mt-1.5">— {p.teacherName}</div>
            </div>
          ))}
        </section>
      )}

      {/* Pending Sessions Summary Strip */}
      {sessions.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl px-5 py-3.5 text-sm text-slate-700">
          Hiện có{' '}
          <strong className="font-mono-num text-base text-orange-700">
            {pendingSessions.length}
          </strong>{' '}
          bài đang chờ bố/mẹ xác nhận ·{' '}
          <strong className="font-mono-num text-base text-emerald-700">
            {confirmedSessions.length}
          </strong>{' '}
          bài đã xác nhận
        </div>
      )}

      {/* Main Active Parent Confirmation Sheet (Inline, Huge & Easy to Read) */}
      {activeSession ? (
        <section className="bg-white border-2 border-slate-200 rounded-3xl overflow-hidden">
          <div className="px-6 py-5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-orange-700">
                {activeSession.status === 'confirmed'
                  ? 'Phiếu này đã được xác nhận chính thức'
                  : 'Đang chờ Bố/Mẹ nghe con đọc & xác nhận'}
              </div>
              <h2 className="text-xl font-extrabold text-slate-900 mt-0.5">
                {activeSession.studentName} · {activeSession.assignmentTitle}
              </h2>
              <p className="text-sm text-slate-600">
                {activeSession.groupName} · Mã phiếu:{' '}
                <strong className="font-mono-num text-slate-900">
                  {activeSession.confirmCode}
                </strong>
              </p>
            </div>

            {pendingSessions.length > 1 && (
              <select
                aria-label="Chọn phiếu bài luyện"
                value={activeSession.sessionId}
                onChange={(e) => {
                  soundManager.playClick();
                  setSelectedSessionId(e.target.value);
                  setHeardRecitation(false);
                  setErrorMsg('');
                }}
                className="px-3.5 py-2 text-sm font-semibold bg-white border border-slate-300 rounded-xl cursor-pointer"
              >
                {pendingSessions.map((s, i) => (
                  <option key={s.sessionId} value={s.sessionId}>
                    Phiếu chờ #{i + 1}: {s.assignmentTitle} ({s.confirmCode})
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="p-6 sm:p-8 space-y-8">
            {/* Step 1: Child's Score Summary */}
            <div className="space-y-4">
              <h3 className="text-lg font-extrabold text-slate-900">
                1. Kết quả con vừa luyện tập
              </h3>

              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-6">
                <MedalBadge tier={activeSession.medalTier} size="md" showLabel />

                <div className="flex flex-wrap items-center gap-6">
                  <div>
                    <div className="text-xs text-slate-500">Số câu đúng</div>
                    <div className="font-mono-num text-2xl font-extrabold text-emerald-700">
                      {activeSession.correctAnswers}/{activeSession.totalQuestions} (
                      {activeSession.accuracy}%)
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Thời gian làm</div>
                    <div className="font-mono-num text-2xl font-extrabold text-sky-700 inline-flex items-center gap-1.5">
                      <Clock className="w-5 h-5" />
                      {formatDuration(activeSession.durationSeconds)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Sao thưởng</div>
                    <div className="font-mono-num text-2xl font-extrabold text-amber-600 inline-flex items-center gap-1">
                      <Star className="w-5 h-5 fill-amber-400 text-amber-500" />+
                      {activeSession.starsEarned}
                    </div>
                  </div>
                </div>
              </div>

              {activeSession.weakFacts.length > 0 && (
                <div className="p-4 rounded-2xl border border-rose-200 bg-rose-50/70">
                  <div className="text-sm font-bold text-rose-900 mb-1">
                    Các phép tính con vừa làm nhầm (Bố/Mẹ cho con đọc lại kỹ hơn):
                  </div>
                  <div className="font-mono-num text-base font-bold text-rose-800">
                    {activeSession.weakFacts.join('   ·   ')}
                  </div>
                </div>
              )}
            </div>

            {/* Step 2: Large-Print Recitation Chart (ALL practiced tables!) */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-sky-700" />
                  <h3 className="text-lg font-extrabold text-slate-900">
                    2. Bảng cửu chương để Bố/Mẹ dò khi con đọc thuộc lòng ({recitationTables.length}{' '}
                    bảng)
                  </h3>
                </div>
              </div>

              {recitationTables.length > 2 && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundManager.playClick();
                      setSelectedTableFilter('ALL');
                    }}
                    className={`px-3.5 py-2 text-xs font-bold rounded-xl border transition-colors cursor-pointer whitespace-nowrap ${
                      selectedTableFilter === 'ALL'
                        ? 'bg-sky-600 text-white border-sky-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    Xem tất cả ({recitationTables.length} bảng)
                  </button>
                  {recitationTables.map((tb) => (
                    <button
                      key={tb.key}
                      type="button"
                      onClick={() => {
                        soundManager.playClick();
                        setSelectedTableFilter(tb.key);
                      }}
                      className={`px-3.5 py-2 text-xs font-bold rounded-xl border transition-colors cursor-pointer whitespace-nowrap ${
                        selectedTableFilter === tb.key
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {tb.label}
                    </button>
                  ))}
                </div>
              )}

              <div
                className={`grid gap-4 ${
                  visibleRecitationTables.length === 1
                    ? 'grid-cols-1 max-w-lg'
                    : 'grid-cols-1 sm:grid-cols-2'
                }`}
              >
                {visibleRecitationTables.map((tb) => (
                  <div
                    key={tb.key}
                    className="p-5 rounded-2xl border border-sky-200 bg-sky-50/40"
                  >
                    <div className="text-base font-extrabold text-sky-900 mb-3">{tb.label}</div>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-2 font-mono-num text-base font-semibold text-slate-800">
                      {tb.rows.map((row) => (
                        <div key={row}>{row}</div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Step 3: Big Simple Parent Confirmation Controls */}
            {activeSession.status === 'confirmed' ? (
              <div className="p-6 rounded-2xl border-2 border-emerald-200 bg-emerald-50 space-y-2">
                <div className="flex items-center gap-2 text-lg font-extrabold text-emerald-900">
                  <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                  Đã xác nhận & Ghi nhận vào Sổ huy chương
                </div>
                <p className="text-base text-emerald-950">
                  Người xác nhận: <strong>{activeSession.parentConfirmedBy}</strong> · Đánh giá:{' '}
                  <strong>
                    {activeSession.parentFluency === 'fluent'
                      ? 'Con đọc trôi chảy'
                      : activeSession.parentFluency === 'good'
                      ? 'Còn ngập ngừng nhẹ'
                      : 'Cần ôn thêm'}
                  </strong>
                </p>
                {activeSession.parentNote && (
                  <p className="text-sm text-emerald-900">
                    Lời nhắn của gia đình: “{activeSession.parentNote}”
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-5 pt-2 border-t border-slate-200">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-600" />
                  <h3 className="text-lg font-extrabold text-slate-900">
                    3. Bố/Mẹ xác nhận kết quả chính thức cho con
                  </h3>
                </div>

                {/* Big Checkbox */}
                <label className="flex items-start gap-4 p-4 rounded-2xl border-2 border-emerald-200 bg-emerald-50/50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={heardRecitation}
                    onChange={(e) => {
                      soundManager.playClick();
                      setHeardRecitation(e.target.checked);
                    }}
                    className="mt-1 w-6 h-6 accent-emerald-600 rounded cursor-pointer shrink-0"
                  />
                  <span className="text-base text-slate-900 leading-relaxed">
                    <strong>Tôi xác nhận đã trực tiếp nghe con đọc thuộc lại bảng</strong> ở trên (
                    {activeSession.tablesPracticed.map(formatTableKeyLabel).join(', ')}).
                  </span>
                </label>

                {/* Big Fluency Buttons */}
                <div>
                  <div className="text-sm font-bold text-slate-800 mb-2">
                    Con đọc thuộc ở mức nào? (Bấm chọn 1 ô)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {[
                      { id: 'fluent' as const, label: 'Đọc trôi chảy, thuộc lòng' },
                      { id: 'good' as const, label: 'Đọc tốt, còn ngập ngừng nhẹ' },
                      { id: 'needs_practice' as const, label: 'Cần ôn lại thêm ở nhà' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          soundManager.playClick();
                          setFluency(opt.id);
                        }}
                        className={`min-h-[52px] px-4 py-3 text-sm font-bold rounded-2xl border-2 transition-colors cursor-pointer ${
                          fluency === opt.id
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Parent 4-Digit PIN Verification Gate (Prevents Kids Self-Confirming) */}
                {classSettings.parentPinEnabled && (
                  <div className="p-4 sm:p-5 rounded-2xl border-2 border-amber-200 bg-amber-50/50 space-y-2.5">
                    <div className="flex items-center gap-2">
                      <KeyRound className="w-5 h-5 text-amber-700 shrink-0" />
                      <label
                        htmlFor="parent-pin-input"
                        className="text-sm sm:text-base font-extrabold text-slate-900"
                      >
                        Mã PIN Phụ huynh (4 chữ số cô giáo gửi trong nhóm Zalo)
                      </label>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600">
                      Chỉ bố/mẹ nhập mã này để đảm bảo các con không tự bấm xác nhận hộ.
                    </p>
                    <div className="flex items-center gap-2 max-w-xs">
                      <input
                        id="parent-pin-input"
                        type={showPin ? 'text' : 'password'}
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={4}
                        autoComplete="off"
                        value={parentPinInput}
                        onChange={(e) =>
                          setParentPinInput(e.target.value.replace(/[^0-9]/g, '').slice(0, 4))
                        }
                        placeholder="••••"
                        className="flex-1 min-h-[50px] px-4 py-2 text-center font-mono-num text-2xl font-extrabold tracking-[0.45em] bg-white border-2 border-amber-300 rounded-2xl focus:outline-none focus:border-emerald-600"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPin((v) => !v)}
                        aria-label={showPin ? 'Ẩn mã PIN' : 'Hiện mã PIN'}
                        className="min-h-[50px] px-3.5 bg-white border-2 border-slate-200 hover:bg-slate-50 rounded-2xl text-slate-600 cursor-pointer"
                      >
                        {showPin ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                      </button>
                    </div>
                  </div>
                )}

                {errorMsg && (
                  <div className="p-4 rounded-2xl border border-rose-200 bg-rose-50 text-sm font-semibold text-rose-800">
                    {errorMsg}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleSubmitConfirm}
                    className="flex-1 min-w-[240px] min-h-[56px] px-6 py-3.5 text-base font-extrabold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-2xl transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                  >
                    <ClipboardCheck className="w-5 h-5" />
                    {submitting
                      ? 'Đang lưu xác nhận...'
                      : 'XÁC NHẬN KẾT QUẢ CHÍNH THỨC CHO CON'}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopyZaloReport(activeSession)}
                    className="min-h-[56px] px-5 py-3.5 text-sm font-bold text-sky-900 bg-sky-50 hover:bg-sky-100 border-2 border-sky-200 rounded-2xl transition-colors cursor-pointer inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    {copiedZalo ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        Đã chép gửi Zalo!
                      </>
                    ) : (
                      <>
                        <MessageCircle className="w-4 h-4 text-sky-600" />
                        <Copy className="w-4 h-4" />
                        Chép gửi Zalo
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      ) : (
        <section className="bg-white border border-slate-200 rounded-3xl p-8 text-center space-y-4">
          <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
          <h2 className="text-xl font-bold text-slate-900">
            Hiện không còn bài nào chờ phụ huynh xác nhận
          </h2>
          <p className="text-base text-slate-600 max-w-lg mx-auto">
            {selectedStudent
              ? `Bé ${selectedStudent.studentName} đã có ${selectedStudent.confirmedSessions} buổi luyện được xác nhận và ${selectedStudent.totalStars} sao thưởng.`
              : 'Khi con làm xong bài luyện 3–5 phút ở Trang Học sinh, phiếu xác nhận sẽ hiện ngay tại đây để bố/mẹ kiểm tra.'}
          </p>
          <button
            type="button"
            onClick={() => {
              soundManager.playClick();
              onGoToStudentPage();
            }}
            className="min-h-[48px] px-6 py-3 text-base font-bold text-white bg-sky-600 hover:bg-sky-700 rounded-2xl transition-colors cursor-pointer"
          >
            Mở trang Học sinh để con luyện bài mới
          </button>
        </section>
      )}

      {/* Simple Confirmed History for Parents */}
      {confirmedSessions.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-3xl p-6 space-y-4">
          <h3 className="text-lg font-extrabold text-slate-900">
            Các buổi luyện con đã được Bố/Mẹ xác nhận ({confirmedSessions.length})
          </h3>
          <div className="divide-y divide-slate-100">
            {confirmedSessions.slice(0, 8).map((sess) => (
              <div
                key={sess.sessionId}
                className="py-4 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5">
                  <MedalBadge tier={sess.medalTier} size="sm" showLabel={false} />
                  <div>
                    <div className="font-bold text-base text-slate-900">{sess.assignmentTitle}</div>
                    <div className="text-sm text-slate-600">
                      Đúng {sess.correctAnswers}/{sess.totalQuestions} ({sess.accuracy}%) ·{' '}
                      {formatDuration(sess.durationSeconds)} ·{' '}
                      <strong className="text-amber-600">+{sess.starsEarned} sao</strong> ·{' '}
                      <strong className="text-emerald-700">
                        {MEDAL_INFO[sess.medalTier].label}
                      </strong>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Xác nhận bởi {sess.parentConfirmedBy}
                      {sess.parentNote ? ` · “${sess.parentNote}”` : ''}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
