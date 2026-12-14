import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  DEFAULT_CLASS_CODE,
  OperationType,
  TEACHER_ADMIN_EMAIL,
  db,
  handleFirestoreError,
} from '../firebase';
import {
  DEFAULT_CLASS_DISPLAY_NAME,
  DEFAULT_PERIOD_NAME,
  DEFAULT_SCHOOL_YEAR,
  SCHEMA_LIMITS,
  normalizeSchoolYear,
  sanitizeText,
  type AssignmentTarget,
  type ClassSettings,
  type DailyAssignment,
  type GroupName,
  type ImportedStudentRow,
  type MathOperation,
  type MedalTier,
  type ParentFluency,
  type PeriodArchive,
  type PeriodArchiveStanding,
  type PracticeSession,
  type PraiseBadgeType,
  type StudentSummary,
  type TeacherPraise,
  type TeacherSettings,
  type UserProfile,
} from '../types';
import {
  calculateStudentRankScore,
  generateConfirmCode,
  getTodayIsoDate,
} from '../utils/mathEngine';
import { DEFAULT_PARENT_PIN, PIN_PATTERN, hashParentPin } from '../utils/pinHash';

const AVATAR_COLORS = ['#0284C7', '#059669', '#D97706', '#EA580C', '#4F46E5', '#0D9488'];

function pickAvatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % AVATAR_COLORS.length;
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

export function isTeacherUser(user: User | null): boolean {
  if (!user) return false;
  return Boolean(user.emailVerified && user.email === TEACHER_ADMIN_EMAIL);
}

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function isDemoTeacherStudentName(name: string | undefined): boolean {
  if (!name) return false;
  const normalized = name.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
  return normalized === 'thúy nguyễn' || normalized === 'thuy nguyen';
}

export async function cleanupTeacherDemoStudent(teacherUid: string): Promise<void> {
  try {
    const teacherStudentRef = doc(db, 'students', teacherUid);
    const [teacherSnap, classSnap] = await Promise.all([
      getDoc(teacherStudentRef),
      getDocs(
        query(
          collection(db, 'students'),
          where('classCode', '==', DEFAULT_CLASS_CODE),
          limit(100)
        )
      ),
    ]);

    const idsToDelete = new Set<string>();
    if (teacherSnap.exists()) {
      idsToDelete.add(teacherUid);
    }
    classSnap.forEach((docSnap) => {
      const data = docSnap.data() as StudentSummary;
      if (isDemoTeacherStudentName(data.studentName)) {
        idsToDelete.add(docSnap.id);
      }
    });

    if (idsToDelete.size === 0) return;

    const batch = writeBatch(db);
    idsToDelete.forEach((id) => {
      batch.delete(doc(db, 'students', id));
    });

    const sessionsSnap = await getDocs(
      query(
        collection(db, 'sessions'),
        where('classCode', '==', DEFAULT_CLASS_CODE),
        limit(120)
      )
    );
    sessionsSnap.forEach((docSnap) => {
      const data = docSnap.data() as PracticeSession;
      if (idsToDelete.has(data.studentId) || isDemoTeacherStudentName(data.studentName)) {
        batch.delete(doc(db, 'sessions', docSnap.id));
      }
    });

    const praisesSnap = await getDocs(
      query(
        collection(db, 'praises'),
        where('classCode', '==', DEFAULT_CLASS_CODE),
        limit(60)
      )
    );
    praisesSnap.forEach((docSnap) => {
      const data = docSnap.data() as TeacherPraise;
      if (idsToDelete.has(data.studentId)) {
        batch.delete(doc(db, 'praises', docSnap.id));
      }
    });

    await batch.commit();
  } catch (error) {
    console.error('Demo student cleanup skipped:', error);
  }
}

export async function ensureTeacherProfile(
  user: User
): Promise<UserProfile | null> {
  if (!isTeacherUser(user)) return null;
  const userRef = doc(db, 'users', user.uid);

  // Permanently remove any leftover teacher/demo student record ("Thúy Nguyễn") from Firestore
  void cleanupTeacherDemoStudent(user.uid);

  try {
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      return userSnap.data() as UserProfile;
    }

    const displayName = sanitizeText(
      user.displayName || 'Giáo viên Lớp 3A',
      SCHEMA_LIMITS.maxDisplayName
    );
    const now = serverTimestamp();
    const nextUser = {
      uid: user.uid,
      displayName,
      role: 'teacher' as const,
      studentId: user.uid,
      studentName: displayName,
      groupName: 'Tổ 1' as GroupName,
      parentName: '',
      createdAt: now,
      updatedAt: now,
    };

    await setDoc(userRef, nextUser);
    return { ...nextUser, createdAt: null, updatedAt: null };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}



