import React from 'react';
import { CalendarDays, Clock, ExternalLink, Package, Users } from 'lucide-react';
import { getDivisionById, getTeamById } from '../data/organization';
import { formatDateLongId, formatHoursId, TimeLogEntry } from '../utils/timesheetLogic';
import { AttachmentGallery } from './Attachments';

function Heading({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[10.5px] font-semibold uppercase tracking-wide text-brand-500 dark:text-brand-300 mb-1">
      {children}
    </p>
  );
}

/** Ringkasan kegiatan yang akan diintervensi, ditampilkan di jendela intervensi atasan. */
export function InterventionLogSummary({ log }: { log: TimeLogEntry }) {
  const team = getTeamById(log.teamId);
  const division = getDivisionById(log.divisionId);
  const attachments = log.attachments ?? [];

  const facts = [
    {
      icon: CalendarDays,
      label: 'Tanggal',
      value: formatDateLongId(log.workDate)
    },
    {
      icon: Clock,
      label: 'Waktu',
      value: `${log.startTime}–${log.endTime} · ${formatHoursId(log.durationHours)} jam`
    },
    {
      icon: Package,
      label: 'Output',
      value: `${log.outputQuantity.toLocaleString('id-ID')} ${log.outputUnit} · ${log.outputCategory}`
    },
    {
      icon: Users,
      label: 'Tim',
      value: `${team.shortName} · ${division.shortName}`
    }
  ];

  return (
    <div className="rounded-xl border border-brand-100 dark:border-brand-500/20 overflow-hidden">
      <div className="px-3.5 py-3 bg-brand-50/50 dark:bg-brand-500/[0.06] border-b border-brand-100 dark:border-brand-500/20">
        <p className="text-[13px] font-bold text-neutral-950 dark:text-white leading-snug">{log.outputTitle}</p>
        <p className="mt-0.5 text-[11.5px] text-neutral-600 dark:text-slate-300">
          {log.employeeName}
          {log.employeeNip && (
            <span className="font-mono tabular-nums text-neutral-400 dark:text-slate-500"> · NIP {log.employeeNip}</span>
          )}
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-px bg-brand-100 dark:bg-brand-500/20 border-b border-brand-100 dark:border-brand-500/20">
        {facts.map(({ icon: Icon, label, value }) => (
          <div key={label} className="bg-white dark:bg-night-900 px-3 py-2 min-w-0">
            <dt className="flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-wide text-brand-500 dark:text-brand-300">
              <Icon className="w-3 h-3" />
              {label}
            </dt>
            <dd className="text-[12px] font-semibold text-neutral-900 dark:text-white leading-snug break-words">
              {value}
            </dd>
          </div>
        ))}
      </dl>

      <div className="px-3.5 py-3 space-y-3 bg-white dark:bg-night-900">
        <section>
          <Heading>Uraian kegiatan</Heading>
          <p className="text-[13px] text-neutral-700 dark:text-slate-300 leading-relaxed">{log.activityDescription}</p>
        </section>

        {log.notes && (
          <section>
            <Heading>Catatan pegawai</Heading>
            <p className="text-xs text-neutral-600 dark:text-slate-400 leading-relaxed pl-3 border-l-2 border-brand-100 dark:border-brand-500/30">
              {log.notes}
            </p>
          </section>
        )}

        <section>
          <Heading>Bukti dukung</Heading>
          {attachments.length === 0 && !log.evidenceUrl ? (
            <p className="text-xs italic text-neutral-400 dark:text-slate-500">Belum ada bukti dukung.</p>
          ) : (
            <div className="space-y-2">
              {attachments.length > 0 && <AttachmentGallery attachments={attachments} />}
              {log.evidenceUrl && (
                <a
                  href={log.evidenceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold text-brand-700 dark:text-brand-200 bg-brand-50 dark:bg-brand-500/15 hover:bg-brand-100 dark:hover:bg-brand-500/25 transition-colors"
                >
                  <ExternalLink className="w-3 h-3" />
                  Tautan bukti dukung
                </a>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
