import type {
  DailyAssignment,
  MathOperation,
  MathQuestion,
  MedalTier,
  PeriodArchive,
  PracticeConfig,
  PracticeSession,
  StudentSummary,
} from '../types';

export const ASSET_PATHS = {
  hero: '/src/assets/images/hero_math_garden_1797220607644.jpg',
  parentReading: '/src/assets/images/parent_reading_card_1797220610647.jpg',
  medals: {
    bronze: '/src/assets/images/medal_bronze_emblem_1797220608481.jpg',
    silver: '/src/assets/images/medal_silver_emblem_1797220609187.jpg',
    gold: '/src/assets/images/medal_gold_emblem_1797220609520.jpg',
    diamond: '/src/assets/images/medal_diamond_emblem_1797220609430.jpg',
  },
} as const;

export interface MedalMeta {
  tier: MedalTier;
  label: string;
  shortLabel: string;
  points: number;
  requirementText: string;
  accentText: string;
  accentBg: string;
  accentBorder: string;
  image?: string;
}

export const MEDAL_INFO: Record<MedalTier, MedalMeta> = {
  diamond: {
    tier: 'diamond',
    label: 'Huy chương Kim Cương',
    shortLabel: 'Kim Cương',
    points: 100,
    requirementText: 'Đúng 100% trong ≤ 3 phút',
    accentText: 'text-sky-700',
    accentBg: 'bg-sky-50',
    accentBorder: 'border-sky-200',
    image: ASSET_PATHS.medals.diamond,
  },
  gold: {
    tier: 'gold',
    label: 'Huy chương Vàng',
    shortLabel: 'Vàng',
    points: 60,
    requirementText: 'Đúng ≥ 90% trong ≤ 4 phút',
    accentText: 'text-amber-700',
    accentBg: 'bg-amber-50',
    accentBorder: 'border-amber-200',
    image: ASSET_PATHS.medals.gold,
  },
  silver: {
    tier: 'silver',
    label: 'Huy chương Bạc',
    shortLabel: 'Bạc',
    points: 35,
    requirementText: 'Đúng ≥ 80% trong ≤ 5 phút',
    accentText: 'text-slate-700',
    accentBg: 'bg-slate-100',
    accentBorder: 'border-slate-300',
    image: ASSET_PATHS.medals.silver,
  },
  bronze: {
    tier: 'bronze',
    label: 'Huy chương Đồng',
    shortLabel: 'Đồng',
    points: 20,
    requirementText: 'Đúng ≥ 60% bài luyện',
    accentText: 'text-orange-800',
    accentBg: 'bg-orange-50',
    accentBorder: 'border-orange-200',
    image: ASSET_PATHS.medals.bronze,
  },
  none: {
    tier: 'none',
    label: 'Cố gắng lần sau',
    shortLabel: 'Chưa đạt',
    points: 0,
    requirementText: 'Cần đạt tối thiểu 60% để nhận Huy chương Đồng',
    accentText: 'text-slate-600',
    accentBg: 'bg-slate-50',
    accentBorder: 'border-slate-200',
  },
};

export function calculateMedalTier(
  accuracy: number,
  durationSeconds: number,
  targetSeconds: number
): MedalTier {
  const safeTarget = Math.max(60, targetSeconds);
  if (accuracy === 100 && durationSeconds <= safeTarget) {
    return 'diamond';
  }
  if (accuracy >= 90 && durationSeconds <= safeTarget + 60) {
    return 'gold';
  }
  if (accuracy >= 80 && durationSeconds <= safeTarget + 120) {
    return 'silver';
  }
  if (accuracy >= 60) {
    return 'bronze';
  }
  return 'none';
}

export function calculateStudentRankScore(s: StudentSummary): number {
  return (
    s.diamondCount * 100 +
    s.goldCount * 60 +
    s.silverCount * 35 +
    s.bronzeCount * 20 +
    s.totalStars
  );
}

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatTableKeyLabel(key: string): string {
  const [op, num] = key.split('-');
  if (op === 'mul') return `Bảng nhân ${num}`;
  if (op === 'div') return `Bảng chia ${num}`;
  return key;
}

export function generateConfirmCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function getTodayIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function generateChoices(answer: number, table: number, operation: MathOperation): number[] {
  const set = new Set<number>([answer]);
  const candidates: number[] =
    operation === 'mul'
      ? [
          answer + table,
          answer - table,
          answer + 1,
          answer - 1,
          answer + 2,
          answer - 2,
          answer + table + 1,
          answer + Math.max(2, Math.floor(table / 2)),
        ]
      : [answer + 1, answer - 1, answer + 2, answer - 2, answer + 3, Math.max(1, answer - 3)];

  for (const c of shuffleArray(candidates)) {
    if (set.size >= 4) break;
    if (c > 0 && c <= 99 && c !== answer) {
      set.add(c);
    }
  }

  let fallback = 1;
  while (set.size < 4) {
    if (!set.has(answer + fallback)) set.add(answer + fallback);
    fallback += 1;
  }

  return shuffleArray(Array.from(set));
}

