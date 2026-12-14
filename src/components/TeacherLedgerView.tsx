import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Award,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  Copy,
  Download,
  Eye,
  EyeOff,
  HeartHandshake,
  KeyRound,
  Lock,
  LogOut,
  MessageCircle,
  Pencil,
  PlusCircle,
  Printer,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  ALL_TABLES,
  ASSIGNMENT_TARGETS,
  GROUPS,
  SCHEMA_LIMITS,
  getClassNameForYear,
  normalizeSchoolYear,
  type AssignmentTarget,
  type ClassSettings,
  type DailyAssignment,
  type GroupName,
  type ImportedStudentRow,
  type MathOperation,
  type PeriodArchive,
  type PracticeSession,
  type PraiseBadgeType,
  type ResetLeaderboardOptions,
  type StudentSummary,
} from '../types';
import {
  MEDAL_INFO,
  buildZaloAssignmentMessage,
  buildZaloParentPinNotice,
  calculateStudentRankScore,
  evaluateStudentRisk,
  exportPeriodArchiveCsv,
  formatDuration,
  formatTableKeyLabel,
  getTodayIsoDate,
} from '../utils/mathEngine';
import { soundManager } from '../utils/sound';
import { CertificateModal } from './CertificateModal';
import { RosterImportCard } from './RosterImportCard';

interface TeacherLedgerViewProps {
  isTeacher: boolean;
  isSignedIn: boolean;
  signedInEmail?: string | null;
  selectedSchoolYear: string;
  classSettings: ClassSettings;
  teacherPin: string;
  students: StudentSummary[];
  assignments: DailyAssignment[];
  sessions: PracticeSession[];
  periodArchives: PeriodArchive[];
  onSaveClassNameForYear: (schoolYear: string, classDisplayName: string) => Promise<void>;
  onSaveParentPin: (enabled: boolean, pin: string) => Promise<void>;
  onSignIn: () => void;
  onSignOut: () => void;
  onGoBackHome: () => void;
  onImportRoster: (
    schoolYear: string,
    rows: ImportedStudentRow[],
    mode: 'append' | 'replace'
  ) => Promise<{ added: number; removed: number }>;
  onAddSingleStudent: (
    schoolYear: string,
    studentName: string,
    groupName: GroupName
  ) => Promise<void>;
  onUpdateStudentInfo: (
    studentId: string,
    studentName: string,
    groupName: GroupName
  ) => Promise<void>;
  onDeleteStudent: (studentId: string) => Promise<void>;
  onResetLeaderboard: (
    options: ResetLeaderboardOptions
  ) => Promise<{ resetStudents: number; clearedSessions: number; archivedName?: string }>;
  onDeletePeriodArchive: (archiveId: string) => Promise<void>;
  onCreateAssignment: (payload: {
    title: string;
    groupTarget: AssignmentTarget;
    operations: MathOperation[];
    tables: number[];
    questionCount: number;
    targetSeconds: number;
    dueDate: string;
  }) => Promise<DailyAssignment>;
  onToggleAssignmentActive: (assignmentId: string, isActive: boolean) => Promise<void>;
  onDeleteAssignment: (assignmentId: string) => Promise<void>;
  onSendPraise: (
    student: StudentSummary,
    payload: { badgeType: PraiseBadgeType; message: string }
  ) => Promise<void>;
  onSeedDemoClass: (schoolYear: string) => Promise<void>;
  onOpenSessionVerify: (session: PracticeSession) => void;
}

