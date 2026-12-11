import React, { useEffect } from 'react';
import { motion } from 'motion/react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Pencil,
  RotateCcw,
  ShieldCheck,
  X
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

interface LogDetailModalProps {
  log: TimeLogEntry | null;
  canApprove: boolean;
  canEdit: boolean;
  onClose: () => void;
  onEdit: (log: TimeLogEntry) => void;
  onUpdateStatus: (log: TimeLogEntry, nextStatus: LogStatus) => void;
}

export function LogDetailModal({
  log,
  canApprove,
  canEdit,
  onClose,
  onEdit,
  onUpdateStatus
}: LogDetailModalProps) {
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
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="log-detail-title"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <motion.div
        initial={{ x: 28, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 bg-white dark:bg-[#0F172A] border-l border-neutral-200 dark:border-slate-800 w-full max-w-lg h-full flex flex-col shadow-2xl"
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
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Status + Time strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-neutral-50/90 dark:bg-slate-900/70 border border-neutral-200/80 dark:border-slate-800 rounded-xl">
            <div className="inline-flex items-center gap-2 text-xs font-mono tabular-nums text-neutral-800 dark:text-slate-200">
              <Clock className="w-3.5 h-3.5 text-[#007AFF] dark:text-sky-400" />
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
              <p className="mt-0.5 text-base font-bold font-mono tabular-nums text-[#007AFF] dark:text-sky-400">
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

          {log.evidenceUrl && (
            <div className="pt-4 border-t border-neutral-100 dark:border-slate-800 space-y-1">
              <p className="text-[11px] font-medium text-neutral-500 dark:text-slate-400">
                Tautan Bukti Dukung
              </p>
              <a
                href={log.evidenceUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#007AFF] dark:text-sky-400 hover:underline break-all"
              >
                <span>{log.evidenceUrl}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            </div>
          )}

          {log.notes && (
            <div className="pt-4 border-t border-neutral-100 dark:border-slate-800 space-y-1">
              <p className="text-[11px] font-medium text-neutral-500 dark:text-slate-400">
                Log Activity
              </p>
              <p className="text-xs text-neutral-700 dark:text-slate-300 leading-relaxed">
                {log.notes}
              </p>
            </div>
          )}

          {!canApprove && !canEdit && (
            <div className="p-3.5 bg-neutral-50 dark:bg-slate-900/70 border border-neutral-200/80 dark:border-slate-800 rounded-xl flex items-start gap-2.5 text-xs text-neutral-600 dark:text-slate-400">
              <ShieldCheck className="w-4 h-4 text-neutral-400 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                Mode lihat saja. Perubahan hanya dapat dilakukan oleh pemilik log. ACC verifikasi dilakukan secara berjenjang: Ketua Tim untuk anggota timnya, Kepala Bagian untuk Ketua Tim dan anggota bagiannya, serta Kepala Biro untuk seluruh unit.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-neutral-200/80 dark:border-slate-800 bg-neutral-50/80 dark:bg-slate-900/80 flex flex-wrap items-center justify-end gap-2.5 shrink-0">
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
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-neutral-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-neutral-300 dark:border-slate-700 rounded-full hover:bg-neutral-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Minta Revisi</span>
            </button>
          )}

          {canApprove && log.status !== 'disetujui' && (
            <button
              type="button"
              onClick={() => {
                onUpdateStatus(log, 'disetujui');
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#007AFF] hover:bg-[#0066D6] rounded-full transition-colors whitespace-nowrap"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Setujui (ACC)</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-neutral-600 dark:text-slate-300 hover:text-neutral-950 dark:hover:text-white transition-colors whitespace-nowrap"
          >
            Tutup
          </button>
        </div>
      </motion.div>
    </div>
  );
}
