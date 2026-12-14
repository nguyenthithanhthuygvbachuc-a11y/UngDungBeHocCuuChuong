import { useState } from 'react';
import { LogOut, UserCheck, X } from 'lucide-react';
import { GROUPS, type GroupName, type UserProfile } from '../types';

interface ProfileModalProps {
  profile: UserProfile;
  isTeacher: boolean;
  onClose: () => void;
  onSave: (payload: {
    studentName: string;
    groupName: GroupName;
    parentName: string;
  }) => Promise<void>;
  onSignOut: () => void;
}

export function ProfileModal({
  profile,
  isTeacher,
  onClose,
  onSave,
  onSignOut,
}: ProfileModalProps) {
  const [studentName, setStudentName] = useState(profile.studentName);
  const [groupName, setGroupName] = useState<GroupName>(profile.groupName);
  const [parentName, setParentName] = useState(profile.parentName || '');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (studentName.trim().length < 2) {
      setErrorMsg('Vui lòng nhập họ tên học sinh (ít nhất 2 ký tự).');
      return;
    }
    setSaving(true);
    try {
      await onSave({
        studentName: studentName.trim(),
        groupName,
        parentName: parentName.trim(),
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể lưu hồ sơ.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white border border-slate-200 rounded-3xl max-w-md w-full overflow-hidden shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-sky-600" />
            <h2 className="font-bold text-base text-slate-900">Hồ sơ học sinh & Gia đình</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="text-xs text-slate-500">
            Vai trò tài khoản:{' '}
            <strong className="text-slate-800">
              {isTeacher ? 'Giáo viên chủ nhiệm (Quản lý Sổ huy chương)' : 'Học sinh & Phụ huynh Lớp 3A'}
            </strong>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Họ tên học sinh hiển thị trên Bảng xếp hạng
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Tổ học tập (Nhóm lớp 3A)
            </label>
            <div className="grid grid-cols-4 gap-2">
              {GROUPS.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGroupName(g)}
                  className={`py-2 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
                    groupName === g
                      ? 'bg-sky-600 text-white border-sky-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Họ tên phụ huynh thường xác nhận (tùy chọn)
            </label>
            <input
              type="text"
              maxLength={80}
              value={parentName}
              onChange={(e) => setParentName(e.target.value)}
              placeholder="Ví dụ: Mẹ Nguyễn Thị Lan"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          {errorMsg && (
            <p className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
              {errorMsg}
            </p>
          )}

          <div className="flex items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Đăng xuất
            </button>

            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 text-sm font-bold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
            >
              {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
