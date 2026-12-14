import { useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardPaste,
  FileSpreadsheet,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  GROUPS,
  type GroupName,
  type ImportedStudentRow,
} from '../types';
import {
  downloadSampleRosterCsv,
  downloadSampleRosterExcel,
  parseRosterFile,
  parseRosterFromText,
} from '../utils/rosterParser';
import { soundManager } from '../utils/sound';

interface RosterImportCardProps {
  selectedYear: string;
  classNameForYear?: string;
  existingCountInYear: number;
  onImport: (
    schoolYear: string,
    rows: ImportedStudentRow[],
    mode: 'append' | 'replace'
  ) => Promise<{ added: number; removed: number }>;
}

export function RosterImportCard({
  selectedYear,
  classNameForYear,
  existingCountInYear,
  onImport,
}: RosterImportCardProps) {
  const [inputTab, setInputTab] = useState<'file' | 'paste'>('file');
  const [pasteText, setPasteText] = useState('');
  const [fileName, setFileName] = useState('');
  const [previewRows, setPreviewRows] = useState<ImportedStudentRow[]>([]);
  const [importMode, setImportMode] = useState<'append' | 'replace'>('replace');
  const [importing, setImporting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileSelected = async (file: File | null) => {
    if (!file) return;
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const parsed = await parseRosterFile(file);
      if (parsed.length === 0) {
        setErrorMsg(
          'Không đọc được tên học sinh nào từ file. Vui lòng kiểm tra file có cột "Họ và tên" hoặc tải file mẫu bên cạnh.'
        );
        setPreviewRows([]);
        return;
      }
      setFileName(file.name);
      setPreviewRows(parsed);
      soundManager.playClick();
    } catch {
      setErrorMsg('File không đúng định dạng Excel (.xlsx, .xls), CSV hoặc TXT.');
      setPreviewRows([]);
    }
  };

  const handleParsePasted = () => {
    setErrorMsg('');
    setSuccessMsg('');
    const parsed = parseRosterFromText(pasteText);
    if (parsed.length === 0) {
      setErrorMsg('Chưa nhận diện được tên học sinh. Hãy nhập mỗi học sinh một dòng (Ví dụ: Nguyễn Minh Anh, Tổ 1).');
      return;
    }
    soundManager.playClick();
    setFileName('Danh sách dán trực tiếp');
    setPreviewRows(parsed);
  };

  const handleConfirmImport = async () => {
    if (previewRows.length === 0) return;
    setErrorMsg('');
    setSuccessMsg('');
    setImporting(true);
    try {
      const res = await onImport(selectedYear, previewRows, importMode);
      soundManager.playConfirmChime();
      setSuccessMsg(
        importMode === 'replace'
          ? `Đã cập nhật danh sách ${classNameForYear || 'lớp'}: nhập ${res.added} học sinh (thay thế ${res.removed} bản ghi cũ).`
          : `Đã thêm ${res.added} học sinh mới vào danh sách ${classNameForYear || 'lớp'}.`
      );
      setPreviewRows([]);
      setFileName('');
      setPasteText('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể lưu danh sách học sinh.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="w-5 h-5 text-sky-600" />
          <h3 className="font-bold text-base text-slate-900">
            Nhập file danh sách học sinh{classNameForYear ? ` — ${classNameForYear}` : ''}
          </h3>
        </div>
        <p className="text-xs text-slate-500 mt-1">
          Hỗ trợ file Excel (.xlsx, .xls), CSV hoặc TXT để nhập nhanh danh sách{' '}
          {classNameForYear || 'lớp'} đầu năm học.
        </p>
      </div>

      {/* Mode Switch + Template Download Links */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => {
              soundManager.playClick();
              setInputTab('file');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              inputTab === 'file'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            Tải file Excel / CSV
          </button>
          <button
            type="button"
            onClick={() => {
              soundManager.playClick();
              setInputTab('paste');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              inputTab === 'paste'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
            Dán nhanh từ danh sách
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <button
            type="button"
            onClick={() => {
              soundManager.playClick();
              downloadSampleRosterExcel(selectedYear);
            }}
            className="font-semibold text-sky-700 hover:underline cursor-pointer whitespace-nowrap"
          >
            Tải file mẫu Excel (.xlsx)
          </button>
          <span className="text-slate-300" aria-hidden="true">
            ·
          </span>
          <button
            type="button"
            onClick={() => {
              soundManager.playClick();
              downloadSampleRosterCsv(selectedYear);
            }}
            className="font-semibold text-slate-600 hover:text-slate-900 hover:underline cursor-pointer whitespace-nowrap"
          >
            Tải file mẫu CSV
          </button>
        </div>
      </div>

      {/* Upload Dropzone or Quick Paste Box */}
      {inputTab === 'file' ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const droppedFile = e.dataTransfer.files?.[0] || null;
            void handleFileSelected(droppedFile);
          }}
          className={`border-2 border-dashed rounded-2xl p-6 text-center transition-colors ${
            dragging
              ? 'border-sky-500 bg-sky-50/70'
              : 'border-slate-300 bg-slate-50/60 hover:border-sky-400'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv,.txt"
            onChange={(e) => void handleFileSelected(e.target.files?.[0] || null)}
            className="hidden"
          />
          <Upload className="w-8 h-8 text-sky-600 mx-auto mb-2" />
          <div className="text-sm font-semibold text-slate-900">
            {fileName
              ? `Đã chọn file: ${fileName}`
              : `Kéo thả file danh sách ${classNameForYear || 'lớp'} năm học ${selectedYear} vào đây`}
          </div>
          <p className="text-xs text-slate-500 mt-1 mb-4">
            Định dạng hỗ trợ: Excel (.xlsx, .xls), CSV, TXT — Gồm cột “Họ và tên” và tùy chọn “Tổ”
            (Tổ 1–Tổ 4).
          </p>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2 text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
          >
            Chọn file từ máy tính
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <textarea
            rows={5}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder={`Dán danh sách học sinh từ Excel hoặc gõ mỗi em một dòng:\nNguyễn Minh Anh, Tổ 1\nTrần Gia Bảo, Tổ 2\nLê Khánh Vy, Tổ 3`}
            className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
          <button
            type="button"
            onClick={handleParsePasted}
            className="px-4 py-2 text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 rounded-xl transition-colors cursor-pointer"
          >
            Đọc danh sách vừa dán
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-xl border border-rose-200 bg-rose-50 text-xs font-medium text-rose-800">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50 text-xs font-medium text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Preview Parsed Student Roster Before Saving */}
      {previewRows.length > 0 && (
        <div className="border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs font-bold text-slate-900">
              Xem trước danh sách {classNameForYear || 'lớp'} (
              <span className="font-mono-num text-sky-700">{previewRows.length}</span> học sinh)
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700">
                <input
                  type="radio"
                  name="roster-import-mode"
                  checked={importMode === 'replace'}
                  onChange={() => setImportMode('replace')}
                  className="accent-sky-600"
                />
                <span>
                  Thay thế danh sách hiện tại ({existingCountInYear} HS cũ)
                </span>
              </label>

              <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700">
                <input
                  type="radio"
                  name="roster-import-mode"
                  checked={importMode === 'append'}
                  onChange={() => setImportMode('append')}
                  className="accent-sky-600"
                />
                <span>Thêm bổ sung</span>
              </label>
            </div>
          </div>

          <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
            {previewRows.map((row, idx) => (
              <div
                key={`${idx}_${row.studentName}`}
                className="px-4 py-2 flex items-center justify-between gap-3 text-sm"
              >
                <span className="font-mono-num text-xs text-slate-400 w-7 shrink-0">
                  {idx + 1}.
                </span>
                <input
                  type="text"
                  maxLength={80}
                  value={row.studentName}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setPreviewRows((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, studentName: nextVal } : item))
                    );
                  }}
                  className="flex-1 min-w-0 px-2.5 py-1 text-sm text-slate-900 border border-transparent hover:border-slate-200 focus:border-sky-400 rounded-lg focus:outline-none"
                />
                <select
                  value={row.groupName}
                  onChange={(e) => {
                    const nextGroup = e.target.value as GroupName;
                    setPreviewRows((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, groupName: nextGroup } : item))
                    );
                  }}
                  className="px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                >
                  {GROUPS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    setPreviewRows((prev) => prev.filter((_, i) => i !== idx))
                  }
                  aria-label="Xóa dòng này"
                  className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => {
                setPreviewRows([]);
                setFileName('');
              }}
              className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Hủy xem trước
            </button>
            <button
              type="button"
              disabled={importing}
              onClick={handleConfirmImport}
              className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
            >
              {importing
                ? 'Đang nhập danh sách...'
                : `Lưu ${previewRows.length} học sinh vào danh sách lớp`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
