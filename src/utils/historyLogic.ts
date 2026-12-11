import type { DivisionId, TeamId } from '../data/organization.ts';
import { getBureauHead, getDivisionHead, getTeamLead } from '../data/employees.ts';
import { type AccessRole, type ActiveActor, mapStructuralRoleToAccessRole } from './rbacLogic.ts';
import { type TimeLogEntry, formatDateLongId } from './timesheetLogic.ts';

export type HistoryActionType =
  | 'dibuat'
  | 'diajukan'
  | 'diubah'
  | 'direvisi'
  | 'disetujui'
  | 'revisi'
  | 'dibatalkan'
  | 'dihapus';

export interface LogHistoryEvent {
  id: string;
  logId: string;
  workDate: string; // YYYY-MM-DD (tanggal log harian)
  actionDate: string; // YYYY-MM-DD (tanggal aksi dilakukan)
  timestampIso: string;
  action: HistoryActionType;
  actorUid: string;
  actorName: string;
  actorRole: AccessRole;
  targetEmployeeName: string;
  divisionId: DivisionId;
  teamId: TeamId;
  outputTitle: string;
  durationHours: number;
  outputQuantity: number;
  outputUnit: string;
  note: string;
}

export interface DateGroupedHistory {
  dateIso: string;
  dateLabel: string;
  isToday: boolean;
  events: LogHistoryEvent[];
  submittedCount: number;
  approvedCount: number;
  revisionCount: number;
}

export const HISTORY_ACTION_META: Record<
  HistoryActionType,
  { label: string; textClass: string }
> = {
  dibuat: {
    label: 'Log Dibuat',
    textClass: 'text-neutral-600 dark:text-slate-400'
  },
  diajukan: {
    label: 'Diajukan untuk ACC',
    textClass: 'text-amber-700 dark:text-amber-400'
  },
  diubah: {
    label: 'Log Diperbarui',
    textClass: 'text-sky-700 dark:text-sky-400'
  },
  revisi: {
    label: 'Diberikan Intervensi',
    textClass: 'text-red-700 dark:text-red-400'
  },
  direvisi: {
    label: 'Intervensi Ditindaklanjuti & Diajukan Ulang',
    textClass: 'text-violet-700 dark:text-violet-400'
  },
  disetujui: {
    label: 'Selesai · Disetujui (ACC)',
    textClass: 'text-emerald-700 dark:text-emerald-400'
  },
  dibatalkan: {
    label: 'Persetujuan Dibatalkan',
    textClass: 'text-orange-700 dark:text-orange-400'
  },
  dihapus: {
    label: 'Log Dihapus',
    textClass: 'text-neutral-500 dark:text-slate-500'
  }
};

/** Actions that mean a log entered the submission flow (created / submitted / resubmitted). */
const SUBMISSION_ACTIONS: ReadonlySet<HistoryActionType> = new Set([
  'dibuat',
  'diajukan',
  'direvisi'
]);

/** Counts distinct logs that were created or submitted, so one log never counts twice. */
export function countSubmittedLogs(events: LogHistoryEvent[]): number {
  return new Set(events.filter((e) => SUBMISSION_ACTIONS.has(e.action)).map((e) => e.logId)).size;
}

/** Returns the activity timeline of a single log, oldest step first. */
export function getLogActivityTimeline(
  events: LogHistoryEvent[],
  logId: string
): LogHistoryEvent[] {
  // The store keeps the newest event first; reversing before a stable sort keeps
  // events recorded in the same millisecond (e.g. created + submitted) in insertion order.
  return events
    .filter((ev) => ev.logId === logId)
    .reverse()
    .sort((a, b) => a.timestampIso.localeCompare(b.timestampIso));
}

/** Seed times are WIB wall-clock times; store them as normalized UTC ISO strings. */
function wibToIso(wibIso: string): string {
  return new Date(wibIso).toISOString();
}

/**
 * Generates realistic initial submission and ACC history events from the seeded logs
 * so every employee sees their per-date submission timeline and approvers see past decisions.
 */
