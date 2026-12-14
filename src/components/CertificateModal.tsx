import { useState } from 'react';
import { Award, CheckCircle2, Copy, Medal, Printer, Star, X } from 'lucide-react';
import type { StudentSummary } from '../types';
import {
  buildZaloCertificateMessage,
  calculateStudentRankScore,
  getTodayIsoDate,
} from '../utils/mathEngine';
import { soundManager } from '../utils/sound';
import { MedalBadge } from './MedalBadge';

interface CertificateModalProps {
  student: StudentSummary;
  classDisplayName: string;
  schoolYear: string;
  periodName: string;
  rankPosition?: number;
  onClose: () => void;
}

export function CertificateModal({
  student,
  classDisplayName,
  schoolYear,
  periodName,
  rankPosition,
  onClose,
}: CertificateModalProps) {
  const [copied, setCopied] = useState(false);

  const totalMedals =
    student.diamondCount + student.goldCount + student.silverCount + student.bronzeCount;
  const rankScore = calculateStudentRankScore(student);
  const topMedalTier =
    student.diamondCount > 0
      ? 'diamond'
      : student.goldCount > 0
      ? 'gold'
      : student.silverCount > 0
      ? 'silver'
      : student.bronzeCount > 0
      ? 'bronze'
      : 'none';

  const handleCopyZalo = async () => {
    soundManager.playClick();
    const msg = buildZaloCertificateMessage(
      student,
      classDisplayName,
      schoolYear,
      periodName,
      rankPosition
    );
    try {
      await navigator.clipboard.writeText(msg);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 3000);
    } catch {
      // ignore clipboard restriction
    }
  };

  const handlePrint = () => {
    soundManager.playClick();
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Phiếu khen thưởng của ${student.studentName}`}
    >
      <div className="max-w-2xl w-full space-y-4 my-auto">
        {/* Printable Certificate Sheet */}
        <div className="printable-certificate bg-white border-4 border-amber-300 rounded-3xl p-6 sm:p-10 shadow-2xl relative overflow-hidden">
          <div className="border-2 border-amber-200/90 rounded-2xl p-6 sm:p-8 text-center space-y-6 bg-gradient-to-b from-amber-50/50 via-white to-sky-50/40">
            {/* Top Header */}
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-amber-800 tracking-wide">
                TOÁN VUI LỚP 3 · {classDisplayName.toUpperCase()} · NĂM HỌC {schoolYear}
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-amber-700 tracking-tight">
                PHIẾU KHEN THƯỞNG
              </h2>
              <p className="text-sm font-semibold text-slate-600">
                Đợt thi đua: <strong className="text-slate-900">{periodName}</strong>
              </p>
            </div>

            {/* Center Emblem & Student Name */}
            <div className="flex flex-col items-center gap-3 py-1">
              {topMedalTier !== 'none' ? (
                <MedalBadge tier={topMedalTier} size="lg" showLabel={false} />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-amber-100 border-2 border-amber-300 flex items-center justify-center">
                  <Award className="w-9 h-9 text-amber-600" />
                </div>
              )}

              <div className="space-y-1">
                <div className="text-xs font-semibold text-slate-500">Trân trọng tuyên dương em</div>
                <div className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
                  {student.studentName}
                </div>
                <div className="text-sm font-semibold text-sky-800">
                  {student.groupName} · {classDisplayName}
                  {rankPosition ? ` · Hạng #${rankPosition} toàn lớp` : ''}
                </div>
              </div>
            </div>

            {/* Achievement Summary Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              <div className="p-3 rounded-xl bg-white border border-amber-200">
                <div className="text-[11px] text-slate-500">Điểm thi đua</div>
                <div className="font-mono-num text-xl font-extrabold text-slate-900">
                  {rankScore}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-white border border-amber-200">
                <div className="text-[11px] text-slate-500">Sao thưởng</div>
                <div className="font-mono-num text-xl font-extrabold text-amber-600 inline-flex items-center gap-1">
                  <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
                  {student.totalStars}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-white border border-sky-200">
                <div className="text-[11px] text-slate-500">Huy chương</div>
                <div className="font-mono-num text-xl font-extrabold text-sky-700 inline-flex items-center gap-1">
                  <Medal className="w-4 h-4" />
                  {totalMedals}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-white border border-emerald-200">
                <div className="text-[11px] text-slate-500">Chính xác TB</div>
                <div className="font-mono-num text-xl font-extrabold text-emerald-700">
                  {student.avgAccuracy}%
                </div>
              </div>
            </div>

            <div className="text-xs font-mono-num text-slate-600">
              Chi tiết huy chương: {student.diamondCount} Kim Cương · {student.goldCount} Vàng ·{' '}
              {student.silverCount} Bạc · {student.bronzeCount} Đồng · {student.confirmedSessions}{' '}
              buổi gia đình xác nhận
            </div>

            {student.teacherNote && (
              <div className="p-4 rounded-2xl bg-white/90 border border-sky-200 text-sm text-slate-800 italic">
                “{student.teacherNote}”
              </div>
            )}

            {/* Signature Footer */}
            <div className="pt-3 border-t border-amber-200/80 flex items-end justify-between text-xs text-slate-600">
              <div className="text-left">
                <div>Ngày lập phiếu: {getTodayIsoDate()}</div>
                <div className="font-semibold text-slate-800 mt-0.5">
                  Sổ Huy Chương Điện Tử {classDisplayName}
                </div>
              </div>
              <div className="text-right">
                <div className="font-bold text-slate-900">Giáo viên chủ nhiệm</div>
                <div className="text-amber-700 font-semibold mt-1">Đã ghi nhận tuyên dương</div>
              </div>
            </div>
          </div>
        </div>

        {/* Non-Printable Action Controls */}
        <div className="no-print bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-lg">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              In phiếu / Lưu PDF
            </button>

            <button
              type="button"
              onClick={handleCopyZalo}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              {copied ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Đã chép lời khen gửi Zalo!
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  Chép lời khen gửi Zalo
                </>
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              soundManager.playClick();
              onClose();
            }}
            className="inline-flex items-center gap-1 px-4 py-2.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
          >
            <X className="w-4 h-4" />
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
