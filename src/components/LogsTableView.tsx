import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Eye,
  LayoutList,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Send,
  Table2,
  Trash2
} from 'lucide-react';
import {
  DIVISIONS,
  DivisionId,
  LogStatus,
  STATUS_META,
  TEAMS,
  TeamId,
  getDivisionById,
  getTeamById,
  getTeamsByDivision
} from '../data/organization';
import { getTodayIso } from '../data/seedLogs';
import {
  ActiveActor,
  canApproveLog,
  canDeleteLog,
  canEditLog,
  isLogOwner
} from '../utils/rbacLogic';
import {
  LogFilters,
  TimeLogEntry,
  formatHoursId,
  groupLogsByDateOrdered
} from '../utils/timesheetLogic';

interface LogsTableViewProps {
  logs: TimeLogEntry[];
  totalUnfilteredCount: number;
  filters: LogFilters;
  activeActor: ActiveActor;
  isCloudMode: boolean;
  onChangeFilters: (next: LogFilters) => void;
  onResetFilters: () => void;
  onInspectLog: (log: TimeLogEntry) => void;
  onEditLog: (log: TimeLogEntry) => void;
  onUpdateStatus: (log: TimeLogEntry, nextStatus: LogStatus) => void;
  onDeleteLog: (log: TimeLogEntry) => void;
  onOpenNewLog: (workDate?: string) => void;
}

const DATE_SCOPES: { id: LogFilters['dateScope']; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'today', label: 'Hari Ini' },
  { id: 'week', label: '7 Hari' },
  { id: 'month', label: 'Bulan Ini' }
];

const QUICK_DIVISION_TABS: { id: DivisionId | 'all'; label: string }[] = [
  { id: 'all', label: 'Seluruh Biro' },
  { id: 'bagian-1', label: 'Bagian PPP (4 Tim)' },
  { id: 'bagian-2', label: 'Bagian PDHM (4 Tim)' },
  { id: 'subbag-tu', label: 'Subbagian TU' }
];

