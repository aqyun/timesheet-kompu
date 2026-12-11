import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CalendarDays,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ChevronsDownUp,
  ChevronsUpDown,
  ExternalLink,
  Eye,
  Paperclip,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Send,
  Trash2,
  Undo2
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
  canRevokeApproval,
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
import type { LogHistoryEvent } from '../utils/historyLogic';
import { AttachmentGallery } from './Attachments';
import { Select } from './Select';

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
  loadActivity: (logId: string) => Promise<LogHistoryEvent[]>;
}

const DATE_SCOPES: { id: LogFilters['dateScope']; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'today', label: 'Hari Ini' },
  { id: 'week', label: '7 Hari' },
  { id: 'month', label: 'Bulan Ini' }
];

const QUICK_DIVISION_TABS: { id: DivisionId | 'all'; label: string }[] = [
  { id: 'all', label: 'Seluruh Biro' },
  { id: 'bagian-1', label: 'Bagian PPP' },
  { id: 'bagian-2', label: 'Bagian PDHM' },
  { id: 'subbag-tu', label: 'Subbagian TU' }
];

const STATUS_PILL: Record<LogStatus, { pill: string; dot: string }> = {
  draf: {
    pill: 'bg-neutral-100 text-neutral-600 ring-neutral-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700',
    dot: 'bg-neutral-400'
  },
  diajukan: {
    pill: 'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30',
    dot: 'bg-amber-500'
  },
  disetujui: {
    pill: 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30',
    dot: 'bg-emerald-500'
  },
  revisi: {
    pill: 'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/30',
    dot: 'bg-rose-500'
  }
};

const STATUS_ACCENT: Record<LogStatus, string> = {
  draf: 'before:bg-neutral-300 dark:before:bg-slate-600',
  diajukan: 'before:bg-amber-400',
  disetujui: 'before:bg-emerald-500',
  revisi: 'before:bg-rose-500'
};