export function TeacherLedgerView({
  isTeacher,
  isSignedIn,
  signedInEmail,
  selectedSchoolYear,
  classSettings,
  teacherPin,
  students,
  assignments,
  sessions,
  periodArchives,
  onSaveClassNameForYear,
  onSaveParentPin,
  onSignIn,
  onSignOut,
  onGoBackHome,
  onImportRoster,
  onAddSingleStudent,
  onUpdateStudentInfo,
  onDeleteStudent,
  onResetLeaderboard,
  onDeletePeriodArchive,
  onCreateAssignment,
  onToggleAssignmentActive,
  onDeleteAssignment,
  onSendPraise,
  onSeedDemoClass,
  onOpenSessionVerify,
}: TeacherLedgerViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | 'needs_attention' | 'pending_verify' | 'excellent'>('all');
  const [studentSearch, setStudentSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState<'ALL' | GroupName>('ALL');
  const [togglingAssignmentId, setTogglingAssignmentId] = useState<string | null>(null);
  const [certificateTarget, setCertificateTarget] = useState<{
    student: StudentSummary;
    rank?: number;
  } | null>(null);
  const [title, setTitle] = useState('Nhiệm vụ 4 phút: Bảng nhân 6 & 7');
  const [groupTarget, setGroupTarget] = useState<AssignmentTarget>('Cả lớp');
  const [operations, setOperations] = useState<MathOperation[]>(['mul']);
  const [tables, setTables] = useState<number[]>([6, 7]);
  const [questionCount, setQuestionCount] = useState(12);
  const [targetMinutes, setTargetMinutes] = useState(4);
  const [dueDate, setDueDate] = useState(getTodayIsoDate());
  const [creating, setCreating] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [praiseTarget, setPraiseTarget] = useState<StudentSummary | null>(null);
  const [praiseType, setPraiseType] = useState<PraiseBadgeType>('star_effort');
  const [praiseMsg, setPraiseMsg] = useState('');
  const [sendingPraise, setSendingPraise] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [saveArchiveBeforeReset, setSaveArchiveBeforeReset] = useState(true);
  const [archivePeriodNameDraft, setArchivePeriodNameDraft] = useState(classSettings.currentPeriodName);
  const [nextPeriodNameDraft, setNextPeriodNameDraft] = useState('');
  const [resettingBoard, setResettingBoard] = useState(false);
  const [pinEnabledDraft, setPinEnabledDraft] = useState(classSettings.parentPinEnabled);
  const [pinDraft, setPinDraft] = useState(teacherPin);
  const [savingPin, setSavingPin] = useState(false);

  const currentYearClassName = useMemo(
    () => getClassNameForYear(classSettings, selectedSchoolYear),
    [classSettings, selectedSchoolYear]
  );

  // Single active-year class setup (set once at start of school year)
  const [yearClassNameDraft, setYearClassNameDraft] = useState(currentYearClassName);
  const [schoolYearDraft, setSchoolYearDraft] = useState(selectedSchoolYear);
  const [savingYearClassName, setSavingYearClassName] = useState(false);

  // B3: Single-student quick add & inline row edit
  const [newStudentName, setNewStudentName] = useState('');
  const [newStudentGroup, setNewStudentGroup] = useState<GroupName>('Tổ 1');
  const [addingStudent, setAddingStudent] = useState(false);
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [editStudentName, setEditStudentName] = useState('');
  const [editStudentGroup, setEditStudentGroup] = useState<GroupName>('Tổ 1');
  const [savingEdit, setSavingEdit] = useState(false);

  // B4: Period archives viewer
  const [expandedArchiveId, setExpandedArchiveId] = useState<string | null>(null);
  const [confirmDeleteArchiveId, setConfirmDeleteArchiveId] = useState<string | null>(null);
  const [deletingArchiveId, setDeletingArchiveId] = useState<string | null>(null);

  const [toast, setToast] = useState('');

  useEffect(() => {
    setYearClassNameDraft(currentYearClassName);
    setSchoolYearDraft(selectedSchoolYear);
  }, [currentYearClassName, selectedSchoolYear]);

  useEffect(() => {
    setPinEnabledDraft(classSettings.parentPinEnabled);
    setArchivePeriodNameDraft(classSettings.currentPeriodName);
  }, [classSettings.parentPinEnabled, classSettings.currentPeriodName]);

  useEffect(() => {
    setPinDraft(teacherPin);
  }, [teacherPin]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3500);
  };

  const yearStudents = students;

  const enrichedStudents = useMemo(() => {
    return yearStudents
      .map((s) => ({
        student: s,
        risk: evaluateStudentRisk(s),
      }))
      .sort((a, b) => {
        const order = { needs_attention: 0, pending_verify: 1, on_track: 2, excellent: 3 };
        return order[a.risk.status] - order[b.risk.status];
      });
  }, [yearStudents]);

  const rankByStudentId = useMemo(() => {
    const sorted = [...yearStudents].sort((a, b) => {
      const scoreDiff = calculateStudentRankScore(b) - calculateStudentRankScore(a);
      if (scoreDiff !== 0) return scoreDiff;
      if (b.totalStars !== a.totalStars) return b.totalStars - a.totalStars;
      return b.avgAccuracy - a.avgAccuracy;
    });
    const map = new Map<string, number>();
    sorted.forEach((s, idx) => map.set(s.studentId, idx + 1));
    return map;
  }, [yearStudents]);

  const classWeakStats = useMemo(() => {
    const counts = new Map<string, number>();
    yearStudents.forEach((s) => {
      const uniqueWeak = new Set(s.weakTables);
      uniqueWeak.forEach((key) => {
        counts.set(key, (counts.get(key) || 0) + 1);
      });
    });
    return Array.from(counts.entries())
      .map(([tableKey, count]) => ({
        tableKey,
        label: formatTableKeyLabel(tableKey),
        count,
        pct: yearStudents.length > 0 ? Math.round((count / yearStudents.length) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 4);
  }, [yearStudents]);

  const filteredStudents = useMemo(() => {
    const normalize = (val: string) =>
      val
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .toLowerCase()
        .trim();
    const q = normalize(studentSearch);

    return enrichedStudents.filter(({ student, risk }) => {
      if (statusFilter !== 'all' && risk.status !== statusFilter) return false;
      if (groupFilter !== 'ALL' && student.groupName !== groupFilter) return false;
      if (q && !normalize(student.studentName).includes(q) && !normalize(student.groupName).includes(q)) {
        return false;
      }
      return true;
    });
  }, [enrichedStudents, statusFilter, groupFilter, studentSearch]);

  const kpis = useMemo(() => {
    const totalConfirmed = yearStudents.reduce((acc, s) => acc + s.confirmedSessions, 0);
    const totalMedals = yearStudents.reduce(
      (acc, s) => acc + s.diamondCount + s.goldCount + s.silverCount + s.bronzeCount,
      0
    );
    const attentionCount = enrichedStudents.filter(
      (e) => e.risk.status === 'needs_attention' || e.risk.status === 'pending_verify'
    ).length;
    return {
      totalStudents: yearStudents.length,
      totalConfirmed,
      totalMedals,
      attentionCount,
    };
  }, [yearStudents, enrichedStudents]);

  const pendingSessions = useMemo(
    () => sessions.filter((s) => s.status === 'pending_parent'),
    [sessions]
  );

  const toggleOp = (op: MathOperation) => {
    soundManager.playClick();
    setOperations((prev) => {
      if (prev.includes(op)) {
        return prev.length > 1 ? prev.filter((x) => x !== op) : prev;
      }
      return [...prev, op];
    });
  };

  const toggleTable = (t: number) => {
    soundManager.playClick();
    setTables((prev) => {
      if (prev.includes(t)) {
        return prev.length > 1 ? prev.filter((x) => x !== t) : prev;
      }
      return [...prev, t].sort((a, b) => a - b);
    });
  };

  const handlePrefillRemedial = (student: StudentSummary) => {
    soundManager.playClick();
    const weakOps = new Set<MathOperation>();
    const weakNums = new Set<number>();
    student.weakTables.forEach((k) => {
      const [op, num] = k.split('-');
      if (op === 'mul' || op === 'div') weakOps.add(op);
      const parsed = Number(num);
      if (parsed >= 2 && parsed <= 9) weakNums.add(parsed);
    });
    const nextOps = weakOps.size > 0 ? Array.from(weakOps) : (['mul', 'div'] as MathOperation[]);
    const nextNums = weakNums.size > 0 ? Array.from(weakNums).sort((a, b) => a - b) : [6, 7];

    setOperations(nextOps);
    setTables(nextNums);
    setGroupTarget(student.groupName);
    setQuestionCount(10);
    setTargetMinutes(4);
    setTitle(`Ôn tập cá thể hóa (${student.studentName}): Bảng ${nextNums.join(', ')}`);
    showToast(`Đã điền sẵn bài ôn tập cá thể hóa cho ${student.studentName} ở khung giao bài bên dưới.`);
  };

  const handlePrefillClassWeakTables = () => {
    if (classWeakStats.length === 0) return;
    soundManager.playClick();
    const opsSet = new Set<MathOperation>();
    const numsSet = new Set<number>();
    classWeakStats.slice(0, 3).forEach((item) => {
      const [opRaw, numRaw] = item.tableKey.split('-');
      if (opRaw === 'mul' || opRaw === 'div') opsSet.add(opRaw);
      const parsed = Number(numRaw);
      if (parsed >= 2 && parsed <= 9) numsSet.add(parsed);
    });
    const nextOps = opsSet.size > 0 ? Array.from(opsSet) : (['mul'] as MathOperation[]);
    const nextNums = numsSet.size > 0 ? Array.from(numsSet).sort((a, b) => a - b) : [6, 7];

    setOperations(nextOps);
    setTables(nextNums);
    setGroupTarget('Cả lớp');
    setQuestionCount(12);
    setTargetMinutes(4);
    setTitle(`Ôn tập trọng tâm cả lớp: Bảng ${nextNums.join(', ')}`);
    showToast(
      `Đã điền sẵn bài ôn các bảng lớp hay nhầm nhất (Bảng ${nextNums.join(', ')}) ở khung giao bài Zalo bên dưới!`
    );
  };

  const handleSubmitAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isTeacher) return;
    setCreating(true);
    try {
      const created = await onCreateAssignment({
        title,
        groupTarget,
        operations,
        tables,
        questionCount,
        targetSeconds: targetMinutes * 60,
        dueDate,
      });
      const zaloMsg = buildZaloAssignmentMessage(created, currentYearClassName);
      try {
        await navigator.clipboard.writeText(zaloMsg);
        setCopiedId(created.assignmentId);
        showToast('Đã tạo bài luyện mới và tự động sao chép tin nhắn Zalo nhóm lớp!');
      } catch {
        showToast('Đã tạo bài luyện mới! Bạn hãy bấm nút Sao chép tin nhắn Zalo để gửi lớp.');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể tạo bài luyện.');
    } finally {
      setCreating(false);
    }
  };

  const handleCopyAssignmentZalo = async (a: DailyAssignment) => {
    soundManager.playClick();
    const msg = buildZaloAssignmentMessage(a, currentYearClassName);
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedId(a.assignmentId);
      showToast('Đã sao chép mẫu tin nhắn + đường dẫn làm bài để dán vào Zalo nhóm lớp!');
      window.setTimeout(() => setCopiedId(null), 3000);
    } catch {
      showToast('Trình duyệt chặn sao chép tự động, vui lòng thử lại.');
    }
  };

  const handleExportCsv = () => {
    soundManager.playClick();
    const header = [
      'Ho ten hoc sinh',
      'To',
      'Buoi xac nhan',
      'Cho xac nhan',
      'Kim Cuong',
      'Vang',
      'Bac',
      'Dong',
      'Tong sao',
      'Chinh xac TB (%)',
      'Bang can on',
      'Trang thai theo doi',
      'Ghi chu giao vien',
    ];
    const rows = enrichedStudents.map(({ student: s, risk }) => [
      `"${s.studentName.replace(/"/g, '""')}"`,
      `"${s.groupName}"`,
      s.confirmedSessions,
      s.pendingSessions,
      s.diamondCount,
      s.goldCount,
      s.silverCount,
      s.bronzeCount,
      s.totalStars,
      s.avgAccuracy,
      `"${s.weakTables.map(formatTableKeyLabel).join('; ')}"`,
      `"${risk.label}"`,
      `"${(s.teacherNote || '').replace(/"/g, '""')}"`,
    ]);
    const csv = '\uFEFF' + [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const classSlug = currentYearClassName
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase();
    link.href = url;
    link.download = `so-huy-chuong-${classSlug || 'lop-3'}-${selectedSchoolYear}-${getTodayIsoDate()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleSendPraiseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!praiseTarget || !isTeacher) return;
    setSendingPraise(true);
    try {
      await onSendPraise(praiseTarget, {
        badgeType: praiseType,
        message: praiseMsg,
      });
      soundManager.playConfirmChime();
      showToast(`Đã gửi phiếu ${praiseType === 'needs_support' ? 'hỗ trợ' : 'khen thưởng'} tới ${praiseTarget.studentName}.`);
      setPraiseTarget(null);
      setPraiseMsg('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể gửi lời nhắn.');
    } finally {
      setSendingPraise(false);
    }
  };

  if (!isSignedIn) {
    return (
      <section className="max-w-xl mx-auto bg-white border-2 border-amber-200 rounded-3xl p-8 sm:p-10 text-center space-y-5">
        <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto">
          <Lock className="w-8 h-8 text-amber-600" />
        </div>
        <div className="space-y-2">
          <div className="text-xs font-bold text-amber-700">Khu vực bảo vệ · Chỉ dành cho Giáo viên</div>
          <h2 className="text-2xl font-extrabold text-slate-900">
            Đăng nhập Trang Giáo viên
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Học sinh và phụ huynh <strong>không cần đăng nhập</strong> và không thể truy cập khu vực
            này. Giáo viên chủ nhiệm vui lòng đăng nhập bằng tài khoản Google của mình để mở Sổ huy
            chương, nhập file danh sách lớp và giao bài tập Zalo.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onSignIn}
            className="min-h-[48px] px-6 py-3 text-sm font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-2xl transition-colors cursor-pointer whitespace-nowrap"
          >
            Đăng nhập tài khoản Giáo viên
          </button>
          <button
            type="button"
            onClick={onGoBackHome}
            className="min-h-[48px] px-5 py-3 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-2xl transition-colors cursor-pointer whitespace-nowrap"
          >
            Quay lại chọn trang
          </button>
        </div>
      </section>
    );
  }

  if (!isTeacher) {
    return (
      <section className="max-w-xl mx-auto bg-white border-2 border-rose-200 rounded-3xl p-8 sm:p-10 text-center space-y-5">
        <div className="w-16 h-16 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-8 h-8 text-rose-600" />
        </div>
        <div className="space-y-2">
          <div className="text-xs font-bold text-rose-700">Truy cập bị từ chối</div>
          <h2 className="text-2xl font-extrabold text-slate-900">
            Chỉ tài khoản Giáo viên mới được phép vào
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Tài khoản{' '}
            <strong className="font-mono-num text-slate-900">{signedInEmail || 'hiện tại'}</strong>{' '}
            không phải tài khoản Giáo viên chủ nhiệm. Học sinh và phụ huynh vui lòng sử dụng{' '}
            <strong>Trang Học sinh</strong> hoặc <strong>Trang Phụ huynh</strong> (không cần đăng
            nhập).
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onGoBackHome}
            className="min-h-[48px] px-6 py-3 text-sm font-bold text-white bg-sky-600 hover:bg-sky-700 rounded-2xl transition-colors cursor-pointer whitespace-nowrap"
          >
            Về Trang Học sinh / Phụ huynh
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 min-h-[48px] px-5 py-3 text-sm font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-2xl transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            Đăng xuất đổi tài khoản
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-8">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs font-bold text-amber-700 mb-0.5">
            {classSettings.currentPeriodName} · Năm học{' '}
            <span className="font-mono-num">{selectedSchoolYear}</span>
          </div>
          <h2 className="text-2xl font-bold text-slate-900">
            Sổ Huy Chương Điện Tử — {currentYearClassName}
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Tổng hợp kết quả đã được gia đình xác nhận, quản lý danh sách học sinh, lưu lịch sử
            từng đợt thi đua và gửi bài luyện ngắn qua Zalo nhóm lớp.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isTeacher && yearStudents.length < 3 && (
            <button
              type="button"
              disabled={seeding}
              onClick={async () => {
                setSeeding(true);
                try {
                  await onSeedDemoClass(selectedSchoolYear);
                  showToast(
                    `Đã khởi tạo dữ liệu mẫu ${currentYearClassName} năm học ${selectedSchoolYear} (6 học sinh & 2 bài luyện ngày).`
                  );
                } finally {
                  setSeeding(false);
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-sky-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-xl transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4" />
              {seeding ? 'Đang khởi tạo...' : 'Nạp lớp mẫu'}
            </button>
          )}

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Xuất Sổ CSV
          </button>

          {yearStudents.length > 0 && (
            <button
              type="button"
              onClick={() => {
                soundManager.playClick();
                setSaveArchiveBeforeReset(true);
                setArchivePeriodNameDraft(classSettings.currentPeriodName);
                setNextPeriodNameDraft('');
                setConfirmResetOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              Xóa bảng xếp hạng
            </button>
          )}

          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            Đăng xuất
          </button>
        </div>
      </div>

      {toast && (
        <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50 text-sm font-medium text-emerald-900">
          {toast}
        </div>
      )}

      {/* Single Start-of-Year Class Setup Card */}
      {isTeacher && (
        <div className="bg-white border-2 border-amber-200 rounded-2xl p-5 space-y-4">
          <div>
            <div className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Pencil className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Thiết lập lớp học đầu năm</span>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              Cô chỉ cần nhập tên lớp và năm học hiện tại một lần vào đầu năm (VD: Lớp 3A, Lớp 3B,
              Lớp 3C...). Tên lớp sẽ tự động cập nhật trên mọi trang của học sinh và phụ huynh.
            </p>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const trimmedName = yearClassNameDraft.trim();
              const trimmedYear = schoolYearDraft.trim();
              if (!trimmedName) {
                showToast('Vui lòng nhập tên lớp học (VD: Lớp 3B).');
                return;
              }
              if (
                trimmedYear.length < 4 ||
                trimmedYear.length > 20 ||
                !SCHEMA_LIMITS.schoolYearPattern.test(trimmedYear)
              ) {
                showToast('Năm học chỉ gồm chữ số và dấu gạch ngang (VD: 2026-2027).');
                return;
              }
              soundManager.playClick();
              setSavingYearClassName(true);
              try {
                await onSaveClassNameForYear(normalizeSchoolYear(trimmedYear), trimmedName);
                soundManager.playConfirmChime();
                showToast(
                  `Đã lưu thiết lập "${trimmedName}" · Năm học ${normalizeSchoolYear(trimmedYear)} và đồng bộ toàn ứng dụng!`
                );
              } catch (err) {
                showToast(
                  err instanceof Error ? err.message : 'Không thể lưu thiết lập lớp học.'
                );
              } finally {
                setSavingYearClassName(false);
              }
            }}
            className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
          >
            <div className="sm:col-span-5">
              <label
                htmlFor="yearly-class-name-input"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Tên lớp học
              </label>
              <input
                id="yearly-class-name-input"
                type="text"
                maxLength={40}
                required
                value={yearClassNameDraft}
                onChange={(e) => setYearClassNameDraft(e.target.value)}
                placeholder="VD: Lớp 3A, Lớp 3B, Lớp 3C..."
                className="w-full px-3.5 py-2.5 text-sm font-bold text-slate-900 bg-amber-50/50 border border-amber-300 rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div className="sm:col-span-4">
              <label
                htmlFor="yearly-school-year-input"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Năm học hiện tại
              </label>
              <input
                id="yearly-school-year-input"
                type="text"
                maxLength={20}
                required
                value={schoolYearDraft}
                onChange={(e) => setSchoolYearDraft(e.target.value)}
                placeholder="VD: 2026-2027"
                className="w-full px-3.5 py-2.5 text-sm font-mono-num font-bold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div className="sm:col-span-3">
              <button
                type="submit"
                disabled={savingYearClassName}
                className="w-full min-h-[42px] px-4 py-2.5 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 disabled:opacity-60 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
              >
                {savingYearClassName ? 'Đang lưu...' : 'Lưu thiết lập lớp'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 4-Column KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>Sĩ số tham gia</span>
            <Users className="w-4 h-4 text-sky-600" />
          </div>
          <div className="font-mono-num text-3xl font-bold text-slate-900">
            {kpis.totalStudents}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Học sinh {currentYearClassName}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>Buổi đã xác nhận</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="font-mono-num text-3xl font-bold text-emerald-700">
            {kpis.totalConfirmed}
          </div>
          <div className="text-xs text-slate-500 mt-1">Có phụ huynh nghe đọc</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>Huy chương đã trao</span>
            <Award className="w-4 h-4 text-amber-500" />
          </div>
          <div className="font-mono-num text-3xl font-bold text-amber-600">
            {kpis.totalMedals}
          </div>
          <div className="text-xs text-slate-500 mt-1">Đồng · Bạc · Vàng · Kim Cương</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>Cần hỗ trợ sớm</span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="font-mono-num text-3xl font-bold text-rose-700">
            {kpis.attentionCount}
          </div>
          <div className="text-xs text-slate-500 mt-1">Chậm tiến bộ hoặc chờ xác nhận</div>
        </div>
      </div>

      {/* Quick Direct Links for Zalo Group Sharing */}
      {isTeacher && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-sm font-bold text-slate-900">
              Đường dẫn từng trang riêng để ghim vào Zalo nhóm lớp
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Phụ huynh chỉ cần bấm đúng link Trang Phụ huynh sẽ mở thẳng giao diện chữ to, dễ xác
              nhận.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'link-hs', label: 'Chép link Trang Học sinh', query: '?page=hoc-sinh' },
              { id: 'link-ph', label: 'Chép link Trang Phụ huynh', query: '?page=phu-huynh' },
              { id: 'link-xh', label: 'Chép link Bảng xếp hạng', query: '?page=xep-hang' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={async () => {
                  soundManager.playClick();
                  const url = `${window.location.origin}${window.location.pathname}${item.query}`;
                  try {
                    await navigator.clipboard.writeText(url);
                    setCopiedId(item.id);
                    showToast(`Đã sao chép ${item.label.replace('Chép ', '')} để gửi nhóm Zalo!`);
                    window.setTimeout(() => setCopiedId(null), 2500);
                  } catch {
                    showToast('Không thể sao chép tự động trên trình duyệt này.');
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-sky-900 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
              >
                {copiedId === item.id ? (
                  <ClipboardCheck className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Parent PIN Anti-Self-Confirmation Settings Card */}
      {isTeacher && (
        <div className="bg-white border border-amber-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 max-w-xl">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <KeyRound className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Mã PIN Phụ huynh (Chống học sinh tự bấm xác nhận hộ)</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Bố/mẹ nhập đúng 4 chữ số này trên Trang Phụ huynh mới xác nhận được bài cho con. Cô có
              thể đổi mã bất kỳ lúc nào và chép gửi riêng vào nhóm Zalo phụ huynh.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={pinEnabledDraft}
                onChange={(e) => setPinEnabledDraft(e.target.checked)}
                className="w-4 h-4 accent-amber-600 cursor-pointer"
              />
              <span>Bật Mã PIN</span>
            </label>

            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              aria-label="Mã PIN 4 chữ số cho phụ huynh"
              value={pinDraft}
              onChange={(e) => setPinDraft(e.target.value.replace(/[^0-9]/g, '').slice(0, 4))}
              placeholder="3333"
              className="w-24 px-3 py-2 text-center font-mono-num text-sm font-extrabold tracking-[0.25em] bg-amber-50 border border-amber-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
            />

            <button
              type="button"
              disabled={savingPin}
              onClick={async () => {
                soundManager.playClick();
                setSavingPin(true);
                try {
                  await onSaveParentPin(pinEnabledDraft, pinDraft);
                  soundManager.playConfirmChime();
                  showToast(
                    pinEnabledDraft
                      ? `Đã lưu Mã PIN Phụ huynh mới: ${pinDraft} (đã đồng bộ ngay cho cả lớp).`
                      : 'Đã tạm tắt yêu cầu Mã PIN Phụ huynh.'
                  );
                } catch (err) {
                  showToast(err instanceof Error ? err.message : 'Không thể lưu Mã PIN.');
                } finally {
                  setSavingPin(false);
                }
              }}
              className="px-3.5 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 disabled:opacity-60 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              {savingPin ? 'Đang lưu...' : 'Lưu Mã PIN'}
            </button>

            <button
              type="button"
              onClick={async () => {
                soundManager.playClick();
                const msg = buildZaloParentPinNotice(
                  pinDraft || teacherPin,
                  currentYearClassName
                );
                try {
                  await navigator.clipboard.writeText(msg);
                  setCopiedId('pin-zalo');
                  showToast('Đã chép tin nhắn kèm Mã PIN Phụ huynh để dán vào nhóm Zalo lớp!');
                  window.setTimeout(() => setCopiedId(null), 2500);
                } catch {
                  showToast('Không thể sao chép tự động trên trình duyệt này.');
                }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedId === 'pin-zalo' ? (
                <ClipboardCheck className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              Chép gửi Zalo PH
            </button>
          </div>
        </div>
      )}

      {/* Teacher Student Roster File Import Box */}
      {isTeacher && (
        <RosterImportCard
          selectedYear={selectedSchoolYear}
          classNameForYear={currentYearClassName}
          existingCountInYear={yearStudents.length}
          onImport={onImportRoster}
        />
      )}

      {/* C2: Class-Wide Weak-Table Analytics Card */}
      {isTeacher && classWeakStats.length > 0 && (
        <div className="bg-white border border-rose-200 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <BarChart3 className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Thống kê các bảng cả lớp hay nhầm nhất
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Tổng hợp từ kết quả luyện tập thực tế của {yearStudents.length} học sinh năm học{' '}
                  {selectedSchoolYear}.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handlePrefillClassWeakTables}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              Tạo bài ôn cho cả lớp
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {classWeakStats.map((stat) => (
              <div
                key={stat.tableKey}
                className="p-3.5 rounded-xl bg-rose-50/50 border border-rose-100 space-y-2"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-900">{stat.label}</span>
                  <span className="font-mono-num font-bold text-rose-700">
                    {stat.count}/{yearStudents.length} em
                  </span>
                </div>
                <div className="w-full h-2 bg-rose-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-rose-500 rounded-full"
                    style={{ width: `${Math.max(8, stat.pct)}%` }}
                  />
                </div>
                <div className="text-[11px] text-slate-500 font-mono-num">
                  {stat.pct}% sĩ số cần ôn thêm
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Electronic Medal Ledger Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-bold text-base text-slate-900">
              Bảng tổng hợp Sổ huy chương & Phát hiện sớm ({filteredStudents.length}/{yearStudents.length})
            </h3>

            <div className="flex items-center p-1 bg-slate-100 rounded-xl overflow-x-auto">
              {[
                { id: 'all' as const, label: 'Tất cả' },
                { id: 'needs_attention' as const, label: 'Chậm tiến bộ' },
                { id: 'pending_verify' as const, label: 'Chờ phụ huynh' },
                { id: 'excellent' as const, label: 'Xuất sắc' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    soundManager.playClick();
                    setStatusFilter(tab.id);
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    statusFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* C2: Fast Student Name Search & Group Filter */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Tìm nhanh tên học sinh..."
                aria-label="Tìm nhanh tên học sinh trong sổ"
                className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div className="flex items-center p-1 bg-slate-100 rounded-xl overflow-x-auto">
              {(['ALL', ...GROUPS] as const).map((grp) => (
                <button
                  key={grp}
                  type="button"
                  onClick={() => {
                    soundManager.playClick();
                    setGroupFilter(grp);
                  }}
                  className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    groupFilter === grp
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {grp === 'ALL' ? 'Cả lớp' : grp}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* B3: Quick Add Single Student Bar */}
        {isTeacher && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newStudentName.trim()) return;
              soundManager.playClick();
              setAddingStudent(true);
              try {
                await onAddSingleStudent(selectedSchoolYear, newStudentName, newStudentGroup);
                soundManager.playConfirmChime();
                showToast(
                  `Đã thêm học sinh "${newStudentName.trim()}" (${newStudentGroup}) vào năm học ${selectedSchoolYear}.`
                );
                setNewStudentName('');
              } catch (err) {
                showToast(err instanceof Error ? err.message : 'Không thể thêm học sinh.');
              } finally {
                setAddingStudent(false);
              }
            }}
            className="px-5 py-3.5 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center gap-2.5"
          >
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 mr-1">
              <UserPlus className="w-4 h-4 text-emerald-600" />
              <span>Thêm nhanh 1 học sinh:</span>
            </div>
            <input
              type="text"
              maxLength={80}
              value={newStudentName}
              onChange={(e) => setNewStudentName(e.target.value)}
              placeholder="Nhập họ và tên học sinh mới..."
              className="flex-1 min-w-[200px] px-3 py-1.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <select
              aria-label="Chọn tổ học sinh mới"
              value={newStudentGroup}
              onChange={(e) => setNewStudentGroup(e.target.value as GroupName)}
              className="px-3 py-1.5 text-xs font-semibold bg-white border border-slate-200 rounded-xl cursor-pointer"
            >
              {GROUPS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={addingStudent || newStudentName.trim().length < 2}
              className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              {addingStudent ? 'Đang thêm...' : 'Thêm học sinh'}
            </button>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Học sinh</th>
                <th className="py-3 px-4">Phân loại tiến độ</th>
                <th className="py-3 px-4">Huy chương (KC / V / B / Đ)</th>
                <th className="py-3 px-4">Chính xác / Giờ TB</th>
                <th className="py-3 px-4">Bảng cần ôn thêm</th>
                {isTeacher && <th className="py-3 px-4 text-right">Thao tác (Sửa / Khen / Xóa)</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={isTeacher ? 6 : 5} className="py-8 text-center text-slate-500">
                    Không có học sinh nào trong nhóm lọc này.
                  </td>
                </tr>
              ) : (
                filteredStudents.map(({ student: s, risk }) => {
                  const isEditing = editingStudentId === s.studentId;
                  return (
                    <tr key={s.studentId} className="hover:bg-slate-50/60 align-top">
                      <td className="py-3.5 px-4">
                        {isEditing ? (
                          <div className="space-y-2 max-w-xs">
                            <input
                              type="text"
                              maxLength={80}
                              value={editStudentName}
                              onChange={(e) => setEditStudentName(e.target.value)}
                              className="w-full px-2.5 py-1.5 text-sm font-semibold border border-sky-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                            />
                            <div className="flex items-center gap-1.5">
                              <select
                                value={editStudentGroup}
                                onChange={(e) => setEditStudentGroup(e.target.value as GroupName)}
                                className="px-2.5 py-1 text-xs font-semibold border border-slate-200 rounded-lg bg-white cursor-pointer"
                              >
                                {GROUPS.map((g) => (
                                  <option key={g} value={g}>
                                    {g}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                disabled={savingEdit}
                                onClick={async () => {
                                  soundManager.playClick();
                                  setSavingEdit(true);
                                  try {
                                    await onUpdateStudentInfo(
                                      s.studentId,
                                      editStudentName,
                                      editStudentGroup
                                    );
                                    soundManager.playConfirmChime();
                                    setEditingStudentId(null);
                                    showToast(
                                      `Đã cập nhật "${editStudentName.trim()}" (${editStudentGroup}).`
                                    );
                                  } catch (err) {
                                    showToast(
                                      err instanceof Error
                                        ? err.message
                                        : 'Không thể cập nhật thông tin học sinh.'
                                    );
                                  } finally {
                                    setSavingEdit(false);
                                  }
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 rounded-lg cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Lưu
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingStudentId(null)}
                                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                                Hủy
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="font-semibold text-slate-900">{s.studentName}</div>
                            <div className="text-xs text-slate-500">
                              {s.groupName} · {s.confirmedSessions} buổi xác nhận
                              {s.pendingSessions > 0 ? ` · ${s.pendingSessions} chờ PH` : ''}
                            </div>
                            {s.teacherNote && (
                              <div className="text-xs text-sky-800 mt-1 max-w-xs">
                                Ghi chú: {s.teacherNote}
                              </div>
                            )}
                          </>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <div
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                            risk.status === 'needs_attention'
                              ? 'text-rose-700'
                              : risk.status === 'pending_verify'
                              ? 'text-amber-700'
                              : risk.status === 'excellent'
                              ? 'text-emerald-700'
                              : 'text-sky-700'
                          }`}
                        >
                          {risk.status === 'needs_attention' ? (
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          ) : risk.status === 'pending_verify' ? (
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>{risk.label}</span>
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 max-w-xs">{risk.reason}</div>
                      </td>

                      <td className="py-3.5 px-4 font-mono-num text-xs">
                        <div className="font-bold text-slate-800">
                          <span className="text-sky-700">{s.diamondCount} KC</span> ·{' '}
                          <span className="text-amber-600">{s.goldCount} V</span> ·{' '}
                          <span className="text-slate-600">{s.silverCount} B</span> ·{' '}
                          <span className="text-orange-700">{s.bronzeCount} Đ</span>
                        </div>
                        <div className="text-amber-600 font-semibold mt-0.5">{s.totalStars} ★</div>
                      </td>

                      <td className="py-3.5 px-4 font-mono-num text-xs text-slate-700">
                        <div className="font-bold text-sm text-slate-900">{s.avgAccuracy}%</div>
                        <div className="text-slate-500">
                          {s.avgDurationSec > 0 ? formatDuration(s.avgDurationSec) : '—'}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-xs text-slate-700">
                        {s.weakTables.length > 0 ? (
                          <span className="text-rose-700 font-medium">
                            {s.weakTables.map(formatTableKeyLabel).join(', ')}
                          </span>
                        ) : (
                          <span className="text-emerald-700">Thuộc đều các bảng</span>
                        )}
                      </td>

                      {isTeacher && (
                        <td className="py-3.5 px-4 text-right space-y-1.5">
                          <div className="flex flex-wrap justify-end gap-1.5">
                            {!isEditing && (
                              <button
                                type="button"
                                onClick={() => {
                                  soundManager.playClick();
                                  setEditingStudentId(s.studentId);
                                  setEditStudentName(s.studentName);
                                  setEditStudentGroup(s.groupName);
                                  setConfirmDeleteId(null);
                                }}
                                aria-label={`Sửa ${s.studentName}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                Sửa
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                soundManager.playClick();
                                setPraiseTarget(s);
                                setPraiseType(
                                  risk.status === 'needs_attention' ? 'needs_support' : 'star_effort'
                                );
                                setPraiseMsg(
                                  risk.status === 'needs_attention'
                                    ? `Con cố gắng ôn kỹ lại ${
                                        s.weakTables.length > 0
                                          ? s.weakTables.slice(0, 2).map(formatTableKeyLabel).join(', ')
                                          : 'bảng nhân chia'
                                      } 3 phút mỗi tối cùng bố mẹ nhé!`
                                    : 'Cô khen con chăm chỉ luyện tập và đọc bảng rất thuộc cho bố mẹ nghe!'
                                );
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <HeartHandshake className="w-3.5 h-3.5" />
                              Khen / Nhắn
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                soundManager.playClick();
                                setCertificateTarget({
                                  student: s,
                                  rank: rankByStudentId.get(s.studentId),
                                });
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Printer className="w-3.5 h-3.5 text-amber-600" />
                              Phiếu khen
                            </button>

                            {s.weakTables.length > 0 && (
                              <button
                                type="button"
                                onClick={() => handlePrefillRemedial(s)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-sky-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                              >
                                Tạo bài ôn
                              </button>
                            )}

                            {confirmDeleteId === s.studentId ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={deletingId === s.studentId}
                                  onClick={async () => {
                                    soundManager.playClick();
                                    setDeletingId(s.studentId);
                                    try {
                                      await onDeleteStudent(s.studentId);
                                      setConfirmDeleteId(null);
                                      showToast(
                                        `Đã xóa ${s.studentName} khỏi danh sách năm học ${selectedSchoolYear}.`
                                      );
                                    } finally {
                                      setDeletingId(null);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  {deletingId === s.studentId ? 'Đang xóa...' : 'Xác nhận xóa'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    soundManager.playClick();
                                    setConfirmDeleteId(null);
                                  }}
                                  className="px-2 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  Hủy
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  soundManager.playClick();
                                  setConfirmDeleteId(s.studentId);
                                }}
                                aria-label={`Xóa ${s.studentName}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Xóa
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* B4: Saved Period Archives History Card */}
      {isTeacher && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Archive className="w-5 h-5 text-sky-600" />
              <h3 className="text-base font-bold text-slate-900">
                Lịch sử các đợt thi đua đã lưu ({periodArchives.length})
              </h3>
            </div>
            <span className="text-xs text-slate-500">
              Tự động chụp lưu mỗi khi cô chốt đợt cũ & xóa bảng xếp hạng
            </span>
          </div>

          {periodArchives.length === 0 ? (
            <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200/70 rounded-xl p-4">
              Chưa có đợt thi đua cũ nào được lưu. Khi cô bấm <strong>Xóa bảng xếp hạng</strong> để
              sang tháng/học kì mới, hệ thống sẽ tự động lưu bảng vàng đợt cũ vào đây để cô tra cứu
              và xuất Excel bất cứ lúc nào.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {periodArchives.map((arc) => {
                const isExpanded = expandedArchiveId === arc.archiveId;
                const top3Text = arc.standings
                  .slice(0, 3)
                  .map((st, idx) => `#${idx + 1} ${st.studentName} (${st.rankScore}đ)`)
                  .join(' · ');

                return (
                  <div key={arc.archiveId} className="py-3.5 first:pt-0 last:pb-0 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-slate-900">
                          {arc.periodName}{' '}
                          <span className="text-xs font-semibold text-slate-500">
                            · {arc.classDisplayName} · Năm học {arc.schoolYear}
                          </span>
                        </div>
                        <div className="text-xs text-slate-600 mt-0.5">
                          {arc.totalStudents} HS · {arc.totalConfirmedSessions} buổi xác nhận ·{' '}
                          {arc.totalMedals} huy chương · {arc.totalStars} ★
                        </div>
                        {top3Text && (
                          <div className="text-xs text-amber-800 font-medium mt-0.5">
                            Top 3: {top3Text}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            soundManager.playClick();
                            setExpandedArchiveId(isExpanded ? null : arc.archiveId);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-sky-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg cursor-pointer whitespace-nowrap"
                        >
                          {isExpanded ? (
                            <>
                              <ChevronUp className="w-3.5 h-3.5" />
                              Thu gọn
                            </>
                          ) : (
                            <>
                              <ChevronDown className="w-3.5 h-3.5" />
                              Xem bảng điểm
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            soundManager.playClick();
                            exportPeriodArchiveCsv(arc);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg cursor-pointer whitespace-nowrap"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Xuất CSV
                        </button>

                        {confirmDeleteArchiveId === arc.archiveId ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={deletingArchiveId === arc.archiveId}
                              onClick={async () => {
                                soundManager.playClick();
                                setDeletingArchiveId(arc.archiveId);
                                try {
                                  await onDeletePeriodArchive(arc.archiveId);
                                  setConfirmDeleteArchiveId(null);
                                  showToast(`Đã xóa bản lưu đợt "${arc.periodName}".`);
                                } finally {
                                  setDeletingArchiveId(null);
                                }
                              }}
                              className="px-2.5 py-1.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-60 rounded-lg cursor-pointer whitespace-nowrap"
                            >
                              {deletingArchiveId === arc.archiveId ? 'Đang xóa...' : 'Xác nhận xóa'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteArchiveId(null)}
                              className="px-2 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                            >
                              Hủy
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              soundManager.playClick();
                              setConfirmDeleteArchiveId(arc.archiveId);
                            }}
                            aria-label={`Xóa bản lưu ${arc.periodName}`}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {isExpanded && arc.standings.length > 0 && (
                      <div className="overflow-x-auto border border-slate-200 rounded-xl">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                              <th className="py-2 px-3 w-12">Hạng</th>
                              <th className="py-2 px-3">Học sinh</th>
                              <th className="py-2 px-3">Tổ</th>
                              <th className="py-2 px-3">Buổi</th>
                              <th className="py-2 px-3">Huy chương (KC/V/B/Đ)</th>
                              <th className="py-2 px-3 text-right">Sao</th>
                              <th className="py-2 px-3 text-right">Điểm</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {arc.standings.map((st, idx) => (
                              <tr key={`${st.studentName}-${idx}`}>
                                <td className="py-2 px-3 font-mono-num font-bold text-slate-700">
                                  #{idx + 1}
                                </td>
                                <td className="py-2 px-3 font-semibold text-slate-900">
                                  {st.studentName}
                                </td>
                                <td className="py-2 px-3 text-slate-600">{st.groupName}</td>
                                <td className="py-2 px-3 font-mono-num text-slate-700">
                                  {st.confirmedSessions}
                                </td>
                                <td className="py-2 px-3 font-mono-num text-slate-700">
                                  {st.diamondCount}/{st.goldCount}/{st.silverCount}/{st.bronzeCount}
                                </td>
                                <td className="py-2 px-3 text-right font-mono-num font-bold text-amber-600">
                                  {st.totalStars} ★
                                </td>
                                <td className="py-2 px-3 text-right font-mono-num font-extrabold text-slate-900">
                                  {st.rankScore}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Inline Praise / Support Composer Modal */}
      {praiseTarget && isTeacher && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSendPraiseSubmit}
            className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <h3 className="text-base font-bold text-slate-900">
              Gửi lời khen / hỗ trợ tới {praiseTarget.studentName}
            </h3>

            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'star_effort' as const, label: 'Khen chăm chỉ' },
                { id: 'fast_progress' as const, label: 'Tiến bộ vượt bậc' },
                { id: 'champion' as const, label: `Gương mẫu ${currentYearClassName}` },
                { id: 'needs_support' as const, label: 'Nhắc ôn tập thêm' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPraiseType(opt.id)}
                  className={`px-3 py-2 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
                    praiseType === opt.id
                      ? 'bg-sky-600 text-white border-sky-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nội dung gửi vào Sổ huy chương
              </label>
              <textarea
                rows={3}
                maxLength={300}
                required
                value={praiseMsg}
                onChange={(e) => setPraiseMsg(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setPraiseTarget(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={sendingPraise}
                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-xl cursor-pointer"
              >
                {sendingPraise ? 'Đang gửi...' : 'Lưu vào Sổ huy chương'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Reset Entire Leaderboard Modal (with Auto-Archive Snapshot) */}
      {confirmResetOpen && isTeacher && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border-2 border-rose-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Chốt đợt cũ & Xóa bảng xếp hạng cho đợt mới?
                </h3>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  Toàn bộ <strong>sao thưởng, 4 loại huy chương, số buổi luyện và lịch sử bài làm</strong> của{' '}
                  <strong>{yearStudents.length} học sinh</strong> (năm học{' '}
                  <span className="font-mono-num font-bold">{selectedSchoolYear}</span>) sẽ đặt lại về{' '}
                  <strong>0</strong>. Danh sách tên học sinh và tổ vẫn được giữ nguyên.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-950 cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveArchiveBeforeReset}
                  onChange={(e) => setSaveArchiveBeforeReset(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-sky-600 cursor-pointer shrink-0"
                />
                <span>
                  <strong>Tự động lưu bản chốt lịch sử đợt cũ</strong> vào mục Lịch sử thi đua trước
                  khi xóa.
                </span>
              </label>

              {saveArchiveBeforeReset && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tên đợt cũ để lưu lịch sử
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={archivePeriodNameDraft}
                    onChange={(e) => setArchivePeriodNameDraft(e.target.value)}
                    placeholder="VD: Tháng 10, Học kì I..."
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tên đợt thi đua mới (tùy chọn)
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={nextPeriodNameDraft}
                  onChange={(e) => setNextPeriodNameDraft(e.target.value)}
                  placeholder="VD: Tháng 11, Học kì II..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
            </div>

            <div className="pt-1 border-t border-slate-100 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleExportCsv}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-sky-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-xl transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Tải thêm file CSV đợt cũ về máy (Tùy chọn)
              </button>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={resettingBoard}
                  onClick={() => setConfirmResetOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={resettingBoard}
                  onClick={async () => {
                    setResettingBoard(true);
                    try {
                      const res = await onResetLeaderboard({
                        saveArchive: saveArchiveBeforeReset,
                        archivePeriodName:
                          archivePeriodNameDraft.trim() || classSettings.currentPeriodName,
                        nextPeriodName: nextPeriodNameDraft.trim(),
                      });
                      soundManager.playConfirmChime();
                      setConfirmResetOpen(false);
                      showToast(
                        res.archivedName
                          ? `Đã lưu lịch sử "${res.archivedName}" và đặt lại bảng xếp hạng cho ${res.resetStudents} học sinh về 0!`
                          : `Đã đặt lại bảng xếp hạng cho ${res.resetStudents} học sinh (năm học ${selectedSchoolYear}) về 0!`
                      );
                    } catch (err) {
                      showToast(
                        err instanceof Error ? err.message : 'Không thể đặt lại bảng xếp hạng.'
                      );
                    } finally {
                      setResettingBoard(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-60 rounded-xl cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {resettingBoard ? 'Đang xử lý...' : 'Xác nhận chốt & đặt lại'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Pending Parent Confirmations Queue (Teacher Visibility) */}
      {isTeacher && pendingSessions.length > 0 && (
        <div className="bg-white border border-amber-200 rounded-2xl p-5">
          <h3 className="text-base font-bold text-slate-900 mb-3">
            Bài luyện đang chờ Phụ huynh xác nhận ({pendingSessions.length})
          </h3>
          <div className="divide-y divide-slate-100">
            {pendingSessions.slice(0, 6).map((sess) => (
              <div
                key={sess.sessionId}
                className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
              >
                <div>
                  <span className="font-semibold text-slate-900">{sess.studentName}</span>
                  <span className="text-slate-400 mx-2">·</span>
                  <span className="text-slate-600">{sess.assignmentTitle}</span>
                  <span className="text-slate-400 mx-2">·</span>
                  <span className="font-mono-num text-xs text-slate-600">
                    {sess.accuracy}% · {MEDAL_INFO[sess.medalTier].shortLabel} · Mã {sess.confirmCode}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenSessionVerify(sess)}
                  className="px-3 py-1.5 text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  Xem phiếu & Xác nhận
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Two-Column Daily Zalo Assignment Creator & Active List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {isTeacher && (
          <form
            onSubmit={handleSubmitAssignment}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <PlusCircle className="w-5 h-5 text-sky-600" />
              <h3 className="font-bold text-base text-slate-900">
                Giao bài luyện ngắn (3–5 phút) qua Zalo
              </h3>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tên nhiệm vụ ngày
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nhóm nhận bài
                </label>
                <select
                  value={groupTarget}
                  onChange={(e) => setGroupTarget(e.target.value as AssignmentTarget)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  {ASSIGNMENT_TARGETS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Hạn hoàn thành
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Phép tính
              </label>
              <div className="flex gap-2">
                {(
                  [
                    { id: 'mul', label: 'Bảng nhân (×)' },
                    { id: 'div', label: 'Bảng chia (:)' },
                  ] as const
                ).map((op) => (
                  <button
                    key={op.id}
                    type="button"
                    onClick={() => toggleOp(op.id)}
                    className={`flex-1 py-2 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
                      operations.includes(op.id)
                        ? 'bg-sky-600 text-white border-sky-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {op.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Chọn các bảng (2 đến 9)
              </label>
              <div className="grid grid-cols-4 gap-2">
                {ALL_TABLES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => toggleTable(t)}
                    className={`py-2 text-xs font-mono-num font-bold rounded-xl border transition-colors cursor-pointer ${
                      tables.includes(t)
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    Bảng {t}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Số câu: <span className="font-mono-num">{questionCount}</span> câu
                </label>
                <input
                  type="range"
                  min={8}
                  max={20}
                  step={2}
                  value={questionCount}
                  onChange={(e) => setQuestionCount(Number(e.target.value))}
                  className="w-full accent-sky-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Thời lượng mục tiêu: <span className="font-mono-num">{targetMinutes}</span> phút
                </label>
                <input
                  type="range"
                  min={3}
                  max={5}
                  step={1}
                  value={targetMinutes}
                  onChange={(e) => setTargetMinutes(Number(e.target.value))}
                  className="w-full accent-sky-600"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={creating}
              className="w-full py-2.5 text-sm font-bold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
            >
              {creating ? 'Đang tạo nhiệm vụ...' : 'Tạo bài luyện & Sao chép gửi Zalo'}
            </button>
          </form>
        )}

        {/* Published Assignments with 1-Click Zalo Copy */}
        <div
          className={`${
            isTeacher ? 'lg:col-span-7' : 'lg:col-span-12'
          } bg-white border border-slate-200 rounded-2xl p-6`}
        >
          <div className="flex items-center gap-2 mb-4">
            <MessageCircle className="w-5 h-5 text-sky-600" />
            <h3 className="font-bold text-base text-slate-900">
              Danh sách nhiệm vụ đã gửi nhóm Zalo ({assignments.length})
            </h3>
          </div>

          {assignments.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              Chưa có nhiệm vụ ngày nào. Giáo viên hãy tạo một bài luyện ngắn 3–5 phút để gửi vào
              Zalo nhóm lớp!
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {assignments.map((a) => (
                <div
                  key={a.assignmentId}
                  className={`py-4 first:pt-0 last:pb-0 flex flex-wrap items-start justify-between gap-4 ${
                    a.isActive ? '' : 'opacity-65'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">{a.title}</span>
                      <span
                        className={`text-xs font-semibold ${
                          a.isActive ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        · {a.isActive ? 'Đang mở cho HS' : 'Đã tạm ẩn'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      {a.groupTarget} ·{' '}
                      {a.operations.map((o) => (o === 'mul' ? 'Nhân' : 'Chia')).join(' & ')} bảng{' '}
                      <span className="font-mono-num font-semibold text-slate-700">
                        {a.tables.join(', ')}
                      </span>{' '}
                      · <span className="font-mono-num">{a.questionCount}</span> câu ·{' '}
                      <span className="font-mono-num">{Math.round(a.targetSeconds / 60)}</span> phút
                      · Hạn {a.dueDate}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {isTeacher && (
                      <button
                        type="button"
                        disabled={togglingAssignmentId === a.assignmentId}
                        onClick={async () => {
                          soundManager.playClick();
                          setTogglingAssignmentId(a.assignmentId);
                          try {
                            await onToggleAssignmentActive(a.assignmentId, !a.isActive);
                            showToast(
                              a.isActive
                                ? `Đã tạm ẩn bài "${a.title}" khỏi Trang Học sinh.`
                                : `Đã mở lại bài "${a.title}" trên Trang Học sinh.`
                            );
                          } catch (err) {
                            showToast(
                              err instanceof Error
                                ? err.message
                                : 'Không thể đổi trạng thái bài luyện.'
                            );
                          } finally {
                            setTogglingAssignmentId(null);
                          }
                        }}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                          a.isActive
                            ? 'text-slate-700 bg-slate-50 hover:bg-slate-100 border-slate-200'
                            : 'text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border-emerald-200'
                        }`}
                      >
                        {a.isActive ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            Tạm ẩn
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            Mở lại
                          </>
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleCopyAssignmentZalo(a)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {copiedId === a.assignmentId ? (
                        <>
                          <ClipboardCheck className="w-3.5 h-3.5" />
                          Đã sao chép
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Chép gửi Zalo
                        </>
                      )}
                    </button>

                    {isTeacher && (
                      <button
                        type="button"
                        onClick={() => onDeleteAssignment(a.assignmentId)}
                        aria-label="Xóa nhiệm vụ"
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Printable Reward Certificate Modal */}
      {certificateTarget && (
        <CertificateModal
          student={certificateTarget.student}
          classDisplayName={currentYearClassName}
          schoolYear={selectedSchoolYear}
          periodName={classSettings.currentPeriodName}
          rankPosition={certificateTarget.rank}
          onClose={() => setCertificateTarget(null)}
        />
      )}
    </section>
  );
}
