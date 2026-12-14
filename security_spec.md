# Security Specification — Toán Vui Lớp 3 (Sổ Huy Chương)

## 1. Data Invariants
1. **Identity & Role Integrity**: Regular authenticated users can only create their own `/users/{userId}` with `role == 'student'` and `uid == request.auth.uid`. Users cannot escalate their `role` to `'teacher'` or write to `/admins/{userId}`.
2. **PII Isolation**: `/users/{userId}` is strictly private (`isOwner(userId) || isAdmin()`). Public class leaderboard `/students/{studentId}` contains zero email, phone, or home address fields.
3. **Global Consistency Invariant**: Every `/sessions/{sessionId}` created by a student must reference an existing `/students/{studentId}` owned by `request.auth.uid`.
4. **Parent Confirmation Gate & Terminal Locking**: Every `/sessions/{sessionId}` created by a non-admin MUST start with `status == 'pending_parent'`. Once transitioned to `status == 'confirmed'` via the Parent Confirmation action, the session is terminal-locked and cannot be altered by non-admins.
5. **Teacher-Only Governance**: Only verified Teacher Admins (`isAdmin()`) may create/edit/delete `/assignments/{assignmentId}`, issue `/praises/{praiseId}`, or edit `teacherNote` / `rewardCount` on `/students/{studentId}`.
6. **Temporal & Volumetric Integrity**: Every `createdAt`, `updatedAt`, and `confirmedAt` timestamp MUST equal `request.time`. Every string and list is strictly bounded in `.size()`, and every document ID path variable must pass `isValidId()`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Role Self-Escalation**: Non-admin creates `/users/{uid}` with `role: "teacher"`.
2. **Admin Registry Injection**: Non-admin writes `/admins/{uid}` to grant themselves teacher privileges.
3. **Unverified Email Admin Spoof**: Token with `email: "nguyenthithanhthuygvbachuc@gmail.com"` but `email_verified: false` attempts to create `/assignments/a1`.
4. **Cross-User PII Read**: Authenticated Student A attempts `get` on `/users/{studentB_uid}`.
5. **Shadow Ghost Field Injection**: Student creates `/sessions/s1` with extra ghost field `isOfficialOverride: true`.
6. **Direct Self-Confirmation Bypass**: Student creates `/sessions/s2` with `status: "confirmed"` directly on create instead of `"pending_parent"`.
7. **Terminal State Tampering**: Student updates an already `status: "confirmed"` session to increase `starsEarned` from 12 to 999.
8. **Orphaned Session Creation**: Student creates `/sessions/s3` referencing a non-existent `studentId: "ghost_student_999"`.
9. **Cross-Student Impersonation**: Student A attempts to create `/sessions/s4` with `studentId` owned by Student B.
10. **Client-Spoofed Timestamp**: Student creates `/sessions/s5` with a forged past/future `createdAt` instead of `request.time`.
11. **Value Poisoning & Denial-of-Wallet**: Student updates `/students/{studentId}` with a 50KB `studentName` or invalid `totalStars: "999999"` string.
12. **Unauthorized Assignment / Praise Forgery**: Non-admin student attempts to create `/assignments/fake_task` or `/praises/fake_praise` or modify `teacherNote` on `/students/{studentId}`.