export function createSeedHistoryEvents(seedLogs: TimeLogEntry[]): LogHistoryEvent[] {
  const events: LogHistoryEvent[] = [];
  const bureauHead = getBureauHead();

  for (const log of seedLogs) {
    const baseTime = wibToIso(`${log.workDate}T${log.endTime}:00.000+07:00`);

    const base = {
      logId: log.id,
      workDate: log.workDate,
      actionDate: log.workDate,
      targetEmployeeName: log.employeeName,
      divisionId: log.divisionId,
      teamId: log.teamId,
      outputTitle: log.outputTitle,
      durationHours: log.durationHours,
      outputQuantity: log.outputQuantity,
      outputUnit: log.outputUnit
    };
    const owner = {
      actorUid: log.ownerId,
      actorName: log.employeeName,
      actorRole: 'pegawai' as AccessRole
    };

    // 1. Log creation by the employee
    events.push({
      ...base,
      ...owner,
      id: `hist_new_${log.id}`,
      timestampIso: wibToIso(`${log.workDate}T${log.startTime}:00.000+07:00`),
      action: 'dibuat',
      note: 'Log harian dibuat oleh pegawai.'
    });

    // 2. Submission for ACC (every status except draft)
    if (log.status !== 'draf') {
      events.push({
        ...base,
        ...owner,
        id: `hist_sub_${log.id}`,
        timestampIso: baseTime,
        action: 'diajukan',
        note: 'Diajukan untuk verifikasi ACC pimpinan unit.'
      });
    }

    // 3. Seeded logs that are in revision received a revision request from the approver
    if (log.status === 'revisi') {
      const reviewer =
        getTeamLead(log.teamId) ?? getDivisionHead(log.divisionId) ?? bureauHead;
      events.push({
        ...base,
        id: `hist_rev_${log.id}`,
        timestampIso: wibToIso(`${log.workDate}T16:00:00.000+07:00`),
        action: 'revisi',
        actorUid:
          reviewer.nip && reviewer.nip !== '-'
            ? `nip_${reviewer.nip.replace(/\s+/g, '')}`
            : `emp_${reviewer.id}`,
        actorName: reviewer.nama,
        actorRole: mapStructuralRoleToAccessRole(reviewer.structuralRole),
        note: log.notes || 'Log perlu diperbaiki sebelum dapat disetujui.'
      });
    }

    // 4. If already approved in seed data, attach authentic approver ACC event
    if (log.status === 'disetujui') {
      const approver =
        getTeamLead(log.teamId) ?? getDivisionHead(log.divisionId) ?? bureauHead;
      const approverUid =
        approver.nip && approver.nip !== '-'
          ? `nip_${approver.nip.replace(/\s+/g, '')}`
          : `emp_${approver.id}`;

      events.push({
        id: `hist_acc_${log.id}`,
        logId: log.id,
        workDate: log.workDate,
        actionDate: log.workDate,
        timestampIso: wibToIso(`${log.workDate}T16:30:00.000+07:00`),
        action: 'disetujui',
        actorUid: approverUid,
        actorName: approver.nama,
        actorRole: mapStructuralRoleToAccessRole(approver.structuralRole),
        targetEmployeeName: log.employeeName,
        divisionId: log.divisionId,
        teamId: log.teamId,
        outputTitle: log.outputTitle,
        durationHours: log.durationHours,
        outputQuantity: log.outputQuantity,
        outputUnit: log.outputUnit,
        note: 'Output harian sesuai target unit kerja dan telah diverifikasi.'
      });
    }
  }

  return events.sort((a, b) => b.timestampIso.localeCompare(a.timestampIso));
}

/**
 * Returns all history events relevant to an employee's own log submissions
 * (their submissions, edits, and any ACC/intervensi decisions received on their logs).
 */
export function filterSubmissionHistoryForActor(
  events: LogHistoryEvent[],
  actor: Pick<ActiveActor, 'uid' | 'nama'>
): LogHistoryEvent[] {
  const targetLower = actor.nama.trim().toLowerCase();
  return events
    .filter((ev) => ev.targetEmployeeName.trim().toLowerCase() === targetLower)
    .sort((a, b) => {
      if (a.workDate !== b.workDate) return b.workDate.localeCompare(a.workDate);
      return b.timestampIso.localeCompare(a.timestampIso);
    });
}

/**
 * Returns all ACC ('disetujui') and revision ('revisi') decisions made by an approver.
 */
export function filterApprovalHistoryForActor(
  events: LogHistoryEvent[],
  actor: Pick<ActiveActor, 'uid' | 'nama' | 'role'>
): LogHistoryEvent[] {
  const actorLower = actor.nama.trim().toLowerCase();
  return events
    .filter(
      (ev) =>
        (ev.action === 'disetujui' || ev.action === 'revisi' || ev.action === 'dibatalkan') &&
        (ev.actorUid === actor.uid || ev.actorName.trim().toLowerCase() === actorLower)
    )
    .sort((a, b) => {
      if (a.workDate !== b.workDate) return b.workDate.localeCompare(a.workDate);
      return b.timestampIso.localeCompare(a.timestampIso);
    });
}

/**
 * Groups history events strictly by workDate (newest date first) for fast daily browsing.
 */
export function groupHistoryByDateOrdered(
  events: LogHistoryEvent[],
  todayIso: string
): DateGroupedHistory[] {
  const map = new Map<string, LogHistoryEvent[]>();

  for (const ev of events) {
    const bucket = map.get(ev.workDate);
    if (bucket) {
      bucket.push(ev);
    } else {
      map.set(ev.workDate, [ev]);
    }
  }

  return Array.from(map.entries())
    .sort(([dateA], [dateB]) => dateB.localeCompare(dateA))
    .map(([dateIso, dateEvents]) => {
      const sorted = [...dateEvents].sort((a, b) =>
        b.timestampIso.localeCompare(a.timestampIso)
      );
      return {
        dateIso,
        dateLabel: formatDateLongId(dateIso),
        isToday: dateIso === todayIso,
        events: sorted,
        submittedCount: countSubmittedLogs(sorted),
        approvedCount: sorted.filter((e) => e.action === 'disetujui').length,
        revisionCount: sorted.filter((e) => e.action === 'revisi').length
      };
    });
}

export function formatTimestampTimeId(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
}