function StatusPill({ status }: { status: LogStatus }) {
  const meta = STATUS_META[status];
  const style = STATUS_PILL[status];
  return (
    <span
      title={meta.description}
      className={`self-start shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ring-1 ring-inset whitespace-nowrap ${style.pill}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
      {meta.label}
    </span>
  );
}

const AVATAR_TINTS = [
  'bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-200',
  'bg-cyan-100 text-cyan-700 dark:bg-cyan-500/20 dark:text-cyan-200',
  'bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-200',
  'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200',
  'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-200'
];

function EmployeeAvatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' }) {
  const cleanName = name.split(',')[0].trim();
  const initials = cleanName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');
  const tint = AVATAR_TINTS[[...cleanName].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % AVATAR_TINTS.length];
  return (
    <span
      aria-hidden="true"
      className={`${size === 'sm' ? 'w-6 h-6 text-[10px]' : 'w-8 h-8 text-[11px]'} shrink-0 rounded-full grid place-items-center font-bold ${tint}`}
    >
      {initials}
    </span>
  );
}

const MONTH_SHORT_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function DateBadge({ dateIso, isToday }: { dateIso: string; isToday: boolean }) {
  const [, month, day] = dateIso.split('-').map(Number);
  return (
    <span
      aria-hidden="true"
      className={`w-12 h-12 shrink-0 rounded-xl flex flex-col items-center justify-center leading-none ${
        isToday
          ? 'bg-brand-gradient text-white shadow-[0_8px_18px_-10px_rgba(79,70,229,0.8)]'
          : 'bg-neutral-100 text-neutral-800 dark:bg-slate-800 dark:text-slate-100'
      }`}
    >
      <span className="text-lg font-bold tabular-nums">{day}</span>
      <span className={`text-[10px] font-semibold uppercase mt-0.5 ${isToday ? 'text-white/80' : 'text-neutral-500 dark:text-slate-400'}`}>
        {MONTH_SHORT_ID[(month ?? 1) - 1]}
      </span>
    </span>
  );
}

interface LogActionsProps {
  log: TimeLogEntry;
  activeActor: ActiveActor;
  isCloudMode: boolean;
  isConfirmingDelete: boolean;
  onAskDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
  onInspectLog: (log: TimeLogEntry) => void;
  onEditLog: (log: TimeLogEntry) => void;
  onUpdateStatus: (log: TimeLogEntry, nextStatus: LogStatus) => void;
}

const ICON_BTN =
  'p-1.5 rounded-lg text-neutral-500 dark:text-slate-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-slate-800 transition-colors';

function LogActions({
  log,
  activeActor,
  isCloudMode,
  isConfirmingDelete,
  onAskDelete,
  onCancelDelete,
  onConfirmDelete,
  onInspectLog,
  onEditLog,
  onUpdateStatus
}: LogActionsProps) {
  const allowedToAcc = canApproveLog(activeActor, log, isCloudMode);
  const allowedToEdit = canEditLog(activeActor, log, isCloudMode);
  const allowedToDelete = canDeleteLog(activeActor, log, isCloudMode);
  const allowedToRevoke = canRevokeApproval(activeActor, log, isCloudMode);
  const ownerCanSubmit =
    isLogOwner(activeActor, log, isCloudMode) && (log.status === 'draf' || log.status === 'revisi');

  if (isConfirmingDelete) {
    return (
      <div className="inline-flex items-center gap-1.5">
        <span className="text-[11px] text-neutral-500 dark:text-slate-400 mr-0.5">Hapus log ini?</span>
        <button
          type="button"
          onClick={onConfirmDelete}
          aria-label={`Konfirmasi hapus log ${log.outputTitle}`}
          className="px-2.5 py-1 text-[11px] font-semibold text-white bg-red-600 rounded-full hover:bg-red-700 transition-colors"
        >
          Hapus
        </button>
        <button
          type="button"
          onClick={onCancelDelete}
          aria-label="Batalkan penghapusan"
          className="px-2.5 py-1 text-[11px] font-semibold text-neutral-600 dark:text-slate-300 bg-neutral-100 dark:bg-slate-800 rounded-full hover:bg-neutral-200 dark:hover:bg-slate-700 transition-colors"
        >
          Batal
        </button>
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-1">
      {allowedToRevoke && (
        <button
          type="button"
          onClick={() => onUpdateStatus(log, 'diajukan')}
          title="Batalkan persetujuan (ACC) log ini"
          aria-label={`Batal setuju log ${log.outputTitle}`}
          className="px-2.5 py-1 text-[11px] font-semibold text-orange-700 dark:text-orange-200 bg-orange-50 dark:bg-orange-500/15 border border-orange-200 dark:border-orange-500/40 rounded-full hover:bg-orange-100 dark:hover:bg-orange-500/25 transition-colors inline-flex items-center gap-1"
        >
          <Undo2 className="w-3 h-3" />
          <span>Batal Setuju</span>
        </button>
      )}
      {allowedToAcc && log.status !== 'revisi' && (
        <button
          type="button"
          onClick={() => onUpdateStatus(log, 'revisi')}
          title="Minta intervensi"
          aria-label={`Minta intervensi log ${log.outputTitle}`}
          className="px-2.5 py-1 text-[11px] font-semibold text-rose-700 dark:text-rose-200 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/40 rounded-full hover:bg-rose-100 dark:hover:bg-rose-500/25 transition-colors"
        >
          Intervensi
        </button>
      )}
      {allowedToAcc && log.status !== 'disetujui' && (
        <button
          type="button"
          onClick={() => onUpdateStatus(log, 'disetujui')}
          title="Setuju (ACC) log ini"
          aria-label={`Setujui log ${log.outputTitle}`}
          className="px-3 py-1 text-[11px] font-semibold text-white bg-brand-gradient hover:brightness-110 rounded-full transition inline-flex items-center gap-1"
        >
          <CheckCircle2 className="w-3 h-3" />
          <span>Setuju</span>
        </button>
      )}
      {ownerCanSubmit && (
        <button
          type="button"
          onClick={() => onUpdateStatus(log, 'diajukan')}
          title="Ajukan verifikasi"
          aria-label={`Ajukan log ${log.outputTitle}`}
          className="px-2.5 py-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/40 rounded-full hover:bg-amber-100 dark:hover:bg-amber-500/25 transition-colors inline-flex items-center gap-1"
        >
          <Send className="w-3 h-3" />
          <span>Ajukan</span>
        </button>
      )}
      {(allowedToRevoke ||
        (allowedToAcc && log.status !== 'revisi') ||
        (allowedToAcc && log.status !== 'disetujui') ||
        ownerCanSubmit) && (
        <span className="w-px h-4 bg-neutral-200 dark:bg-slate-700 mx-0.5" aria-hidden="true" />
      )}
      <button
        type="button"
        onClick={() => onInspectLog(log)}
        title="Lihat rincian log"
        aria-label={`Lihat rincian log ${log.outputTitle}`}
        className={ICON_BTN}
      >
        <Eye className="w-4 h-4" />
      </button>
      {allowedToEdit && (
        <button
          type="button"
          onClick={() => onEditLog(log)}
          title="Ubah log"
          aria-label={`Ubah log ${log.outputTitle}`}
          className={ICON_BTN}
        >
          <Pencil className="w-4 h-4" />
        </button>
      )}
      {allowedToDelete && (
        <button
          type="button"
          onClick={onAskDelete}
          title="Hapus log"
          aria-label={`Hapus log ${log.outputTitle}`}
          className={`${ICON_BTN} hover:!text-red-600 hover:!bg-red-50 dark:hover:!bg-red-950/50`}
        >
          <Trash2 className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Progress stepper: Dibuat → Diajukan → (Intervensi) → Disetujui       */
/* ------------------------------------------------------------------ */

type StepState = 'done' | 'current' | 'warning' | 'pending';

interface ProgressStep {
  key: string;
  label: string;
  state: StepState;
  time?: string;
  actor?: string;
  note?: string;
}

function formatStepTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
}

function buildProgressSteps(log: TimeLogEntry, events: LogHistoryEvent[] | null): ProgressStep[] {
  const ev = events ?? [];
  const first = (actions: string[]) => ev.find((e) => actions.includes(e.action));
  const last = (actions: string[]) => [...ev].reverse().find((e) => actions.includes(e.action));
  const shortName = (name?: string) => name?.split(',')[0];

  const created = first(['dibuat']);
  const submitted = first(['diajukan']);
  const intervention = last(['revisi']);
  const followUp = intervention
    ? ev.find((e) => e.action === 'direvisi' && e.timestampIso >= intervention.timestampIso)
    : undefined;
  const approved = last(['disetujui']);
  const isSubmitted = log.status !== 'draf';

  const steps: ProgressStep[] = [
    {
      key: 'dibuat',
      label: 'Log dibuat',
      state: 'done',
      time: created && formatStepTime(created.timestampIso),
      actor: shortName(created?.actorName)
    },
    {
      key: 'diajukan',
      label: isSubmitted ? 'Diajukan' : 'Belum diajukan',
      state: isSubmitted ? 'done' : 'current',
      time: submitted && formatStepTime(submitted.timestampIso),
      actor: shortName(submitted?.actorName)
    }
  ];

  if (log.status === 'revisi' || intervention) {
    const open = log.status === 'revisi';
    steps.push({
      key: 'intervensi',
      label: open ? 'Perlu intervensi' : 'Intervensi ditindaklanjuti',
      state: open ? 'warning' : 'done',
      time: open
        ? intervention && formatStepTime(intervention.timestampIso)
        : followUp && formatStepTime(followUp.timestampIso),
      actor: shortName(open ? intervention?.actorName : followUp?.actorName),
      note: open ? intervention?.note : undefined
    });
  }

  steps.push({
    key: 'disetujui',
    label: log.status === 'disetujui' ? 'Disetujui' : 'Menunggu persetujuan',
    state: log.status === 'disetujui' ? 'done' : log.status === 'diajukan' ? 'current' : 'pending',
    time: approved && log.status === 'disetujui' ? formatStepTime(approved.timestampIso) : undefined,
    actor: log.status === 'disetujui' ? shortName(approved?.actorName) : undefined
  });

  return steps;
}

const STEP_DOT: Record<StepState, string> = {
  done: 'bg-emerald-500 text-white',
  current: 'bg-white dark:bg-night-900 text-brand-600 dark:text-brand-300 ring-2 ring-brand-500',
  warning: 'bg-rose-500 text-white',
  pending: 'bg-white dark:bg-night-900 text-brand-300 dark:text-brand-400/70 ring-1 ring-brand-200 dark:ring-brand-500/30'
};

const STEP_LABEL: Record<StepState, string> = {
  done: 'text-neutral-900 dark:text-white',
  current: 'text-brand-700 dark:text-brand-200',
  warning: 'text-rose-700 dark:text-rose-300',
  pending: 'text-neutral-400 dark:text-slate-500'
};

function LogProgress({ log, events }: { log: TimeLogEntry; events: LogHistoryEvent[] | null }) {
  const steps = buildProgressSteps(log, events);
  const doneCount = steps.filter((st) => st.state === 'done').length;
  const percent = Math.round((doneCount / steps.length) * 100);

  return (
    <div className="rounded-xl border border-brand-100 dark:border-brand-500/20 bg-brand-50/50 dark:bg-brand-500/[0.06] px-3.5 py-3">
      <div className="flex items-center justify-between gap-3 mb-3">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-400 dark:text-slate-500">
          Progres verifikasi
        </p>
        <span className="font-mono tabular-nums text-[11px] font-semibold text-neutral-600 dark:text-slate-300">
          {doneCount}/{steps.length} tahap · {percent}%
        </span>
      </div>

      <ol className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-0">
        {steps.map((step, i) => {
          const isLast = i === steps.length - 1;
          const nextDone = !isLast && steps[i + 1].state !== 'pending';
          return (
            <li
              key={step.key}
              className="relative flex items-start gap-2.5 sm:flex-col sm:items-center sm:text-center sm:flex-1 min-w-0"
            >
              {!isLast && (
                <span
                  aria-hidden="true"
                  className={`absolute left-[11px] top-6 -bottom-3 w-0.5 sm:left-[calc(50%+18px)] sm:right-[calc(-50%+18px)] sm:top-[11px] sm:bottom-auto sm:w-auto sm:h-0.5 rounded-full ${
                    step.state === 'done' && nextDone
                      ? 'bg-emerald-400'
                      : step.state === 'done'
                        ? 'bg-gradient-to-b sm:bg-gradient-to-r from-emerald-400 to-brand-100 dark:to-brand-500/20'
                        : 'bg-brand-100 dark:bg-brand-500/20'
                  }`}
                />
              )}
              <span
                className={`relative z-10 shrink-0 w-6 h-6 rounded-full grid place-items-center text-[11px] font-bold ${STEP_DOT[step.state]}`}
              >
                {step.state === 'done' ? (
                  <Check className="w-3.5 h-3.5" strokeWidth={3} />
                ) : step.state === 'warning' ? (
                  <AlertTriangle className="w-3 h-3" />
                ) : step.state === 'current' ? (
                  <span className="w-2 h-2 rounded-full bg-brand-500 animate-pulse" />
                ) : (
                  i + 1
                )}
              </span>
              <div className="pt-0.5 sm:pt-0 sm:mt-1.5 sm:px-2 min-w-0 max-w-full">
                <p className={`text-[12px] font-semibold leading-tight ${STEP_LABEL[step.state]}`}>{step.label}</p>
                {step.time && (
                  <p className="mt-0.5 font-mono tabular-nums text-[10.5px] text-neutral-500 dark:text-slate-400 leading-snug">
                    {step.time}
                  </p>
                )}
                {step.actor && (
                  <p className="text-[10.5px] text-neutral-500 dark:text-slate-400 leading-snug sm:truncate" title={step.actor}>
                    {step.actor}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function DetailHeading({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-400 dark:text-slate-500 mb-1.5">
      {children}
    </p>
  );
}

function LogExpandedDetail({
  log,
  teamName,
  divisionName,
  loadActivity,
  actions
}: {
  log: TimeLogEntry;
  teamName: string;
  divisionName: string;
  loadActivity: (logId: string) => Promise<LogHistoryEvent[]>;
  actions?: React.ReactNode;
}) {
  const [events, setEvents] = useState<LogHistoryEvent[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadActivity(log.id)
      .then((list) => !cancelled && setEvents(list))
      .catch(() => !cancelled && setEvents([]));
    return () => {
      cancelled = true;
    };
  }, [log.id, log.updatedAtIso, loadActivity]);

  const attachments = log.attachments ?? [];
  const intervention = events ? [...events].reverse().find((e) => e.action === 'revisi') : undefined;
  const interventionOpen = log.status === 'revisi';
  const showIntervention = interventionOpen || Boolean(intervention);

  const facts = [
    { label: 'Pegawai', value: log.employeeName, sub: log.employeeNip ? `NIP ${log.employeeNip}` : '' },
    { label: 'Tim', value: teamName, sub: divisionName },
    { label: 'Durasi', value: `${formatHoursId(log.durationHours)} jam`, sub: `${log.startTime}–${log.endTime}` },
    {
      label: 'Output',
      value: `${log.outputQuantity.toLocaleString('id-ID')} ${log.outputUnit}`,
      sub: log.outputCategory
    }
  ];

  return (
    <div className="mx-3 sm:ml-4 mb-3 space-y-3">
      <LogProgress log={log} events={events} />

      <div className="grid grid-cols-1 md:grid-cols-[15rem_minmax(0,1fr)] gap-3 md:gap-4">
        {/* Left: key facts */}
        <dl className="grid grid-cols-2 md:grid-cols-1 gap-px rounded-xl overflow-hidden border border-brand-100 dark:border-brand-500/20 bg-brand-100 dark:bg-brand-500/20 self-start">
          {facts.map((item) => (
            <div key={item.label} className="bg-white dark:bg-night-900 px-3 py-2 min-w-0">
              <dt className="text-[10.5px] font-semibold uppercase tracking-wide text-brand-500 dark:text-brand-300">
                {item.label}
              </dt>
              <dd className="text-[13px] font-semibold text-neutral-900 dark:text-white leading-snug break-words">
                {item.value}
              </dd>
              {item.sub && (
                <dd className="text-[11px] text-neutral-500 dark:text-slate-400 font-mono tabular-nums break-all">
                  {item.sub}
                </dd>
              )}
            </div>
          ))}
        </dl>

        {/* Right: details */}
        <div className="min-w-0 space-y-3.5">
          <section>
            <DetailHeading>Uraian kegiatan</DetailHeading>
            <p className="text-sm text-neutral-700 dark:text-slate-300 leading-relaxed">{log.activityDescription}</p>
          </section>

          {log.notes && (
            <section>
              <DetailHeading>Catatan</DetailHeading>
              <p className="text-xs text-neutral-600 dark:text-slate-400 leading-relaxed pl-3 border-l-2 border-neutral-200 dark:border-slate-700">
                {log.notes}
              </p>
            </section>
          )}

          <section>
            <DetailHeading>Bukti dukung</DetailHeading>
            {attachments.length === 0 && !log.evidenceUrl ? (
              <p className="text-xs text-neutral-400 dark:text-slate-500 italic">Belum ada bukti dukung.</p>
            ) : (
              <div className="space-y-2">
                {attachments.length > 0 && (
                  <div className="max-w-md">
                    <AttachmentGallery attachments={attachments} />
                  </div>
                )}
                {log.evidenceUrl && (
                  <a
                    href={log.evidenceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold text-brand-700 dark:text-brand-200 bg-brand-50 dark:bg-brand-500/15 hover:bg-brand-100 dark:hover:bg-brand-500/25 transition-colors max-w-full"
                  >
                    <ExternalLink className="w-3 h-3 shrink-0" />
                    <span className="truncate">Tautan bukti dukung</span>
                  </a>
                )}
              </div>
            )}
          </section>

          {showIntervention && (
            <section
              className={`rounded-xl border px-3 py-2.5 ${
                interventionOpen
                  ? 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30'
                  : 'bg-emerald-50/50 dark:bg-emerald-500/[0.06] border-emerald-200 dark:border-emerald-500/25'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <p
                  className={`inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide ${
                    interventionOpen ? 'text-rose-700 dark:text-rose-300' : 'text-neutral-500 dark:text-slate-400'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Intervensi
                </p>
                <span
                  className={`text-[10.5px] font-semibold px-1.5 py-0.5 rounded-md ${
                    interventionOpen
                      ? 'bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-200'
                      : 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {interventionOpen ? 'Belum ditindaklanjuti' : 'Sudah ditindaklanjuti'}
                </span>
              </div>
              <p
                className={`text-[13px] leading-relaxed ${
                  interventionOpen ? 'text-rose-800 dark:text-rose-100' : 'text-neutral-700 dark:text-slate-300'
                }`}
              >
                {intervention?.note || 'Tidak ada catatan intervensi.'}
              </p>
              {intervention && (
                <p className="mt-1 text-[10.5px] text-neutral-500 dark:text-slate-400">
                  {intervention.actorName?.split(',')[0]} · {formatStepTime(intervention.timestampIso)}
                </p>
              )}
            </section>
          )}
        </div>
      </div>

      {actions && (
        <div className="flex justify-end pt-2.5 border-t border-dashed border-neutral-200 dark:border-slate-800">
          {actions}
        </div>
      )}
    </div>
  );
}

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
  onOpenNewLog,
  loadActivity
}: LogsTableViewProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [collapsedDates, setCollapsedDates] = useState<Record<string, boolean>>({});
  const [expandedLogs, setExpandedLogs] = useState<Record<string, boolean>>({});

  const toggleLog = (logId: string) =>
    setExpandedLogs((prev) => ({ ...prev, [logId]: !prev[logId] }));
  const setGroupExpanded = (groupLogs: TimeLogEntry[], expanded: boolean) =>
    setExpandedLogs((prev) => {
      const next = { ...prev };
      for (const l of groupLogs) next[l.id] = expanded;
      return next;
    });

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
          <p className="text-sm text-neutral-500 dark:text-slate-400 mt-1">
            Menampilkan {logs.length} dari {totalUnfilteredCount} entri log harian.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {[
              { label: 'tanggal', value: dateGroups.length.toLocaleString('id-ID') },
              { label: 'jam kerja', value: formatHoursId(totalFilteredHours) },
              { label: 'output', value: totalFilteredOutput.toLocaleString('id-ID') }
            ].map((chip) => (
              <span
                key={chip.label}
                className="inline-flex items-baseline gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-night-900 border border-neutral-200/85 dark:border-slate-800 text-xs text-neutral-500 dark:text-slate-400"
              >
                <span className="font-mono tabular-nums text-sm font-bold text-neutral-950 dark:text-white">
                  {chip.value}
                </span>
                {chip.label}
              </span>
            ))}
          </div>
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
        </div>
      </div>

      {/* Unified Filter Command Surface */}
      <div className="bg-white dark:bg-night-900 border border-neutral-200/85 dark:border-slate-800 rounded-2xl p-4 space-y-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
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
                    ? 'bg-brand-gradient text-white'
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
              className="w-full pl-9 pr-3 py-2 text-sm bg-neutral-50/70 dark:bg-slate-900 border border-neutral-200 dark:border-slate-700 rounded-xl text-neutral-900 dark:text-slate-100 placeholder:text-neutral-400 dark:placeholder:text-slate-500 focus:outline-none focus:bg-white dark:focus:bg-slate-950 focus:border-brand-500 transition-colors"
            />
          </div>

          <div className="md:col-span-4">
            <label htmlFor="filter-team" className="sr-only">
              Filter Tim Kerja
            </label>
            <Select
              id="filter-team"
              value={filters.teamId}
              onChange={(e) =>
                onChangeFilters({
                  ...filters,
                  teamId: e.target.value as TeamId | 'all'
                })
              }
              className="w-full px-3 py-2 text-sm bg-neutral-50/70 dark:bg-slate-900 border border-neutral-200 dark:border-slate-700 rounded-xl text-neutral-800 dark:text-slate-200 focus:outline-none focus:border-brand-500"
            >
              <option value="all">Semua Tim Kerja</option>
              {availableTeams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="filter-status" className="sr-only">
              Filter Status Verifikasi
            </label>
            <Select
              id="filter-status"
              value={filters.status}
              onChange={(e) =>
                onChangeFilters({
                  ...filters,
                  status: e.target.value as LogStatus | 'all'
                })
              }
              className="w-full px-3 py-2 text-sm bg-neutral-50/70 dark:bg-slate-900 border border-neutral-200 dark:border-slate-700 rounded-xl text-neutral-800 dark:text-slate-200 focus:outline-none focus:border-brand-500"
            >
              <option value="all">Semua Status</option>
              <option value="draf">Draf</option>
              <option value="diajukan">Diajukan</option>
              <option value="disetujui">Disetujui</option>
              <option value="revisi">Perlu Intervensi</option>
            </Select>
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
              className="inline-flex items-center gap-1.5 font-medium text-brand-600 dark:text-brand-300 hover:underline whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Filter</span>
            </button>
          </div>
        )}
      </div>

      {/* Date-Categorized Results */}
      {dateGroups.length === 0 ? (
        <div className="bg-white dark:bg-night-900 border border-neutral-200/85 dark:border-slate-800 rounded-2xl px-6 py-16 text-center space-y-3">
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
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-brand-gradient rounded-full hover:brightness-110 transition-colors whitespace-nowrap"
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
            const isToday = group.dateIso === todayIso;
            const statusCounts = (['disetujui', 'revisi', 'draf'] as LogStatus[])
              .map((status) => ({ status, count: group.logs.filter((l) => l.status === status).length }))
              .filter((entry) => entry.count > 0);
            const [weekday, ...restLabel] = group.dateLabel.split(', ');
            const allExpanded = group.logs.every((l) => expandedLogs[l.id]);

            return (
              <section
                key={group.dateIso}
                aria-label={`Log harian ${group.dateLabel}`}
                className="bg-white dark:bg-night-900 border border-neutral-200/85 dark:border-slate-800 rounded-2xl overflow-hidden"
              >
                {/* Date Group Header */}
                <div className="px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => toggleDateGroup(group.dateIso)}
                    aria-expanded={!isCollapsed}
                    className="flex items-center gap-3.5 text-left min-w-0 group"
                  >
                    <DateBadge dateIso={group.dateIso} isToday={isToday} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-[15px] font-bold text-neutral-950 dark:text-white group-hover:text-brand-600 dark:group-hover:text-brand-300 transition-colors">
                          {restLabel.length > 0 ? weekday : group.dateLabel}
                        </h2>
                        {group.relativeTag && (
                          <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold text-brand-700 dark:text-brand-200 bg-brand-50 dark:bg-brand-500/15">
                            {group.relativeTag}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-neutral-500 dark:text-slate-400 mt-0.5">
                        {restLabel.length > 0 ? `${restLabel.join(', ')} · ` : ''}
                        <span className="font-mono tabular-nums">
                          {group.logs.length} log · {formatHoursId(group.totalHours)} jam ·{' '}
                          {group.totalOutputVolume.toLocaleString('id-ID')} output
                        </span>
                      </p>
                    </div>
                  </button>

                  <div className="flex flex-wrap items-center gap-2 md:justify-end shrink-0">
                    {statusCounts.map(({ status, count }) => (
                      <span
                        key={status}
                        title={STATUS_META[status].label}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold ring-1 ring-inset ${STATUS_PILL[status].pill}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${STATUS_PILL[status].dot}`} aria-hidden="true" />
                        {count} {STATUS_META[status].label.toLowerCase()}
                      </span>
                    ))}
                    {!isCollapsed && (
                      <button
                        type="button"
                        onClick={() => setGroupExpanded(group.logs, !allExpanded)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-neutral-600 dark:text-slate-300 bg-neutral-100 dark:bg-slate-800 hover:bg-neutral-200 dark:hover:bg-slate-700 rounded-full transition-colors whitespace-nowrap"
                      >
                        {allExpanded ? (
                          <ChevronsDownUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronsUpDown className="w-3.5 h-3.5" />
                        )}
                        <span>{allExpanded ? 'Persingkat semua' : 'Perluas semua'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenNewLog(group.dateIso)}
                      aria-label={`Catat log pada ${group.dateLabel}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-brand-700 dark:text-brand-200 bg-brand-50 dark:bg-brand-500/15 hover:bg-brand-100 dark:hover:bg-brand-500/25 rounded-full transition-colors whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Catat</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleDateGroup(group.dateIso)}
                      aria-label={isCollapsed ? `Buka daftar log ${group.dateLabel}` : `Tutup daftar log ${group.dateLabel}`}
                      className="p-1.5 text-neutral-400 hover:text-neutral-800 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                    >
                      {isCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Date Group Body */}
                {!isCollapsed && (
                  <ul
                    className={`border-t border-neutral-200/80 dark:border-slate-800 bg-white dark:bg-night-900 ${
                      'p-2.5 space-y-1.5'
                    }`}
                  >
                    {group.logs.map((log) => {
                      const division = getDivisionById(log.divisionId);
                      const team = getTeamById(log.teamId);
                      const actions = (
                        <LogActions
                          log={log}
                          activeActor={activeActor}
                          isCloudMode={isCloudMode}
                          isConfirmingDelete={confirmDeleteId === log.id}
                          onAskDelete={() => setConfirmDeleteId(log.id)}
                          onCancelDelete={() => setConfirmDeleteId(null)}
                          onConfirmDelete={() => {
                            onDeleteLog(log);
                            setConfirmDeleteId(null);
                          }}
                          onInspectLog={onInspectLog}
                          onEditLog={onEditLog}
                          onUpdateStatus={onUpdateStatus}
                        />
                      );

                      const isExpanded = Boolean(expandedLogs[log.id]);
                      const attachmentCount = log.attachments?.length ?? 0;
                      const showStatusPill = log.status !== 'diajukan';
                      const rowToggleProps = {
                        onClick: () => toggleLog(log.id),
                        className: 'cursor-pointer select-none'
                      };
                      const stop = (e: React.SyntheticEvent) => e.stopPropagation();

                      return (
                        <li
                          key={log.id}
                          className={`relative overflow-hidden bg-white dark:bg-night-900 border rounded-xl transition-colors before:absolute before:left-0 before:inset-y-0 before:w-1 ${STATUS_ACCENT[log.status]} ${
                            isExpanded
                              ? 'border-brand-300 dark:border-brand-500/50 shadow-[0_8px_24px_-16px_rgba(79,70,229,0.45)]'
                              : 'border-neutral-200 dark:border-slate-800 hover:border-brand-300 dark:hover:border-brand-500/50'
                          }`}
                        >
                          {/* Summary row — phone */}
                          <div {...rowToggleProps} className={`sm:hidden pl-3.5 pr-2 py-2.5 space-y-1.5 ${rowToggleProps.className}`}>
                            <div className="flex items-start gap-1.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  stop(e);
                                  toggleLog(log.id);
                                }}
                                aria-expanded={isExpanded}
                                aria-controls={`log-extra-${log.id}`}
                                aria-label={isExpanded ? `Persingkat ${log.outputTitle}` : `Lihat detail ${log.outputTitle}`}
                                className="p-0.5 mt-0.5 rounded-md text-neutral-400"
                              >
                                <ChevronRight
                                  className={`w-4 h-4 transition-transform duration-200 ${isExpanded ? 'rotate-90 text-brand-600' : ''}`}
                                />
                              </button>
                              <p className="flex-1 min-w-0 text-[13px] font-semibold leading-snug text-neutral-950 dark:text-white line-clamp-2">
                                {log.outputTitle}
                              </p>
                              {!isExpanded && (
                                <div className="shrink-0 -mt-0.5" onClick={stop}>
                                  {actions}
                                </div>
                              )}
                            </div>
                            <div className="pl-6 flex items-center gap-2 min-w-0">
                              <span className="font-mono tabular-nums text-[11px] font-semibold text-neutral-600 dark:text-slate-300 shrink-0">
                                {log.startTime}–{log.endTime}
                              </span>
                              <span className="text-neutral-300 dark:text-slate-600" aria-hidden="true">·</span>
                              <span className="flex-1 min-w-0 text-[11.5px] text-neutral-600 dark:text-slate-300 truncate">
                                {log.employeeName.split(',')[0]}
                              </span>
                              {attachmentCount > 0 && (
                                <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-brand-600 dark:text-brand-300">
                                  <Paperclip className="w-3 h-3" />
                                  {attachmentCount}
                                </span>
                              )}
                              {showStatusPill && <StatusPill status={log.status} />}
                            </div>
                          </div>

                          {/* Summary row — tablet & desktop */}
                          <div {...rowToggleProps} className={`hidden pl-4 pr-2.5 py-2 sm:flex items-center gap-x-3 ${rowToggleProps.className}`}>
                            <button
                              type="button"
                              onClick={(e) => {
                                stop(e);
                                toggleLog(log.id);
                              }}
                              aria-expanded={isExpanded}
                              aria-controls={`log-extra-${log.id}`}
                              aria-label={isExpanded ? `Persingkat ${log.outputTitle}` : `Lihat detail ${log.outputTitle}`}
                              className="p-1 -ml-1 rounded-md text-neutral-400 hover:text-brand-600 dark:hover:text-brand-300 hover:bg-brand-50 dark:hover:bg-brand-500/15 transition-colors"
                            >
                              <ChevronRight
                                className={`w-4 h-4 transition-transform duration-200 ${isExpanded ? 'rotate-90 text-brand-600 dark:text-brand-300' : ''}`}
                              />
                            </button>

                            <span className="font-mono tabular-nums text-xs font-semibold text-neutral-700 dark:text-slate-300 w-[5.75rem] shrink-0">
                              {log.startTime}–{log.endTime}
                            </span>

                            <div className="flex items-center gap-2 w-40 lg:w-48 shrink-0 min-w-0">
                              <EmployeeAvatar name={log.employeeName} size="sm" />
                              <span className="text-xs font-medium text-neutral-700 dark:text-slate-300 truncate" title={log.employeeName}>
                                {log.employeeName.split(',')[0]}
                              </span>
                            </div>

                            <p
                              className={`flex-1 min-w-0 text-[13px] font-semibold truncate transition-colors ${
                                isExpanded ? 'text-brand-700 dark:text-brand-200' : 'text-neutral-950 dark:text-white'
                              }`}
                              title={log.outputTitle}
                            >
                              {log.outputTitle}
                            </p>

                            {attachmentCount > 0 && (
                              <span
                                title={`${attachmentCount} lampiran`}
                                className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-brand-600 dark:text-brand-300 shrink-0"
                              >
                                <Paperclip className="w-3 h-3" />
                                {attachmentCount}
                              </span>
                            )}
                            {showStatusPill && <StatusPill status={log.status} />}

                            {!isExpanded && (
                              <div className="shrink-0" onClick={stop}>
                                {actions}
                              </div>
                            )}
                          </div>

                          {/* Expanded details */}
                          <AnimatePresence initial={false}>
                            {isExpanded && (
                              <motion.div
                                id={`log-extra-${log.id}`}
                                key="extra"
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                                className="overflow-hidden"
                              >
                                <LogExpandedDetail
                                  log={log}
                                  teamName={team.shortName}
                                  divisionName={division.shortName}
                                  loadActivity={loadActivity}
                                  actions={actions}
                                />
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