export async function savePendingPracticeSession(
  student: StudentSummary,
  draft: {
    assignmentId: string;
    assignmentTitle: string;
    tablesPracticed: string[];
    totalQuestions: number;
    correctAnswers: number;
    accuracy: number;
    starsEarned: number;
    durationSeconds: number;
    medalTier: MedalTier;
    weakFacts: string[];
  }
): Promise<PracticeSession> {
  const sessionId = makeSafeId('sess');
  const confirmCode = generateConfirmCode();
  const safeTables = draft.tablesPracticed.slice(0, SCHEMA_LIMITS.maxWeakTables);
  const safeWeakFacts = draft.weakFacts
    .map((f) => sanitizeText(f, 32))
    .filter(Boolean)
    .slice(0, SCHEMA_LIMITS.maxWeakFacts);

  const sessionPayload = {
    sessionId,
    studentId: student.studentId,
    ownerUid: student.ownerUid,
    classCode: student.classCode,
    studentName: sanitizeText(student.studentName, SCHEMA_LIMITS.maxStudentName),
    groupName: student.groupName,
    assignmentId: SCHEMA_LIMITS.idPattern.test(draft.assignmentId) ? draft.assignmentId : 'free',
    assignmentTitle: sanitizeText(draft.assignmentTitle, SCHEMA_LIMITS.maxTitle),
    tablesPracticed: safeTables.length > 0 ? safeTables : ['mul-2'],
    totalQuestions: Math.min(SCHEMA_LIMITS.maxQuestions, Math.max(SCHEMA_LIMITS.minQuestions, draft.totalQuestions)),
    correctAnswers: Math.min(draft.totalQuestions, Math.max(0, draft.correctAnswers)),
    accuracy: Math.min(100, Math.max(0, Math.round(draft.accuracy))),
    starsEarned: Math.min(100, Math.max(0, Math.round(draft.starsEarned))),
    durationSeconds: Math.min(3600, Math.max(1, Math.round(draft.durationSeconds))),
    medalTier: draft.medalTier,
    status: 'pending_parent' as const,
    confirmCode,
    parentConfirmedBy: '',
    parentFluency: '' as ParentFluency,
    parentNote: '',
    weakFacts: safeWeakFacts,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'sessions', sessionId), sessionPayload);
    batch.update(doc(db, 'students', student.studentId), {
      pendingSessions: student.pendingSessions + 1,
      lastPracticeDate: getTodayIsoDate(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      ...sessionPayload,
      createdAt: null,
      updatedAt: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `sessions/${sessionId}`);
  }
}

export async function confirmSessionByParent(
  session: PracticeSession,
  student: StudentSummary,
  confirmation: {
    parentConfirmedBy: string;
    parentFluency: Exclude<ParentFluency, ''>;
    parentNote: string;
  }
): Promise<void> {
  const cleanParent = sanitizeText(confirmation.parentConfirmedBy, SCHEMA_LIMITS.maxParentName);
  const cleanNote = sanitizeText(confirmation.parentNote, SCHEMA_LIMITS.maxNote);
  if (cleanParent.length < 2) {
    throw new Error('Vui lòng nhập họ tên phụ huynh xác nhận (ít nhất 2 ký tự).');
  }

  const nextConfirmed = student.confirmedSessions + 1;
  const nextPending = Math.max(0, student.pendingSessions - 1);
  const nextStars = Math.min(100000, student.totalStars + session.starsEarned);
  const nextAvgAccuracy = Math.round(
    (student.avgAccuracy * student.confirmedSessions + session.accuracy) / nextConfirmed
  );
  const nextAvgDuration = Math.round(
    (student.avgDurationSec * student.confirmedSessions + session.durationSeconds) / nextConfirmed
  );

  // Merge weak tables based on accuracy and fluency
  const weakSet = new Set<string>(student.weakTables || []);
  if (session.accuracy < 80 || confirmation.parentFluency === 'needs_practice') {
    session.tablesPracticed.forEach((t) => weakSet.add(t));
  } else if (session.accuracy >= 95 && confirmation.parentFluency === 'fluent') {
    session.tablesPracticed.forEach((t) => weakSet.delete(t));
  }
  const nextWeakTables = Array.from(weakSet).slice(0, SCHEMA_LIMITS.maxWeakTables);

  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    batch.update(doc(db, 'sessions', session.sessionId), {
      status: 'confirmed',
      parentConfirmedBy: cleanParent,
      parentFluency: confirmation.parentFluency,
      parentNote: cleanNote,
      confirmedAt: now,
      updatedAt: now,
    });

    batch.update(doc(db, 'students', student.studentId), {
      totalStars: nextStars,
      confirmedSessions: nextConfirmed,
      pendingSessions: nextPending,
      bronzeCount: student.bronzeCount + (session.medalTier === 'bronze' ? 1 : 0),
      silverCount: student.silverCount + (session.medalTier === 'silver' ? 1 : 0),
      goldCount: student.goldCount + (session.medalTier === 'gold' ? 1 : 0),
      diamondCount: student.diamondCount + (session.medalTier === 'diamond' ? 1 : 0),
      avgAccuracy: Math.min(100, Math.max(0, nextAvgAccuracy)),
      avgDurationSec: Math.min(3600, Math.max(1, nextAvgDuration)),
      weakTables: nextWeakTables,
      lastPracticeDate: getTodayIsoDate(),
      updatedAt: now,
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `sessions/${session.sessionId}`);
  }
}

