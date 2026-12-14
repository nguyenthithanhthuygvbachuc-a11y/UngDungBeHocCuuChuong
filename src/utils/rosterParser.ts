import * as XLSX from 'xlsx';
import {
  GROUPS,
  SCHEMA_LIMITS,
  sanitizeText,
  type GroupName,
  type ImportedStudentRow,
} from '../types';

function normalizeGroup(raw: unknown, fallbackIndex: number): GroupName {
  const str = String(raw ?? '')
    .trim()
    .toLowerCase();
  if (str.includes('1')) return 'Tổ 1';
  if (str.includes('2')) return 'Tổ 2';
  if (str.includes('3')) return 'Tổ 3';
  if (str.includes('4')) return 'Tổ 4';
  return GROUPS[fallbackIndex % GROUPS.length];
}

function isHeaderText(value: string): boolean {
  const v = value.trim().toLowerCase();
  return (
    v === 'stt' ||
    v === 'tt' ||
    v === 'họ và tên' ||
    v === 'họ tên' ||
    v === 'ho va ten' ||
    v === 'ho ten' ||
    v === 'tên học sinh' ||
    v === 'ten hoc sinh' ||
    v === 'học sinh' ||
    v === 'student name' ||
    v === 'name'
  );
}

function isPureNumber(value: string): boolean {
  return /^\d+$/.test(value.trim());
}

function extractRowsFromMatrix(matrix: unknown[][]): ImportedStudentRow[] {
  if (!matrix || matrix.length === 0) return [];

  let nameCol = -1;
  let groupCol = -1;
  let startRow = 0;

  // Inspect first 3 rows to locate Vietnamese/English column headers if present
  for (let r = 0; r < Math.min(3, matrix.length); r++) {
    const row = matrix[r] || [];
    let foundName = -1;
    let foundGroup = -1;

    row.forEach((cell, idx) => {
      const text = String(cell ?? '')
        .trim()
        .toLowerCase();
      if (
        foundName === -1 &&
        (text.includes('họ') ||
          text.includes('tên') ||
          text.includes('ho va ten') ||
          text.includes('ho ten') ||
          text.includes('học sinh') ||
          text.includes('name'))
      ) {
        foundName = idx;
      } else if (
        foundGroup === -1 &&
        (text.includes('tổ') ||
          text === 'to' ||
          text.includes('nhóm') ||
          text.includes('nhom') ||
          text.includes('group'))
      ) {
        foundGroup = idx;
      }
    });

    if (foundName !== -1) {
      nameCol = foundName;
      groupCol = foundGroup;
      startRow = r + 1;
      break;
    }
  }

  const results: ImportedStudentRow[] = [];
  const seenNames = new Set<string>();

  for (let r = startRow; r < matrix.length; r++) {
    const row = matrix[r];
    if (!row || row.length === 0) continue;

    let rawName = '';
    let rawGroup: unknown = '';

    if (nameCol !== -1) {
      rawName = String(row[nameCol] ?? '').trim();
      if (groupCol !== -1) {
        rawGroup = row[groupCol];
      }
    } else {
      // Auto-detect when there is no header row: skip leading STT column if numeric
      const cells = row.map((c) => String(c ?? '').trim()).filter((c) => c.length > 0);
      if (cells.length === 0) continue;

      if (cells.length >= 2 && isPureNumber(cells[0])) {
        rawName = cells[1];
        rawGroup = cells[2] ?? '';
      } else {
        rawName = cells[0];
        rawGroup = cells[1] ?? '';
      }
    }

    const cleanedName = sanitizeText(rawName, SCHEMA_LIMITS.maxStudentName);
    if (cleanedName.length < 2 || isHeaderText(cleanedName) || isPureNumber(cleanedName)) {
      continue;
    }

    const dedupeKey = cleanedName.toLowerCase();
    if (seenNames.has(dedupeKey)) continue;
    seenNames.add(dedupeKey);

    results.push({
      studentName: cleanedName,
      groupName: normalizeGroup(rawGroup, results.length),
    });

    if (results.length >= 120) break;
  }

  return results;
}

export async function parseRosterFile(file: File): Promise<ImportedStudentRow[]> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith('.txt')) {
    const text = await file.text();
    return parseRosterFromText(text);
  }

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];

  const worksheet = workbook.Sheets[firstSheetName];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
    header: 1,
    blankrows: false,
    defval: '',
  });

  return extractRowsFromMatrix(matrix);
}

export function parseRosterFromText(rawText: string): ImportedStudentRow[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const matrix = lines.map((line) => {
    if (line.includes('\t')) return line.split('\t');
    if (line.includes(',')) return line.split(',');
    if (line.includes(';')) return line.split(';');
    if (line.includes('|')) return line.split('|');
    return [line];
  });

  return extractRowsFromMatrix(matrix);
}

export function downloadSampleRosterExcel(schoolYear: string): void {
  const sampleData = [
    ['STT', 'Họ và tên', 'Tổ'],
    [1, 'Nguyễn Minh Anh', 'Tổ 1'],
    [2, 'Trần Gia Bảo', 'Tổ 1'],
    [3, 'Lê Khánh Vy', 'Tổ 2'],
    [4, 'Phạm Hoàng Nam', 'Tổ 2'],
    [5, 'Võ Tuệ Linh', 'Tổ 3'],
    [6, 'Đặng Đức Khoa', 'Tổ 3'],
    [7, 'Bùi Ngọc Hân', 'Tổ 4'],
    [8, 'Hoàng Thiên Ân', 'Tổ 4'],
  ];

  const ws = XLSX.utils.aoa_to_sheet(sampleData);
  ws['!cols'] = [{ wch: 6 }, { wch: 28 }, { wch: 10 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'DanhSachLop3');
  XLSX.writeFile(wb, `mau-danh-sach-hoc-sinh-${schoolYear}.xlsx`);
}

export function downloadSampleRosterCsv(schoolYear: string): void {
  const lines = [
    'STT,Họ và tên,Tổ',
    '1,Nguyễn Minh Anh,Tổ 1',
    '2,Trần Gia Bảo,Tổ 1',
    '3,Lê Khánh Vy,Tổ 2',
    '4,Phạm Hoàng Nam,Tổ 2',
    '5,Võ Tuệ Linh,Tổ 3',
    '6,Đặng Đức Khoa,Tổ 3',
    '7,Bùi Ngọc Hân,Tổ 4',
    '8,Hoàng Thiên Ân,Tổ 4',
  ];
  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `mau-danh-sach-hoc-sinh-${schoolYear}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
