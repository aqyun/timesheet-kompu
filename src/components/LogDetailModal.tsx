import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Pencil,
  RotateCcw,
  ShieldCheck,
  X,
  Undo2
} from 'lucide-react';
import {
  LogStatus,
  STATUS_META,
  getDivisionById,
  getTeamById
} from '../data/organization';
import {
  TimeLogEntry,
  formatDateLongId,
  formatHoursId
} from '../utils/timesheetLogic';
import {
  HISTORY_ACTION_META,
  LogHistoryEvent,
  formatTimestampTimeId
} from '../utils/historyLogic';
import { AttachmentGallery } from './Attachments';
import { getRoleLabel } from '../utils/rbacLogic';

const DOT_CLASS: Record<LogHistoryEvent['action'], string> = {
  dibuat: 'bg-neutral-400 dark:bg-slate-500',
  diajukan: 'bg-amber-500',
  diubah: 'bg-sky-500',
  revisi: 'bg-red-500',
  direvisi: 'bg-violet-500',
  disetujui: 'bg-emerald-500',
  dibatalkan: 'bg-orange-500',
  dihapus: 'bg-neutral-400'
};

const PENDING_STEP: Partial<Record<LogStatus, string>> = {
  draf: 'Menunggu diajukan oleh pegawai',
  diajukan: 'Menunggu ACC pimpinan unit',
  revisi: 'Menunggu tindak lanjut intervensi oleh pegawai'
};

function formatActivityDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

interface LogDetailModalProps {
  log: TimeLogEntry | null;
  canApprove: boolean;
  canRevoke: boolean;
  canEdit: boolean;
  onClose: () => void;
  onEdit: (log: TimeLogEntry) => void;
  onUpdateStatus: (log: TimeLogEntry, nextStatus: LogStatus) => void;
  loadActivity: (logId: string) => Promise<LogHistoryEvent[]>;
}