export async function createDailyAssignment(
  teacherUid: string,
  payload: {
    title: string;
    groupTarget: AssignmentTarget;
    operations: MathOperation[];
    tables: number[];
    questionCount: number;
    targetSeconds: number;
    dueDate: string;
  }
): Promise<DailyAssignment> {
  const assignmentId = makeSafeId('task');
  const cleanTitle = sanitizeText(payload.title, SCHEMA_LIMITS.maxTitle);
  if (cleanTitle.length < 3) {
    throw new Error('Tiêu đề bài luyện cần ít nhất 3 ký tự.');
  }

  const docData = {
    assignmentId,
    classCode: DEFAULT_CLASS_CODE,
    title: cleanTitle,
    groupTarget: payload.groupTarget,
    operations: payload.operations.slice(0, 2),
    tables: Array.from(new Set(payload.tables))
      .filter((t) => t >= 2 && t <= 9)
      .sort((a, b) => a - b),
    questionCount: Math.min(SCHEMA_LIMITS.maxQuestions, Math.max(SCHEMA_LIMITS.minQuestions, payload.questionCount)),
    targetSeconds: Math.min(
      SCHEMA_LIMITS.maxTargetSeconds,
      Math.max(SCHEMA_LIMITS.minTargetSeconds, payload.targetSeconds)
    ),
    dueDate: sanitizeText(payload.dueDate || getTodayIsoDate(), 32),
    createdByUid: teacherUid,
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'assignments', assignmentId), docData);
    return { ...docData, createdAt: null, updatedAt: null };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `assignments/${assignmentId}`);
  }
}

export async function toggleAssignmentActive(assignmentId: string, isActive: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'assignments', assignmentId), {
      isActive,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `assignments/${assignmentId}`);
  }
}

export async function deleteDailyAssignment(assignmentId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'assignments', assignmentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `assignments/${assignmentId}`);
  }
}

export async function sendTeacherPraise(
  teacherUid: string,
  teacherName: string,
  student: StudentSummary,
  payload: {
    badgeType: PraiseBadgeType;
    message: string;
  }
): Promise<void> {
  const praiseId = makeSafeId('praise');
  const cleanMessage = sanitizeText(payload.message, SCHEMA_LIMITS.maxNote);
  if (cleanMessage.length < 2) {
    throw new Error('Vui lòng nhập lời nhắn động viên hoặc hướng dẫn hỗ trợ.');
  }

  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    batch.set(doc(db, 'praises', praiseId), {
      praiseId,
      studentId: student.studentId,
      studentOwnerUid: student.ownerUid,
      classCode: student.classCode,
      teacherUid,
      teacherName: sanitizeText(teacherName || 'Giáo viên Lớp 3A', 80),
      badgeType: payload.badgeType,
      message: cleanMessage,
      createdAt: now,
    });

    batch.update(doc(db, 'students', student.studentId), {
      teacherNote: cleanMessage,
      rewardCount: student.rewardCount + (payload.badgeType === 'needs_support' ? 0 : 1),
      updatedAt: now,
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `praises/${praiseId}`);
  }
}

