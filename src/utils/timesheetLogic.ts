import { type DivisionId, type LogStatus, type TeamId, TEAMS, getTeamsByDivision } from '../data/organization.ts';

export interface LogAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number; // bytes
  uploadedAtIso: string;
}

/** Jenis file yang boleh dilampirkan sebagai bukti dukung. */
export const ATTACHMENT_MIME_TYPES: Record<string, string> = {
  'image/jpeg': 'Foto',
  'image/png': 'Foto',
  'image/webp': 'Foto',
  'image/gif': 'Foto',
  'application/pdf': 'PDF',
  'application/msword': 'Word',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'Word',
  'application/vnd.ms-excel': 'Excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'Excel',
  'application/vnd.ms-powerpoint': 'PowerPoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'PowerPoint'
};
export const ATTACHMENT_ACCEPT = Object.keys(ATTACHMENT_MIME_TYPES).join(',');
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
export const MAX_ATTACHMENTS_PER_LOG = 6;

export function isImageAttachment(a: Pick<LogAttachment, 'mimeType'>): boolean {
  return a.mimeType.startsWith('image/');
}

export function formatFileSizeId(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toLocaleString('id-ID', { maximumFractionDigits: 0 })} KB`;
  return `${(bytes / (1024 * 1024)).toLocaleString('id-ID', { maximumFractionDigits: 1 })} MB`;
}

export interface TimeLogEntry {
  id: string;
  ownerId: string;
  employeeName: string;
  employeeNip: string;
  divisionId: DivisionId;
  teamId: TeamId;
  workDate: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  durationHours: number;
  activityDescription: string;
  outputCategory: string;
  outputTitle: string;
  outputQuantity: number;
  outputUnit: string;
  evidenceUrl: string;
  attachments?: LogAttachment[];
  notes: string;
  status: LogStatus;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface TimeLogFormInput {
  employeeName: string;
  employeeNip: string;
  divisionId: DivisionId;
  teamId: TeamId;
  workDate: string;
  startTime: string;
  endTime: string;
  activityDescription: string;
  outputCategory: string;
  outputTitle: string;
  outputQuantity: number | string;
  outputUnit: string;
  evidenceUrl: string;
  notes: string;
  status: LogStatus;
}

export interface ValidationErrors {
  employeeName?: string;
  employeeNip?: string;
  divisionId?: string;
  teamId?: string;
  workDate?: string;
  startTime?: string;
  endTime?: string;
  activityDescription?: string;
  outputCategory?: string;
  outputTitle?: string;
  outputQuantity?: string;
  outputUnit?: string;
  evidenceUrl?: string;
  notes?: string;
}

export interface LogFilters {
  search: string;
  divisionId: DivisionId | 'all';
  teamId: TeamId | 'all';
  status: LogStatus | 'all';
  dateScope: 'all' | 'today' | 'week' | 'month';
}

export interface BureauSummaryMetrics {
  totalLogs: number;
  totalHours: number;
  totalOutputVolume: number;
  approvedLogs: number;
  approvalRatePercent: number;
  activeTeamsCount: number;
  totalTeamsCount: number;
}

export interface UnitAggregate {
  teamId: TeamId;
  divisionId: DivisionId;
  teamName: string;
  shortName: string;
  code: string;
  logsCount: number;
  totalHours: number;
  totalOutputVolume: number;
  approvedCount: number;
  uniqueEmployeesCount: number;
}

export interface EmployeeAggregate {
  employeeName: string;
  employeeNip: string;
  divisionId: DivisionId;
  teamId: TeamId;
  logsCount: number;
  totalHours: number;
  totalOutputVolume: number;
  approvedCount: number;
}

const DATE_REGEX = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const TIME_REGEX = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
const NIP_REGEX = /^[0-9 ]*$/;
const URL_REGEX = /^$|^https?:\/\/.+/;

export function calculateDurationHours(startTime: string, endTime: string): number {
  if (!TIME_REGEX.test(startTime) || !TIME_REGEX.test(endTime)) {
    return 0;
  }
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  const startMinutes = sh * 60 + sm;
  const endMinutes = eh * 60 + em;
  const diffMinutes = endMinutes - startMinutes;
  if (diffMinutes <= 0) {
    return 0;
  }
  return Math.round((diffMinutes / 60) * 100) / 100;
}

export function validateTimeLogInput(input: TimeLogFormInput): {
  valid: boolean;
  errors: ValidationErrors;
  durationHours: number;
  parsedQuantity: number;
} {
  const errors: ValidationErrors = {};

  const trimmedName = input.employeeName.trim();
  if (trimmedName.length < 2) {
    errors.employeeName = 'Nama pegawai wajib diisi minimal 2 karakter.';
  } else if (trimmedName.length > 100) {
    errors.employeeName = 'Nama pegawai maksimal 100 karakter.';
  }

  const trimmedNip = input.employeeNip.trim();
  if (trimmedNip.length > 24 || !NIP_REGEX.test(trimmedNip)) {
    errors.employeeNip = 'NIP hanya boleh berisi angka dan spasi (maksimal 24 karakter).';
  }

  const validTeamsForDivision = getTeamsByDivision(input.divisionId);
  if (validTeamsForDivision.length === 0) {
    errors.divisionId = 'Bagian / Subbagian tidak valid.';
  } else if (!validTeamsForDivision.some((t) => t.id === input.teamId)) {
    errors.teamId = 'Tim kerja tidak sesuai dengan Bagian yang dipilih.';
  }

  if (!DATE_REGEX.test(input.workDate)) {
    errors.workDate = 'Tanggal kerja harus berformat YYYY-MM-DD.';
  }

  if (!TIME_REGEX.test(input.startTime)) {
    errors.startTime = 'Jam mulai harus berformat HH:mm.';
  }

  if (!TIME_REGEX.test(input.endTime)) {
    errors.endTime = 'Jam selesai harus berformat HH:mm.';
  }

  const durationHours = calculateDurationHours(input.startTime, input.endTime);
  if (TIME_REGEX.test(input.startTime) && TIME_REGEX.test(input.endTime)) {
    if (durationHours <= 0) {
      errors.endTime = 'Jam selesai harus lebih besar dari jam mulai.';
    } else if (durationHours > 16) {
      errors.endTime = 'Durasi satu entri log maksimal 16 jam.';
    }
  }

  const trimmedActivity = input.activityDescription.trim();
  if (trimmedActivity.length < 5) {
    errors.activityDescription = 'Uraian kegiatan harian wajib diisi minimal 5 karakter.';
  } else if (trimmedActivity.length > 400) {
    errors.activityDescription = 'Uraian kegiatan maksimal 400 karakter.';
  }

  const trimmedCategory = input.outputCategory.trim();
  if (trimmedCategory.length < 2 || trimmedCategory.length > 80) {
    errors.outputCategory = 'Kategori output wajib dipilih.';
  }

  const trimmedOutputTitle = input.outputTitle.trim();
  if (trimmedOutputTitle.length < 3) {
    errors.outputTitle = 'Deskripsi output spesifik wajib diisi minimal 3 karakter.';
  } else if (trimmedOutputTitle.length > 200) {
    errors.outputTitle = 'Deskripsi output maksimal 200 karakter.';
  }

  const parsedQuantity =
    typeof input.outputQuantity === 'number'
      ? input.outputQuantity
      : Number(String(input.outputQuantity).trim());
  if (!Number.isFinite(parsedQuantity) || parsedQuantity < 1 || parsedQuantity > 10000) {
    errors.outputQuantity = 'Volume output harus berupa angka antara 1 sampai 10.000.';
  }

  const trimmedUnit = input.outputUnit.trim();
  if (trimmedUnit.length < 1 || trimmedUnit.length > 40) {
    errors.outputUnit = 'Satuan output wajib diisi.';
  }

  const trimmedUrl = input.evidenceUrl.trim();
  if (trimmedUrl.length > 300 || !URL_REGEX.test(trimmedUrl)) {
    errors.evidenceUrl = 'Tautan bukti dukung harus diawali http:// atau https:// (maks 300 karakter).';
  }

  if (input.notes.trim().length > 300) {
    errors.notes = 'Catatan maksimal 300 karakter.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    durationHours,
    parsedQuantity: Number.isFinite(parsedQuantity) ? parsedQuantity : 0
  };
}

export function filterTimeLogs(
  logs: TimeLogEntry[],
  filters: LogFilters,
  referenceDateIso: string
): TimeLogEntry[] {
  const query = filters.search.trim().toLowerCase();
  const refDate = new Date(`${referenceDateIso}T00:00:00Z`);

  return logs.filter((log) => {
    if (filters.divisionId !== 'all' && log.divisionId !== filters.divisionId) {
      return false;
    }
    if (filters.teamId !== 'all' && log.teamId !== filters.teamId) {
      return false;
    }
    if (filters.status !== 'all' && log.status !== filters.status) {
      return false;
    }
    if (filters.dateScope !== 'all') {
      const logDate = new Date(`${log.workDate}T00:00:00Z`);
      const diffDays = Math.floor((refDate.getTime() - logDate.getTime()) / (1000 * 60 * 60 * 24));
      if (filters.dateScope === 'today' && log.workDate !== referenceDateIso) {
        return false;
      }
      if (filters.dateScope === 'week' && (diffDays < 0 || diffDays > 6)) {
        return false;
      }
      if (filters.dateScope === 'month' && log.workDate.slice(0, 7) !== referenceDateIso.slice(0, 7)) {
        return false;
      }
    }
    if (query.length > 0) {
      const haystack = [
        log.employeeName,
        log.employeeNip,
        log.activityDescription,
        log.outputTitle,
        log.outputCategory,
        log.outputUnit,
        log.notes
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) {
        return false;
      }
    }
    return true;
  });
}

export function computeBureauMetrics(logs: TimeLogEntry[]): BureauSummaryMetrics {
  const totalLogs = logs.length;
  const totalHours =
    Math.round(logs.reduce((acc, item) => acc + item.durationHours, 0) * 100) / 100;
  const totalOutputVolume = logs.reduce((acc, item) => acc + item.outputQuantity, 0);
  const approvedLogs = logs.filter((item) => item.status === 'disetujui').length;
  const approvalRatePercent =
    totalLogs > 0 ? Math.round((approvedLogs / totalLogs) * 100) : 0;
  const activeTeamIds = new Set(logs.map((item) => item.teamId));

  return {
    totalLogs,
    totalHours,
    totalOutputVolume,
    approvedLogs,
    approvalRatePercent,
    activeTeamsCount: activeTeamIds.size,
    totalTeamsCount: TEAMS.length
  };
}

export function computeUnitAggregates(logs: TimeLogEntry[]): UnitAggregate[] {
  return TEAMS.map((team) => {
    const teamLogs = logs.filter((l) => l.teamId === team.id);
    const uniqueEmployees = new Set(teamLogs.map((l) => l.employeeName.trim().toLowerCase()));
    return {
      teamId: team.id,
      divisionId: team.divisionId,
      teamName: team.name,
      shortName: team.shortName,
      code: team.code,
      logsCount: teamLogs.length,
      totalHours:
        Math.round(teamLogs.reduce((sum, l) => sum + l.durationHours, 0) * 100) / 100,
      totalOutputVolume: teamLogs.reduce((sum, l) => sum + l.outputQuantity, 0),
      approvedCount: teamLogs.filter((l) => l.status === 'disetujui').length,
      uniqueEmployeesCount: uniqueEmployees.size
    };
  });
}

export function computeEmployeeAggregates(logs: TimeLogEntry[]): EmployeeAggregate[] {
  const map = new Map<string, EmployeeAggregate>();
  for (const log of logs) {
    const key = `${log.employeeName.trim().toLowerCase()}__${log.teamId}`;
    const existing = map.get(key);
    if (existing) {
      existing.logsCount += 1;
      existing.totalHours = Math.round((existing.totalHours + log.durationHours) * 100) / 100;
      existing.totalOutputVolume += log.outputQuantity;
      if (log.status === 'disetujui') {
        existing.approvedCount += 1;
      }
    } else {
      map.set(key, {
        employeeName: log.employeeName,
        employeeNip: log.employeeNip,
        divisionId: log.divisionId,
        teamId: log.teamId,
        logsCount: 1,
        totalHours: log.durationHours,
        totalOutputVolume: log.outputQuantity,
        approvedCount: log.status === 'disetujui' ? 1 : 0
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => b.totalHours - a.totalHours);
}

export function formatHoursId(hours: number): string {
  return hours.toLocaleString('id-ID', {
    minimumFractionDigits: hours % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 2
  });
}

export function formatDateId(dateIso: string): string {
  if (!DATE_REGEX.test(dateIso)) return dateIso;
  const [y, m, d] = dateIso.split('-').map(Number);
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
  ];
  return `${String(d).padStart(2, '0')} ${months[m - 1] ?? ''} ${y}`;
}

export interface DailyTrendPoint {
  dateIso: string;
  shortLabel: string;
  totalHours: number;
  totalOutputVolume: number;
  logsCount: number;
}

export function computeDailyTrend(
  logs: TimeLogEntry[],
  referenceDateIso: string,
  days = 7
): DailyTrendPoint[] {
  const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  const ref = new Date(`${referenceDateIso}T00:00:00Z`);
  const points: DailyTrendPoint[] = [];

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(ref);
    d.setUTCDate(ref.getUTCDate() - i);
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(d.getUTCDate()).padStart(2, '0');
    const iso = `${yyyy}-${mm}-${dd}`;
    const dayLogs = logs.filter((l) => l.workDate === iso);
    points.push({
      dateIso: iso,
      shortLabel: `${dayNames[d.getUTCDay()]} ${dd}`,
      totalHours:
        Math.round(dayLogs.reduce((sum, item) => sum + item.durationHours, 0) * 100) / 100,
      totalOutputVolume: dayLogs.reduce((sum, item) => sum + item.outputQuantity, 0),
      logsCount: dayLogs.length
    });
  }
  return points;
}

export function addHoursToTime(startTime: string, hoursToAdd: number): string {
  if (!TIME_REGEX.test(startTime)) return '17:00';
  const [h, m] = startTime.split(':').map(Number);
  const totalMinutes = Math.min(23 * 60 + 45, Math.round(h * 60 + m + hoursToAdd * 60));
  const nextH = Math.floor(totalMinutes / 60);
  const nextM = totalMinutes % 60;
  return `${String(nextH).padStart(2, '0')}:${String(nextM).padStart(2, '0')}`;
}

export function formatDateLongId(dateIso: string): string {
  if (!DATE_REGEX.test(dateIso)) return dateIso;
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const monthNames = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];
  return `${dayNames[dt.getUTCDay()]}, ${d} ${monthNames[m - 1] ?? ''} ${y}`;
}

export interface CalendarDayCell {
  dateIso: string;
  dayNumber: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  isWeekend: boolean;
  logs: TimeLogEntry[];
  totalHours: number;
  totalOutputVolume: number;
}

function toIsoDateUtc(dt: Date): string {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatMonthYearId(year: number, monthIndexZeroBased: number): string {
  const monthNames = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];
  return `${monthNames[monthIndexZeroBased] ?? ''} ${year}`;
}

export function shiftMonth(
  year: number,
  monthIndexZeroBased: number,
  deltaMonths: number
): { year: number; month: number } {
  const dt = new Date(Date.UTC(year, monthIndexZeroBased + deltaMonths, 1));
  return { year: dt.getUTCFullYear(), month: dt.getUTCMonth() };
}

export function shiftDateIso(dateIso: string, deltaDays: number): string {
  if (!DATE_REGEX.test(dateIso)) return dateIso;
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return toIsoDateUtc(dt);
}

export function groupLogsByDate(logs: TimeLogEntry[]): Record<string, TimeLogEntry[]> {
  const map: Record<string, TimeLogEntry[]> = {};
  for (const log of logs) {
    if (!map[log.workDate]) {
      map[log.workDate] = [];
    }
    map[log.workDate].push(log);
  }
  for (const key of Object.keys(map)) {
    map[key].sort((a, b) => a.startTime.localeCompare(b.startTime));
  }
  return map;
}

export interface DateGroupedLogs {
  dateIso: string;
  dateLabel: string;
  relativeTag: 'Hari Ini' | 'Kemarin' | null;
  logs: TimeLogEntry[];
  totalHours: number;
  totalOutputVolume: number;
  approvedCount: number;
  pendingCount: number;
}

export function groupLogsByDateOrdered(
  logs: TimeLogEntry[],
  todayIso: string
): DateGroupedLogs[] {
  const grouped = groupLogsByDate(logs);
  const yesterdayIso = shiftDateIso(todayIso, -1);

  return Object.keys(grouped)
    .sort((a, b) => b.localeCompare(a))
    .map((dateIso) => {
      const dayLogs = [...grouped[dateIso]].sort((a, b) =>
        b.startTime.localeCompare(a.startTime)
      );
      const totalHours =
        Math.round(dayLogs.reduce((sum, item) => sum + item.durationHours, 0) * 100) / 100;
      const totalOutputVolume = dayLogs.reduce((sum, item) => sum + item.outputQuantity, 0);
      const approvedCount = dayLogs.filter((item) => item.status === 'disetujui').length;
      const pendingCount = dayLogs.length - approvedCount;

      return {
        dateIso,
        dateLabel: formatDateLongId(dateIso),
        relativeTag:
          dateIso === todayIso ? 'Hari Ini' : dateIso === yesterdayIso ? 'Kemarin' : null,
        logs: dayLogs,
        totalHours,
        totalOutputVolume,
        approvedCount,
        pendingCount
      };
    });
}

/**
 * Builds a Monday-first 6-row (42-cell) or 5-row (35-cell) monthly calendar matrix.
 */
export function buildMonthCalendarGrid(
  year: number,
  monthIndexZeroBased: number,
  logs: TimeLogEntry[],
  todayIso: string
): CalendarDayCell[] {
  const firstOfMonth = new Date(Date.UTC(year, monthIndexZeroBased, 1));
  const daysInMonth = new Date(Date.UTC(year, monthIndexZeroBased + 1, 0)).getUTCDate();
  // Convert JS Sunday=0..Saturday=6 into Monday=0..Sunday=6
  const startOffset = (firstOfMonth.getUTCDay() + 6) % 7;
  const totalCells = startOffset + daysInMonth > 35 ? 42 : 35;

  const grouped = groupLogsByDate(logs);
  const cells: CalendarDayCell[] = [];

  for (let i = 0; i < totalCells; i++) {
    const dt = new Date(Date.UTC(year, monthIndexZeroBased, 1 - startOffset + i));
    const dateIso = toIsoDateUtc(dt);
    const dayLogs = grouped[dateIso] ?? [];
    const dow = dt.getUTCDay();
    cells.push({
      dateIso,
      dayNumber: dt.getUTCDate(),
      isCurrentMonth: dt.getUTCMonth() === monthIndexZeroBased && dt.getUTCFullYear() === year,
      isToday: dateIso === todayIso,
      isWeekend: dow === 0 || dow === 6,
      logs: dayLogs,
      totalHours:
        Math.round(dayLogs.reduce((sum, item) => sum + item.durationHours, 0) * 100) / 100,
      totalOutputVolume: dayLogs.reduce((sum, item) => sum + item.outputQuantity, 0)
    });
  }

  return cells;
}

/**
 * Builds a Monday-to-Sunday 7-day array containing anchorDateIso.
 */
export function buildWeekCalendarDays(
  anchorDateIso: string,
  logs: TimeLogEntry[],
  todayIso: string
): CalendarDayCell[] {
  const [y, m, d] = anchorDateIso.split('-').map(Number);
  const anchor = new Date(Date.UTC(y, m - 1, d));
  const mondayOffset = (anchor.getUTCDay() + 6) % 7;
  const monday = new Date(Date.UTC(y, m - 1, d - mondayOffset));

  const grouped = groupLogsByDate(logs);
  const days: CalendarDayCell[] = [];
  for (let i = 0; i < 7; i++) {
    const dt = new Date(
      Date.UTC(monday.getUTCFullYear(), monday.getUTCMonth(), monday.getUTCDate() + i)
    );
    const dateIso = toIsoDateUtc(dt);
    const dayLogs = grouped[dateIso] ?? [];
    const dow = dt.getUTCDay();
    days.push({
      dateIso,
      dayNumber: dt.getUTCDate(),
      isCurrentMonth: dt.getUTCMonth() === anchor.getUTCMonth(),
      isToday: dateIso === todayIso,
      isWeekend: dow === 0 || dow === 6,
      logs: dayLogs,
      totalHours:
        Math.round(dayLogs.reduce((sum, item) => sum + item.durationHours, 0) * 100) / 100,
      totalOutputVolume: dayLogs.reduce((sum, item) => sum + item.outputQuantity, 0)
    });
  }
  return days;
}

export function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildTimesheetCsv(logs: TimeLogEntry[]): string {
  const headers = [
    'Tanggal',
    'Jam Mulai',
    'Jam Selesai',
    'Durasi (Jam)',
    'Nama Pegawai',
    'NIP',
    'Bagian / Subbagian',
    'Tim Kerja / Unit',
    'Uraian Kegiatan Harian',
    'Kategori Output',
    'Judul Output',
    'Volume Output',
    'Satuan Output',
    'Status Verifikasi',
    'Tautan Bukti Dukung',
    'Catatan'
  ];

  const rows = logs.map((log) => {
    const team = TEAMS.find((t) => t.id === log.teamId);
    const divisionName =
      log.divisionId === 'bagian-1'
        ? 'Bagian Pelayanan Publik dan Publikasi'
        : log.divisionId === 'bagian-2'
          ? 'Bagian Pengelolaan Dokumentasi dan Hubungan Media'
          : 'Subbagian Tata Usaha';

    return [
      log.workDate,
      log.startTime,
      log.endTime,
      log.durationHours,
      log.employeeName,
      log.employeeNip,
      divisionName,
      team?.name ?? log.teamId,
      log.activityDescription,
      log.outputCategory,
      log.outputTitle,
      log.outputQuantity,
      log.outputUnit,
      log.status,
      log.evidenceUrl,
      log.notes
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return '\uFEFF' + [headers.join(','), ...rows].join('\n');
}
