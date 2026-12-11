import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus
} from 'lucide-react';
import {
  DivisionId,
  LogStatus,
  STATUS_META,
  getTeamById
} from '../data/organization';
import { getTodayIso } from '../data/seedLogs';
import type { ActiveActor } from '../utils/rbacLogic';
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

const CALENDAR_STATUS_ACCENT: Record<TimeLogEntry['status'], string> = {
  disetujui: 'before:bg-emerald-500',
  diajukan: 'before:bg-amber-400',
  revisi: 'before:bg-rose-500',
  draf: 'before:bg-neutral-300 dark:before:bg-slate-600'
};

const WEEKDAY_HEADERS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

const DIVISION_BAR_STYLE: Record<DivisionId, string> = {
  'bagian-1':
    'bg-brand-100 dark:bg-brand-500/25 text-brand-900 dark:text-brand-100 border-l-[3px] border-brand-500',
  'bagian-2':
    'bg-emerald-100 dark:bg-emerald-500/25 text-emerald-900 dark:text-emerald-100 border-l-[3px] border-emerald-500',
  'subbag-tu':
    'bg-amber-100 dark:bg-amber-500/25 text-amber-900 dark:text-amber-100 border-l-[3px] border-amber-500'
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

          <div className="inline-flex items-center gap-1 bg-white dark:bg-night-900 border border-neutral-200/90 dark:border-slate-800 rounded-xl p-1">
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
            className="px-3 py-2 text-xs font-medium text-neutral-700 dark:text-slate-200 bg-white dark:bg-night-900 border border-neutral-200/90 dark:border-slate-800 rounded-xl hover:bg-neutral-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            Hari Ini
          </button>
        </div>
      </div>

      {/* Division Filter Bar + Color Legend */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-night-900 border border-neutral-200/80 dark:border-slate-800 rounded-2xl px-4 py-3">
        <div
          role="group"
          aria-label="Filter bagian pada kalender"
          className="flex flex-wrap items-center gap-1.5"
        >
          {(
            [
              { id: 'all', label: 'Seluruh Biro' },
              { id: 'bagian-1', label: 'Bagian PPP' },
              { id: 'bagian-2', label: 'Bagian PDHM' },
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
                    ? 'bg-brand-gradient text-white'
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
            <span className="w-2.5 h-2.5 rounded-xs bg-brand-500/80" aria-hidden="true" />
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
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
          {/* Calendar Grid */}
          <section
            aria-label="Kalender bulanan log harian"
            className="xl:col-span-8 bg-white dark:bg-night-900 border border-neutral-300/80 dark:border-slate-700 rounded-2xl overflow-hidden shadow-[0_4px_20px_-8px_rgba(16,24,64,0.14)]"
          >
            <div className="grid grid-cols-7 border-b border-brand-200/80 dark:border-slate-700 bg-brand-50 dark:bg-brand-500/10">
              {WEEKDAY_HEADERS.map((day, idx) => (
                <div
                  key={day}
                  className={`py-2.5 px-2 text-center text-[11px] font-semibold tracking-wide ${
                    idx >= 5
                      ? 'text-rose-500 dark:text-rose-300'
                      : 'text-brand-700 dark:text-brand-200'
                  }`}
                >
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 divide-x divide-y divide-neutral-200 dark:divide-slate-700/80">
              {monthCells.map((cell, cellIndex) => {
                const isSelected = cell.dateIso === selectedDateIso;
                const isWeekend = cellIndex % 7 >= 5;
                return (
                  <button
                    key={cell.dateIso}
                    type="button"
                    onClick={() => handleSelectDate(cell.dateIso)}
                    aria-label={`${formatDateLongId(cell.dateIso)}: ${cell.logs.length} log, ${formatHoursId(cell.totalHours)} jam`}
                    aria-pressed={isSelected}
                    className={`min-h-[86px] sm:min-h-[112px] p-1.5 sm:p-2 text-left flex flex-col justify-between transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-brand-500 ${
                      isSelected
                        ? 'bg-brand-50/60 dark:bg-brand-500/10 ring-1 ring-inset ring-brand-500'
                        : !cell.isCurrentMonth
                          ? 'bg-neutral-100 dark:bg-night-950 text-neutral-400 dark:text-slate-600 hover:bg-neutral-200/60 dark:hover:bg-slate-900/60'
                          : isWeekend
                            ? 'bg-rose-50/40 dark:bg-rose-500/[0.04] hover:bg-brand-50/50 dark:hover:bg-brand-500/10'
                            : 'bg-white dark:bg-night-900 hover:bg-brand-50/50 dark:hover:bg-brand-500/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 w-full">
                      <span
                        className={`w-6 h-6 sm:w-7 sm:h-7 shrink-0 rounded-full inline-flex items-center justify-center text-xs font-mono tabular-nums font-semibold ${
                          cell.isToday
                            ? 'bg-brand-gradient text-white'
                            : isSelected
                              ? 'text-brand-600 dark:text-brand-300'
                              : cell.isCurrentMonth
                                ? isWeekend
                                  ? 'text-rose-500 dark:text-rose-300'
                                  : 'text-neutral-900 dark:text-white'
                                : 'text-neutral-400 dark:text-slate-600'
                        }`}
                      >
                        {cell.dayNumber}
                      </span>
                      {cell.totalHours > 0 && (
                        <span className="hidden sm:inline text-[11px] font-mono tabular-nums font-medium text-brand-600 dark:text-brand-300 whitespace-nowrap">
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
                          <span className="text-[10px] font-mono tabular-nums font-semibold text-brand-600 dark:text-brand-300 truncate">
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
          {/* On wide screens the panel is pinned to the calendar's height; its log list scrolls. */}
          <div className="xl:col-span-4 relative">
          <aside
            aria-label="Detail logbook tanggal terpilih"
            className="xl:absolute xl:inset-0 flex flex-col bg-white dark:bg-night-900 border border-neutral-200/80 dark:border-slate-800 rounded-2xl overflow-hidden"
          >
            <div className="shrink-0 p-5 border-b border-neutral-100 dark:border-slate-800 space-y-3">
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
                className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-brand-gradient rounded-xl hover:brightness-110 transition-colors whitespace-nowrap"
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
              <ul className="flex-1 min-h-0 p-2.5 space-y-1.5 max-h-[540px] xl:max-h-none overflow-y-auto">
                {selectedDayLogs.map((log) => {
                  const statusInfo = STATUS_META[log.status];
                  return (
                    <li key={log.id}>
                      <button
                        type="button"
                        onClick={() => onInspectLog(log)}
                        aria-label={`Lihat detail log ${log.outputTitle}`}
                        className={`relative w-full text-left pl-3.5 pr-3 py-2.5 rounded-xl border border-neutral-200 dark:border-slate-800 bg-white dark:bg-night-900 hover:border-brand-300 dark:hover:border-brand-500/50 hover:bg-brand-50/40 dark:hover:bg-brand-500/[0.06] transition-colors overflow-hidden before:absolute before:left-0 before:inset-y-0 before:w-1 ${CALENDAR_STATUS_ACCENT[log.status]}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono tabular-nums text-[11px] font-semibold text-neutral-500 dark:text-slate-400">
                            {log.startTime}–{log.endTime}
                          </span>
                          {log.status !== 'diajukan' && (
                            <span className={`text-[10.5px] font-semibold ${statusInfo.textClass}`}>
                              {statusInfo.label}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[13px] font-semibold text-neutral-950 dark:text-white leading-snug line-clamp-1">
                          {log.outputTitle}
                        </p>
                        <p className="mt-0.5 text-[11.5px] text-neutral-500 dark:text-slate-400 truncate">
                          {log.employeeName.split(',')[0]}
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </aside>
          </div>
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
                className={`bg-white dark:bg-night-900 border rounded-2xl flex flex-col min-h-[320px] overflow-hidden ${
                  isSelected
                    ? 'border-brand-500'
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
                          ? 'text-brand-600 dark:text-brand-300'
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
                    className="w-full py-1.5 text-[11px] font-medium text-neutral-600 dark:text-slate-400 hover:text-brand-600 dark:hover:text-brand-400 hover:bg-neutral-50 dark:hover:bg-slate-800/60 rounded-lg transition-colors inline-flex items-center justify-center gap-1"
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