export async function seedSampleClass3A(
  teacherUid: string,
  schoolYear = DEFAULT_SCHOOL_YEAR
): Promise<number> {
  const safeYear = normalizeSchoolYear(schoolYear);
  const today = getTodayIsoDate();
  const sampleStudents: Omit<StudentSummary, 'createdAt' | 'updatedAt'>[] = [
    {
      studentId: 'demo_3a_minhanh',
      ownerUid: teacherUid,
      classCode: DEFAULT_CLASS_CODE,
      schoolYear: safeYear,
      studentName: 'Nguyễn Minh Anh',
      groupName: 'Tổ 1',
      avatarColor: '#0284C7',
      totalStars: 86,
      confirmedSessions: 5,
      pendingSessions: 0,
      bronzeCount: 0,
      silverCount: 1,
      goldCount: 2,
      diamondCount: 2,
      avgAccuracy: 97,
      avgDurationSec: 158,
      weakTables: [],
      lastPracticeDate: today,
      teacherNote: 'Con thuộc rất chắc bảng nhân 6, 7, 8. Cô tuyên dương!',
      rewardCount: 2,
    },
    {
      studentId: 'demo_3a_giabao',
      ownerUid: teacherUid,
      classCode: DEFAULT_CLASS_CODE,
      schoolYear: safeYear,
      studentName: 'Trần Gia Bảo',
      groupName: 'Tổ 2',
      avatarColor: '#059669',
      totalStars: 64,
      confirmedSessions: 4,
      pendingSessions: 1,
      bronzeCount: 1,
      silverCount: 1,
      goldCount: 1,
      diamondCount: 1,
      avgAccuracy: 90,
      avgDurationSec: 194,
      weakTables: ['div-8'],
      lastPracticeDate: today,
      teacherNote: 'Tiến bộ nhanh ở bảng nhân 7, lưu ý ôn thêm phép chia 8.',
      rewardCount: 1,
    },
    {
      studentId: 'demo_3a_khanhvy',
      ownerUid: teacherUid,
      classCode: DEFAULT_CLASS_CODE,
      schoolYear: safeYear,
      studentName: 'Lê Khánh Vy',
      groupName: 'Tổ 3',
      avatarColor: '#4F46E5',
      totalStars: 52,
      confirmedSessions: 3,
      pendingSessions: 0,
      bronzeCount: 0,
      silverCount: 1,
      goldCount: 2,
      diamondCount: 0,
      avgAccuracy: 91,
      avgDurationSec: 210,
      weakTables: [],
      lastPracticeDate: today,
      teacherNote: 'Chăm chỉ luyện đều mỗi tối cùng mẹ.',
      rewardCount: 1,
    },
    {
      studentId: 'demo_3a_hoangnam',
      ownerUid: teacherUid,
      classCode: DEFAULT_CLASS_CODE,
      schoolYear: safeYear,
      studentName: 'Phạm Hoàng Nam',
      groupName: 'Tổ 4',
      avatarColor: '#EA580C',
      totalStars: 22,
      confirmedSessions: 2,
      pendingSessions: 1,
      bronzeCount: 2,
      silverCount: 0,
      goldCount: 0,
      diamondCount: 0,
      avgAccuracy: 68,
      avgDurationSec: 285,
      weakTables: ['mul-7', 'div-7', 'mul-8'],
      lastPracticeDate: today,
      teacherNote: 'Cần ôn chậm lại bảng nhân 7 và bảng chia 7 cùng phụ huynh.',
      rewardCount: 0,
    },
    {
      studentId: 'demo_3a_tuelinh',
      ownerUid: teacherUid,
      classCode: DEFAULT_CLASS_CODE,
      schoolYear: safeYear,
      studentName: 'Võ Tuệ Linh',
      groupName: 'Tổ 1',
      avatarColor: '#D97706',
      totalStars: 38,
      confirmedSessions: 3,
      pendingSessions: 0,
      bronzeCount: 1,
      silverCount: 2,
      goldCount: 0,
      diamondCount: 0,
      avgAccuracy: 83,
      avgDurationSec: 232,
      weakTables: ['div-9'],
      lastPracticeDate: today,
      teacherNote: '',
      rewardCount: 0,
    },
    {
      studentId: 'demo_3a_duckhoa',
      ownerUid: teacherUid,
      classCode: DEFAULT_CLASS_CODE,
      schoolYear: safeYear,
      studentName: 'Đặng Đức Khoa',
      groupName: 'Tổ 2',
      avatarColor: '#0D9488',
      totalStars: 12,
      confirmedSessions: 1,
      pendingSessions: 2,
      bronzeCount: 1,
      silverCount: 0,
      goldCount: 0,
      diamondCount: 0,
      avgAccuracy: 64,
      avgDurationSec: 305,
      weakTables: ['mul-6', 'div-6', 'mul-9'],
      lastPracticeDate: today,
      teacherNote: 'Nhắc phụ huynh nghe con đọc bảng và xác nhận 2 bài còn chờ.',
      rewardCount: 0,
    },
  ];

  const sampleAssignments: Omit<DailyAssignment, 'createdAt' | 'updatedAt'>[] = [
    {
      assignmentId: 'demo_task_nhan67',
      classCode: DEFAULT_CLASS_CODE,
      title: 'Nhiệm vụ 4 phút: Bảng nhân 6 & 7',
      groupTarget: 'Cả lớp',
      operations: ['mul'],
      tables: [6, 7],
      questionCount: 12,
      targetSeconds: 240,
      dueDate: today,
      createdByUid: teacherUid,
      isActive: true,
    },
    {
      assignmentId: 'demo_task_chia78',
      classCode: DEFAULT_CLASS_CODE,
      title: 'Ôn tập nhanh 3 phút: Bảng chia 7 & 8',
      groupTarget: 'Tổ 2',
      operations: ['div'],
      tables: [7, 8],
      questionCount: 10,
      targetSeconds: 180,
      dueDate: today,
      createdByUid: teacherUid,
      isActive: true,
    },
  ];

  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    for (const s of sampleStudents) {
      batch.set(doc(db, 'students', s.studentId), {
        ...s,
        createdAt: now,
        updatedAt: now,
      });
    }
    for (const a of sampleAssignments) {
      batch.set(doc(db, 'assignments', a.assignmentId), {
        ...a,
        createdAt: now,
        updatedAt: now,
      });
    }

    await batch.commit();
    return sampleStudents.length + sampleAssignments.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'students');
  }
}

export async function importStudentsForSchoolYear(
  teacherUid: string,
  schoolYear: string,
  rows: ImportedStudentRow[],
  mode: 'append' | 'replace',
  existingYearStudents: StudentSummary[]
): Promise<{ added: number; removed: number }> {
  const safeYear = normalizeSchoolYear(schoolYear);
  const yearSlug = safeYear.replace(/[^0-9]/g, '');

  const cleanedRows = rows
    .map((r) => ({
      studentName: sanitizeText(r.studentName, SCHEMA_LIMITS.maxStudentName),
      groupName: r.groupName,
    }))
    .filter((r) => r.studentName.length >= 2)
    .slice(0, 120);

  if (cleanedRows.length === 0) {
    throw new Error('Không tìm thấy học sinh hợp lệ nào trong file.');
  }

  const existingNames = new Set(
    existingYearStudents.map((s) => s.studentName.trim().toLowerCase())
  );

  const toDelete = mode === 'replace' ? existingYearStudents : [];

  const toInsert =
    mode === 'append'
      ? cleanedRows.filter((r) => !existingNames.has(r.studentName.toLowerCase()))
      : cleanedRows;

  type BatchOp =
    | { type: 'delete'; id: string }
    | { type: 'set'; id: string; data: Record<string, unknown> };

  const ops: BatchOp[] = [];
  const now = serverTimestamp();

  for (const s of toDelete) {
    ops.push({ type: 'delete', id: s.studentId });
  }

  toInsert.forEach((row, idx) => {
    const studentId = makeSafeId(`yr${yearSlug}_s${idx + 1}`);
    ops.push({
      type: 'set',
      id: studentId,
      data: {
        studentId,
        ownerUid: teacherUid,
        classCode: DEFAULT_CLASS_CODE,
        schoolYear: safeYear,
        studentName: row.studentName,
        groupName: row.groupName,
        avatarColor: pickAvatarColor(`${safeYear}_${row.studentName}_${idx}`),
        totalStars: 0,
        confirmedSessions: 0,
        pendingSessions: 0,
        bronzeCount: 0,
        silverCount: 0,
        goldCount: 0,
        diamondCount: 0,
        avgAccuracy: 0,
        avgDurationSec: 0,
        weakTables: [],
        lastPracticeDate: '',
        teacherNote: '',
        rewardCount: 0,
        createdAt: now,
        updatedAt: now,
      },
    });
  });

  try {
    const CHUNK_SIZE = 100;
    for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      const chunk = ops.slice(i, i + CHUNK_SIZE);
      for (const op of chunk) {
        const ref = doc(db, 'students', op.id);
        if (op.type === 'delete') {
          batch.delete(ref);
        } else {
          batch.set(ref, op.data);
        }
      }
      await batch.commit();
    }

    return { added: toInsert.length, removed: toDelete.length };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'students');
  }
}