function parseFactString(
  fact: string
): { op: MathOperation; table: number; factor: number } | null {
  const mulMatch = fact.match(/(\d+)\s*[×x*]\s*(\d+)\s*=\s*(\d+)/i);
  if (mulMatch) {
    const table = Number(mulMatch[1]);
    const factor = Number(mulMatch[2]);
    if (table >= 2 && table <= 9 && factor >= 1 && factor <= 10) {
      return { op: 'mul', table, factor };
    }
  }
  const divMatch = fact.match(/(\d+)\s*[:/÷]\s*(\d+)\s*=\s*(\d+)/i);
  if (divMatch) {
    const table = Number(divMatch[2]);
    const factor = Number(divMatch[3]);
    if (table >= 2 && table <= 9 && factor >= 1 && factor <= 10) {
      return { op: 'div', table, factor };
    }
  }
  return null;
}

export function generateQuestions(config: PracticeConfig): MathQuestion[] {
  const priorityItems: { op: MathOperation; table: number; factor: number }[] = [];
  const seenKeys = new Set<string>();

  if (config.priorityFacts && config.priorityFacts.length > 0) {
    for (const raw of config.priorityFacts) {
      const parsed = parseFactString(raw);
      if (parsed) {
        const key = `${parsed.op}-${parsed.table}-${parsed.factor}`;
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          priorityItems.push(parsed);
        }
      }
    }
  }

  const pool: { op: MathOperation; table: number; factor: number }[] = [];
  for (const op of config.operations) {
    for (const table of config.tables) {
      for (let factor = 1; factor <= 10; factor++) {
        const key = `${op}-${table}-${factor}`;
        if (!seenKeys.has(key)) {
          pool.push({ op, table, factor });
        }
      }
    }
  }

  const shuffledPriority = shuffleArray(priorityItems);
  const shuffledPool = shuffleArray(pool);
  const combined = [...shuffledPriority, ...shuffledPool];
  const fallbackSource = combined.length > 0 ? combined : [{ op: 'mul' as MathOperation, table: 2, factor: 2 }];

  const selected: { op: MathOperation; table: number; factor: number }[] = [];
  for (let i = 0; i < config.questionCount; i++) {
    selected.push(fallbackSource[i % fallbackSource.length]);
  }

  const finalOrder =
    shuffledPriority.length > 0
      ? [...selected.slice(0, shuffledPriority.length), ...shuffleArray(selected.slice(shuffledPriority.length))]
      : selected;

  return finalOrder.map((item, idx) => {
    const product = item.table * item.factor;
    // Mix ~20% missing-number questions for engagement on questions after index 2
    const useMissing = idx >= 2 && idx % 5 === 4;

    if (item.op === 'mul') {
      if (useMissing) {
        return {
          id: `q_${idx}_${item.op}_${item.table}_${item.factor}`,
          operation: 'mul',
          table: item.table,
          factor: item.factor,
          prompt: `${item.table} × ? = ${product}`,
          factLabel: `${item.table} × ${item.factor} = ${product}`,
          answer: item.factor,
          choices: generateChoices(item.factor, item.table, 'div'),
          hint: `Nhẩm bảng nhân ${item.table}: ${item.table} nhân mấy bằng ${product}?`,
        };
      }
      return {
        id: `q_${idx}_${item.op}_${item.table}_${item.factor}`,
        operation: 'mul',
        table: item.table,
        factor: item.factor,
        prompt: `${item.table} × ${item.factor} = ?`,
        factLabel: `${item.table} × ${item.factor} = ${product}`,
        answer: product,
        choices: generateChoices(product, item.table, 'mul'),
        hint:
          item.factor > 1
            ? `Gợi ý: ${item.table} × ${item.factor - 1} = ${item.table * (item.factor - 1)}, cộng thêm ${item.table} nữa!`
            : `Mọi số nhân với 1 đều bằng chính nó!`,
      };
    }

    // Division
    if (useMissing) {
      return {
        id: `q_${idx}_${item.op}_${item.table}_${item.factor}`,
        operation: 'div',
        table: item.table,
        factor: item.factor,
        prompt: `? : ${item.table} = ${item.factor}`,
        factLabel: `${product} : ${item.table} = ${item.factor}`,
        answer: product,
        choices: generateChoices(product, item.table, 'mul'),
        hint: `Muốn tìm số bị chia, lấy thương (${item.factor}) nhân với số chia (${item.table}).`,
      };
    }

    return {
      id: `q_${idx}_${item.op}_${item.table}_${item.factor}`,
      operation: 'div',
      table: item.table,
      factor: item.factor,
      prompt: `${product} : ${item.table} = ?`,
      factLabel: `${product} : ${item.table} = ${item.factor}`,
      answer: item.factor,
      choices: generateChoices(item.factor, item.table, 'div'),
      hint: `Nhẩm ngược bảng nhân ${item.table}: ${item.table} × mấy = ${product}?`,
    };
  });
}

