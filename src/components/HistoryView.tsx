import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Eye,
  FilePlus2,
  History,
  Pencil,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Undo2
} from 'lucide-react';
import { getDivisionById, getTeamById } from '../data/organization';
import { getTodayIso } from '../data/seedLogs';
import {
  formatTimestampTimeId,
  groupHistoryByDateOrdered,
  HISTORY_ACTION_META,
  countSubmittedLogs,
  HistoryActionType,
  LogHistoryEvent
} from '../utils/historyLogic';
import { ActiveActor, getRoleLabel, isApproverRole } from '../utils/rbacLogic';
import { TimeLogEntry } from '../utils/timesheetLogic';

interface HistoryViewProps {
  activeActor: ActiveActor;
  mySubmissions: LogHistoryEvent[];
  myApprovals: LogHistoryEvent[];
  logs: TimeLogEntry[];
  onInspectLog: (log: TimeLogEntry) => void;
  onNewLog: () => void;
}

type HistoryScopeTab = 'submissions' | 'approvals';
type ActionFilter = 'all' | 'diajukan' | 'disetujui' | 'revisi' | 'dibatalkan';

export function HistoryView({
  activeActor,
  mySubmissions,
  myApprovals,
  logs,
  onInspectLog,
  onNewLog
}: HistoryViewProps) {
  const canApprove = isApproverRole(activeActor.role);
  const [scopeTab, setScopeTab] = useState<HistoryScopeTab>(
    canApprove ? 'approvals' : 'submissions'
  );
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState<ActionFilter>('all');
  const [collapsedDates, setCollapsedDates] = useState<Record<string, boolean>>({});

  // Ensure non-approvers can never view the approvals tab
  const effectiveScope: HistoryScopeTab = canApprove ? scopeTab : 'submissions';
  const activeEvents = effectiveScope === 'approvals' ? myApprovals : mySubmissions;

  const logsById = useMemo(() => {
    const map = new Map<string, TimeLogEntry>();
    for (const item of logs) {
      map.set(item.id, item);
    }
    return map;
  }, [logs]);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeEvents.filter((ev) => {
      if (actionFilter !== 'all') {
        if (actionFilter === 'diajukan') {
          if (ev.action !== 'diajukan' &&
            ev.action !== 'dibuat' &&
            ev.action !== 'diubah' &&
            ev.action !== 'direvisi') {
            return false;
          }
        } else if (ev.action !== actionFilter) {
          return false;
        }
      }
      if (q) {
        const team = getTeamById(ev.teamId).shortName.toLowerCase();
        const hay = `${ev.outputTitle} ${ev.targetEmployeeName} ${ev.actorName} ${ev.note} ${team} ${ev.workDate}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activeEvents, actionFilter, search]);

  const groupedByDate = useMemo(
    () => groupHistoryByDateOrdered(filteredEvents, getTodayIso()),
    [filteredEvents]
  );

  const summaryCounts = useMemo(() => {
    const submitted = countSubmittedLogs(activeEvents);
    const approved = activeEvents.filter((e) => e.action === 'disetujui').length;
    const revised = activeEvents.filter((e) => e.action === 'revisi').length;
    return {
      total: activeEvents.length,
      submitted,
      approved,
      revised
    };
  }, [activeEvents]);

  const toggleDateCollapse = (dateIso: string) => {
    setCollapsedDates((prev) => ({ ...prev, [dateIso]: !prev[dateIso] }));
  };

  const renderActionIcon = (action: HistoryActionType) => {
    switch (action) {
      case 'disetujui':
        return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />;
      case 'revisi':
        return <RotateCcw className="w-3.5 h-3.5 text-red-600 dark:text-red-400 shrink-0" />;
      case 'dibatalkan':
        return <Undo2 className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400 shrink-0" />;
      case 'direvisi':
        return <Pencil className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400 shrink-0" />;
      case 'diajukan':
        return <Send className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />;
      default:
        return <History className="w-3.5 h-3.5 text-neutral-500 dark:text-slate-400 shrink-0" />;
    }
  };

  const filterButtons: { id: ActionFilter; label: string }[] =
    effectiveScope === 'approvals'
      ? [
          { id: 'all', label: 'Semua' },
          { id: 'disetujui', label: 'Disetujui (ACC)' },
          { id: 'revisi', label: 'Perlu Intervensi' },
          { id: 'dibatalkan', label: 'Batal Setuju' }
        ]
      : [
          { id: 'all', label: 'Semua' },
          { id: 'diajukan', label: 'Pengajuan' },
          { id: 'disetujui', label: 'Disetujui (ACC)' },
          { id: 'revisi', label: 'Perlu Intervensi' },
          { id: 'dibatalkan', label: 'Batal Setuju' }
        ];

  return (
    <div className="space-y-6">
      {/* Page Header & Scope Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-950 dark:text-white">
            Riwayat Log & Verifikasi
          </h1>
          <p className="text-sm text-neutral-500 dark:text-slate-400 mt-1">
            {effectiveScope === 'approvals'
              ? `Catatan seluruh keputusan ACC dan permintaan intervensi yang diberikan oleh ${activeActor.nama} dikelompokkan per tanggal.`
              : `Jejak pengajuan log harian, pembaruan, dan hasil ACC untuk ${activeActor.nama} dikelompokkan per tanggal.`}
          </p>
        </div>

        {canApprove && (
          <div
            role="tablist"
            aria-label="Jenis riwayat"
            className="inline-flex items-center p-1 bg-neutral-100 dark:bg-slate-900 border border-neutral-200/80 dark:border-slate-800 rounded-xl shrink-0 self-start sm:self-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={effectiveScope === 'submissions'}
              onClick={() => {
                setScopeTab('submissions');
                setActionFilter('all');
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                effectiveScope === 'submissions'
                  ? 'bg-white dark:bg-night-850 text-neutral-950 dark:text-white shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                  : 'text-neutral-600 dark:text-slate-400 hover:text-neutral-900 dark:hover:text-slate-200'
              }`}
            >
              Riwayat Pengajuan Saya{' '}
              <span className="font-mono tabular-nums text-[11px] opacity-75 ml-1">
                {mySubmissions.length}
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={effectiveScope === 'approvals'}
              onClick={() => {
                setScopeTab('approvals');
                setActionFilter('all');
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                effectiveScope === 'approvals'
                  ? 'bg-white dark:bg-night-850 text-neutral-950 dark:text-white shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                  : 'text-neutral-600 dark:text-slate-400 hover:text-neutral-900 dark:hover:text-slate-200'
              }`}
            >
              Riwayat ACC & Intervensi{' '}
              <span className="font-mono tabular-nums text-[11px] opacity-75 ml-1">
                {myApprovals.length}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Compact Metric Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-night-900 border border-neutral-200/85 dark:border-slate-800 rounded-2xl p-4">
          <p className="text-xs font-medium text-neutral-500 dark:text-slate-400">
            {effectiveScope === 'approvals' ? 'Total Keputusan ACC / Intervensi' : 'Total Aktivitas Pengajuan'}
          </p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-neutral-950 dark:text-white">
            {summaryCounts.total}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500 dark:text-slate-400">
            Tersebar di {groupedByDate.length} tanggal tercatat
          </p>
        </div>

        <div className="bg-white dark:bg-night-900 border border-neutral-200/85 dark:border-slate-800 rounded-2xl p-4">
          <p className="text-xs font-medium text-neutral-500 dark:text-slate-400">
            {effectiveScope === 'approvals' ? 'Disetujui (ACC)' : 'Pengajuan Disetujui (ACC)'}
          </p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {summaryCounts.approved}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500 dark:text-slate-400">
            {effectiveScope === 'approvals'
              ? 'Log anggota yang telah Anda verifikasi'
              : 'Log pribadi yang disetujui pimpinan'}
          </p>
        </div>

        <div className="bg-white dark:bg-night-900 border border-neutral-200/85 dark:border-slate-800 rounded-2xl p-4">
          <p className="text-xs font-medium text-neutral-500 dark:text-slate-400">
            {effectiveScope === 'approvals' ? 'Permintaan Intervensi' : 'Intervensi / Menunggu ACC'}
          </p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
            {effectiveScope === 'approvals' ? summaryCounts.revised : summaryCounts.submitted}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500 dark:text-slate-400">
            {effectiveScope === 'approvals'
              ? 'Log dikembalikan untuk perbaikan'
              : `${summaryCounts.revised} catatan perlu intervensi`}
          </p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white dark:bg-night-900 border border-neutral-200/85 dark:border-slate-800 rounded-2xl p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-neutral-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              effectiveScope === 'approvals'
                ? 'Cari nama pegawai, judul output, atau catatan intervensi...'
                : 'Cari judul output, tanggal, atau catatan verifikasi...'
            }
            className="w-full pl-9 pr-3.5 py-2 text-xs bg-neutral-50 dark:bg-slate-900 border border-neutral-200/90 dark:border-slate-800 rounded-xl text-neutral-900 dark:text-slate-100 placeholder:text-neutral-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-brand-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {filterButtons.map((btn) => {
            const active = actionFilter === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => setActionFilter(btn.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 border-neutral-900 dark:border-white'
                    : 'bg-white dark:bg-slate-900 text-neutral-600 dark:text-slate-300 border-neutral-200 dark:border-slate-800 hover:bg-neutral-50 dark:hover:bg-slate-800'
                }`}
              >
                {btn.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Per-Date Grouped History Timeline */}
      {groupedByDate.length === 0 ? (
        <div className="bg-white dark:bg-night-900 border border-neutral-200/85 dark:border-slate-800 rounded-2xl p-10 text-center space-y-3">
          <div className="w-10 h-10 rounded-xl bg-neutral-100 dark:bg-slate-800 text-neutral-500 dark:text-slate-400 inline-flex items-center justify-center mx-auto">
            {effectiveScope === 'approvals' ? (
              <ShieldCheck className="w-5 h-5" />
            ) : (
              <History className="w-5 h-5" />
            )}
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">
              {effectiveScope === 'approvals'
                ? 'Belum ada riwayat ACC atau intervensi yang sesuai'
                : 'Belum ada riwayat pengajuan log yang sesuai'}
            </h2>
            <p className="text-xs text-neutral-500 dark:text-slate-400 leading-relaxed">
              {effectiveScope === 'approvals'
                ? 'Setiap kali Anda menyetujui (ACC) atau meminta intervensi log anggota, riwayat keputusannya akan langsung tercatat per tanggal di halaman ini.'
                : 'Setiap log harian yang Anda ajukan serta tanggapan ACC atau intervensi dari pimpinan akan otomatis tampil berurutan per tanggal di sini.'}
            </p>
          </div>
          {effectiveScope === 'submissions' && (
            <button
              type="button"
              onClick={onNewLog}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-brand-gradient hover:brightness-110 rounded-full transition-colors"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>Catat Log Harian</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByDate.map((group) => {
            const isCollapsed = Boolean(collapsedDates[group.dateIso]);
            return (
              <section
                key={group.dateIso}
                aria-label={`Riwayat tanggal ${group.dateLabel}`}
                className="bg-white dark:bg-night-900 border border-neutral-200/85 dark:border-slate-800 rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
              >
                {/* Date Group Header */}
                <button
                  type="button"
                  onClick={() => toggleDateCollapse(group.dateIso)}
                  aria-expanded={!isCollapsed}
                  className="w-full px-4 sm:px-5 py-3.5 bg-canvas dark:bg-night-850 border-b border-neutral-200/75 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-neutral-100/70 dark:hover:bg-slate-800/60 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {isCollapsed ? (
                      <ChevronRight className="w-4 h-4 text-neutral-400 dark:text-slate-500 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-neutral-400 dark:text-slate-500 shrink-0" />
                    )}
                    <CalendarDays className="w-4 h-4 text-brand-600 dark:text-brand-300 shrink-0" />
                    <span className="text-sm font-semibold text-neutral-950 dark:text-white truncate">
                      {group.dateLabel}
                    </span>
                    {group.isToday && (
                      <span className="text-[11px] font-semibold text-brand-600 dark:text-brand-300 whitespace-nowrap">
                        · Hari Ini
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums text-neutral-500 dark:text-slate-400 shrink-0">
                    <span>{group.events.length} aktivitas</span>
                    {group.submittedCount > 0 && (
                      <span className="text-amber-700 dark:text-amber-400">
                        {group.submittedCount} ajuan
                      </span>
                    )}
                    {group.approvedCount > 0 && (
                      <span className="text-emerald-700 dark:text-emerald-400">
                        {group.approvedCount} ACC
                      </span>
                    )}
                    {group.revisionCount > 0 && (
                      <span className="text-red-700 dark:text-red-400">
                        {group.revisionCount} intervensi
                      </span>
                    )}
                  </div>
                </button>

                {/* Date Events List */}
                {!isCollapsed && (
                  <div className="divide-y divide-neutral-100 dark:divide-slate-800/80">
                    {group.events.map((ev) => {
                      const meta = HISTORY_ACTION_META[ev.action];
                      const team = getTeamById(ev.teamId);
                      const division = getDivisionById(ev.divisionId);
                      const linkedLog = logsById.get(ev.logId);
                      const timeStr = formatTimestampTimeId(ev.timestampIso);

                      return (
                        <div
                          key={ev.id}
                          className="px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 hover:bg-neutral-50/70 dark:hover:bg-slate-800/30 transition-colors"
                        >
                          <div className="space-y-1.5 min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                              <span
                                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${meta.textClass}`}
                              >
                                {renderActionIcon(ev.action)}
                                <span>{meta.label}</span>
                              </span>
                              {timeStr && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-mono tabular-nums text-neutral-400 dark:text-slate-500">
                                  <Clock className="w-3 h-3" />
                                  <span>{timeStr}</span>
                                </span>
                              )}
                              <span className="text-[11px] text-neutral-400 dark:text-slate-500">
                                · {team.shortName}
                              </span>
                            </div>

                            <p className="text-sm font-semibold text-neutral-950 dark:text-white leading-snug">
                              {ev.outputTitle}
                            </p>

                            {ev.note && (
                              <p className="text-xs text-neutral-600 dark:text-slate-300 leading-relaxed">
                                {ev.note}
                              </p>
                            )}

                            <p className="text-[11px] text-neutral-500 dark:text-slate-400">
                              {effectiveScope === 'approvals' ? (
                                <>
                                  Pegawai:{' '}
                                  <span className="font-medium text-neutral-700 dark:text-slate-200">
                                    {ev.targetEmployeeName}
                                  </span>{' '}
                                  · {division.shortName}
                                </>
                              ) : ev.action === 'disetujui' || ev.action === 'revisi' ? (
                                <>
                                  Keputusan oleh:{' '}
                                  <span className="font-medium text-neutral-700 dark:text-slate-200">
                                    {ev.actorName}
                                  </span>{' '}
                                  ({getRoleLabel(ev.actorRole)})
                                </>
                              ) : (
                                <>
                                  Unit: {division.shortName} · {team.shortName}
                                </>
                              )}
                            </p>
                          </div>

                          <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                            <span className="text-xs font-mono tabular-nums text-neutral-600 dark:text-slate-300 whitespace-nowrap">
                              {ev.durationHours} jam · {ev.outputQuantity} {ev.outputUnit}
                            </span>

                            {linkedLog && (
                              <button
                                type="button"
                                onClick={() => onInspectLog(linkedLog)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-neutral-700 dark:text-slate-200 bg-neutral-100 dark:bg-slate-800 hover:bg-neutral-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Lihat Log</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
