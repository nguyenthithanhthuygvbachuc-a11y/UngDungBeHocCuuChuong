import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, DEFAULT_CLASS_CODE, googleProvider } from './firebase';
import {
  addSingleStudent,
  confirmSessionByParent,
  createDailyAssignment,
  createPeriodArchive,
  deleteDailyAssignment,
  deletePeriodArchive,
  deleteStudentRecord,
  ensureTeacherProfile,
  fetchAssignmentById,
  fetchSessionById,
  fetchTeacherSettingsOnce,
  getDefaultClassSettings,
  importStudentsForSchoolYear,
  isTeacherUser,
  makeSafeId,
  resetLeaderboardForSchoolYear,
  saveClassGeneralSettings,
  saveClassNameForSchoolYear,
  saveParentPinSettings,
  savePendingPracticeSession,
  seedSampleClass3A,
  sendTeacherPraise,
  subscribeClassAssignments,
  subscribeClassPraises,
  subscribeClassSessions,
  subscribeClassSettings,
  subscribeClassStudents,
  subscribePeriodArchives,
  toggleAssignmentActive,
  updateStudentBasicInfo,
} from './services/firestoreService';
import {
  getClassNameForYear,
  normalizeSchoolYear,
  type ClassSettings,
  type DailyAssignment,
  type ParentFluency,
  type PeriodArchive,
  type PracticeConfig,
  type PracticeSession,
  type ResetLeaderboardOptions,
  type StudentSummary,
  type TeacherPraise,
  type UserProfile,
} from './types';
import { generateConfirmCode, getTodayIsoDate } from './utils/mathEngine';
import { DEFAULT_PARENT_PIN } from './utils/pinHash';
import { soundManager } from './utils/sound';
import { LeaderboardView } from './components/LeaderboardView';
import { ParentConfirmModal } from './components/ParentConfirmModal';
import { ParentPageView } from './components/ParentPageView';
import { PracticeArena, type CompletedQuizOutput } from './components/PracticeArena';
import { PracticeHubView } from './components/PracticeHubView';
import { PracticeResultView } from './components/PracticeResultView';
import { RolePortalView } from './components/RolePortalView';
import { TeacherLedgerView } from './components/TeacherLedgerView';

type AppPage = 'portal' | 'student' | 'parent' | 'leaderboard' | 'teacher';

function parseInitialPage(): AppPage {
  if (typeof window === 'undefined') return 'portal';
  const params = new URLSearchParams(window.location.search);
  if (params.get('verify')) return 'parent';
  if (params.get('assignment')) return 'student';
  const pageParam = params.get('page');
  if (pageParam === 'hoc-sinh') return 'student';
  if (pageParam === 'phu-huynh') return 'parent';
  if (pageParam === 'giao-vien') return 'teacher';
  if (pageParam === 'xep-hang') return 'leaderboard';
  return 'portal';
}

