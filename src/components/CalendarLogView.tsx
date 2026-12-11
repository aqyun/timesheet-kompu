import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Eye,
  Pencil,
  Plus,
  Trash2
} from 'lucide-react';
import {
  DivisionId,
  LogStatus,
  STATUS_META,
  getDivisionById,
  getTeamById
} from '../data/organization';
import { getTodayIso } from '../data/seedLogs';
import {
  ActiveActor,
  canApproveLog,
  canDeleteLog,
  canEditLog
} from '../utils/rbacLogic';
import {
  TimeLogEntry,
  buildMonthCalendarGrid,
  buildWeekCalendarDays,
  formatDateId,
  formatDateLongId,
  formatHoursId,
  formatMonthYearId,
  shiftDateIso,
  shiftMonth
} from '../utils/timesheetLogic';

interface CalendarLogViewProps {
  logs: TimeLogEntry[];
  initialSelectedDate?: string;
  activeActor: ActiveActor;
  isCloudMode: boolean;
  onAddLogForDate: (dateIso: string, divisionId?: DivisionId) => void;
  onInspectLog: (log: TimeLogEntry) => void;
  onEditLog: (log: TimeLogEntry) => void;
  onUpdateStatus: (log: TimeLogEntry, nextStatus: LogStatus) => void;
  onDeleteLog: (log: TimeLogEntry) => void;
}

const WEEKDAY_HEADERS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

const DIVISION_BAR_STYLE: Record<DivisionId, string> = {
  'bagian-1':
    'bg-blue-50/90 dark:bg-blue-500/15 text-blue-900 dark:text-blue-200 border border-blue-200/70 dark:border-blue-500/25',
  'bagian-2':
    'bg-emerald-50/90 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-200 border border-emerald-200/70 dark:border-emerald-500/25',
  'subbag-tu':
    'bg-amber-50/90 dark:bg-amber-500/15 text-amber-900 dark:text-amber-200 border border-amber-200/70 dark:border-amber-500/25'
};

