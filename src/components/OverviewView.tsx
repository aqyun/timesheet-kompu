import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Megaphone,
  MessageSquareText,
  Plus,
  Send,
  ShieldCheck
} from 'lucide-react';
import {
  DivisionId,
  LogStatus,
  STATUS_META,
  TeamId,
  getDivisionById,
  getTeamById
} from '../data/organization';
import { getTodayIso } from '../data/seedLogs';
import {
  ActiveActor,
  canApproveLog,
  getApprovalScopeSummary,
  getRoleLabel,
  isApproverRole
} from '../utils/rbacLogic';
import {
  BureauSummaryMetrics,
  TimeLogEntry,
  UnitAggregate,
  computeDailyTrend,
  formatDateId,
  formatDateLongId,
  formatHoursId
} from '../utils/timesheetLogic';

interface OverviewViewProps {
  metrics: BureauSummaryMetrics;
  unitAggregates: UnitAggregate[];
  recentLogs: TimeLogEntry[];
  activeActor: ActiveActor;
  isCloudMode: boolean;
  onFilterByTeam: (divisionId: DivisionId, teamId: TeamId) => void;
  onViewAllLogs: () => void;
  onOpenCalendarDate: (dateIso?: string) => void;
  onInspectLog: (log: TimeLogEntry) => void;
  onUpdateStatus: (log: TimeLogEntry, nextStatus: LogStatus) => void;
  onQuickCreateWithText: (activityText: string) => void;
}

const DIVISION_ICON_STYLE: Record<
  DivisionId,
  { bg: string; icon: React.ComponentType<{ className?: string }> }
> = {
  'bagian-1': {
    bg: 'bg-blue-50 dark:bg-blue-500/15 text-[#007AFF] dark:text-sky-400',
    icon: Megaphone
  },
  'bagian-2': {
    bg: 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
    icon: MessageSquareText
  },
  'subbag-tu': {
    bg: 'bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400',
    icon: FileText
  }
};