function pageToQuerySlug(page: AppPage): string | null {
  if (page === 'student') return 'hoc-sinh';
  if (page === 'parent') return 'phu-huynh';
  if (page === 'teacher') return 'giao-vien';
  if (page === 'leaderboard') return 'xep-hang';
  return null;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState('');
  const [teacherProfile, setTeacherProfile] = useState<UserProfile | null>(null);

  const [students, setStudents] = useState<StudentSummary[]>([]);
  const [assignments, setAssignments] = useState<DailyAssignment[]>([]);
  const [sessions, setSessions] = useState<PracticeSession[]>([]);
  const [praises, setPraises] = useState<TeacherPraise[]>([]);
  const [periodArchives, setPeriodArchives] = useState<PeriodArchive[]>([]);
  const [classSettings, setClassSettings] = useState<ClassSettings>(() => getDefaultClassSettings());
  const [teacherPin, setTeacherPin] = useState<string>(DEFAULT_PARENT_PIN);

  // Local fallback sessions if a student explicitly chooses guest trial without picking a name
  const [localFallbackSessions, setLocalFallbackSessions] = useState<PracticeSession[]>([]);

  const [activePage, setActivePage] = useState<AppPage>(() => parseInitialPage());
  const [activePractice, setActivePractice] = useState<PracticeConfig | null>(null);
  const [justFinishedSession, setJustFinishedSession] = useState<PracticeSession | null>(null);
  const [highlightedParentSessionId, setHighlightedParentSessionId] = useState<string | null>(null);
  const [teacherModalSession, setTeacherModalSession] = useState<PracticeSession | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(() => soundManager.isEnabled());
  const [deepLinkNotice, setDeepLinkNotice] = useState('');

  const [selectedStudentId, setSelectedStudentId] = useState<string>(() => {
    try {
      return localStorage.getItem('toanvui3_selected_student_id') || '';
    } catch {
      return '';
    }
  });

  const navigateToPage = (nextPage: AppPage) => {
    setActivePractice(null);
    setJustFinishedSession(null);
    setActivePage(nextPage);
    if (typeof window !== 'undefined') {
      const slug = pageToQuerySlug(nextPage);
      const nextUrl = slug
        ? `${window.location.pathname}?page=${slug}`
        : window.location.pathname;
      window.history.replaceState({}, '', nextUrl);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSelectStudentId = (id: string) => {
    setSelectedStudentId(id);
    try {
      if (id) {
        localStorage.setItem('toanvui3_selected_student_id', id);
      } else {
        localStorage.removeItem('toanvui3_selected_student_id');
      }
    } catch {
      // ignore storage errors
    }
  };

  const isTeacher = isTeacherUser(user);

  const selectedSchoolYear = normalizeSchoolYear(classSettings.activeSchoolYear);

  const selectedYearClassName = useMemo(
    () => getClassNameForYear(classSettings, selectedSchoolYear),
    [classSettings, selectedSchoolYear]
  );

  const activeYearClassName = selectedYearClassName;

  const yearStudents = useMemo(() => {
    return [...students].sort((a, b) => a.studentName.localeCompare(b.studentName, 'vi'));
  }, [students]);

  const selectedStudent = useMemo(() => {
    if (!selectedStudentId) return null;
    return students.find((s) => s.studentId === selectedStudentId) || null;
  }, [students, selectedStudentId]);

  const allSessions = useMemo(() => {
    return [...localFallbackSessions, ...sessions];
  }, [localFallbackSessions, sessions]);

  const studentOwnSessions = useMemo(() => {
    if (!selectedStudent) return localFallbackSessions;
    return allSessions.filter((s) => s.studentId === selectedStudent.studentId);
  }, [allSessions, localFallbackSessions, selectedStudent]);

  const studentOwnPraises = useMemo(() => {
    if (!selectedStudent) return praises.slice(0, 3);
    return praises.filter((p) => p.studentId === selectedStudent.studentId);
  }, [praises, selectedStudent]);

  // 1. Auth observer (strictly for Teacher login; never blocks Student/Parent/Leaderboard)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser && isTeacherUser(nextUser)) {
        try {
          const [loaded, tSettings] = await Promise.all([
            ensureTeacherProfile(nextUser),
            fetchTeacherSettingsOnce(),
          ]);
          setTeacherProfile(loaded);
          setTeacherPin(tSettings.parentPin);
        } catch (err) {
          console.error('Teacher profile init failed:', err);
        }
      } else {
        setTeacherProfile(null);
        setTeacherPin(DEFAULT_PARENT_PIN);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // 2. Public Class Firestore listeners (works immediately without login for Student, Parent, Leaderboard)
  useEffect(() => {
    const unsubStudents = subscribeClassStudents(setStudents);
    const unsubAssignments = subscribeClassAssignments(setAssignments);
    const unsubSessions = subscribeClassSessions(setSessions);
    const unsubPraises = subscribeClassPraises(setPraises);
    const unsubArchives = subscribePeriodArchives(setPeriodArchives);
    const unsubSettings = subscribeClassSettings((nextSettings) => {
      setClassSettings(nextSettings);
    });

    return () => {
      unsubStudents();
      unsubAssignments();
      unsubSessions();
      unsubPraises();
      unsubArchives();
      unsubSettings();
    };
  }, []);

  // 3. Handle Zalo deep links (?assignment=... or ?verify=...) without requiring login
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const assignmentParam = params.get('assignment');
    const verifyParam = params.get('verify');

    if (!assignmentParam && !verifyParam) return;

    const resolveLink = async () => {
      try {
        if (verifyParam) {
          const sess = await fetchSessionById(verifyParam);
          setActivePage('parent');
          if (sess) {
            setHighlightedParentSessionId(sess.sessionId);
            handleSelectStudentId(sess.studentId);
            setDeepLinkNotice('');
          } else {
            setDeepLinkNotice('Không tìm thấy phiếu xác nhận này.');
          }
        } else if (assignmentParam) {
          const task = await fetchAssignmentById(assignmentParam);
          setActivePage('student');
          if (task) {
            let savedId = '';
            try {
              savedId = localStorage.getItem('toanvui3_selected_student_id') || '';
            } catch {
              savedId = '';
            }
            if (savedId) {
              setActivePractice({
                assignmentId: task.assignmentId,
                title: task.title,
                operations: task.operations,
                tables: task.tables,
                questionCount: task.questionCount,
                targetSeconds: task.targetSeconds,
              });
              setDeepLinkNotice('');
            } else {
              setDeepLinkNotice(
                `Cô vừa giao nhiệm vụ "${task.title}". Con hãy chọn đúng tên mình ở Bước 1 bên dưới rồi bấm Làm ngay nhé!`
              );
            }
          }
        }
      } catch {
        setDeepLinkNotice('Không thể mở liên kết Zalo lúc này. Vui lòng thử lại.');
      } finally {
        const slug = verifyParam ? 'phu-huynh' : 'hoc-sinh';
        window.history.replaceState({}, '', `${window.location.pathname}?page=${slug}`);
      }
    };

    void resolveLink();
  }, []);

  const handleTeacherSignIn = async () => {
    setAuthError('');
    soundManager.playClick();
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error && err.message.includes('popup-closed')
          ? 'Cửa sổ đăng nhập đã đóng. Thầy/Cô hãy bấm đăng nhập lại nhé.'
          : 'Không thể đăng nhập Google lúc này. Vui lòng thử lại.'
      );
    }
  };

  const handleTeacherSignOut = async () => {
    soundManager.playClick();
    await signOut(auth);
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    soundManager.setEnabled(next);
    setSoundEnabled(next);
    if (next) soundManager.playClick();
  };

  const handlePracticeComplete = async (output: CompletedQuizOutput) => {
    setActivePractice(null);

    if (selectedStudent) {
      const savedSession = await savePendingPracticeSession(selectedStudent, {
        assignmentId: output.config.assignmentId,
        assignmentTitle: output.config.title,
        tablesPracticed: output.tablesPracticed,
        totalQuestions: output.totalQuestions,
        correctAnswers: output.correctAnswers,
        accuracy: output.accuracy,
        starsEarned: output.starsEarned,
        durationSeconds: output.durationSeconds,
        medalTier: output.medalTier,
        weakFacts: output.weakFacts,
      });
      setHighlightedParentSessionId(savedSession.sessionId);
      setJustFinishedSession(savedSession);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // Local practice session when student explicitly chose trial without picking a name
    const guestSession: PracticeSession = {
      sessionId: makeSafeId('local'),
      studentId: 'local_guest',
      ownerUid: 'local_guest',
      classCode: DEFAULT_CLASS_CODE,
      studentName: 'Học sinh thử nghiệm',
      groupName: 'Tổ 1',
      assignmentId: output.config.assignmentId,
      assignmentTitle: output.config.title,
      tablesPracticed: output.tablesPracticed,
      totalQuestions: output.totalQuestions,
      correctAnswers: output.correctAnswers,
      accuracy: output.accuracy,
      starsEarned: output.starsEarned,
      durationSeconds: output.durationSeconds,
      medalTier: output.medalTier,
      status: 'pending_parent',
      confirmCode: generateConfirmCode(),
      parentConfirmedBy: '',
      parentFluency: '',
      parentNote: '',
      weakFacts: output.weakFacts,
      createdAt: null,
      updatedAt: null,
    };
    setLocalFallbackSessions((prev) => [guestSession, ...prev]);
    setHighlightedParentSessionId(guestSession.sessionId);
    setJustFinishedSession(guestSession);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleConfirmSession = async (
    session: PracticeSession,
    payload: {
      parentConfirmedBy: string;
      parentFluency: Exclude<ParentFluency, ''>;
      parentNote: string;
    }
  ) => {
    if (session.studentId === 'local_guest') {
      const updated: PracticeSession = {
        ...session,
        status: 'confirmed',
        parentConfirmedBy: payload.parentConfirmedBy,
        parentFluency: payload.parentFluency,
        parentNote: payload.parentNote,
      };
      setLocalFallbackSessions((prev) =>
        prev.map((s) => (s.sessionId === updated.sessionId ? updated : s))
      );
      return;
    }

    const targetStudent = students.find((s) => s.studentId === session.studentId);
    if (!targetStudent) {
      throw new Error('Không tìm thấy hồ sơ học sinh tương ứng trong danh sách lớp.');
    }

    await confirmSessionByParent(session, targetStudent, payload);
    if (teacherModalSession?.sessionId === session.sessionId) {
      setTeacherModalSession({
        ...session,
        status: 'confirmed',
        parentConfirmedBy: payload.parentConfirmedBy,
        parentFluency: payload.parentFluency,
        parentNote: payload.parentNote,
      });
    }
  };

  const handleResetLeaderboard = async (options: ResetLeaderboardOptions) => {
    if (!user || !isTeacher) {
      throw new Error('Chỉ giáo viên mới được phép xóa bảng xếp hạng.');
    }

    let archivedName: string | undefined;
    if (options.saveArchive && students.length > 0) {
      const periodLabel = options.archivePeriodName.trim() || classSettings.currentPeriodName;
      await createPeriodArchive(user.uid, {
        classDisplayName: selectedYearClassName,
        schoolYear: selectedSchoolYear,
        periodName: periodLabel,
        students,
      });
      archivedName = periodLabel;
    }

    const res = await resetLeaderboardForSchoolYear(students);

    const nextPeriod = options.nextPeriodName.trim();
    if (nextPeriod && nextPeriod !== classSettings.currentPeriodName) {
      const updated = await saveClassGeneralSettings(classSettings, {
        currentPeriodName: nextPeriod,
      });
      setClassSettings(updated);
    }

    return { ...res, archivedName };
  };

  const navItems: { id: Exclude<AppPage, 'portal'>; label: string }[] = [
    { id: 'student', label: 'Học sinh' },
    { id: 'parent', label: 'Phụ huynh' },
    { id: 'leaderboard', label: 'Xếp hạng' },
    { id: 'teacher', label: 'Giáo viên' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => {
              soundManager.playClick();
              navigateToPage('portal');
            }}
            className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-sky-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Toán Vui Lớp 3
          </button>

          {/* Zone 2: 4 concise single-line text nav links */}
          <nav
            aria-label="Điều hướng từng trang"
            className="hidden md:flex items-center gap-7 text-sm font-semibold text-slate-600"
          >
            {navItems.map((item) => {
              const active = !activePractice && activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    soundManager.playClick();
                    navigateToPage(item.id);
                  }}
                  className={`py-1 border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-sky-600 text-slate-900'
                      : 'border-transparent hover:text-slate-900 hover:border-slate-300'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action (Teacher Portal entry or Teacher sign-out; never asks students/parents to log in) */}
          <div className="shrink-0">
            {isTeacher ? (
              <button
                type="button"
                onClick={handleTeacherSignOut}
                className="px-4 py-2 text-xs font-bold text-amber-900 bg-amber-100 hover:bg-amber-200 rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Đăng xuất GV
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  soundManager.playClick();
                  navigateToPage('teacher');
                }}
                className="px-4 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Cổng Giáo viên
              </button>
            )}
          </div>
        </div>

        {/* Compact Mobile Navigation Row (only < md) */}
        <nav
          aria-label="Điều hướng di động"
          className="md:hidden border-t border-slate-100 px-3 py-1.5 flex items-center justify-around gap-1 bg-white"
        >
          {navItems.map((item) => {
            const active = !activePractice && activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  soundManager.playClick();
                  navigateToPage(item.id);
                }}
                className={`px-2 py-1.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                  active ? 'border-sky-600 text-sky-700' : 'border-transparent text-slate-600'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-7 sm:py-9">
        {authError && (
          <div className="mb-6 p-3.5 rounded-xl border border-rose-200 bg-rose-50 text-sm text-rose-800">
            {authError}
          </div>
        )}

        {deepLinkNotice && (
          <div className="mb-6 p-4 rounded-2xl border border-sky-200 bg-sky-50 text-sm text-sky-900">
            {deepLinkNotice}
          </div>
        )}

        {activePractice ? (
          <PracticeArena
            config={activePractice}
            soundEnabled={soundEnabled}
            onToggleSound={handleToggleSound}
            onExit={() => setActivePractice(null)}
            onComplete={handlePracticeComplete}
          />
        ) : justFinishedSession ? (
          <PracticeResultView
            session={justFinishedSession}
            isGuestTrial={justFinishedSession.studentId === 'local_guest'}
            onHandToParent={() => {
              setHighlightedParentSessionId(justFinishedSession.sessionId);
              setJustFinishedSession(null);
              navigateToPage('parent');
            }}
            onPracticeAgain={() => {
              setJustFinishedSession(null);
              navigateToPage('student');
            }}
            onRetryMistakes={(cfg) => {
              setJustFinishedSession(null);
              setActivePractice(cfg);
            }}
          />
        ) : activePage === 'portal' ? (
          <RolePortalView
            classDisplayName={activeYearClassName}
            activeSchoolYear={classSettings.activeSchoolYear}
          />
        ) : activePage === 'student' ? (
          <PracticeHubView
            classDisplayName={selectedYearClassName}
            currentPeriodName={classSettings.currentPeriodName}
            selectedStudent={selectedStudent}
            yearStudents={yearStudents}
            selectedSchoolYear={selectedSchoolYear}
            assignments={assignments}
            sessions={studentOwnSessions}
            praises={studentOwnPraises}
            soundEnabled={soundEnabled}
            onSelectStudentId={handleSelectStudentId}
            onToggleSound={handleToggleSound}
            onStartPractice={(cfg) => setActivePractice(cfg)}
            onOpenVerifySession={(sess) => {
              setHighlightedParentSessionId(sess.sessionId);
              navigateToPage('parent');
            }}
          />
        ) : activePage === 'parent' ? (
          <ParentPageView
            yearStudents={yearStudents}
            selectedStudent={selectedStudent}
            selectedSchoolYear={selectedSchoolYear}
            classSettings={classSettings}
            sessions={allSessions}
            praises={studentOwnPraises}
            highlightedSessionId={highlightedParentSessionId}
            onSelectStudentId={handleSelectStudentId}
            onGoToStudentPage={() => navigateToPage('student')}
            onConfirmSession={handleConfirmSession}
          />
        ) : activePage === 'leaderboard' ? (
          <LeaderboardView
            students={students}
            classSettings={classSettings}
            periodArchives={periodArchives}
            currentStudentId={selectedStudent?.studentId}
            isTeacher={isTeacher}
            selectedSchoolYear={selectedSchoolYear}
            onResetLeaderboard={handleResetLeaderboard}
          />
        ) : !authReady ? (
          <div className="py-20 text-center text-sm text-slate-500">
            Đang kiểm tra tài khoản giáo viên...
          </div>
        ) : (
          <TeacherLedgerView
            isTeacher={isTeacher}
            isSignedIn={Boolean(user)}
            signedInEmail={user?.email}
            selectedSchoolYear={selectedSchoolYear}
            classSettings={classSettings}
            teacherPin={teacherPin}
            students={students}
            assignments={assignments}
            sessions={sessions}
            periodArchives={periodArchives}
            onSaveClassNameForYear={async (schoolYear, classDisplayName) => {
              if (!user || !isTeacher) {
                throw new Error('Chỉ giáo viên mới được đổi tên lớp học.');
              }
              const saved = await saveClassNameForSchoolYear(
                classSettings,
                schoolYear,
                classDisplayName
              );
              setClassSettings(saved);
            }}
            onSaveParentPin={async (enabled, pin) => {
              if (!user || !isTeacher) {
                throw new Error('Chỉ giáo viên mới được thay đổi Mã PIN Phụ huynh.');
              }
              const saved = await saveParentPinSettings(classSettings, enabled, pin);
              setClassSettings(saved.classSettings);
              setTeacherPin(saved.teacherSettings.parentPin);
            }}
            onSignIn={handleTeacherSignIn}
            onSignOut={handleTeacherSignOut}
            onGoBackHome={() => navigateToPage('portal')}
            onImportRoster={async (schoolYear, rows, mode) => {
              if (!user || !isTeacher) throw new Error('Chỉ giáo viên mới được nhập danh sách.');
              return importStudentsForSchoolYear(
                user.uid,
                schoolYear,
                rows,
                mode,
                students
              );
            }}
            onAddSingleStudent={async (schoolYear, studentName, groupName) => {
              if (!user || !isTeacher) throw new Error('Chỉ giáo viên mới được thêm học sinh.');
              await addSingleStudent(user.uid, schoolYear, studentName, groupName);
            }}
            onUpdateStudentInfo={async (studentId, studentName, groupName) => {
              if (!user || !isTeacher) throw new Error('Chỉ giáo viên mới được sửa thông tin học sinh.');
              await updateStudentBasicInfo(studentId, studentName, groupName);
            }}
            onDeleteStudent={deleteStudentRecord}
            onResetLeaderboard={handleResetLeaderboard}
            onDeletePeriodArchive={async (archiveId) => {
              if (!user || !isTeacher) throw new Error('Chỉ giáo viên mới được xóa lịch sử đợt.');
              await deletePeriodArchive(archiveId);
            }}
            onCreateAssignment={async (payload) => {
              if (!user || !isTeacher) throw new Error('Chỉ giáo viên mới được giao bài.');
              return createDailyAssignment(user.uid, payload);
            }}
            onToggleAssignmentActive={async (assignmentId, isActive) => {
              if (!user || !isTeacher) throw new Error('Chỉ giáo viên mới được bật/tắt bài luyện.');
              await toggleAssignmentActive(assignmentId, isActive);
            }}
            onDeleteAssignment={deleteDailyAssignment}
            onSendPraise={async (student, payload) => {
              if (!user || !isTeacher) throw new Error('Chỉ giáo viên mới được gửi lời khen.');
              await sendTeacherPraise(
                user.uid,
                teacherProfile?.displayName || `Giáo viên ${selectedYearClassName}`,
                student,
                payload
              );
            }}
            onSeedDemoClass={async (schoolYear) => {
              if (!user || !isTeacher) return;
              await seedSampleClass3A(user.uid, schoolYear);
            }}
            onOpenSessionVerify={(sess) => setTeacherModalSession(sess)}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>
            Toán Vui Lớp 3 — Học sinh, Phụ huynh & Xếp hạng không cần đăng nhập · Trang Giáo viên bảo vệ riêng
          </span>
          <span>
            {selectedYearClassName} · {classSettings.currentPeriodName} · Năm học{' '}
            {selectedSchoolYear} · {getTodayIsoDate()}
          </span>
        </div>
      </footer>

      {/* Teacher Quick Session Inspect Modal (Teacher Only) */}
      {isTeacher && teacherModalSession && (
        <ParentConfirmModal
          session={teacherModalSession}
          defaultParentName={teacherProfile?.displayName || 'Giáo viên xác minh'}
          isDemoLocal={false}
          onClose={() => setTeacherModalSession(null)}
          onConfirm={(payload) => handleConfirmSession(teacherModalSession, payload)}
        />
      )}
    </div>
  );
}