export function LogsTableView({
  logs,
  totalUnfilteredCount,
  filters,
  activeActor,
  isCloudMode,
  onChangeFilters,
  onResetFilters,
  onInspectLog,
  onEditLog,
  onUpdateStatus,
  onDeleteLog,
  onOpenNewLog
}: LogsTableViewProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'table' | 'compact'>('table');
  const [collapsedDates, setCollapsedDates] = useState<Record<string, boolean>>({});

  const todayIso = getTodayIso();
  const dateGroups = useMemo(
    () => groupLogsByDateOrdered(logs, todayIso),
    [logs, todayIso]
  );

  const availableTeams =
    filters.divisionId === 'all' ? TEAMS : getTeamsByDivision(filters.divisionId);

  const hasActiveFilter =
    filters.search.trim().length > 0 ||
    filters.divisionId !== 'all' ||
    filters.teamId !== 'all' ||
    filters.status !== 'all' ||
    filters.dateScope !== 'all';

  const totalFilteredHours =
    Math.round(logs.reduce((sum, item) => sum + item.durationHours, 0) * 100) / 100;
  const totalFilteredOutput = logs.reduce((sum, item) => sum + item.outputQuantity, 0);

  const toggleDateGroup = (dateIso: string) => {
    setCollapsedDates((prev) => ({
      ...prev,
      [dateIso]: !prev[dateIso]
    }));
  };

  return (
    <div className="space-y-6">
      {/* Page Header + View Switcher + Date Scope */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] sm:text-3xl font-bold tracking-tight text-neutral-950 dark:text-white">
            Log Harian &amp; Output per Tanggal
          </h1>
          <p className="text-sm text-neutral-600 dark:text-slate-400 mt-1">
            Menampilkan{' '}
            <span className="font-mono tabular-nums font-semibold text-neutral-950 dark:text-white">
              {logs.length}
            </span>{' '}
            dari{' '}
            <span className="font-mono tabular-nums font-semibold text-neutral-950 dark:text-white">
              {totalUnfilteredCount}
            </span>{' '}
            entri pada{' '}
            <span className="font-mono tabular-nums font-semibold text-neutral-950 dark:text-white">
              {dateGroups.length} tanggal
            </span>{' '}
            ·{' '}
            <span className="font-mono tabular-nums font-semibold text-neutral-950 dark:text-white">
              {formatHoursId(totalFilteredHours)} jam
            </span>{' '}
            ·{' '}
            <span className="font-mono tabular-nums font-semibold text-neutral-950 dark:text-white">
              {totalFilteredOutput.toLocaleString('id-ID')} output
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Date Scope Segmented Control */}
          <div
            role="group"
            aria-label="Rentang waktu log"
            className="inline-flex items-center gap-1 p-1 bg-neutral-200/70 dark:bg-slate-800/80 rounded-xl"
          >
            {DATE_SCOPES.map((scope) => {
              const active = filters.dateScope === scope.id;
              return (
                <button
                  key={scope.id}
                  type="button"
                  onClick={() => onChangeFilters({ ...filters, dateScope: scope.id })}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white dark:bg-slate-950 text-neutral-950 dark:text-white shadow-xs'
                      : 'text-neutral-600 dark:text-slate-400 hover:text-neutral-900 dark:hover:text-white'
                  }`}
                >
                  {scope.label}
                </button>
              );
            })}
          </div>

          {/* Table vs Compact Switcher */}
          <div
            role="group"
            aria-label="Mode tampilan log"
            className="inline-flex items-center gap-1 p-1 bg-neutral-200/70 dark:bg-slate-800/80 rounded-xl"
          >
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-pressed={viewMode === 'table'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                viewMode === 'table'
                  ? 'bg-white dark:bg-slate-950 text-neutral-950 dark:text-white shadow-xs'
                  : 'text-neutral-600 dark:text-slate-400 hover:text-neutral-900 dark:hover:text-white'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>Tabel</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('compact')}
              aria-pressed={viewMode === 'compact'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                viewMode === 'compact'
                  ? 'bg-white dark:bg-slate-950 text-neutral-950 dark:text-white shadow-xs'
                  : 'text-neutral-600 dark:text-slate-400 hover:text-neutral-900 dark:hover:text-white'
              }`}
            >
              <LayoutList className="w-3.5 h-3.5" />
              <span>Ringkas</span>
            </button>
          </div>
        </div>
      </div>

      {/* Unified Filter Command Surface */}
      <div className="bg-white dark:bg-[#11151E] border border-neutral-200/85 dark:border-slate-800 rounded-2xl p-4 space-y-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
        {/* 1-Click Division Tabs */}
        <div
          role="group"
          aria-label="Filter cepat bagian dan subbagian"
          className="flex flex-wrap items-center gap-1.5 pb-3 border-b border-neutral-100 dark:border-slate-800"
        >
          {QUICK_DIVISION_TABS.map((tab) => {
            const active = filters.divisionId === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() =>
                  onChangeFilters({
                    ...filters,
                    divisionId: tab.id,
                    teamId: 'all'
                  })
                }
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#007AFF] text-white'
                    : 'text-neutral-600 dark:text-slate-400 hover:bg-neutral-100 dark:hover:bg-slate-800 hover:text-neutral-950 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Search + Cascading Selects */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <label htmlFor="filter-search" className="sr-only">
              Cari log kegiatan, nama pegawai, atau output
            </label>
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="filter-search"
              type="search"
              value={filters.search}
              onChange={(e) => onChangeFilters({ ...filters, search: e.target.value })}
              placeholder="Cari nama pegawai, kegiatan, atau output..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-neutral-50/70 dark:bg-slate-900 border border-neutral-200 dark:border-slate-700 rounded-xl text-neutral-900 dark:text-slate-100 placeholder:text-neutral-400 dark:placeholder:text-slate-500 focus:outline-none focus:bg-white dark:focus:bg-slate-950 focus:border-[#007AFF] transition-colors"
            />
          </div>

          <div className="md:col-span-4">
            <label htmlFor="filter-team" className="sr-only">
              Filter Tim Kerja
            </label>
            <select
              id="filter-team"
              value={filters.teamId}
              onChange={(e) =>
                onChangeFilters({
                  ...filters,
                  teamId: e.target.value as TeamId | 'all'
                })
              }
              className="w-full px-3 py-2 text-sm bg-neutral-50/70 dark:bg-slate-900 border border-neutral-200 dark:border-slate-700 rounded-xl text-neutral-800 dark:text-slate-200 focus:outline-none focus:border-[#007AFF]"
            >
              <option value="all">Semua Tim Kerja ({availableTeams.length})</option>
              {availableTeams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="filter-status" className="sr-only">
              Filter Status Verifikasi
            </label>
            <select
              id="filter-status"
              value={filters.status}
              onChange={(e) =>
                onChangeFilters({
                  ...filters,
                  status: e.target.value as LogStatus | 'all'
                })
              }
              className="w-full px-3 py-2 text-sm bg-neutral-50/70 dark:bg-slate-900 border border-neutral-200 dark:border-slate-700 rounded-xl text-neutral-800 dark:text-slate-200 focus:outline-none focus:border-[#007AFF]"
            >
              <option value="all">Semua Status</option>
              <option value="draf">Draf</option>
              <option value="diajukan">Diajukan</option>
              <option value="disetujui">Disetujui</option>
              <option value="revisi">Perlu Revisi</option>
            </select>
          </div>
        </div>

        {hasActiveFilter && (
          <div className="pt-2.5 border-t border-neutral-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs text-neutral-600 dark:text-slate-400">
            <span>
              Filter aktif diterapkan ({DIVISIONS.find((d) => d.id === filters.divisionId)?.shortName ?? 'Semua Struktur'}).
            </span>
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1.5 font-medium text-[#007AFF] dark:text-sky-400 hover:underline whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Filter</span>
            </button>
          </div>
        )}
      </div>

      {/* Date-Categorized Results */}
      {dateGroups.length === 0 ? (
        <div className="bg-white dark:bg-[#11151E] border border-neutral-200/85 dark:border-slate-800 rounded-2xl px-6 py-16 text-center space-y-3">
          <p className="text-base font-semibold text-neutral-950 dark:text-white">
            Tidak ada log harian yang sesuai filter
          </p>
          <p className="text-sm text-neutral-500 dark:text-slate-400 max-w-md mx-auto">
            Ubah kata kunci pencarian atau filter bagian/tim, atau catat entri log harian dan output baru.
          </p>
          <div className="pt-2 flex items-center justify-center gap-3">
            {hasActiveFilter && (
              <button
                type="button"
                onClick={onResetFilters}
                className="px-4 py-2 text-sm font-medium text-neutral-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-neutral-300 dark:border-slate-700 rounded-full hover:bg-neutral-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                Reset Filter
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenNewLog()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#007AFF] rounded-full hover:bg-[#0066D6] transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Catat Log Harian</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {dateGroups.map((group) => {
            const isCollapsed = Boolean(collapsedDates[group.dateIso]);

            return (
              <section
                key={group.dateIso}
                aria-label={`Log harian ${group.dateLabel}`}
                className="bg-white dark:bg-[#11151E] border border-neutral-200/85 dark:border-slate-800 rounded-2xl shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden"
              >
                {/* Date Group Header */}
                <div className="px-5 py-3.5 bg-neutral-50/90 dark:bg-slate-900/70 border-b border-neutral-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={() => toggleDateGroup(group.dateIso)}
                    aria-expanded={!isCollapsed}
                    className="flex items-center gap-2.5 text-left min-w-0 group"
                  >
                    <CalendarDays className="w-4 h-4 text-[#007AFF] dark:text-sky-400 shrink-0" />
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
                      <h2 className="text-sm sm:text-[15px] font-bold text-neutral-950 dark:text-white group-hover:text-[#007AFF] dark:group-hover:text-sky-400 transition-colors">
                        {group.dateLabel}
                      </h2>
                      {group.relativeTag && (
                        <span className="text-[11px] font-semibold text-[#007AFF] dark:text-sky-400">
                          · {group.relativeTag}
                        </span>
                      )}
                    </div>
                  </button>

                  <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3 shrink-0">
                    <span className="text-xs font-mono tabular-nums text-neutral-600 dark:text-slate-400">
                      {group.logs.length} log · {formatHoursId(group.totalHours)} jam ·{' '}
                      {group.totalOutputVolume.toLocaleString('id-ID')} output
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenNewLog(group.dateIso)}
                      aria-label={`Catat log pada ${group.dateLabel}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#007AFF] dark:text-sky-400 bg-blue-50/80 dark:bg-blue-500/15 hover:bg-blue-100/80 dark:hover:bg-blue-500/25 rounded-full transition-colors whitespace-nowrap"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Catat</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleDateGroup(group.dateIso)}
                      aria-label={isCollapsed ? `Buka daftar log ${group.dateLabel}` : `Tutup daftar log ${group.dateLabel}`}
                      className="p-1 text-neutral-400 hover:text-neutral-800 dark:hover:text-white rounded-md"
                    >
                      {isCollapsed ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronUp className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Date Group Body */}
                {!isCollapsed &&
                  (viewMode === 'compact' ? (
                    <div className="divide-y divide-neutral-100 dark:divide-slate-800">
                      {group.logs.map((log) => {
                        const division = getDivisionById(log.divisionId);
                        const team = getTeamById(log.teamId);
                        const statusMeta = STATUS_META[log.status];
                        const isConfirmingDelete = confirmDeleteId === log.id;
                        const allowedToAcc = canApproveLog(activeActor, log, isCloudMode);
                        const allowedToEdit = canEditLog(activeActor, log, isCloudMode);
                        const allowedToDelete = canDeleteLog(activeActor, log, isCloudMode);
                        const ownerCanSubmit =
                          isLogOwner(activeActor, log, isCloudMode) &&
                          (log.status === 'draf' || log.status === 'revisi');

                        return (
                          <article
                            key={log.id}
                            className="p-5 hover:bg-neutral-50/70 dark:hover:bg-slate-800/40 transition-colors flex flex-col md:flex-row md:items-start justify-between gap-4"
                          >
                            <div className="space-y-2 min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-500 dark:text-slate-400">
                                <span className="font-mono tabular-nums font-medium text-neutral-800 dark:text-slate-200">
                                  {log.startTime}–{log.endTime} ({formatHoursId(log.durationHours)} jam)
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="font-medium text-neutral-800 dark:text-slate-200">
                                  {log.employeeName}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>
                                  {team.shortName} ({division.code})
                                </span>
                              </div>

                              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                                <button
                                  type="button"
                                  onClick={() => onInspectLog(log)}
                                  className="text-base font-semibold text-neutral-950 dark:text-white hover:text-[#007AFF] dark:hover:text-sky-400 leading-snug text-left"
                                >
                                  {log.outputTitle}
                                </button>
                                <span className="font-mono tabular-nums text-xs font-semibold text-[#007AFF] dark:text-sky-400">
                                  {log.outputQuantity.toLocaleString('id-ID')} {log.outputUnit}
                                </span>
                              </div>

                              <p className="text-sm text-neutral-600 dark:text-slate-300 leading-relaxed max-w-3xl">
                                {log.activityDescription}
                              </p>

                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-500 dark:text-slate-400 pt-0.5">
                                <span>{log.outputCategory}</span>
                                {log.notes && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>Log Activity: {log.notes}</span>
                                  </>
                                )}
                                {log.evidenceUrl && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <a
                                      href={log.evidenceUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-1 font-medium text-[#007AFF] dark:text-sky-400 hover:underline"
                                    >
                                      <span>Bukti Dukung</span>
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  </>
                                )}
                              </div>
                            </div>

                            <div className="flex md:flex-col items-center md:items-end justify-between gap-3 shrink-0">
                              <span className={`text-xs font-semibold ${statusMeta.textClass}`}>
                                {statusMeta.label}
                              </span>

                              {isConfirmingDelete ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDeleteLog(log);
                                      setConfirmDeleteId(null);
                                    }}
                                    aria-label={`Konfirmasi hapus log ${log.outputTitle}`}
                                    className="px-2.5 py-1 text-xs font-medium text-white bg-red-600 rounded-md hover:bg-red-700"
                                  >
                                    Hapus
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    aria-label="Batalkan penghapusan"
                                    className="px-2.5 py-1 text-xs font-medium text-neutral-600 dark:text-slate-300 bg-neutral-100 dark:bg-slate-800 rounded-md"
                                  >
                                    Batal
                                  </button>
                                </div>
                              ) : (
                                <div className="inline-flex items-center gap-1">
                                  {allowedToAcc && log.status !== 'revisi' && (
                                    <button
                                      type="button"
                                      onClick={() => onUpdateStatus(log, 'revisi')}
                                      title="Minta revisi"
                                      aria-label={`Minta revisi log ${log.outputTitle}`}
                                      className="px-2.5 py-1 text-[11px] font-medium text-neutral-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-700 rounded-full hover:bg-neutral-100 dark:hover:bg-slate-800 transition-colors"
                                    >
                                      Revisi
                                    </button>
                                  )}
                                  {allowedToAcc && log.status !== 'disetujui' && (
                                    <button
                                      type="button"
                                      onClick={() => onUpdateStatus(log, 'disetujui')}
                                      title="Setujui (ACC) log ini"
                                      aria-label={`Setujui log ${log.outputTitle}`}
                                      className="px-3 py-1 text-[11px] font-medium text-white bg-[#007AFF] hover:bg-[#0066D6] rounded-full transition-colors inline-flex items-center gap-1"
                                    >
                                      <CheckCircle2 className="w-3 h-3" />
                                      <span>ACC</span>
                                    </button>
                                  )}
                                  {ownerCanSubmit && (
                                    <button
                                      type="button"
                                      onClick={() => onUpdateStatus(log, 'diajukan')}
                                      title="Ajukan verifikasi"
                                      aria-label={`Ajukan log ${log.outputTitle}`}
                                      className="p-1.5 text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/50 rounded-lg transition-colors"
                                    >
                                      <Send className="w-4 h-4" />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => onInspectLog(log)}
                                    title="Lihat detail"
                                    aria-label={`Lihat rincian log ${log.outputTitle}`}
                                    className="p-1.5 text-neutral-500 dark:text-slate-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                                  >
                                    <Eye className="w-4 h-4" />
                                  </button>
                                  {allowedToEdit && (
                                    <button
                                      type="button"
                                      onClick={() => onEditLog(log)}
                                      title="Ubah log"
                                      aria-label={`Ubah log ${log.outputTitle}`}
                                      className="p-1.5 text-neutral-600 dark:text-slate-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                                    >
                                      <Pencil className="w-4 h-4" />
                                    </button>
                                  )}
                                  {allowedToDelete && (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(log.id)}
                                      title="Hapus log"
                                      aria-label={`Hapus log ${log.outputTitle}`}
                                      className="p-1.5 text-neutral-500 dark:text-slate-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg transition-colors"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse min-w-[900px]">
                        <thead>
                          <tr className="border-b border-neutral-100 dark:border-slate-800 text-[11px] font-semibold text-neutral-500 dark:text-slate-400">
                            <th className="py-2.5 px-4 w-32">Waktu &amp; Jam</th>
                            <th className="py-2.5 px-4 w-56">Pegawai &amp; Unit Kerja</th>
                            <th className="py-2.5 px-4">Uraian Kegiatan Harian</th>
                            <th className="py-2.5 px-4 w-56">Output &amp; Volume</th>
                            <th className="py-2.5 px-4 w-28">Status</th>
                            <th className="py-2.5 px-4 w-44 text-right">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-100 dark:divide-slate-800/80 text-sm">
                          {group.logs.map((log) => {
                            const division = getDivisionById(log.divisionId);
                            const team = getTeamById(log.teamId);
                            const statusMeta = STATUS_META[log.status];
                            const isConfirmingDelete = confirmDeleteId === log.id;
                            const allowedToAcc = canApproveLog(activeActor, log, isCloudMode);
                            const allowedToEdit = canEditLog(activeActor, log, isCloudMode);
                            const allowedToDelete = canDeleteLog(activeActor, log, isCloudMode);
                            const ownerCanSubmit =
                              isLogOwner(activeActor, log, isCloudMode) &&
                              (log.status === 'draf' || log.status === 'revisi');

                            return (
                              <tr
                                key={log.id}
                                className="hover:bg-neutral-50/80 dark:hover:bg-slate-800/40 transition-colors align-top"
                              >
                                <td className="py-3.5 px-4 font-mono tabular-nums">
                                  <div className="text-xs font-semibold text-neutral-900 dark:text-white">
                                    {log.startTime}–{log.endTime}
                                  </div>
                                  <div className="text-xs font-semibold text-[#007AFF] dark:text-sky-400 mt-1">
                                    {formatHoursId(log.durationHours)} jam
                                  </div>
                                </td>

                                <td className="py-3.5 px-4">
                                  <div className="font-semibold text-neutral-950 dark:text-white text-sm">
                                    {log.employeeName}
                                  </div>
                                  {log.employeeNip && (
                                    <div className="text-[11px] font-mono tabular-nums text-neutral-500 dark:text-slate-400 mt-0.5">
                                      NIP {log.employeeNip}
                                    </div>
                                  )}
                                  <div className="text-xs text-neutral-700 dark:text-slate-300 mt-1 leading-snug">
                                    {team.shortName}
                                  </div>
                                  <div className="text-[11px] text-neutral-500 dark:text-slate-400">
                                    {division.shortName}
                                  </div>
                                </td>

                                <td className="py-3.5 px-4">
                                  <p className="text-sm text-neutral-800 dark:text-slate-200 leading-relaxed">
                                    {log.activityDescription}
                                  </p>
                                  {log.notes && (
                                    <p className="text-xs text-neutral-500 dark:text-slate-400 mt-1.5">
                                      Log Activity: {log.notes}
                                    </p>
                                  )}
                                </td>

                                <td className="py-3.5 px-4">
                                  <button
                                    type="button"
                                    onClick={() => onInspectLog(log)}
                                    className="font-semibold text-neutral-950 dark:text-white hover:text-[#007AFF] dark:hover:text-sky-400 text-sm leading-snug text-left"
                                  >
                                    {log.outputTitle}
                                  </button>
                                  <div className="mt-1 text-xs font-mono tabular-nums font-semibold text-[#007AFF] dark:text-sky-400">
                                    {log.outputQuantity.toLocaleString('id-ID')} {log.outputUnit}
                                  </div>
                                  <div className="text-xs text-neutral-500 dark:text-slate-400 mt-0.5">
                                    {log.outputCategory}
                                  </div>
                                  {log.evidenceUrl && (
                                    <a
                                      href={log.evidenceUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-[#007AFF] dark:text-sky-400 hover:underline"
                                    >
                                      <span>Bukti Dukung</span>
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  )}
                                </td>

                                <td className="py-3.5 px-4 whitespace-nowrap">
                                  <span className={`text-xs font-semibold ${statusMeta.textClass}`}>
                                    {statusMeta.label}
                                  </span>
                                </td>

                                <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                  {isConfirmingDelete ? (
                                    <div className="inline-flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          onDeleteLog(log);
                                          setConfirmDeleteId(null);
                                        }}
                                        aria-label={`Konfirmasi hapus log ${log.outputTitle}`}
                                        className="px-2.5 py-1 text-xs font-medium text-white bg-red-600 rounded-md hover:bg-red-700 transition-colors"
                                      >
                                        Hapus
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteId(null)}
                                        aria-label="Batalkan penghapusan"
                                        className="px-2.5 py-1 text-xs font-medium text-neutral-600 dark:text-slate-300 bg-neutral-100 dark:bg-slate-800 rounded-md hover:bg-neutral-200 dark:hover:bg-slate-700 transition-colors"
                                      >
                                        Batal
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="inline-flex items-center justify-end gap-1">
                                      {allowedToAcc && log.status !== 'revisi' && (
                                        <button
                                          type="button"
                                          onClick={() => onUpdateStatus(log, 'revisi')}
                                          title="Minta revisi"
                                          aria-label={`Minta revisi log ${log.outputTitle}`}
                                          className="px-2.5 py-1 text-[11px] font-medium text-neutral-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-700 rounded-full hover:bg-neutral-100 dark:hover:bg-slate-800 transition-colors"
                                        >
                                          Revisi
                                        </button>
                                      )}
                                      {allowedToAcc && log.status !== 'disetujui' && (
                                        <button
                                          type="button"
                                          onClick={() => onUpdateStatus(log, 'disetujui')}
                                          title="Setujui (ACC) log ini"
                                          aria-label={`Setujui log ${log.outputTitle}`}
                                          className="px-2.5 py-1 text-[11px] font-medium text-white bg-[#007AFF] hover:bg-[#0066D6] rounded-full transition-colors inline-flex items-center gap-1"
                                        >
                                          <CheckCircle2 className="w-3 h-3" />
                                          <span>ACC</span>
                                        </button>
                                      )}
                                      {ownerCanSubmit && (
                                        <button
                                          type="button"
                                          onClick={() => onUpdateStatus(log, 'diajukan')}
                                          title="Ajukan verifikasi"
                                          aria-label={`Ajukan log ${log.outputTitle}`}
                                          className="p-1.5 text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/50 rounded-lg transition-colors"
                                        >
                                          <Send className="w-4 h-4" />
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => onInspectLog(log)}
                                        title="Lihat rincian log"
                                        aria-label={`Lihat rincian log ${log.outputTitle}`}
                                        className="p-1.5 text-neutral-500 dark:text-slate-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                                      >
                                        <Eye className="w-4 h-4" />
                                      </button>
                                      {allowedToEdit && (
                                        <button
                                          type="button"
                                          onClick={() => onEditLog(log)}
                                          title="Ubah log"
                                          aria-label={`Ubah log ${log.outputTitle}`}
                                          className="p-1.5 text-neutral-600 dark:text-slate-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                                        >
                                          <Pencil className="w-4 h-4" />
                                        </button>
                                      )}
                                      {allowedToDelete && (
                                        <button
                                          type="button"
                                          onClick={() => setConfirmDeleteId(log.id)}
                                          title="Hapus log"
                                          aria-label={`Hapus log ${log.outputTitle}`}
                                          className="p-1.5 text-neutral-500 dark:text-slate-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg transition-colors"
                                        >
                                          <Trash2 className="w-4 h-4" />
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ))}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
