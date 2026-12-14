import type { Timestamp } from 'firebase/firestore';

export type GroupName = 'Tổ 1' | 'Tổ 2' | 'Tổ 3' | 'Tổ 4';
export type AssignmentTarget = 'Cả lớp' | GroupName;
export type MathOperation = 'mul' | 'div';
export type MedalTier = 'none' | 'bronze' | 'silver' | 'gold' | 'diamond';
export type SessionStatus = 'pending_parent' | 'confirmed';
export type ParentFluency = '' | 'fluent' | 'good' | 'needs_practice';
export type PraiseBadgeType = 'star_effort' | 'fast_progress' | 'needs_support' | 'champion';

export const GROUPS: GroupName[] = ['Tổ 1', 'Tổ 2', 'Tổ 3', 'Tổ 4'];
export const ASSIGNMENT_TARGETS: AssignmentTarget[] = ['Cả lớp', 'Tổ 1', 'Tổ 2', 'Tổ 3', 'Tổ 4'];
export const ALL_TABLES = [2, 3, 4, 5, 6, 7, 8, 9] as const;
export const DEFAULT_SCHOOL_YEAR = '2026-2027';
export const DEFAULT_CLASS_DISPLAY_NAME = 'Lớp 3A';
export const DEFAULT_PERIOD_NAME = 'Đợt thi đua hiện tại';
export const SCHOOL_YEAR_PRESETS = [
  '2024-2025',
  '2025-2026',
  '2026-2027',
  '2027-2028',
  '2028-2029',
] as const;

// Validation bounds synchronized verbatim with firebase-blueprint.json
export const SCHEMA_LIMITS = {
  maxDisplayName: 100,
  maxStudentName: 80,
  maxParentName: 80,
  maxClassDisplayName: 40,
  maxPeriodName: 60,
  maxTitle: 120,
  maxNote: 300,
  maxWeakTables: 16,
  maxWeakFacts: 12,
  maxArchiveStandings: 80,
  minQuestions: 5,
  maxQuestions: 30,
  minTargetSeconds: 60,
  maxTargetSeconds: 600,
  idPattern: /^[a-zA-Z0-9_-]+$/,
  schoolYearPattern: /^[0-9-]+$/,
} as const;

export function sanitizeText(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function normalizeSchoolYear(value?: string | null): string {
  const cleaned = (value || '').trim();
  if (cleaned.length >= 4 && cleaned.length <= 20 && SCHEMA_LIMITS.schoolYearPattern.test(cleaned)) {
    return cleaned;
  }
  return DEFAULT_SCHOOL_YEAR;
}

export function getClassNameForYear(
  settings: Pick<ClassSettings, 'classDisplayName' | 'classNamesByYear'>,
  schoolYear?: string | null
): string {
  const safeYear = normalizeSchoolYear(schoolYear);
  const mapped = settings.classNamesByYear?.[safeYear];
  if (mapped && mapped.trim().length > 0) {
    return mapped.trim();
  }
  return settings.classDisplayName || DEFAULT_CLASS_DISPLAY_NAME;
}

export interface ImportedStudentRow {
  studentName: string;
  groupName: GroupName;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  role: 'student' | 'teacher';
  studentId: string;
  studentName: string;
  groupName: GroupName;
  parentName: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface StudentSummary {
  studentId: string;
  ownerUid: string;
  classCode: string;
  schoolYear?: string;
  studentName: string;
  groupName: GroupName;
  avatarColor: string;
  totalStars: number;
  confirmedSessions: number;
  pendingSessions: number;
  bronzeCount: number;
  silverCount: number;
  goldCount: number;
  diamondCount: number;
  avgAccuracy: number;
  avgDurationSec: number;
  weakTables: string[];
  lastPracticeDate: string;
  teacherNote: string;
  rewardCount: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface DailyAssignment {
  assignmentId: string;
  classCode: string;
  title: string;
  groupTarget: AssignmentTarget;
  operations: MathOperation[];
  tables: number[];
  questionCount: number;
  targetSeconds: number;
  dueDate: string;
  createdByUid: string;
  isActive: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PracticeSession {
  sessionId: string;
  studentId: string;
  ownerUid: string;
  classCode: string;
  studentName: string;
  groupName: GroupName;
  assignmentId: string;
  assignmentTitle: string;
  tablesPracticed: string[];
  totalQuestions: number;
  correctAnswers: number;
  accuracy: number;
  starsEarned: number;
  durationSeconds: number;
  medalTier: MedalTier;
  status: SessionStatus;
  confirmCode: string;
  parentConfirmedBy: string;
  parentFluency: ParentFluency;
  parentNote: string;
  weakFacts: string[];
  confirmedAt?: Timestamp | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface TeacherPraise {
  praiseId: string;
  studentId: string;
  studentOwnerUid: string;
  classCode: string;
  teacherUid: string;
  teacherName: string;
  badgeType: PraiseBadgeType;
  message: string;
  createdAt?: Timestamp | null;
}

export interface MathQuestion {
  id: string;
  operation: MathOperation;
  table: number;
  factor: number;
  prompt: string;
  factLabel: string;
  answer: number;
  choices: number[];
  hint: string;
}

export interface PracticeConfig {
  assignmentId: string;
  title: string;
  operations: MathOperation[];
  tables: number[];
  questionCount: number;
  targetSeconds: number;
  priorityFacts?: string[];
}

export interface ClassSettings {
  classCode: string;
  classDisplayName: string;
  classNamesByYear: Record<string, string>;
  activeSchoolYear: string;
  currentPeriodName: string;
  parentPinEnabled: boolean;
  parentPinHash: string;
  updatedAt?: Timestamp | null;
}

export interface TeacherSettings {
  classCode: string;
  parentPin: string;
  updatedAt?: Timestamp | null;
}

export interface PeriodArchiveStanding {
  studentName: string;
  groupName: GroupName;
  rankScore: number;
  totalStars: number;
  confirmedSessions: number;
  diamondCount: number;
  goldCount: number;
  silverCount: number;
  bronzeCount: number;
  avgAccuracy: number;
}

export interface PeriodArchive {
  archiveId: string;
  classCode: string;
  classDisplayName: string;
  schoolYear: string;
  periodName: string;
  totalStudents: number;
  totalConfirmedSessions: number;
  totalMedals: number;
  totalStars: number;
  standings: PeriodArchiveStanding[];
  archivedByUid: string;
  createdAt?: Timestamp | null;
}

export interface ResetLeaderboardOptions {
  saveArchive: boolean;
  archivePeriodName: string;
  nextPeriodName: string;
}


