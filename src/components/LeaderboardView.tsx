import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Award,
  Download,
  Printer,
  RotateCcw,
  Trophy,
} from 'lucide-react';
import {
  GROUPS,
  getClassNameForYear,
  type ClassSettings,
  type GroupName,
  type MedalTier,
  type PeriodArchive,
  type ResetLeaderboardOptions,
  type StudentSummary,
} from '../types';
import {
  MEDAL_INFO,
  calculateStudentRankScore,
  exportPeriodArchiveCsv,
  formatDuration,
} from '../utils/mathEngine';
import { soundManager } from '../utils/sound';
import { CertificateModal } from './CertificateModal';
import { MedalBadge } from './MedalBadge';

interface LeaderboardViewProps {
  students: StudentSummary[];
  classSettings: ClassSettings;
  periodArchives: PeriodArchive[];
  currentStudentId?: string;
  isTeacher: boolean;
  selectedSchoolYear: string;
  onResetLeaderboard: (
    options: ResetLeaderboardOptions
  ) => Promise<{ resetStudents: number; clearedSessions: number; archivedName?: string }>;
}

export function LeaderboardView({
  students,
  classSettings,
  periodArchives,
  currentStudentId,
  isTeacher,
  selectedSchoolYear,
  onResetLeaderboard,
}: LeaderboardViewProps) {
  const [boardTab, setBoardTab] = useState<'current' | 'archives'>('current');
  const [selectedArchiveId, setSelectedArchiveId] = useState<string>('');
  const [groupFilter, setGroupFilter] = useState<'ALL' | GroupName>('ALL');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saveArchiveBeforeReset, setSaveArchiveBeforeReset] = useState(true);
  const [archivePeriodName, setArchivePeriodName] = useState(classSettings.currentPeriodName);
  const [nextPeriodName, setNextPeriodName] = useState('');
  const [resetting, setResetting] = useState(false);
  const [notice, setNotice] = useState('');
  const [certificateTarget, setCertificateTarget] = useState<{
    student: StudentSummary;
    rank: number;
  } | null>(null);

  const yearClassName = useMemo(
    () => getClassNameForYear(classSettings, selectedSchoolYear),
    [classSettings, selectedSchoolYear]
  );

  useEffect(() => {
    setArchivePeriodName(classSettings.currentPeriodName);
  }, [classSettings.currentPeriodName]);

  const ranked = useMemo(() => {
    return students
      .filter((s) => (groupFilter === 'ALL' ? true : s.groupName === groupFilter))
      .map((s) => ({
        ...s,
        rankScore: calculateStudentRankScore(s),
        totalMedals: s.diamondCount + s.goldCount + s.silverCount + s.bronzeCount,
      }))
      .sort((a, b) => {
        if (b.rankScore !== a.rankScore) return b.rankScore - a.rankScore;
        if (b.totalStars !== a.totalStars) return b.totalStars - a.totalStars;
        return b.avgAccuracy - a.avgAccuracy;
      });
  }, [students, groupFilter]);

  const yearStudentCount = students.length;

  const activeArchive = useMemo(() => {
    if (periodArchives.length === 0) return null;
    if (selectedArchiveId) {
      const found = periodArchives.find((a) => a.archiveId === selectedArchiveId);
      if (found) return found;
    }
    return periodArchives[0];
  }, [periodArchives, selectedArchiveId]);

  const openResetModal = () => {
    soundManager.playClick();
    setSaveArchiveBeforeReset(true);
    setArchivePeriodName(classSettings.currentPeriodName);
    setNextPeriodName('');
    setConfirmOpen(true);
  };

  const handleConfirmReset = async () => {
    setResetting(true);
    try {
      const res = await onResetLeaderboard({
        saveArchive: saveArchiveBeforeReset,
        archivePeriodName: archivePeriodName.trim() || classSettings.currentPeriodName,
        nextPeriodName: nextPeriodName.trim(),
      });
      soundManager.playConfirmChime();
      setConfirmOpen(false);
      setNotice(
        res.archivedName
          ? `Đã lưu Bảng vàng "${res.archivedName}" và đặt lại điểm của ${res.resetStudents} học sinh về 0 để bắt đầu đợt mới.`
          : `Đã xóa toàn bộ điểm & huy chương của ${res.resetStudents} học sinh (năm học ${selectedSchoolYear}) để bắt đầu đợt xếp hạng mới.`
      );
      window.setTimeout(() => setNotice(''), 6500);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Không thể đặt lại bảng xếp hạng.');
    } finally {
      setResetting(false);
    }
  };

  const medalTiers: MedalTier[] = ['bronze', 'silver', 'gold', 'diamond'];

  return (
    <section className="space-y-8">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs font-bold text-amber-700 mb-0.5">
            {classSettings.currentPeriodName} · Năm học {selectedSchoolYear}
          </div>
          <h2 className="text-2xl font-bold text-slate-900">
            Bảng Xếp Hạng Thi Đua {yearClassName}
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Chỉ tính điểm sao và huy chương từ các buổi luyện tập đã được phụ huynh xác nhận đọc
            bảng chính thức.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {periodArchives.length > 0 && (
            <div className="flex items-center p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  soundManager.playClick();
                  setBoardTab('current');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  boardTab === 'current'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Trophy className="w-3.5 h-3.5 text-amber-500" />
                Đợt hiện tại
              </button>
              <button
                type="button"
                onClick={() => {
                  soundManager.playClick();
                  setBoardTab('archives');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  boardTab === 'archives'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Archive className="w-3.5 h-3.5 text-sky-600" />
                Bảng vàng đợt trước ({periodArchives.length})
              </button>
            </div>
          )}

          {boardTab === 'current' && (
            <>
              <div className="flex items-center p-1 bg-slate-100 rounded-xl overflow-x-auto">
                {(['ALL', ...GROUPS] as const).map((grp) => (
                  <button
                    key={grp}
                    type="button"
                    onClick={() => {
                      soundManager.playClick();
                      setGroupFilter(grp);
                    }}
                    className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                      groupFilter === grp
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {grp === 'ALL' ? 'Cả lớp' : grp}
                  </button>
                ))}
              </div>

              {isTeacher && yearStudentCount > 0 && (
                <button
                  type="button"
                  onClick={openResetModal}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Xóa bảng xếp hạng (Đợt mới)
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {notice && (
        <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50 text-sm font-medium text-emerald-900">
          {notice}
        </div>
      )}

      {boardTab === 'archives' && activeArchive ? (
        <div className="space-y-6">
          {/* Archive Selector Bar */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {periodArchives.map((arc) => (
                <button
                  key={arc.archiveId}
                  type="button"
                  onClick={() => {
                    soundManager.playClick();
                    setSelectedArchiveId(arc.archiveId);
                  }}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-xl border transition-colors cursor-pointer whitespace-nowrap ${
                    activeArchive.archiveId === arc.archiveId
                      ? 'bg-sky-600 text-white border-sky-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {arc.periodName} ({arc.schoolYear})
                </button>
              ))}
            </div>

            {isTeacher && (
              <button
                type="button"
                onClick={() => {
                  soundManager.playClick();
                  exportPeriodArchiveCsv(activeArchive);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Xuất CSV đợt này
              </button>
            )}
          </div>

          {/* Archive Summary Banner */}
          <div className="bg-gradient-to-r from-amber-50 via-white to-sky-50 border border-amber-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-bold text-amber-700">
                Bảng vàng lưu trữ · {activeArchive.classDisplayName} · Năm học{' '}
                {activeArchive.schoolYear}
              </div>
              <h3 className="text-xl font-extrabold text-slate-900 mt-0.5">
                {activeArchive.periodName}
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-6 text-xs">
              <div>
                <span className="text-slate-500 block">Sĩ số</span>
                <strong className="font-mono-num text-base text-slate-900">
                  {activeArchive.totalStudents} HS
                </strong>
              </div>
              <div>
                <span className="text-slate-500 block">Buổi xác nhận</span>
                <strong className="font-mono-num text-base text-emerald-700">
                  {activeArchive.totalConfirmedSessions}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 block">Huy chương</span>
                <strong className="font-mono-num text-base text-sky-700">
                  {activeArchive.totalMedals}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 block">Tổng sao lớp</span>
                <strong className="font-mono-num text-base text-amber-600">
                  {activeArchive.totalStars} ★
                </strong>
              </div>
            </div>
          </div>

          {/* Archive Full Standings Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                    <th className="py-3.5 px-4 w-16">Hạng</th>
                    <th className="py-3.5 px-4">Học sinh</th>
                    <th className="py-3.5 px-4">Buổi chính thức</th>
                    <th className="py-3.5 px-4">Kim Cương</th>
                    <th className="py-3.5 px-4">Vàng</th>
                    <th className="py-3.5 px-4">Bạc</th>
                    <th className="py-3.5 px-4">Đồng</th>
                    <th className="py-3.5 px-4 text-right">Tổng sao</th>
                    <th className="py-3.5 px-4 text-right">Điểm thi đua</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {activeArchive.standings.map((st, idx) => (
                    <tr key={`${st.studentName}-${idx}`} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4 font-mono-num font-bold text-slate-700">
                        #{idx + 1}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{st.studentName}</div>
                        <div className="text-xs text-slate-500">
                          {st.groupName} · Chính xác TB {st.avgAccuracy}%
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono-num text-slate-700">
                        {st.confirmedSessions} buổi
                      </td>
                      <td className="py-3 px-4 font-mono-num font-semibold text-sky-700">
                        {st.diamondCount}
                      </td>
                      <td className="py-3 px-4 font-mono-num font-semibold text-amber-600">
                        {st.goldCount}
                      </td>
                      <td className="py-3 px-4 font-mono-num font-semibold text-slate-600">
                        {st.silverCount}
                      </td>
                      <td className="py-3 px-4 font-mono-num font-semibold text-orange-700">
                        {st.bronzeCount}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num font-bold text-amber-600">
                        {st.totalStars} ★
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num font-extrabold text-slate-900">
                        {st.rankScore}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : ranked.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-600">
          Chưa có dữ liệu học sinh trong năm học {selectedSchoolYear}. Hãy hoàn thành bài luyện và
          nhờ phụ huynh xác nhận để lên bảng xếp hạng!
        </div>
      ) : (
        /* Full Ranking Table */
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                    <th className="py-3.5 px-4 w-16">Hạng</th>
                    <th className="py-3.5 px-4">Học sinh</th>
                    <th className="py-3.5 px-4">Buổi chính thức</th>
                    <th className="py-3.5 px-4">Kim Cương</th>
                    <th className="py-3.5 px-4">Vàng</th>
                    <th className="py-3.5 px-4">Bạc</th>
                    <th className="py-3.5 px-4">Đồng</th>
                    <th className="py-3.5 px-4 text-right">Tổng sao</th>
                    <th className="py-3.5 px-4 text-right">Điểm thi đua</th>
                    <th className="py-3.5 px-4 text-right">Phiếu khen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {ranked.map((student, idx) => {
                    const isMe = student.studentId === currentStudentId;
                    return (
                      <tr
                        key={student.studentId}
                        className={isMe ? 'bg-sky-50/50' : 'hover:bg-slate-50/60'}
                      >
                        <td className="py-3.5 px-4 font-mono-num font-bold text-slate-700">
                          #{idx + 1}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-900">
                            {student.studentName}
                            {isMe && (
                              <span className="ml-2 text-xs font-semibold text-sky-700">
                                (Hồ sơ của bạn)
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500">
                            {student.groupName} · Chính xác TB {student.avgAccuracy}% ·{' '}
                            {student.avgDurationSec > 0
                              ? formatDuration(student.avgDurationSec)
                              : 'Chưa có'}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-mono-num text-slate-700">
                          {student.confirmedSessions} buổi
                        </td>
                        <td className="py-3.5 px-4 font-mono-num font-semibold text-sky-700">
                          {student.diamondCount}
                        </td>
                        <td className="py-3.5 px-4 font-mono-num font-semibold text-amber-600">
                          {student.goldCount}
                        </td>
                        <td className="py-3.5 px-4 font-mono-num font-semibold text-slate-600">
                          {student.silverCount}
                        </td>
                        <td className="py-3.5 px-4 font-mono-num font-semibold text-orange-700">
                          {student.bronzeCount}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono-num font-bold text-amber-600">
                          {student.totalStars} ★
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono-num font-extrabold text-slate-900">
                          {student.rankScore}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          {student.confirmedSessions > 0 || isTeacher ? (
                            <button
                              type="button"
                              onClick={() => {
                                soundManager.playClick();
                                setCertificateTarget({ student, rank: idx + 1 });
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Printer className="w-3.5 h-3.5 text-amber-600" />
                              Phiếu khen
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
      )}

      {/* Transparent 4-Level Medal Criteria Showcase */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <Award className="w-5 h-5 text-amber-600" />
          <h3 className="text-base font-bold text-slate-900">
            Hệ thống 4 cấp độ Huy chương & Cách tính điểm thi đua
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {medalTiers.map((tier) => (
            <div
              key={tier}
              className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/50 flex flex-col justify-between gap-3"
            >
              <MedalBadge tier={tier} size="md" showLabel />
              <div className="text-xs text-slate-600 pt-2 border-t border-slate-200/70">
                Điểm quy đổi:{' '}
                <strong className="font-mono-num text-slate-900">
                  +{MEDAL_INFO[tier].points} điểm
                </strong>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Teacher-Only Reset Leaderboard Confirmation Dialog with Auto-Archive */}
      {isTeacher && confirmOpen && (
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
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Điểm sao, huy chương và lịch sử buổi làm của{' '}
                  <strong>{yearStudentCount} học sinh</strong> (năm học{' '}
                  <span className="font-mono-num font-bold">{selectedSchoolYear}</span>) sẽ được đặt
                  về <strong>0</strong>. Danh sách tên học sinh và tổ vẫn giữ nguyên.
                </p>
              </div>
            </div>

            <div className="space-y-3 pt-1">
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-950 cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveArchiveBeforeReset}
                  onChange={(e) => setSaveArchiveBeforeReset(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-sky-600 cursor-pointer shrink-0"
                />
                <span>
                  <strong>Tự động lưu Bảng vàng lịch sử đợt cũ</strong> trước khi xóa (để xem lại
                  bất cứ lúc nào).
                </span>
              </label>

              {saveArchiveBeforeReset && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tên đợt cũ để lưu vào Bảng vàng lịch sử
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={archivePeriodName}
                    onChange={(e) => setArchivePeriodName(e.target.value)}
                    placeholder="VD: Tháng 10, Tuần 1–4, Học kì I..."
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
                  value={nextPeriodName}
                  onChange={(e) => setNextPeriodName(e.target.value)}
                  placeholder="VD: Tháng 11, Học kì II..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={resetting}
                onClick={() => setConfirmOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={resetting}
                onClick={handleConfirmReset}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-60 rounded-xl cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {resetting ? 'Đang xử lý...' : 'Xác nhận chốt & đặt lại'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Printable Reward Certificate Modal */}
      {certificateTarget && (
        <CertificateModal
          student={certificateTarget.student}
          classDisplayName={yearClassName}
          schoolYear={selectedSchoolYear}
          periodName={classSettings.currentPeriodName}
          rankPosition={certificateTarget.rank}
          onClose={() => setCertificateTarget(null)}
        />
      )}
    </section>
  );
}