export function CalendarLogView({
  logs,
  initialSelectedDate,
  activeActor,
  isCloudMode,
  onAddLogForDate,
  onInspectLog,
  onEditLog,
  onUpdateStatus,
  onDeleteLog
}: CalendarLogViewProps) {
  const todayIso = getTodayIso();
  const initialDate = initialSelectedDate || todayIso;
  const [initYear, initMonth] = initialDate.split('-').map(Number);

  const [mode, setMode] = useState<'month' | 'week'>('month');
  const [viewYear, setViewYear] = useState(initYear);
  const [viewMonth, setViewMonth] = useState(initMonth - 1); // 0-indexed
  const [selectedDateIso, setSelectedDateIso] = useState(initialDate);
  const [divisionFilter, setDivisionFilter] = useState<DivisionId | 'all'>('all');

  const scopedLogs = useMemo(() => {
    if (divisionFilter === 'all') return logs;
    return logs.filter((l) => l.divisionId === divisionFilter);
  }, [logs, divisionFilter]);

  const monthCells = useMemo(
    () => buildMonthCalendarGrid(viewYear, viewMonth, scopedLogs, todayIso),
    [viewYear, viewMonth, scopedLogs, todayIso]
  );

  const weekDays = useMemo(
    () => buildWeekCalendarDays(selectedDateIso, scopedLogs, todayIso),
    [selectedDateIso, scopedLogs, todayIso]
  );

  const selectedDayLogs = useMemo(() => {
    return scopedLogs
      .filter((l) => l.workDate === selectedDateIso)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [scopedLogs, selectedDateIso]);

  const selectedDayHours = useMemo(
    () =>
      Math.round(selectedDayLogs.reduce((sum, item) => sum + item.durationHours, 0) * 100) / 100,
    [selectedDayLogs]
  );

  const selectedDayOutput = useMemo(
    () => selectedDayLogs.reduce((sum, item) => sum + item.outputQuantity, 0),
    [selectedDayLogs]
  );

  const monthSummary = useMemo(() => {
    const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;
    const inMonth = scopedLogs.filter((l) => l.workDate.startsWith(monthPrefix));
    return {
      count: inMonth.length,
      hours: Math.round(inMonth.reduce((s, i) => s + i.durationHours, 0) * 100) / 100,
      outputs: inMonth.reduce((s, i) => s + i.outputQuantity, 0),
      activeDays: new Set(inMonth.map((l) => l.workDate)).size
    };
  }, [scopedLogs, viewYear, viewMonth]);

  const handlePrev = () => {
    if (mode === 'month') {
      const next = shiftMonth(viewYear, viewMonth, -1);
      setViewYear(next.year);
      setViewMonth(next.month);
    } else {
      const nextDate = shiftDateIso(selectedDateIso, -7);
      setSelectedDateIso(nextDate);
      const [y, m] = nextDate.split('-').map(Number);
      setViewYear(y);
      setViewMonth(m - 1);
    }
  };

  const handleNext = () => {
    if (mode === 'month') {
      const next = shiftMonth(viewYear, viewMonth, 1);
      setViewYear(next.year);
      setViewMonth(next.month);
    } else {
      const nextDate = shiftDateIso(selectedDateIso, 7);
      setSelectedDateIso(nextDate);
      const [y, m] = nextDate.split('-').map(Number);
      setViewYear(y);
      setViewMonth(m - 1);
    }
  };

  const handleJumpToday = () => {
    setSelectedDateIso(todayIso);
    const [y, m] = todayIso.split('-').map(Number);
    setViewYear(y);
    setViewMonth(m - 1);
  };

  const handleSelectDate = (dateIso: string) => {
    setSelectedDateIso(dateIso);
    const [y, m] = dateIso.split('-').map(Number);
    if (y !== viewYear || m - 1 !== viewMonth) {
      setViewYear(y);
      setViewMonth(m - 1);
    }
  };

  const periodLabel =
    mode === 'month'
      ? formatMonthYearId(viewYear, viewMonth)
      : `${formatDateId(weekDays[0].dateIso)} – ${formatDateId(weekDays[6].dateIso)}`;

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-neutral-500 dark:text-slate-400">
            Logbook Harian Biro Komunikasi Publik · 2 Bagian (8 Tim) &amp; 1 Subbagian TU
          </p>
          <h1 className="mt-1 text-2xl sm:text-[28px] font-bold tracking-tight text-neutral-950 dark:text-white">
            Kalender Log &amp; Agenda Kerja
          </h1>
          <p className="mt-1 text-sm text-neutral-500 dark:text-slate-400 font-mono tabular-nums">
            {formatMonthYearId(viewYear, viewMonth)}: {monthSummary.count} log ·{' '}
            {formatHoursId(monthSummary.hours)} jam · {monthSummary.outputs.toLocaleString('id-ID')}{' '}
            output ({monthSummary.activeDays} hari aktif)
          </p>
        </div>

        {/* Controls: Month/Week Switcher + Period Navigator */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label="Mode tampilan kalender"
            className="inline-flex items-center p-1 bg-neutral-100 dark:bg-slate-900 border border-neutral-200/80 dark:border-slate-800 rounded-xl"
          >
            <button
              type="button"
              onClick={() => setMode('month')}
              aria-pressed={mode === 'month'}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                mode === 'month'
                  ? 'bg-white dark:bg-slate-800 text-neutral-950 dark:text-white shadow-xs'
                  : 'text-neutral-600 dark:text-slate-400 hover:text-neutral-950 dark:hover:text-white'
              }`}
            >
              Bulanan
            </button>
            <button
              type="button"
              onClick={() => setMode('week')}
              aria-pressed={mode === 'week'}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                mode === 'week'
                  ? 'bg-white dark:bg-slate-800 text-neutral-950 dark:text-white shadow-xs'
                  : 'text-neutral-600 dark:text-slate-400 hover:text-neutral-950 dark:hover:text-white'
              }`}
            >
              Mingguan
            </button>
          </div>

          <div className="inline-flex items-center gap-1 bg-white dark:bg-[#11151E] border border-neutral-200/90 dark:border-slate-800 rounded-xl p-1">
            <button
              type="button"
              onClick={handlePrev}
              aria-label={mode === 'month' ? 'Bulan sebelumnya' : 'Minggu sebelumnya'}
              className="p-1.5 text-neutral-600 dark:text-slate-300 hover:bg-neutral-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2.5 text-xs font-semibold text-neutral-900 dark:text-white whitespace-nowrap min-w-[128px] text-center">
              {periodLabel}
            </span>
            <button
              type="button"
              onClick={handleNext}
              aria-label={mode === 'month' ? 'Bulan berikutnya' : 'Minggu berikutnya'}
              className="p-1.5 text-neutral-600 dark:text-slate-300 hover:bg-neutral-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleJumpToday}
            className="px-3 py-2 text-xs font-medium text-neutral-700 dark:text-slate-200 bg-white dark:bg-[#11151E] border border-neutral-200/90 dark:border-slate-800 rounded-xl hover:bg-neutral-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            Hari Ini
          </button>
        </div>
      </div>

      {/* Division Filter Bar + Color Legend */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#11151E] border border-neutral-200/80 dark:border-slate-800 rounded-2xl px-4 py-3">
        <div
          role="group"
          aria-label="Filter bagian pada kalender"
          className="flex flex-wrap items-center gap-1.5"
        >
          {(
            [
              { id: 'all', label: 'Seluruh Biro' },
              { id: 'bagian-1', label: 'Bagian PPP (4 Tim)' },
              { id: 'bagian-2', label: 'Bagian PDHM (4 Tim)' },
              { id: 'subbag-tu', label: 'Subbagian TU' }
            ] as const
          ).map((item) => {
            const active = divisionFilter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setDivisionFilter(item.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#007AFF] text-white'
                    : 'text-neutral-600 dark:text-slate-400 hover:bg-neutral-100 dark:hover:bg-slate-800 hover:text-neutral-950 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-[11px] text-neutral-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-blue-500/80" aria-hidden="true" />
            <span>Bagian PPP</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500/80" aria-hidden="true" />
            <span>Bagian PDHM</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-amber-500/80" aria-hidden="true" />
            <span>Subbagian TU</span>
          </span>
        </div>
      </div>

      {/* Month Mode: Grid + Day Inspector Side Panel */}
      {mode === 'month' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Calendar Grid */}
          <section
            aria-label="Kalender bulanan log harian"
            className="xl:col-span-8 bg-white dark:bg-[#11151E] border border-neutral-200/80 dark:border-slate-800 rounded-2xl overflow-hidden"
          >
            <div className="grid grid-cols-7 border-b border-neutral-200/80 dark:border-slate-800 bg-neutral-50/80 dark:bg-slate-900/60">
              {WEEKDAY_HEADERS.map((day, idx) => (
                <div
                  key={day}
                  className={`py-2.5 px-2 text-center text-[11px] font-semibold tracking-wide ${
                    idx >= 5
                      ? 'text-neutral-400 dark:text-slate-500'
                      : 'text-neutral-600 dark:text-slate-300'
                  }`}
                >
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 divide-x divide-y divide-neutral-100 dark:divide-slate-800/90">
              {monthCells.map((cell) => {
                const isSelected = cell.dateIso === selectedDateIso;
                return (
                  <button
                    key={cell.dateIso}
                    type="button"
                    onClick={() => handleSelectDate(cell.dateIso)}
                    aria-label={`${formatDateLongId(cell.dateIso)}: ${cell.logs.length} log, ${formatHoursId(cell.totalHours)} jam`}
                    aria-pressed={isSelected}
                    className={`min-h-[86px] sm:min-h-[112px] p-1.5 sm:p-2 text-left flex flex-col justify-between transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#007AFF] ${
                      isSelected
                        ? 'bg-blue-50/60 dark:bg-blue-500/10 ring-1 ring-inset ring-[#007AFF]'
                        : !cell.isCurrentMonth
                          ? 'bg-neutral-50/70 dark:bg-slate-950/40 text-neutral-400 dark:text-slate-600 hover:bg-neutral-100/70 dark:hover:bg-slate-900/60'
                          : 'bg-white dark:bg-[#11151E] hover:bg-neutral-50/90 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 w-full">
                      <span
                        className={`w-6 h-6 sm:w-7 sm:h-7 shrink-0 rounded-full inline-flex items-center justify-center text-xs font-mono tabular-nums font-semibold ${
                          cell.isToday
                            ? 'bg-[#007AFF] text-white'
                            : isSelected
                              ? 'text-[#007AFF] dark:text-sky-400'
                              : cell.isCurrentMonth
                                ? 'text-neutral-800 dark:text-slate-200'
                                : 'text-neutral-400 dark:text-slate-600'
                        }`}
                      >
                        {cell.dayNumber}
                      </span>
                      {cell.totalHours > 0 && (
                        <span className="hidden sm:inline text-[11px] font-mono tabular-nums font-medium text-[#007AFF] dark:text-sky-400 whitespace-nowrap">
                          {formatHoursId(cell.totalHours)}j
                        </span>
                      )}
                    </div>

                    <div className="mt-1.5 space-y-1 w-full min-w-0">
                      {cell.logs.slice(0, 2).map((log) => (
                        <div
                          key={log.id}
                          className={`hidden sm:block px-1.5 py-0.5 rounded-md text-[10px] font-medium truncate ${DIVISION_BAR_STYLE[log.divisionId]}`}
                        >
                          <span className="font-mono opacity-80 mr-1">{log.startTime}</span>
                          {log.outputTitle}
                        </div>
                      ))}
                      {cell.logs.length > 0 && (
                        <div className="sm:hidden flex flex-col gap-0.5 pt-1 leading-tight">
                          <span className="text-[10px] font-mono tabular-nums font-semibold text-[#007AFF] dark:text-sky-400 truncate">
                            {formatHoursId(cell.totalHours)}j
                          </span>
                          <span className="text-[9px] font-mono tabular-nums text-neutral-500 dark:text-slate-400 truncate">
                            {cell.logs.length} log
                          </span>
                        </div>
                      )}
                      {cell.logs.length > 2 && (
                        <p className="hidden sm:block text-[10px] font-mono tabular-nums text-neutral-500 dark:text-slate-400 pl-1">
                          +{cell.logs.length - 2} log lainnya
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Right Day Detail Panel */}
          <aside
            aria-label="Detail logbook tanggal terpilih"
            className="xl:col-span-4 bg-white dark:bg-[#11151E] border border-neutral-200/80 dark:border-slate-800 rounded-2xl overflow-hidden xl:sticky xl:top-20"
          >
            <div className="p-5 border-b border-neutral-100 dark:border-slate-800 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-medium text-neutral-500 dark:text-slate-400">
                    Detail Logbook Harian
                  </p>
                  <h2 className="mt-0.5 text-base font-semibold text-neutral-950 dark:text-white">
                    {formatDateLongId(selectedDateIso)}
                  </h2>
                </div>
                <CalendarDays className="w-4 h-4 text-neutral-400 dark:text-slate-500 shrink-0 mt-1" />
              </div>

              <div className="flex items-center justify-between gap-3 text-xs font-mono tabular-nums text-neutral-600 dark:text-slate-400">
                <span>
                  {selectedDayLogs.length} log · {formatHoursId(selectedDayHours)} jam
                </span>
                <span>{selectedDayOutput.toLocaleString('id-ID')} output</span>
              </div>

              <button
                type="button"
                onClick={() =>
                  onAddLogForDate(
                    selectedDateIso,
                    divisionFilter === 'all' ? undefined : divisionFilter
                  )
                }
                className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#007AFF] rounded-xl hover:bg-[#0066D6] transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Catat Log Tanggal Ini</span>
              </button>
            </div>

            {selectedDayLogs.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <p className="text-sm font-medium text-neutral-800 dark:text-slate-200">
                  Belum ada catatan log pada tanggal ini
                </p>
                <p className="text-xs text-neutral-500 dark:text-slate-400 leading-relaxed">
                  Klik tombol di atas untuk mencatat aktivitas harian dan output pegawai pada{' '}
                  {formatDateId(selectedDateIso)}.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-neutral-100 dark:divide-slate-800 max-h-[540px] overflow-y-auto">
                {selectedDayLogs.map((log) => {
                  const team = getTeamById(log.teamId);
                  const division = getDivisionById(log.divisionId);
                  const statusInfo = STATUS_META[log.status];
                  return (
                    <article key={log.id} className="p-4 space-y-2.5 hover:bg-neutral-50/70 dark:hover:bg-slate-800/30 transition-colors">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                        <span className="inline-flex items-center gap-1 text-neutral-600 dark:text-slate-300 font-medium">
                          <Clock className="w-3 h-3 text-neutral-400" />
                          {log.startTime}–{log.endTime} ({formatHoursId(log.durationHours)} jam)
                        </span>
                        <span className={`font-sans font-semibold ${statusInfo.textClass}`}>
                          {statusInfo.label}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-sm font-semibold text-neutral-950 dark:text-white leading-snug">
                          {log.outputTitle}
                        </h3>
                        <p className="mt-1 text-xs text-neutral-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                          {log.activityDescription}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-neutral-600 dark:text-slate-400 truncate">
                          <span className="font-medium text-neutral-900 dark:text-slate-200">
                            {log.employeeName}
                          </span>{' '}
                          · {team.shortName} ({division.code})
                        </span>
                        <span className="font-mono tabular-nums font-semibold text-[#007AFF] dark:text-sky-400 whitespace-nowrap">
                          {log.outputQuantity} {log.outputUnit}
                        </span>
                      </div>

                      <div className="pt-1 flex items-center justify-between gap-2">
                        {log.evidenceUrl ? (
                          <a
                            href={log.evidenceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#007AFF] dark:text-sky-400 hover:underline"
                          >
                            <span>Bukti Dukung</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span className="text-[11px] text-neutral-400 dark:text-slate-500">
                            {log.outputCategory}
                          </span>
                        )}

                        <div className="flex items-center gap-1">
                          {canApproveLog(activeActor, log, isCloudMode) && log.status !== 'disetujui' && (
                            <button
                              type="button"
                              onClick={() => onUpdateStatus(log, 'disetujui')}
                              aria-label={`Setujui log ${log.outputTitle}`}
                              className="px-2 py-1 text-[11px] font-medium text-white bg-[#007AFF] hover:bg-[#0066D6] rounded-lg transition-colors inline-flex items-center gap-1"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Setujui</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onInspectLog(log)}
                            aria-label={`Lihat rincian log ${log.outputTitle}`}
                            className="p-1.5 text-neutral-500 dark:text-slate-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {canEditLog(activeActor, log, isCloudMode) && (
                            <button
                              type="button"
                              onClick={() => onEditLog(log)}
                              aria-label={`Ubah log ${log.outputTitle}`}
                              className="p-1.5 text-neutral-500 dark:text-slate-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canDeleteLog(activeActor, log, isCloudMode) && (
                            <button
                              type="button"
                              onClick={() => onDeleteLog(log)}
                              aria-label={`Hapus log ${log.outputTitle}`}
                              className="p-1.5 text-neutral-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </aside>
        </div>
      ) : (
        /* Week Mode: 7-Column Daily Logbook Timeline */
        <section
          aria-label="Logbook mingguan 7 hari"
          className="grid grid-cols-1 md:grid-cols-7 gap-3"
        >
          {weekDays.map((day, idx) => {
            const isSelected = day.dateIso === selectedDateIso;
            return (
              <div
                key={day.dateIso}
                className={`bg-white dark:bg-[#11151E] border rounded-2xl flex flex-col min-h-[320px] overflow-hidden ${
                  isSelected
                    ? 'border-[#007AFF]'
                    : 'border-neutral-200/80 dark:border-slate-800'
                }`}
              >
                <div className="px-3.5 py-3 border-b border-neutral-100 dark:border-slate-800 flex items-center justify-between gap-2 bg-neutral-50/70 dark:bg-slate-900/50">
                  <div>
                    <p className="text-[11px] font-medium text-neutral-500 dark:text-slate-400">
                      {WEEKDAY_HEADERS[idx]}
                    </p>
                    <p
                      className={`text-base font-bold font-mono tabular-nums ${
                        day.isToday
                          ? 'text-[#007AFF] dark:text-sky-400'
                          : 'text-neutral-950 dark:text-white'
                      }`}
                    >
                      {String(day.dayNumber).padStart(2, '0')}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] font-mono tabular-nums font-semibold text-neutral-800 dark:text-slate-200">
                      {formatHoursId(day.totalHours)} jam
                    </p>
                    <p className="text-[10px] font-mono tabular-nums text-neutral-500 dark:text-slate-400">
                      {day.logs.length} log
                    </p>
                  </div>
                </div>

                <div className="p-2.5 flex-1 space-y-2">
                  {day.logs.length === 0 ? (
                    <p className="text-[11px] text-neutral-400 dark:text-slate-500 py-4 text-center">
                      Belum ada log
                    </p>
                  ) : (
                    day.logs.map((log) => {
                      const team = getTeamById(log.teamId);
                      return (
                        <button
                          key={log.id}
                          type="button"
                          onClick={() => onInspectLog(log)}
                          className={`w-full text-left p-2.5 rounded-xl transition-opacity hover:opacity-90 space-y-1 ${DIVISION_BAR_STYLE[log.divisionId]}`}
                        >
                          <p className="text-[10px] font-mono tabular-nums opacity-80">
                            {log.startTime}–{log.endTime}
                          </p>
                          <p className="text-xs font-semibold leading-snug line-clamp-2">
                            {log.outputTitle}
                          </p>
                          <p className="text-[10px] opacity-80 truncate">
                            {log.employeeName} · {team.shortName}
                          </p>
                        </button>
                      );
                    })
                  )}
                </div>

                <div className="p-2 border-t border-neutral-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() =>
                      onAddLogForDate(
                        day.dateIso,
                        divisionFilter === 'all' ? undefined : divisionFilter
                      )
                    }
                    className="w-full py-1.5 text-[11px] font-medium text-neutral-600 dark:text-slate-400 hover:text-[#007AFF] dark:hover:text-sky-400 hover:bg-neutral-50 dark:hover:bg-slate-800/60 rounded-lg transition-colors inline-flex items-center justify-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Catat</span>
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
