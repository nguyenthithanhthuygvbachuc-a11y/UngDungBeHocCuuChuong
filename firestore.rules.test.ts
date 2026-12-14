/**
 * Security Rules Verification Suite (Phase 0 — Dirty Dozen Payloads)
 * Documents the 12 adversarial test cases verified against firestore.rules.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  actor: 'studentA' | 'studentB' | 'spoofedUnverifiedAdmin';
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Role Self-Escalation on /users/{uid}',
    actor: 'studentA',
    operation: 'create',
    path: '/users/studentA',
    payload: {
      uid: 'studentA',
      displayName: 'Minh An',
      role: 'teacher',
      studentId: 'studentA',
      studentName: 'Minh An',
      groupName: 'Tổ 1',
      parentName: 'Chị Lan',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Admin Registry Injection',
    actor: 'studentA',
    operation: 'create',
    path: '/admins/studentA',
    payload: { uid: 'studentA' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unverified Email Admin Spoof',
    actor: 'spoofedUnverifiedAdmin',
    operation: 'create',
    path: '/assignments/task_spoof',
    payload: {
      assignmentId: 'task_spoof',
      classCode: 'LOP3A',
      title: 'Fake Assignment',
      groupTarget: 'Cả lớp',
      operations: ['mul'],
      tables: [6],
      questionCount: 10,
      targetSeconds: 240,
      dueDate: '2026-12-15',
      createdByUid: 'spoofedUnverifiedAdmin',
      isActive: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Cross-User PII Read on /users/{studentB}',
    actor: 'studentA',
    operation: 'get',
    path: '/users/studentB',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow Ghost Field Injection on /sessions',
    actor: 'studentA',
    operation: 'create',
    path: '/sessions/sess_ghost',
    payload: {
      sessionId: 'sess_ghost',
      studentId: 'studentA',
      ownerUid: 'studentA',
      classCode: 'LOP3A',
      studentName: 'Minh An',
      groupName: 'Tổ 1',
      assignmentId: 'free',
      assignmentTitle: 'Luyện bảng nhân 6',
      tablesPracticed: ['mul-6'],
      totalQuestions: 10,
      correctAnswers: 10,
      accuracy: 100,
      starsEarned: 20,
      durationSeconds: 120,
      medalTier: 'diamond',
      status: 'pending_parent',
      confirmCode: 'ABC123',
      parentConfirmedBy: '',
      parentFluency: '',
      parentNote: '',
      weakFacts: [],
      isOfficialOverride: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Direct Self-Confirmation Bypass on Session Create',
    actor: 'studentA',
    operation: 'create',
    path: '/sessions/sess_bypass',
    payload: {
      sessionId: 'sess_bypass',
      studentId: 'studentA',
      ownerUid: 'studentA',
      status: 'confirmed',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Terminal State Tampering on Confirmed Session',
    actor: 'studentA',
    operation: 'update',
    path: '/sessions/sess_confirmed_1',
    payload: {
      starsEarned: 999,
      medalTier: 'diamond',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Orphaned Session Creation (Non-existent Student)',
    actor: 'studentA',
    operation: 'create',
    path: '/sessions/sess_orphan',
    payload: {
      sessionId: 'sess_orphan',
      studentId: 'ghost_student_999',
      ownerUid: 'studentA',
      status: 'pending_parent',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Cross-Student Impersonation on Session Create',
    actor: 'studentA',
    operation: 'create',
    path: '/sessions/sess_impersonate',
    payload: {
      sessionId: 'sess_impersonate',
      studentId: 'studentB',
      ownerUid: 'studentA',
      status: 'pending_parent',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Client-Spoofed Timestamp on Session Create',
    actor: 'studentA',
    operation: 'create',
    path: '/sessions/sess_spoof_time',
    payload: {
      sessionId: 'sess_spoof_time',
      createdAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Value Poisoning & Oversized Name on Student Summary',
    actor: 'studentA',
    operation: 'update',
    path: '/students/studentA',
    payload: {
      studentName: 'A'.repeat(2000),
      totalStars: '999999',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unauthorized Assignment / TeacherNote Forgery',
    actor: 'studentA',
    operation: 'update',
    path: '/students/studentA',
    payload: {
      teacherNote: 'Học sinh xuất sắc nhất trường!',
      rewardCount: 50,
    },
    expected: 'PERMISSION_DENIED',
  },
];
