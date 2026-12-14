import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Heart,
  Play,
  Search,
  ShieldCheck,
  Star,
  Target,
  UserCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ALL_TABLES,
  type DailyAssignment,
  type MathOperation,
  type PracticeConfig,
  type PracticeSession,
  type StudentSummary,
  type TeacherPraise,
} from '../types';
import { MEDAL_INFO, formatDuration, formatTableKeyLabel } from '../utils/mathEngine';
import { soundManager } from '../utils/sound';
import { MedalBadge } from './MedalBadge';
import { TableReferenceView } from './TableReferenceView';

interface PracticeHubViewProps {
  classDisplayName: string;
  currentPeriodName: string;
  selectedStudent: StudentSummary | null;
  yearStudents: StudentSummary[];
  selectedSchoolYear: string;
  assignments: DailyAssignment[];
  sessions: PracticeSession[];
  praises: TeacherPraise[];
  soundEnabled: boolean;
  onSelectStudentId: (studentId: string) => void;
  onToggleSound: () => void;
  onStartPractice: (config: PracticeConfig) => void;
  onOpenVerifySession: (session: PracticeSession) => void;
}

export function PracticeHubView({
  classDisplayName,
  currentPeriodName,
  selectedStudent,
  yearStudents,
  selectedSchoolYear,
  assignments,
  sessions,
  praises,
  soundEnabled,
  onSelectStudentId,
  onToggleSound,
  onStartPractice,
  onOpenVerifySession,
}: PracticeHubViewProps) {
  const [studentView, setStudentView] = useState<'practice' | 'tables'>('practice');
  const [opMode, setOpMode] = useState<'mul' | 'div' | 'both'>('mul');
  const [selectedTables, setSelectedTables] = useState<number[]>([6, 7]);
  const [nameWarning, setNameWarning] = useState(false);
  const [pendingConfig, setPendingConfig] = useState<PracticeConfig | null>(null);
  const [studentSearch, setStudentSearch] = useState('');
  const nameCardRef = useRef<HTMLElement | null>(null);

  const filteredYearStudents = useMemo(() => {
    const normalize = (val: string) =>
      val
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .toLowerCase()
        .trim();
    const q = normalize(studentSearch);
    if (!q) return yearStudents;
    const matched = yearStudents.filter(
      (s) => normalize(s.studentName).includes(q) || normalize(s.groupName).includes(q)
    );
    if (selectedStudent && !matched.some((s) => s.studentId === selectedStudent.studentId)) {
      return [selectedStudent, ...matched];
    }
    return matched;
  }, [yearStudents, studentSearch, selectedStudent]);

  const STANDARD_PRACTICE = { count: 10, seconds: 180 } as const;

  const toggleTable = (t: number) => {
    soundManager.playClick();
    setSelectedTables((prev) => {
      if (prev.includes(t)) {
        return prev.length > 1 ? prev.filter((x) => x !== t) : prev;
      }
      return [...prev, t].sort((a, b) => a - b);
    });
  };

  const tryStartPractice = (cfg: PracticeConfig) => {
    if (yearStudents.length > 0 && !selectedStudent) {
      soundManager.playWrong();
      setNameWarning(true);
      setPendingConfig(cfg);
      nameCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setNameWarning(false);
    setPendingConfig(null);
    onStartPractice(cfg);
  };

  const handleLaunchCustom = () => {
    soundManager.playClick();
    const ops: MathOperation[] = opMode === 'both' ? ['mul', 'div'] : [opMode];
    const opLabel =
      opMode === 'mul' ? 'Bảng nhân' : opMode === 'div' ? 'Bảng chia' : 'Bảng nhân & chia';
    tryStartPractice({
      assignmentId: 'free',
      title: `${opLabel} ${selectedTables.join(', ')}`,
      operations: ops,
      tables: selectedTables,
      questionCount: STANDARD_PRACTICE.count,
      targetSeconds: STANDARD_PRACTICE.seconds,
    });
  };

  const handleLaunchAssignment = (a: DailyAssignment) => {
    soundManager.playClick();
    tryStartPractice({
      assignmentId: a.assignmentId,
      title: a.title,
      operations: a.operations,
      tables: a.tables,
      questionCount: a.questionCount,
      targetSeconds: a.targetSeconds,
    });
  };

  const handleLaunchWeakTables = () => {
    if (!selectedStudent || selectedStudent.weakTables.length === 0) return;
    soundManager.playClick();
    const opsSet = new Set<MathOperation>();
    const tablesSet = new Set<number>();
    selectedStudent.weakTables.forEach((key) => {
      const [opRaw, numRaw] = key.split('-');
      if (opRaw === 'mul' || opRaw === 'div') opsSet.add(opRaw);
      const num = Number(numRaw);
      if (num >= 2 && num <= 9) tablesSet.add(num);
    });
    const operations: MathOperation[] = opsSet.size > 0 ? Array.from(opsSet) : ['mul'];
    const tables = tablesSet.size > 0 ? Array.from(tablesSet).sort((a, b) => a - b) : [6, 7];
    tryStartPractice({
      assignmentId: 'weak-tables',
      title: `Ôn bảng còn yếu (${tables.join(', ')})`,
      operations,
      tables,
      questionCount: 10,
      targetSeconds: 180,
    });
  };

  const pendingSessions = sessions.filter((s) => s.status === 'pending_parent');
  const totalMedals = selectedStudent
    ? selectedStudent.diamondCount +
      selectedStudent.goldCount +
      selectedStudent.silverCount +
      selectedStudent.bronzeCount
    : 0;

  return (
    <div className="space-y-8">
      {/* Dedicated Student Page Header & Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-bold text-sky-700">
            Trang dành riêng cho Học sinh {classDisplayName} · {currentPeriodName} · Không cần đăng
            nhập
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {selectedStudent ? `Chào ${selectedStudent.studentName}!` : 'Góc Luyện Toán Vui Lớp 3'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => {
                soundManager.playClick();
                setStudentView('practice');
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                studentView === 'practice'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Luyện tập 3 phút
            </button>
            <button
              type="button"
              onClick={() => {
                soundManager.playClick();
                setStudentView('tables');
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                studentView === 'tables'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              Ôn bảng cửu chương 2–9
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleSound}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:text-sky-700 bg-white border border-slate-200 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
          >
            {soundEnabled ? (
              <>
                <Volume2 className="w-4 h-4 text-sky-600" />
                Âm thanh: Bật
              </>
            ) : (
              <>
                <VolumeX className="w-4 h-4 text-slate-400" />
                Âm thanh: Tắt
              </>
            )}
          </button>
        </div>
      </div>

      {/* No-Login Mandatory Student Name Selector Bar */}
      <section
        ref={nameCardRef}
        className={`rounded-2xl p-4 sm:p-5 border-2 transition-colors space-y-3 ${
          nameWarning && !selectedStudent
            ? 'bg-rose-50/70 border-rose-400'
            : selectedStudent
            ? 'bg-emerald-50/50 border-emerald-300'
            : 'bg-amber-50/60 border-amber-300'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            {selectedStudent ? (
              <UserCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle
                className={`w-5 h-5 shrink-0 mt-0.5 ${
                  nameWarning ? 'text-rose-600' : 'text-amber-600'
                }`}
              />
            )}
            <div>
              <div className="text-sm font-extrabold text-slate-900">
                {selectedStudent
                  ? `Đang làm bài với tên: ${selectedStudent.studentName} (${selectedStudent.groupName})`
                  : `Bước 1 (Bắt buộc): Chọn đúng tên của con (Năm học ${selectedSchoolYear})`}
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                {selectedStudent
                  ? 'Kết quả sau khi làm xong và được Bố/Mẹ xác nhận sẽ tự động cộng sao vào Sổ huy chương của con.'
                  : yearStudents.length > 0
                  ? 'Con cần chọn đúng tên mình trước khi bắt đầu làm bài để được tính sao và huy chương (không cần đăng nhập).'
                  : 'Cô giáo chưa nhập danh sách lớp năm học này. Con vẫn có thể luyện thử ngay bên dưới!'}
              </p>
            </div>
          </div>

          {yearStudents.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {yearStudents.length >= 8 && (
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="Gõ tên tìm nhanh..."
                    aria-label="Tìm nhanh tên học sinh"
                    className="min-h-[44px] w-44 pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              )}

              <select
                aria-label="Chọn tên học sinh"
                value={selectedStudent?.studentId || ''}
                onChange={(e) => {
                  soundManager.playClick();
                  const nextId = e.target.value;
                  onSelectStudentId(nextId);
                  if (nextId) {
                    setNameWarning(false);
                  }
                }}
                className={`min-h-[44px] min-w-[240px] px-4 py-2 text-sm font-bold text-slate-900 bg-white border-2 rounded-xl focus:outline-none cursor-pointer ${
                  nameWarning && !selectedStudent
                    ? 'border-rose-400 focus:border-rose-600'
                    : selectedStudent
                    ? 'border-emerald-300 focus:border-emerald-600'
                    : 'border-amber-400 focus:border-sky-600'
                }`}
              >
                <option value="">
                  {filteredYearStudents.length === 0
                    ? '-- Không tìm thấy tên phù hợp --'
                    : '-- Bấm để chọn tên của con --'}
                </option>
                {filteredYearStudents.map((s) => (
                  <option key={s.studentId} value={s.studentId}>
                    {s.studentName} ({s.groupName})
                  </option>
                ))}
              </select>

              {selectedStudent && (
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playClick();
                    onSelectStudentId('');
                  }}
                  className="px-3 py-2 text-xs font-semibold text-slate-600 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl cursor-pointer whitespace-nowrap"
                >
                  Đổi tên khác
                </button>
              )}
            </div>
          )}
        </div>

        {nameWarning && !selectedStudent && (
          <div className="pt-2 border-t border-rose-200 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="font-bold text-rose-800">
              Con chưa chọn tên kìa! Hãy chọn đúng tên mình ở ô trên rồi bấm Bắt đầu làm bài nhé.
            </span>
            {pendingConfig && (
              <button
                type="button"
                onClick={() => {
                  soundManager.playClick();
                  const cfg = pendingConfig;
                  setNameWarning(false);
                  setPendingConfig(null);
                  onStartPractice(cfg);
                }}
                className="font-semibold text-slate-600 hover:text-slate-900 underline cursor-pointer whitespace-nowrap"
              >
                Hoặc làm thử không lưu điểm →
              </button>
            )}
          </div>
        )}
      </section>

      {studentView === 'tables' ? (
        <TableReferenceView onStartTablePractice={tryStartPractice} />
      ) : (
        <div className="space-y-8">
      {/* Full-Width 4-Column Personal KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
            <span>Sao thưởng chính thức</span>
            <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
          </div>
          <div className="font-mono-num text-3xl font-extrabold text-amber-600">
            {selectedStudent?.totalStars ?? 0}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {selectedStudent
              ? `${selectedStudent.studentName} · ${selectedStudent.groupName}`
              : 'Chọn tên con ở trên để lưu điểm'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
            <span>Huy chương đã nhận</span>
            <Award className="w-4 h-4 text-sky-600" />
          </div>
          <div className="font-mono-num text-3xl font-extrabold text-sky-700">{totalMedals}</div>
          <div className="text-xs text-slate-500 mt-1 font-mono-num">
            {selectedStudent
              ? `${selectedStudent.diamondCount} KC · ${selectedStudent.goldCount} V · ${selectedStudent.silverCount} B · ${selectedStudent.bronzeCount} Đ`
              : 'Đồng · Bạc · Vàng · Kim Cương'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
            <span>Chờ phụ huynh xác nhận</span>
            <ShieldCheck className="w-4 h-4 text-orange-600" />
          </div>
          <div className="font-mono-num text-3xl font-extrabold text-orange-600">
            {pendingSessions.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {pendingSessions.length > 0 ? (
              <button
                type="button"
                onClick={() => onOpenVerifySession(pendingSessions[0])}
                className="text-orange-700 font-semibold hover:underline cursor-pointer"
              >
                Mở Trang Phụ huynh xác nhận →
              </button>
            ) : (
              'Tất cả bài đã được xác nhận'
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
            <span>Chính xác trung bình</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="font-mono-num text-3xl font-extrabold text-emerald-700">
            {selectedStudent?.avgAccuracy ?? 0}%
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {selectedStudent?.confirmedSessions
              ? `Qua ${selectedStudent.confirmedSessions} buổi chính thức`
              : 'Hoàn thành buổi đầu tiên nhé!'}
          </div>
        </div>
      </section>

      {/* Personalized Adaptive Weak-Table Recommendation Banner */}
      {selectedStudent && selectedStudent.weakTables.length > 0 && (
        <section className="bg-amber-50/70 border border-amber-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 border border-amber-200 flex items-center justify-center shrink-0">
              <Target className="w-5 h-5 text-amber-700" />
            </div>
            <div>
              <div className="text-sm font-extrabold text-slate-900">
                Gợi ý ôn tập riêng cho {selectedStudent.studentName}
              </div>
              <p className="text-xs text-slate-700 mt-0.5 leading-relaxed">
                Con đang hay nhầm ở:{' '}
                <strong className="text-amber-900">
                  {selectedStudent.weakTables.map(formatTableKeyLabel).join(', ')}
                </strong>
                . Luyện nhanh 3 phút để thuộc chắc và rinh Huy chương Vàng nhé!
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLaunchWeakTables}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Luyện ngay bảng còn yếu (3 phút)
          </button>
        </section>
      )}

      {/* Teacher Praises Banner (if student received praises) */}
      {praises.length > 0 && (
        <section className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-emerald-900 mb-2">
            <Heart className="w-4 h-4 fill-emerald-500 text-emerald-600" />
            Lời khen & Nhắn nhủ mới nhất từ Cô giáo
          </div>
          <div className="space-y-2">
            {praises.slice(0, 2).map((p) => (
              <div
                key={p.praiseId}
                className="text-sm text-emerald-950 flex flex-wrap items-baseline justify-between gap-2"
              >
                <span>“{p.message}”</span>
                <span className="text-xs text-emerald-700 font-medium">— {p.teacherName}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Main Two-Column Practice Hub */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Custom Practice Builder */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-3xl p-6 sm:p-7 space-y-6">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Chọn bảng nhân, bảng chia muốn luyện (2 đến 9)
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Chọn một bảng để thuộc chắc hoặc ghép nhiều bảng để thử sức săn Huy chương Kim Cương.
            </p>
          </div>

          {/* Operation Segmented Switch */}
          <div className="flex flex-wrap items-center gap-2 p-1 bg-slate-100 rounded-xl">
            {(
              [
                { id: 'mul', label: 'Bảng nhân (×)' },
                { id: 'div', label: 'Bảng chia (:)' },
                { id: 'both', label: 'Tổng hợp Nhân & Chia' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  soundManager.playClick();
                  setOpMode(item.id);
                }}
                className={`flex-1 px-3 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  opMode === item.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Table Selector Grid 2..9 */}
          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-2.5">
              <span>Chọn bảng số (đang chọn: {selectedTables.join(', ')})</span>
              <button
                type="button"
                onClick={() => {
                  soundManager.playClick();
                  setSelectedTables(selectedTables.length === 8 ? [6, 7] : [...ALL_TABLES]);
                }}
                className="text-sky-700 hover:underline cursor-pointer"
              >
                {selectedTables.length === 8 ? 'Chọn lại bảng 6, 7' : 'Chọn cả 8 bảng (2–9)'}
              </button>
            </div>
            <div className="grid grid-cols-4 gap-3">
              {ALL_TABLES.map((t) => {
                const active = selectedTables.includes(t);
                const tileColors = [
                  'bg-sky-600 border-sky-600 text-white',
                  'bg-emerald-600 border-emerald-600 text-white',
                  'bg-amber-500 border-amber-500 text-white',
                  'bg-indigo-600 border-indigo-600 text-white',
                  'bg-orange-500 border-orange-500 text-white',
                  'bg-teal-600 border-teal-600 text-white',
                  'bg-rose-500 border-rose-500 text-white',
                  'bg-cyan-600 border-cyan-600 text-white',
                ];
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => toggleTable(t)}
                    className={`py-3.5 px-2 rounded-2xl border-2 font-bold transition-transform active:scale-95 cursor-pointer ${
                      active
                        ? tileColors[(t - 2) % tileColors.length]
                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="font-mono-num text-xl leading-none">{t}</div>
                    <div className={`text-[11px] mt-1 ${active ? 'text-white/90' : 'text-slate-500'}`}>
                      {opMode === 'mul' ? `Nhân ${t}` : opMode === 'div' ? `Chia ${t}` : `Bảng ${t}`}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={handleLaunchCustom}
            className="w-full py-3.5 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
          >
            <Play className="w-4 h-4 fill-current" />
            Bắt đầu làm bài (10 câu · 3 phút)
          </button>
        </div>

        {/* Right: Daily Zalo Assignments + Pending Parent Confirmations */}
        <div className="lg:col-span-5 space-y-6">
          {/* Active Assignments from Teacher */}
          <div className="bg-white border border-slate-200 rounded-3xl p-6">
            <h3 className="text-base font-bold text-slate-900 mb-1">
              Nhiệm vụ ngày từ nhóm Zalo lớp
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Bài luyện 3–5 phút do giáo viên giao theo từng tổ hoặc cả lớp.
            </p>

            {assignments.filter((a) => a.isActive).length === 0 ? (
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 text-xs text-slate-600 leading-relaxed">
                Hiện chưa có bài giao mới từ cô giáo. Con có thể tự chọn bảng nhân/chia bên trái để
                luyện tập ngay nhé!
              </div>
            ) : (
              <div className="space-y-3">
                {assignments
                  .filter((a) => a.isActive)
                  .slice(0, 4)
                  .map((a) => (
                    <div
                      key={a.assignmentId}
                      className="p-4 rounded-2xl border border-sky-200/80 bg-sky-50/40 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-slate-900 truncate">{a.title}</div>
                        <div className="text-xs text-slate-600 mt-0.5">
                          {a.groupTarget} · Bảng {a.tables.join(', ')} ·{' '}
                          <span className="font-mono-num">{a.questionCount}</span> câu ·{' '}
                          <span className="font-mono-num">{Math.round(a.targetSeconds / 60)}</span>{' '}
                          phút
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleLaunchAssignment(a)}
                        className="px-3.5 py-2 text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Làm ngay
                      </button>
                    </div>
                  ))}
              </div>
            )}
          </div>

          {/* Recent Sessions & Parent Confirmation Queue */}
          <div className="bg-white border border-slate-200 rounded-3xl p-6">
            <h3 className="text-base font-bold text-slate-900 mb-1">
              Nhật ký luyện tập & Xác nhận gia đình
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Bấm vào phiếu chờ để đọc bảng cho bố mẹ nghe và xác nhận ghi nhận chính thức.
            </p>

            {sessions.length === 0 ? (
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 text-xs text-slate-600">
                Chưa có buổi luyện tập nào. Hãy hoàn thành 1 bài luyện 3 phút đầu tiên để nhận Huy
                chương nhé!
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {sessions.slice(0, 5).map((sess) => {
                  const isPending = sess.status === 'pending_parent';
                  return (
                    <div key={sess.sessionId} className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <MedalBadge tier={sess.medalTier} size="sm" showLabel={false} />
                        <div className="min-w-0">
                          <div className="font-semibold text-sm text-slate-900 truncate">
                            {sess.assignmentTitle}
                          </div>
                          <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                            <span className="font-mono-num font-semibold text-slate-700">
                              {sess.accuracy}%
                            </span>
                            <span>·</span>
                            <span className="font-mono-num inline-flex items-center gap-0.5">
                              <Clock className="w-3 h-3" />
                              {formatDuration(sess.durationSeconds)}
                            </span>
                            <span>·</span>
                            <span className="font-mono-num text-amber-600 font-semibold">
                              +{sess.starsEarned} ★
                            </span>
                            <span>·</span>
                            <span
                              className={
                                isPending ? 'text-orange-700 font-semibold' : 'text-emerald-700 font-semibold'
                              }
                            >
                              {isPending
                                ? 'Chờ PH xác nhận'
                                : `Đã xác nhận (${MEDAL_INFO[sess.medalTier].shortLabel})`}
                            </span>
                          </div>
                          {sess.tablesPracticed.length > 0 && (
                            <div className="text-[11px] text-slate-400 truncate mt-0.5">
                              {sess.tablesPracticed.map(formatTableKeyLabel).join(', ')}
                            </div>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          soundManager.playClick();
                          onOpenVerifySession(sess);
                        }}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          isPending
                            ? 'bg-orange-50 border-orange-200 text-orange-900 hover:bg-orange-100'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {isPending ? 'Mở trang PH' : 'Xem phiếu'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>
        </div>
      )}
    </div>
  );
}