export function LogDetailModal({
  log,
  canApprove,
  canRevoke,
  canEdit,
  onClose,
  onEdit,
  onUpdateStatus,
  loadActivity
}: LogDetailModalProps) {
  const [activity, setActivity] = useState<LogHistoryEvent[]>([]);
  const [activityState, setActivityState] = useState<'loading' | 'ready' | 'error'>('loading');

  const logId = log?.id;
  const logVersion = log?.updatedAtIso;
  useEffect(() => {
    if (!logId) return;
    let cancelled = false;
    setActivityState('loading');
    loadActivity(logId)
      .then((events) => {
        if (cancelled) return;
        setActivity(events);
        setActivityState('ready');
      })
      .catch(() => {
        if (!cancelled) setActivityState('error');
      });
    return () => {
      cancelled = true;
    };
  }, [logId, logVersion, loadActivity]);

  useEffect(() => {
    if (!log) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [log, onClose]);

  if (!log) return null;

  const division = getDivisionById(log.divisionId);
  const team = getTeamById(log.teamId);
  const statusMeta = STATUS_META[log.status];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="log-detail-title"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <motion.div
        initial={{ y: 16, scale: 0.98, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 bg-white dark:bg-night-900 border border-neutral-200 dark:border-slate-800 rounded-2xl overflow-hidden w-full max-w-2xl max-h-full flex flex-col shadow-2xl"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-neutral-200/80 dark:border-slate-800 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <p className="text-[11px] font-mono text-neutral-500 dark:text-slate-400">
              {formatDateLongId(log.workDate)}
            </p>
            <h2
              id="log-detail-title"
              className="mt-0.5 text-base font-bold text-neutral-950 dark:text-white leading-snug"
            >
              {log.outputTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup rincian log"
            className="p-2 text-neutral-500 dark:text-slate-400 hover:text-neutral-950 dark:hover:text-white rounded-lg hover:bg-neutral-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-5">
          {/* Status + Time strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-neutral-50/90 dark:bg-slate-900/70 border border-neutral-200/80 dark:border-slate-800 rounded-xl">
            <div className="inline-flex items-center gap-2 text-xs font-mono tabular-nums text-neutral-800 dark:text-slate-200">
              <Clock className="w-3.5 h-3.5 text-brand-600 dark:text-brand-300" />
              <span>
                {log.startTime}–{log.endTime} ({formatHoursId(log.durationHours)} jam)
              </span>
            </div>
            <span className={`text-xs font-semibold ${statusMeta.textClass}`}>
              {statusMeta.label}
            </span>
          </div>

          {/* Employee & Unit */}
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-[11px] font-medium text-neutral-500 dark:text-slate-400">
                Pegawai Pelaksana
              </dt>
              <dd className="mt-0.5 font-semibold text-neutral-950 dark:text-white">
                {log.employeeName}
              </dd>
              {log.employeeNip && (
                <dd className="text-[11px] font-mono tabular-nums text-neutral-500 dark:text-slate-400 mt-0.5">
                  NIP {log.employeeNip}
                </dd>
              )}
            </div>

            <div>
              <dt className="text-[11px] font-medium text-neutral-500 dark:text-slate-400">
                Unit &amp; Tim Kerja
              </dt>
              <dd className="mt-0.5 font-semibold text-neutral-950 dark:text-white">
                {team.name}
              </dd>
              <dd className="text-xs text-neutral-500 dark:text-slate-400 mt-0.5">
                {division.name}
              </dd>
            </div>
          </dl>

          {/* Activity Description */}
          <div className="pt-4 border-t border-neutral-100 dark:border-slate-800 space-y-1.5">
            <h3 className="text-xs font-semibold text-neutral-500 dark:text-slate-400">
              Uraian Kegiatan Harian
            </h3>
            <p className="text-sm text-neutral-800 dark:text-slate-200 leading-relaxed">
              {log.activityDescription}
            </p>
          </div>

          {/* Output Details */}
          <div className="pt-4 border-t border-neutral-100 dark:border-slate-800 grid grid-cols-2 gap-4">
            <div>
              <p className="text-[11px] font-medium text-neutral-500 dark:text-slate-400">
                Volume Output
              </p>
              <p className="mt-0.5 text-base font-bold font-mono tabular-nums text-brand-600 dark:text-brand-300">
                {log.outputQuantity.toLocaleString('id-ID')} {log.outputUnit}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-neutral-500 dark:text-slate-400">
                Kategori Output
              </p>
              <p className="mt-0.5 text-sm font-medium text-neutral-900 dark:text-slate-100">
                {log.outputCategory}
              </p>
            </div>
          </div>

          {(log.attachments?.length ?? 0) > 0 && (
            <div className="pt-4 border-t border-neutral-100 dark:border-slate-800 space-y-2">
              <p className="text-[11px] font-medium text-neutral-500 dark:text-slate-400">
                Lampiran Bukti Dukung ({log.attachments!.length}) · klik untuk pratinjau
              </p>
              <AttachmentGallery attachments={log.attachments!} />
            </div>
          )}

          {log.evidenceUrl && (
            <div className="pt-4 border-t border-neutral-100 dark:border-slate-800 space-y-1">
              <p className="text-[11px] font-medium text-neutral-500 dark:text-slate-400">
                Tautan Bukti Dukung
              </p>
              <a
                href={log.evidenceUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-600 dark:text-brand-300 hover:underline break-all"
              >
                <span>{log.evidenceUrl}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            </div>
          )}

          {log.notes && (
            <div className="pt-4 border-t border-neutral-100 dark:border-slate-800 space-y-1">
              <p className="text-[11px] font-medium text-neutral-500 dark:text-slate-400">
                Catatan
              </p>
              <p className="text-xs text-neutral-700 dark:text-slate-300 leading-relaxed">
                {log.notes}
              </p>
            </div>
          )}

          <div className="pt-4 border-t border-neutral-100 dark:border-slate-800">
            <p className="text-[11px] font-medium text-neutral-500 dark:text-slate-400 mb-3">
              Log Aktivitas
            </p>
            {activityState === 'loading' && (
              <p className="text-xs text-neutral-500 dark:text-slate-400">Memuat log aktivitas...</p>
            )}
            {activityState === 'error' && (
              <p className="text-xs text-red-600 dark:text-red-400">
                Log aktivitas gagal dimuat. Tutup lalu buka kembali rincian log.
              </p>
            )}
            {activityState === 'ready' && (
              <ol className="relative">
                {activity.map((ev, idx) => {
                  const meta = HISTORY_ACTION_META[ev.action];
                  const isLast = idx === activity.length - 1 && !PENDING_STEP[log.status];
                  return (
                    <li key={ev.id} className="relative pl-6 pb-4 last:pb-0">
                      {!isLast && (
                        <span
                          className="absolute left-[5px] top-3 bottom-0 w-px bg-neutral-200 dark:bg-slate-700"
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={`absolute left-0 top-1 w-[11px] h-[11px] rounded-full ring-2 ring-white dark:ring-night-900 ${DOT_CLASS[ev.action]}`}
                        aria-hidden="true"
                      />
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                        <span className={`text-xs font-semibold ${meta.textClass}`}>{meta.label}</span>
                        <span className="text-[11px] font-mono tabular-nums text-neutral-500 dark:text-slate-400">
                          {formatActivityDate(ev.timestampIso)} · {formatTimestampTimeId(ev.timestampIso)}
                        </span>
                      </div>
                      <p className="text-[11px] text-neutral-500 dark:text-slate-400">
                        oleh {ev.actorName} ({getRoleLabel(ev.actorRole)})
                      </p>
                      {ev.note && (
                        <p className="mt-1 text-xs text-neutral-700 dark:text-slate-300 leading-relaxed">
                          {ev.note}
                        </p>
                      )}
                    </li>
                  );
                })}
                {PENDING_STEP[log.status] && (
                  <li className="relative pl-6">
                    <span
                      className="absolute left-0 top-1 w-[11px] h-[11px] rounded-full border-2 border-dashed border-neutral-300 dark:border-slate-600 bg-white dark:bg-night-900"
                      aria-hidden="true"
                    />
                    <span className="text-xs italic text-neutral-500 dark:text-slate-400">
                      {PENDING_STEP[log.status]}
                    </span>
                  </li>
                )}
              </ol>
            )}
          </div>

          {!canApprove && !canRevoke && !canEdit && (
            <div className="p-3.5 bg-neutral-50 dark:bg-slate-900/70 border border-neutral-200/80 dark:border-slate-800 rounded-xl flex items-start gap-2.5 text-xs text-neutral-600 dark:text-slate-400">
              <ShieldCheck className="w-4 h-4 text-neutral-400 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                Mode lihat saja. Perubahan hanya dapat dilakukan oleh pemilik log. ACC verifikasi dilakukan secara berjenjang: Ketua Tim untuk anggota timnya, Kepala Bagian untuk Ketua Tim dan anggota bagiannya, serta Kepala Biro untuk seluruh unit.
              </p>
            </div>
          )}
        </div>

        {/* Footer: only when there is an action to take (close is the X in the header) */}
        {(canEdit || canRevoke || canApprove) && (
        <div className="px-6 py-4 border-t border-neutral-200/80 dark:border-slate-800 bg-white dark:bg-night-900 flex flex-wrap items-center justify-end gap-2.5 shrink-0">
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(log);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-neutral-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-neutral-300 dark:border-slate-700 rounded-full hover:bg-neutral-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Ubah Log</span>
            </button>
          )}

          {canApprove && log.status !== 'revisi' && (
            <button
              type="button"
              onClick={() => {
                onUpdateStatus(log, 'revisi');
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-rose-700 dark:text-rose-200 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/40 rounded-full hover:bg-rose-100 dark:hover:bg-rose-500/25 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Intervensi</span>
            </button>
          )}

          {canRevoke && (
            <button
              type="button"
              onClick={() => {
                onUpdateStatus(log, 'diajukan');
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-orange-700 dark:text-orange-200 bg-orange-50 dark:bg-orange-500/15 border border-orange-200 dark:border-orange-500/40 rounded-full hover:bg-orange-100 dark:hover:bg-orange-500/25 transition-colors whitespace-nowrap"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Batal Setuju</span>
            </button>
          )}

          {canApprove && log.status !== 'disetujui' && (
            <button
              type="button"
              onClick={() => {
                onUpdateStatus(log, 'disetujui');
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-brand-gradient hover:brightness-110 rounded-full transition-colors whitespace-nowrap"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Setuju</span>
            </button>
          )}
        </div>
        )}
      </motion.div>
    </div>
  );
}