export function getTableRecitationRows(operation: MathOperation, table: number): string[] {
  const rows: string[] = [];
  for (let i = 1; i <= 10; i++) {
    if (operation === 'mul') {
      rows.push(`${table} × ${i} = ${table * i}`);
    } else {
      rows.push(`${table * i} : ${table} = ${i}`);
    }
  }
  return rows;
}

export function buildZaloAssignmentMessage(
  assignment: DailyAssignment,
  classDisplayName = 'Lớp 3A'
): string {
  const baseUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
  const link = `${baseUrl}?page=hoc-sinh&assignment=${encodeURIComponent(assignment.assignmentId)}`;
  const opText = assignment.operations
    .map((op) => (op === 'mul' ? 'Bảng nhân' : 'Bảng chia'))
    .join(' & ');
  const mins = Math.max(1, Math.round(assignment.targetSeconds / 60));

  return [
    `[TOÁN LỚP 3 — NHIỆM VỤ NGÀY (${mins} PHÚT)]`,
    `Bài luyện: ${assignment.title}`,
    `Đối tượng: ${assignment.groupTarget} · ${classDisplayName}`,
    `Nội dung: ${opText} (${assignment.tables.join(', ')}) · ${assignment.questionCount} câu`,
    `Hạn hoàn thành: ${assignment.dueDate}`,
    ``,
    `Các con bấm vào liên kết để luyện tập, tích sao và săn Huy chương Đồng – Bạc – Vàng – Kim Cương:`,
    link,
    ``,
    `Lưu ý quý phụ huynh: Sau khi con làm xong, xin bố/mẹ vào Trang Phụ huynh nghe con đọc lại bảng và bấm XÁC NHẬN để kết quả được ghi nhận chính thức vào Sổ huy chương của lớp ạ!`,
  ].join('\n');
}

export function buildZaloParentTicketMessage(
  session: PracticeSession,
  classDisplayName = 'Lớp 3A'
): string {
  const baseUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
  const link = `${baseUrl}?page=phu-huynh&verify=${encodeURIComponent(session.sessionId)}`;
  const medalLabel = MEDAL_INFO[session.medalTier].label;
  const tablesLabel = session.tablesPracticed.map(formatTableKeyLabel).join(', ');

  return [
    `[PHIẾU XÁC NHẬN PHỤ HUYNH — ${classDisplayName.toUpperCase()}]`,
    `Học sinh: ${session.studentName} (${session.groupName})`,
    `Bài luyện: ${session.assignmentTitle}`,
    `Bảng đã luyện: ${tablesLabel}`,
    `Kết quả dự kiến: ${session.correctAnswers}/${session.totalQuestions} câu đúng (${session.accuracy}%) · Thời gian ${formatDuration(session.durationSeconds)}`,
    `Thưởng dự kiến: +${session.starsEarned} sao · ${medalLabel}`,
    `Mã phiếu: ${session.confirmCode}`,
    ``,
    `Kính mời bố/mẹ bấm vào liên kết Trang Phụ huynh để nghe con đọc thuộc lại bảng và bấm Xác nhận:`,
    link,
  ].join('\n');
}

export function buildZaloParentPinNotice(
  parentPin: string,
  classDisplayName = 'Lớp 3A'
): string {
  const baseUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
  const parentLink = `${baseUrl}?page=phu-huynh`;
  return [
    `[THÔNG BÁO PHỤ HUYNH ${classDisplayName.toUpperCase()} — MÃ PIN XÁC NHẬN ĐỌC BẢNG]`,
    `Kính gửi quý phụ huynh,`,
    `Để đảm bảo các con thực sự đọc thuộc bảng nhân/chia cho bố mẹ nghe (tránh việc con tự bấm xác nhận hộ), cô xin gửi Mã PIN xác nhận dành riêng cho phụ huynh:`,
    `Mã PIN Phụ huynh (4 số): ${parentPin}`,
    ``,
    `Bố/mẹ vui lòng giữ kín mã này và chỉ nhập vào Trang Phụ huynh sau khi đã nghe con đọc thuộc bảng:`,
    parentLink,
  ].join('\n');
}