export function OverviewView({
  metrics,
  unitAggregates,
  recentLogs,
  activeActor,
  isCloudMode,
  onFilterByTeam,
  onViewAllLogs,
  onOpenCalendarDate,
  onInspectLog,
  onUpdateStatus,
  onQuickCreateWithText
}: OverviewViewProps) {
  const [selectedDivFilter, setSelectedDivFilter] = useState<DivisionId | 'all'>('all');
  const [quickDraft, setQuickDraft] = useState('');

  const todayIso = getTodayIso();
  const dailyTrend = useMemo(
    () => computeDailyTrend(recentLogs, todayIso, 7),
    [recentLogs, todayIso]
  );

  const approver = isApproverRole(activeActor.role);

  const pendingLogs = useMemo(
    () => recentLogs.filter((l) => l.status !== 'disetujui'),
    [recentLogs]
  );

  // For approvers (Ketua Tim, Kasubbag, Kabag, Kepala Biro), sort logs they can ACC to the top
  const orderedPendingLogs = useMemo(() => {
    if (!approver) return pendingLogs;
    return [...pendingLogs].sort((a, b) => {
      const aCan = canApproveLog(activeActor, a, isCloudMode) ? 1 : 0;
      const bCan = canApproveLog(activeActor, b, isCloudMode) ? 1 : 0;
      if (aCan !== bCan) return bCan - aCan;
      if (a.workDate !== b.workDate) return b.workDate.localeCompare(a.workDate);
      return b.startTime.localeCompare(a.startTime);
    });
  }, [pendingLogs, approver, activeActor, isCloudMode]);

  const approvableCount = useMemo(
    () => pendingLogs.filter((l) => canApproveLog(activeActor, l, isCloudMode)).length,
    [pendingLogs, activeActor, isCloudMode]
  );

  const visibleUnits = useMemo(() => {
    const filtered =
      selectedDivFilter === 'all'
        ? unitAggregates
        : unitAggregates.filter((u) => u.divisionId === selectedDivFilter);
    return [...filtered].sort((a, b) => b.totalHours - a.totalHours);
  }, [unitAggregates, selectedDivFilter]);

  const maxTeamHours = Math.max(...unitAggregates.map((u) => u.totalHours), 1);
  const maxTrendHours = Math.max(...dailyTrend.map((d) => d.totalHours), 1);

  const greetingSubject = activeActor.nama.split(',')[0].split(' ').slice(0, 2).join(' ');

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onQuickCreateWithText(quickDraft.trim());
    setQuickDraft('');
  };

  return (
    <div className="space-y-6">
      {/* Greeting + Quick Log Composer Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-center">
        <div className="xl:col-span-7 space-y-1.5">
          <p className="text-xs font-medium text-neutral-500 dark:text-slate-400">
            {formatDateLongId(todayIso)} · {getRoleLabel(activeActor.role)}
          </p>
          <h1 className="text-2xl sm:text-[30px] font-bold tracking-tight text-neutral-950 dark:text-white [text-wrap:balance]">
            Selamat bekerja, {greetingSubject}
          </h1>
          <p className="text-sm text-neutral-500 dark:text-slate-400 leading-relaxed">
            {approver
              ? `${approvableCount} log dalam wewenang ACC Anda · ${getApprovalScopeSummary(activeActor)}.`
              : `${getApprovalScopeSummary(activeActor)} · ${pendingLogs.length} log biro menunggu ACC pimpinan.`}
          </p>
        </div>

        {/* Quick Log Composer Box */}
        <form
          onSubmit={handleQuickSubmit}
          className="xl:col-span-5 bg-white dark:bg-[#11151E] border border-neutral-200/90 dark:border-slate-800 rounded-2xl p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] focus-within:border-[#007AFF] dark:focus-within:border-sky-500 transition-colors"
        >
          <label htmlFor="quick-log-draft" className="sr-only">
            Catat uraian kegiatan singkat hari ini
          </label>
          <input
            id="quick-log-draft"
            type="text"
            value={quickDraft}
            onChange={(e) => setQuickDraft(e.target.value)}
            placeholder="Catat kegiatan singkat hari ini untuk isi log cepat..."
            className="w-full text-sm bg-transparent text-neutral-950 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-slate-500 focus:outline-none"
          />
          <div className="mt-3 pt-2.5 border-t border-neutral-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onOpenCalendarDate(todayIso)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 dark:text-slate-400 hover:text-neutral-900 dark:hover:text-white transition-colors whitespace-nowrap"
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>Buka Kalender</span>
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#007AFF] hover:bg-[#0066D6] rounded-full transition-colors whitespace-nowrap"
            >
              {quickDraft.trim() ? (
                <>
                  <span>Lanjut Isi Log</span>
                  <Send className="w-3 h-3" />
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  <span>Log Baru</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* 3-Column Metric Strip */}
      <section aria-label="Ringkasan metrik utama" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#11151E] border border-neutral-200/85 dark:border-slate-800 rounded-2xl p-5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-lg bg-neutral-100 dark:bg-slate-800/90 inline-flex items-center justify-center text-neutral-600 dark:text-slate-300">
              <Clock className="w-3.5 h-3.5" />
            </span>
            <p className="text-xs font-medium text-neutral-500 dark:text-slate-400">
              Jam kerja tercatat
            </p>
          </div>
          <p className="mt-4 text-3xl font-bold tracking-tight text-neutral-950 dark:text-white font-mono tabular-nums">
            {formatHoursId(metrics.totalHours)}
            <span className="text-base font-sans font-medium text-neutral-500 dark:text-slate-400 ml-1">
              jam
            </span>
          </p>
          <p className="mt-2 text-xs text-neutral-500 dark:text-slate-400 font-mono tabular-nums">
            {metrics.totalLogs} log aktif · {metrics.activeTeamsCount}/{metrics.totalTeamsCount} unit
          </p>
        </div>

        <div className="bg-white dark:bg-[#11151E] border border-neutral-200/85 dark:border-slate-800 rounded-2xl p-5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-lg bg-neutral-100 dark:bg-slate-800/90 inline-flex items-center justify-center text-neutral-600 dark:text-slate-300">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </span>
            <p className="text-xs font-medium text-neutral-500 dark:text-slate-400">
              Output terselesaikan
            </p>
          </div>
          <p className="mt-4 text-3xl font-bold tracking-tight text-neutral-950 dark:text-white font-mono tabular-nums">
            {metrics.totalOutputVolume.toLocaleString('id-ID')}
            <span className="text-base font-sans font-medium text-neutral-500 dark:text-slate-400 ml-1">
              output
            </span>
          </p>
          <p className="mt-2 text-xs text-neutral-500 dark:text-slate-400">
            Rilis, konten digital, layanan PPID &amp; berkas
          </p>
        </div>

        <div className="bg-white dark:bg-[#11151E] border border-neutral-200/85 dark:border-slate-800 rounded-2xl p-5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-lg bg-neutral-100 dark:bg-slate-800/90 inline-flex items-center justify-center text-neutral-600 dark:text-slate-300">
              <ShieldCheck className="w-3.5 h-3.5" />
            </span>
            <p className="text-xs font-medium text-neutral-500 dark:text-slate-400">
              {approver ? 'Menunggu ACC Anda' : 'Menunggu ACC Pimpinan'}
            </p>
          </div>
          <p className="mt-4 text-3xl font-bold tracking-tight text-neutral-950 dark:text-white font-mono tabular-nums">
            {approver ? approvableCount : pendingLogs.length}
          </p>
          <p className="mt-2 text-xs text-neutral-500 dark:text-slate-400 font-mono tabular-nums">
            {metrics.approvalRatePercent}% log biro telah disetujui
          </p>
        </div>
      </section>

      {/* Needs Verification Queue */}
      <section
        aria-label="Antrean verifikasi log harian"
        className="bg-white dark:bg-[#11151E] border border-neutral-200/85 dark:border-slate-800 rounded-2xl shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-neutral-100 dark:border-slate-800/90 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
              {approver ? 'Perlu Verifikasi (ACC)' : 'Log Menunggu ACC Pimpinan'}
            </h2>
            <span className="font-mono tabular-nums text-xs font-semibold text-neutral-500 dark:text-slate-400">
              {approver ? `${approvableCount}/${pendingLogs.length}` : pendingLogs.length}
            </span>
          </div>
          <button
            type="button"
            onClick={onViewAllLogs}
            className="text-xs font-medium text-neutral-600 dark:text-slate-400 hover:text-neutral-950 dark:hover:text-white transition-colors whitespace-nowrap"
          >
            Lihat per tanggal
          </button>
        </div>

        {orderedPendingLogs.length === 0 ? (
          <div className="px-5 py-8 text-center space-y-2">
            <p className="text-sm font-medium text-neutral-800 dark:text-slate-200">
              Semua log harian telah diverifikasi
            </p>
            <p className="text-xs text-neutral-500 dark:text-slate-400">
              Tinjau riwayat lengkap di Kalender Log atau catat aktivitas terbaru hari ini.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-neutral-100 dark:divide-slate-800/80">
            {orderedPendingLogs.slice(0, 5).map((log) => {
              const team = getTeamById(log.teamId);
              const divStyle = DIVISION_ICON_STYLE[log.divisionId];
              const DivIcon = divStyle.icon;
              const statusMeta = STATUS_META[log.status];
              const allowedToAcc = canApproveLog(activeActor, log, isCloudMode);

              return (
                <div
                  key={log.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-neutral-50/70 dark:hover:bg-slate-800/30 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onInspectLog(log)}
                    className="flex items-center gap-3.5 min-w-0 text-left flex-1 focus-visible:outline-2 focus-visible:outline-[#007AFF] rounded-lg"
                  >
                    <span
                      className={`w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 ${divStyle.bg}`}
                    >
                      <DivIcon className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-neutral-950 dark:text-white truncate">
                        {log.outputTitle}
                      </p>
                      <p className="text-xs text-neutral-500 dark:text-slate-400 mt-0.5 truncate">
                        <span className="font-medium text-neutral-700 dark:text-slate-300">
                          {log.employeeName}
                        </span>
                        <span aria-hidden="true" className="mx-1.5">
                          ·
                        </span>
                        <span>{team.shortName}</span>
                        <span aria-hidden="true" className="mx-1.5">
                          ·
                        </span>
                        <span className="font-mono tabular-nums">
                          {formatDateId(log.workDate)} {log.startTime}–{log.endTime}
                        </span>
                      </p>
                    </div>
                  </button>

                  {allowedToAcc ? (
                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      {log.status !== 'revisi' && (
                        <button
                          type="button"
                          onClick={() => onUpdateStatus(log, 'revisi')}
                          aria-label={`Minta revisi log ${log.outputTitle}`}
                          className="px-3.5 py-1.5 text-xs font-medium text-neutral-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-neutral-200/90 dark:border-slate-700 rounded-full hover:bg-neutral-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                        >
                          Revisi
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onUpdateStatus(log, 'disetujui')}
                        aria-label={`Setujui log ${log.outputTitle}`}
                        className="px-4 py-1.5 text-xs font-medium text-white bg-[#007AFF] hover:bg-[#0066D6] rounded-full transition-colors whitespace-nowrap"
                      >
                        Setujui
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-center">
                      <span className={`text-xs font-semibold ${statusMeta.textClass}`}>
                        {statusMeta.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => onInspectLog(log)}
                        aria-label={`Lihat rincian log ${log.outputTitle}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-neutral-600 dark:text-slate-300 bg-neutral-100/80 dark:bg-slate-800/80 rounded-full hover:bg-neutral-200/80 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Lihat</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Interactive 7-Day Mini Calendar Strip */}
      <section
        aria-label="Kalender logbook 7 hari terakhir"
        className="bg-white dark:bg-[#11151E] border border-neutral-200/85 dark:border-slate-800 rounded-2xl p-5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
      >
        <div className="flex items-center justify-between gap-4 pb-4">
          <div>
            <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
              Kalender Log 7 Hari Terakhir
            </h2>
            <p className="text-xs text-neutral-500 dark:text-slate-400 mt-0.5">
              Klik tanggal mana saja untuk meninjau atau mencatat logbook pada kalender.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenCalendarDate(todayIso)}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#007AFF] dark:text-sky-400 hover:underline whitespace-nowrap shrink-0"
          >
            <span>Kalender Penuh</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-7 gap-2.5">
          {dailyTrend.map((day) => {
            const isToday = day.dateIso === todayIso;
            const barPct =
              day.totalHours > 0 ? Math.max(16, Math.round((day.totalHours / maxTrendHours) * 100)) : 0;

            return (
              <button
                key={day.dateIso}
                type="button"
                onClick={() => onOpenCalendarDate(day.dateIso)}
                aria-label={`Buka kalender ${formatDateId(day.dateIso)}: ${formatHoursId(day.totalHours)} jam, ${day.logsCount} log`}
                className={`p-3 rounded-xl border text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#007AFF] ${
                  isToday
                    ? 'bg-blue-50/70 dark:bg-blue-500/10 border-[#007AFF]/40 dark:border-sky-500/40'
                    : 'bg-neutral-50/70 dark:bg-slate-900/50 border-neutral-200/70 dark:border-slate-800 hover:bg-neutral-100/80 dark:hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`text-xs font-semibold font-mono ${
                      isToday
                        ? 'text-[#007AFF] dark:text-sky-400'
                        : 'text-neutral-700 dark:text-slate-300'
                    }`}
                  >
                    {day.shortLabel}
                  </span>
                  <span className="text-[10px] font-mono tabular-nums text-neutral-500 dark:text-slate-400">
                    {day.logsCount} log
                  </span>
                </div>
                <p className="mt-2 text-sm font-bold font-mono tabular-nums text-neutral-950 dark:text-white">
                  {formatHoursId(day.totalHours)} jam
                </p>
                <div className="mt-2 h-1.5 w-full bg-neutral-200/80 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#007AFF] dark:bg-sky-500 rounded-full transition-all duration-300"
                    style={{ width: `${barPct}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Unit Progress List */}
      <section
        aria-label="Aktivitas dan progres per unit kerja"
        className="bg-white dark:bg-[#11151E] border border-neutral-200/85 dark:border-slate-800 rounded-2xl shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-neutral-100 dark:border-slate-800/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
              Progres Unit Kerja
            </h2>
            <span className="font-mono tabular-nums text-xs font-semibold text-neutral-500 dark:text-slate-400">
              {visibleUnits.length}
            </span>
          </div>

          <div
            role="group"
            aria-label="Filter bagian pada progres unit"
            className="inline-flex items-center gap-1 p-1 bg-neutral-100 dark:bg-slate-900 rounded-xl self-start sm:self-auto"
          >
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'bagian-1', label: 'Bag. I' },
                { id: 'bagian-2', label: 'Bag. II' },
                { id: 'subbag-tu', label: 'Subbag TU' }
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedDivFilter(tab.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  selectedDivFilter === tab.id
                    ? 'bg-white dark:bg-slate-800 text-neutral-950 dark:text-white shadow-xs'
                    : 'text-neutral-600 dark:text-slate-400 hover:text-neutral-950 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-neutral-100 dark:divide-slate-800/80">
          {visibleUnits.map((unit) => {
            const division = getDivisionById(unit.divisionId);
            const divStyle = DIVISION_ICON_STYLE[unit.divisionId];
            const DivIcon = divStyle.icon;
            const pct = Math.min(100, Math.round((unit.totalHours / maxTeamHours) * 100));

            return (
              <button
                key={unit.teamId}
                type="button"
                onClick={() => onFilterByTeam(unit.divisionId, unit.teamId)}
                className="w-full px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left hover:bg-neutral-50/70 dark:hover:bg-slate-800/30 transition-colors focus-visible:outline-2 focus-visible:outline-[#007AFF]"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span
                    className={`w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 ${divStyle.bg}`}
                  >
                    <DivIcon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-neutral-950 dark:text-white truncate">
                      {unit.teamName}
                    </p>
                    <p className="text-xs text-neutral-500 dark:text-slate-400 mt-0.5 truncate">
                      {division.shortName} · {unit.logsCount} log · {unit.approvedCount} disetujui
                    </p>
                  </div>
                </div>

                <div className="sm:w-44 shrink-0 space-y-1.5">
                  <div className="h-1.5 w-full bg-neutral-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#007AFF] dark:bg-sky-500 rounded-full transition-all duration-300"
                      style={{ width: `${unit.totalHours > 0 ? Math.max(pct, 6) : 0}%` }}
                    />
                  </div>
                  <p className="text-[11px] font-mono tabular-nums text-neutral-500 dark:text-slate-400 sm:text-right">
                    {formatHoursId(unit.totalHours)} jam · {unit.totalOutputVolume} output
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