export async function addSingleStudent(
  teacherUid: string,
  schoolYear: string,
  studentName: string,
  groupName: GroupName
): Promise<StudentSummary> {
  const cleanName = sanitizeText(studentName, SCHEMA_LIMITS.maxStudentName);
  if (cleanName.length < 2) {
    throw new Error('Họ tên học sinh cần có ít nhất 2 ký tự.');
  }
  if (isDemoTeacherStudentName(cleanName)) {
    throw new Error('Không dùng tên tài khoản thử nghiệm làm học sinh trong lớp.');
  }

  const safeYear = normalizeSchoolYear(schoolYear);
  const studentId = makeSafeId('stu');
  const now = serverTimestamp();

  const studentPayload = {
    studentId,
    ownerUid: teacherUid,
    classCode: DEFAULT_CLASS_CODE,
    schoolYear: safeYear,
    studentName: cleanName,
    groupName,
    avatarColor: pickAvatarColor(`${safeYear}_${cleanName}_${Date.now()}`),
    totalStars: 0,
    confirmedSessions: 0,
    pendingSessions: 0,
    bronzeCount: 0,
    silverCount: 0,
    goldCount: 0,
    diamondCount: 0,
    avgAccuracy: 0,
    avgDurationSec: 0,
    weakTables: [] as string[],
    lastPracticeDate: '',
    teacherNote: '',
    rewardCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  try {
    await setDoc(doc(db, 'students', studentId), studentPayload);
    return {
      ...studentPayload,
      createdAt: null,
      updatedAt: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `students/${studentId}`);
  }
}

export async function updateStudentBasicInfo(
  studentId: string,
  studentName: string,
  groupName: GroupName
): Promise<void> {
  if (!SCHEMA_LIMITS.idPattern.test(studentId)) {
    throw new Error('Mã học sinh không hợp lệ.');
  }
  const cleanName = sanitizeText(studentName, SCHEMA_LIMITS.maxStudentName);
  if (cleanName.length < 2) {
    throw new Error('Họ tên học sinh cần có ít nhất 2 ký tự.');
  }

  try {
    await updateDoc(doc(db, 'students', studentId), {
      studentName: cleanName,
      groupName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `students/${studentId}`);
  }
}

export async function deleteStudentRecord(studentId: string): Promise<void> {
  if (!SCHEMA_LIMITS.idPattern.test(studentId)) return;
  try {
    await deleteDoc(doc(db, 'students', studentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `students/${studentId}`);
  }
}

export async function resetLeaderboardForSchoolYear(
  yearStudents: StudentSummary[]
): Promise<{ resetStudents: number; clearedSessions: number }> {
  if (yearStudents.length === 0) {
    return { resetStudents: 0, clearedSessions: 0 };
  }

  const studentIdSet = new Set(yearStudents.map((s) => s.studentId));
  const now = serverTimestamp();

  type BatchOp =
    | { type: 'updateStudent'; id: string }
    | { type: 'deleteSession'; id: string };

  const ops: BatchOp[] = yearStudents.map((s) => ({
    type: 'updateStudent',
    id: s.studentId,
  }));

  try {
    const sessionsSnap = await getDocs(
      query(
        collection(db, 'sessions'),
        where('classCode', '==', DEFAULT_CLASS_CODE),
        limit(200)
      )
    );

    let clearedSessions = 0;
    sessionsSnap.forEach((docSnap) => {
      const data = docSnap.data() as PracticeSession;
      if (studentIdSet.has(data.studentId)) {
        ops.push({ type: 'deleteSession', id: docSnap.id });
        clearedSessions += 1;
      }
    });

    const CHUNK_SIZE = 100;
    for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      const chunk = ops.slice(i, i + CHUNK_SIZE);
      for (const op of chunk) {
        if (op.type === 'updateStudent') {
          batch.update(doc(db, 'students', op.id), {
            totalStars: 0,
            confirmedSessions: 0,
            pendingSessions: 0,
            bronzeCount: 0,
            silverCount: 0,
            goldCount: 0,
            diamondCount: 0,
            avgAccuracy: 0,
            avgDurationSec: 0,
            weakTables: [],
            lastPracticeDate: '',
            teacherNote: '',
            rewardCount: 0,
            updatedAt: now,
          });
        } else {
          batch.delete(doc(db, 'sessions', op.id));
        }
      }
      await batch.commit();
    }

    return { resetStudents: yearStudents.length, clearedSessions };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'students');
  }
}

export function subscribeClassStudents(
  onData: (students: StudentSummary[]) => void
): Unsubscribe {
  const path = 'students';
  const q = query(
    collection(db, path),
    where('classCode', '==', DEFAULT_CLASS_CODE),
    limit(200)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as StudentSummary)
        .filter((s) => !isDemoTeacherStudentName(s.studentName));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeClassAssignments(
  onData: (assignments: DailyAssignment[]) => void
): Unsubscribe {
  const path = 'assignments';
  const q = query(
    collection(db, path),
    where('classCode', '==', DEFAULT_CLASS_CODE),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as DailyAssignment);
      list.sort((a, b) => {
        const ta = a.createdAt?.toMillis?.() ?? 0;
        const tb = b.createdAt?.toMillis?.() ?? 0;
        return tb - ta;
      });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeClassSessions(
  onData: (sessions: PracticeSession[]) => void
): Unsubscribe {
  const path = 'sessions';
  const q = query(
    collection(db, path),
    where('classCode', '==', DEFAULT_CLASS_CODE),
    limit(120)
  );

  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as PracticeSession)
        .filter((s) => !isDemoTeacherStudentName(s.studentName));
      list.sort((a, b) => {
        const ta = a.createdAt?.toMillis?.() ?? 0;
        const tb = b.createdAt?.toMillis?.() ?? 0;
        return tb - ta;
      });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeClassPraises(
  onData: (praises: TeacherPraise[]) => void
): Unsubscribe {
  const path = 'praises';
  const q = query(
    collection(db, path),
    where('classCode', '==', DEFAULT_CLASS_CODE),
    limit(60)
  );

  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as TeacherPraise);
      list.sort((a, b) => {
        const ta = a.createdAt?.toMillis?.() ?? 0;
        const tb = b.createdAt?.toMillis?.() ?? 0;
        return tb - ta;
      });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function fetchSessionById(sessionId: string): Promise<PracticeSession | null> {
  if (!SCHEMA_LIMITS.idPattern.test(sessionId)) return null;
  const path = `sessions/${sessionId}`;
  try {
    const snap = await getDoc(doc(db, 'sessions', sessionId));
    return snap.exists() ? (snap.data() as PracticeSession) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchAssignmentById(assignmentId: string): Promise<DailyAssignment | null> {
  if (!SCHEMA_LIMITS.idPattern.test(assignmentId)) return null;
  const path = `assignments/${assignmentId}`;
  try {
    const snap = await getDoc(doc(db, 'assignments', assignmentId));
    return snap.exists() ? (snap.data() as DailyAssignment) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function countClassStudentsOnce(): Promise<number> {
  const path = 'students';
  try {
    const q = query(
      collection(db, path),
      where('classCode', '==', DEFAULT_CLASS_CODE),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.size;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function sanitizeClassNamesByYear(
  rawMap: unknown,
  fallbackYear: string,
  fallbackName: string
): Record<string, string> {
  const clean: Record<string, string> = {};
  if (rawMap && typeof rawMap === 'object' && !Array.isArray(rawMap)) {
    const entries = Object.entries(rawMap as Record<string, unknown>);
    for (const [yr, val] of entries) {
      if (Object.keys(clean).length >= 30) break;
      const cleanYr = yr.trim();
      if (
        cleanYr.length >= 4 &&
        cleanYr.length <= 20 &&
        SCHEMA_LIMITS.schoolYearPattern.test(cleanYr) &&
        typeof val === 'string'
      ) {
        const cleanVal = sanitizeText(val, SCHEMA_LIMITS.maxClassDisplayName);
        if (cleanVal.length >= 1) {
          clean[cleanYr] = cleanVal;
        }
      }
    }
  }
  if (!clean[fallbackYear] && fallbackName) {
    clean[fallbackYear] = fallbackName;
  }
  return clean;
}

export function getDefaultClassSettings(): ClassSettings {
  return {
    classCode: DEFAULT_CLASS_CODE,
    classDisplayName: DEFAULT_CLASS_DISPLAY_NAME,
    classNamesByYear: {
      [DEFAULT_SCHOOL_YEAR]: DEFAULT_CLASS_DISPLAY_NAME,
    },
    activeSchoolYear: DEFAULT_SCHOOL_YEAR,
    currentPeriodName: DEFAULT_PERIOD_NAME,
    parentPinEnabled: true,
    parentPinHash: hashParentPin(DEFAULT_CLASS_CODE, DEFAULT_PARENT_PIN),
    updatedAt: null,
  };
}

export function subscribeClassSettings(
  onData: (settings: ClassSettings) => void
): Unsubscribe {
  const path = `classSettings/${DEFAULT_CLASS_CODE}`;
  return onSnapshot(
    doc(db, 'classSettings', DEFAULT_CLASS_CODE),
    (snap) => {
      const defaults = getDefaultClassSettings();
      if (snap.exists()) {
        const raw = snap.data() as Partial<ClassSettings>;
        const safeActiveYear = normalizeSchoolYear(raw.activeSchoolYear || defaults.activeSchoolYear);
        const safeDisplayName =
          sanitizeText(raw.classDisplayName || '', SCHEMA_LIMITS.maxClassDisplayName) ||
          defaults.classDisplayName;
        const safeMap = sanitizeClassNamesByYear(
          raw.classNamesByYear,
          safeActiveYear,
          safeDisplayName
        );
        onData({
          ...defaults,
          ...raw,
          classCode: raw.classCode || defaults.classCode,
          classDisplayName: safeMap[safeActiveYear] || safeDisplayName,
          classNamesByYear: safeMap,
          activeSchoolYear: safeActiveYear,
          currentPeriodName:
            sanitizeText(raw.currentPeriodName || '', SCHEMA_LIMITS.maxPeriodName) ||
            defaults.currentPeriodName,
          parentPinEnabled:
            typeof raw.parentPinEnabled === 'boolean'
              ? raw.parentPinEnabled
              : defaults.parentPinEnabled,
          parentPinHash: raw.parentPinHash || defaults.parentPinHash,
        });
      } else {
        onData(defaults);
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function fetchTeacherSettingsOnce(): Promise<TeacherSettings> {
  const path = `teacherSettings/${DEFAULT_CLASS_CODE}`;
  try {
    const snap = await getDoc(doc(db, 'teacherSettings', DEFAULT_CLASS_CODE));
    if (snap.exists()) {
      return snap.data() as TeacherSettings;
    }
    return {
      classCode: DEFAULT_CLASS_CODE,
      parentPin: DEFAULT_PARENT_PIN,
      updatedAt: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveParentPinSettings(
  currentClassSettings: ClassSettings,
  parentPinEnabled: boolean,
  parentPin: string
): Promise<{ classSettings: ClassSettings; teacherSettings: TeacherSettings }> {
  const cleanPin = parentPin.trim();
  if (!PIN_PATTERN.test(cleanPin)) {
    throw new Error('Mã PIN Phụ huynh phải gồm đúng 4 chữ số (ví dụ: 3333 hoặc 2026).');
  }

  const parentPinHash = hashParentPin(DEFAULT_CLASS_CODE, cleanPin);
  const now = serverTimestamp();

  const safeActiveYear = normalizeSchoolYear(currentClassSettings.activeSchoolYear);
  const safeDisplayName =
    sanitizeText(currentClassSettings.classDisplayName, SCHEMA_LIMITS.maxClassDisplayName) ||
    DEFAULT_CLASS_DISPLAY_NAME;
  const safeMap = sanitizeClassNamesByYear(
    currentClassSettings.classNamesByYear,
    safeActiveYear,
    safeDisplayName
  );

  const classPayload = {
    classCode: DEFAULT_CLASS_CODE,
    classDisplayName: safeMap[safeActiveYear] || safeDisplayName,
    classNamesByYear: safeMap,
    activeSchoolYear: safeActiveYear,
    currentPeriodName:
      sanitizeText(currentClassSettings.currentPeriodName, SCHEMA_LIMITS.maxPeriodName) ||
      DEFAULT_PERIOD_NAME,
    parentPinEnabled,
    parentPinHash,
    updatedAt: now,
  };
  const teacherPayload = {
    classCode: DEFAULT_CLASS_CODE,
    parentPin: cleanPin,
    updatedAt: now,
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'classSettings', DEFAULT_CLASS_CODE), classPayload);
    batch.set(doc(db, 'teacherSettings', DEFAULT_CLASS_CODE), teacherPayload);
    await batch.commit();

    return {
      classSettings: { ...classPayload, updatedAt: null },
      teacherSettings: { ...teacherPayload, updatedAt: null },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `classSettings/${DEFAULT_CLASS_CODE}`);
  }
}

export async function saveClassNameForSchoolYear(
  currentClassSettings: ClassSettings,
  schoolYear: string,
  classDisplayName: string
): Promise<ClassSettings> {
  const rawYear = schoolYear.trim();
  if (
    rawYear.length < 4 ||
    rawYear.length > 20 ||
    !SCHEMA_LIMITS.schoolYearPattern.test(rawYear)
  ) {
    throw new Error('Năm học cần theo định dạng như 2026-2027.');
  }
  const safeYear = normalizeSchoolYear(rawYear);
  const cleanName = sanitizeText(classDisplayName, SCHEMA_LIMITS.maxClassDisplayName);
  if (cleanName.length < 1) {
    throw new Error('Tên lớp không được để trống (ví dụ: Lớp 3A, Lớp 3B, Lớp 3C...).');
  }

  const nextMap = sanitizeClassNamesByYear(
    {
      ...currentClassSettings.classNamesByYear,
      [safeYear]: cleanName,
    },
    safeYear,
    cleanName
  );
  nextMap[safeYear] = cleanName;

  const classPayload = {
    classCode: DEFAULT_CLASS_CODE,
    classDisplayName: cleanName,
    classNamesByYear: nextMap,
    activeSchoolYear: safeYear,
    currentPeriodName:
      sanitizeText(currentClassSettings.currentPeriodName, SCHEMA_LIMITS.maxPeriodName) ||
      DEFAULT_PERIOD_NAME,
    parentPinEnabled: currentClassSettings.parentPinEnabled,
    parentPinHash: currentClassSettings.parentPinHash,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'classSettings', DEFAULT_CLASS_CODE), classPayload);
    return { ...classPayload, updatedAt: null };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `classSettings/${DEFAULT_CLASS_CODE}`);
  }
}

export async function saveClassGeneralSettings(
  currentClassSettings: ClassSettings,
  updates: {
    classDisplayName?: string;
    activeSchoolYear?: string;
    currentPeriodName?: string;
  }
): Promise<ClassSettings> {
  const rawYear =
    updates.activeSchoolYear !== undefined
      ? updates.activeSchoolYear.trim()
      : currentClassSettings.activeSchoolYear;
  if (
    rawYear.length < 4 ||
    rawYear.length > 20 ||
    !SCHEMA_LIMITS.schoolYearPattern.test(rawYear)
  ) {
    throw new Error('Năm học cần theo định dạng như 2026-2027.');
  }
  const nextSchoolYear = normalizeSchoolYear(rawYear);

  const fallbackNameForNextYear =
    currentClassSettings.classNamesByYear?.[nextSchoolYear] ||
    currentClassSettings.classDisplayName;

  const nextDisplayName = sanitizeText(
    updates.classDisplayName !== undefined
      ? updates.classDisplayName
      : fallbackNameForNextYear,
    SCHEMA_LIMITS.maxClassDisplayName
  );
  if (nextDisplayName.length < 1) {
    throw new Error('Tên lớp không được để trống (ví dụ: Lớp 3A, Lớp 3B...).');
  }

  const nextPeriodName = sanitizeText(
    updates.currentPeriodName !== undefined
      ? updates.currentPeriodName
      : currentClassSettings.currentPeriodName,
    SCHEMA_LIMITS.maxPeriodName
  );
  if (nextPeriodName.length < 1) {
    throw new Error('Tên đợt thi đua không được để trống (ví dụ: Tháng 10, Học kì I...).');
  }

  const nextMap = sanitizeClassNamesByYear(
    {
      ...currentClassSettings.classNamesByYear,
      [nextSchoolYear]: nextDisplayName,
    },
    nextSchoolYear,
    nextDisplayName
  );
  nextMap[nextSchoolYear] = nextDisplayName;

  const classPayload = {
    classCode: DEFAULT_CLASS_CODE,
    classDisplayName: nextDisplayName,
    classNamesByYear: nextMap,
    activeSchoolYear: nextSchoolYear,
    currentPeriodName: nextPeriodName,
    parentPinEnabled: currentClassSettings.parentPinEnabled,
    parentPinHash: currentClassSettings.parentPinHash,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'classSettings', DEFAULT_CLASS_CODE), classPayload);
    return { ...classPayload, updatedAt: null };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `classSettings/${DEFAULT_CLASS_CODE}`);
  }
}

export async function createPeriodArchive(
  teacherUid: string,
  payload: {
    classDisplayName: string;
    schoolYear: string;
    periodName: string;
    students: StudentSummary[];
  }
): Promise<PeriodArchive> {
  const archiveId = makeSafeId('arc');
  const cleanClassName =
    sanitizeText(payload.classDisplayName, SCHEMA_LIMITS.maxClassDisplayName) ||
    DEFAULT_CLASS_DISPLAY_NAME;
  const cleanPeriodName =
    sanitizeText(payload.periodName, SCHEMA_LIMITS.maxPeriodName) || DEFAULT_PERIOD_NAME;
  const safeYear = normalizeSchoolYear(payload.schoolYear);

  const sortedStandings: PeriodArchiveStanding[] = [...payload.students]
    .map((s) => ({
      studentName: sanitizeText(s.studentName, SCHEMA_LIMITS.maxStudentName),
      groupName: s.groupName,
      rankScore: calculateStudentRankScore(s),
      totalStars: Math.max(0, Math.round(s.totalStars)),
      confirmedSessions: Math.max(0, Math.round(s.confirmedSessions)),
      diamondCount: Math.max(0, Math.round(s.diamondCount)),
      goldCount: Math.max(0, Math.round(s.goldCount)),
      silverCount: Math.max(0, Math.round(s.silverCount)),
      bronzeCount: Math.max(0, Math.round(s.bronzeCount)),
      avgAccuracy: Math.min(100, Math.max(0, Math.round(s.avgAccuracy))),
    }))
    .sort((a, b) => {
      if (b.rankScore !== a.rankScore) return b.rankScore - a.rankScore;
      if (b.totalStars !== a.totalStars) return b.totalStars - a.totalStars;
      return b.avgAccuracy - a.avgAccuracy;
    })
    .slice(0, SCHEMA_LIMITS.maxArchiveStandings);

  const totalConfirmedSessions = payload.students.reduce((acc, s) => acc + s.confirmedSessions, 0);
  const totalMedals = payload.students.reduce(
    (acc, s) => acc + s.diamondCount + s.goldCount + s.silverCount + s.bronzeCount,
    0
  );
  const totalStars = payload.students.reduce((acc, s) => acc + s.totalStars, 0);

  const archiveDoc = {
    archiveId,
    classCode: DEFAULT_CLASS_CODE,
    classDisplayName: cleanClassName,
    schoolYear: safeYear,
    periodName: cleanPeriodName,
    totalStudents: Math.min(500, payload.students.length),
    totalConfirmedSessions: Math.min(50000, totalConfirmedSessions),
    totalMedals: Math.min(50000, totalMedals),
    totalStars: Math.min(5000000, totalStars),
    standings: sortedStandings,
    archivedByUid: teacherUid,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'periodArchives', archiveId), archiveDoc);
    return { ...archiveDoc, createdAt: null };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `periodArchives/${archiveId}`);
  }
}

export function subscribePeriodArchives(
  onData: (archives: PeriodArchive[]) => void
): Unsubscribe {
  const path = 'periodArchives';
  const q = query(
    collection(db, path),
    where('classCode', '==', DEFAULT_CLASS_CODE),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as PeriodArchive);
      list.sort((a, b) => {
        const ta = a.createdAt?.toMillis?.() ?? 0;
        const tb = b.createdAt?.toMillis?.() ?? 0;
        return tb - ta;
      });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function deletePeriodArchive(archiveId: string): Promise<void> {
  if (!SCHEMA_LIMITS.idPattern.test(archiveId)) return;
  try {
    await deleteDoc(doc(db, 'periodArchives', archiveId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `periodArchives/${archiveId}`);
  }
}