export function buildZaloCertificateMessage(
  student: StudentSummary,
  classDisplayName: string,
  schoolYear: string,
  periodName: string,
  rankPosition?: number
): string {
  const totalMedals =
    student.diamondCount + student.goldCount + student.silverCount + student.bronzeCount;
  const rankLine = rankPosition ? `Thành tích xếp hạng: Hạng #${rankPosition} toàn lớp` : null;
  return [
    `[PHIẾU KHEN THƯỞNG — TOÁN VUI ${classDisplayName.toUpperCase()}]`,
    `Đợt thi đua: ${periodName} · Năm học ${schoolYear}`,
    `Chúc mừng em: ${student.studentName} (${student.groupName})`,
    rankLine,
    `Kết quả nổi bật: ${student.totalStars} sao thưởng · ${totalMedals} Huy chương (${student.diamondCount} Kim Cương, ${student.goldCount} Vàng, ${student.silverCount} Bạc, ${student.bronzeCount} Đồng)`,
    `Độ chính xác trung bình: ${student.avgAccuracy}% qua ${student.confirmedSessions} buổi được gia đình xác nhận đọc thuộc bảng.`,
    student.teacherNote ? `Lời khen của cô giáo: “${student.teacherNote}”` : null,
    ``,
    `Chúc con tiếp tục giữ vững phong độ, học thuộc chắc bảng nhân & bảng chia mỗi ngày nhé!`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function exportPeriodArchiveCsv(archive: PeriodArchive): void {
  const header = [
    'Hang',
    'Ho ten hoc sinh',
    'To',
    'Diem thi dua',
    'Tong sao',
    'Buoi xac nhan',
    'Kim Cuong',
    'Vang',
    'Bac',
    'Dong',
    'Chinh xac TB (%)',
  ];
  const rows = archive.standings.map((s, idx) => [
    idx + 1,
    `"${s.studentName.replace(/"/g, '""')}"`,
    `"${s.groupName}"`,
    s.rankScore,
    s.totalStars,
    s.confirmedSessions,
    s.diamondCount,
    s.goldCount,
    s.silverCount,
    s.bronzeCount,
    s.avgAccuracy,
  ]);
  const csv = '\uFEFF' + [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeSlug = `${archive.classDisplayName}-${archive.schoolYear}-${archive.periodName}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  link.href = url;
  link.download = `lich-su-thi-dua-${safeSlug || archive.archiveId}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export type StudentProgressRisk = 'excellent' | 'on_track' | 'needs_attention' | 'pending_verify';

export function evaluateStudentRisk(student: StudentSummary): {
  status: StudentProgressRisk;
  label: string;
  reason: string;
} {
  if (student.confirmedSessions === 0 && student.pendingSessions > 0) {
    return {
      status: 'pending_verify',
      label: 'Chờ phụ huynh xác nhận',
      reason: `Có ${student.pendingSessions} bài luyện xong nhưng chưa được gia đình xác nhận đọc bảng.`,
    };
  }
  if (student.confirmedSessions === 0) {
    return {
      status: 'needs_attention',
      label: 'Cần nhắc nhở',
      reason: 'Chưa có buổi luyện tập nào được ghi nhận trong Sổ huy chương.',
    };
  }
  if (student.avgAccuracy < 75 || student.weakTables.length >= 3) {
    return {
      status: 'needs_attention',
      label: 'Chậm tiến bộ — Cần hỗ trợ',
      reason:
        student.weakTables.length > 0
          ? `Độ chính xác ${student.avgAccuracy}%, còn nhầm ở ${student.weakTables
              .slice(0, 2)
              .map(formatTableKeyLabel)
              .join(', ')}.`
          : `Độ chính xác trung bình ${student.avgAccuracy}% (dưới mức 75%).`,
    };
  }
  if (student.diamondCount >= 1 || (student.avgAccuracy >= 92 && student.confirmedSessions >= 2)) {
    return {
      status: 'excellent',
      label: 'Xuất sắc — Nên khen thưởng',
      reason: `Duy trì ${student.avgAccuracy}% chính xác qua ${student.confirmedSessions} buổi xác nhận.`,
    };
  }
  return {
    status: 'on_track',
    label: 'Tiến bộ tốt',
    reason: `Hoàn thành đều ${student.confirmedSessions} buổi (${student.avgAccuracy}% chính xác).`,
  };
}
