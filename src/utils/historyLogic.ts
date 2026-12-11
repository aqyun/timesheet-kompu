import type { DivisionId, TeamId } from '../data/organization.ts';
import { getBureauHead, getDivisionHead, getTeamLead } from '../data/employees.ts';
import { type AccessRole, type ActiveActor, mapStructuralRoleToAccessRole } from './rbacLogic.ts';
import { type TimeLogEntry, formatDateLongId } from './timesheetLogic.ts';

export type HistoryActionType =
  | 'dibuat'
  | 'diajukan'
  | 'diubah'
  | 'disetujui'
  | 'revisi'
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
    label: 'Draf Dibuat',
    textClass: 'text-neutral-600 dark:text-slate-400'
  },
  diajukan: {
    label: 'Diajukan',
    textClass: 'text-amber-700 dark:text-amber-400'
  },
  diubah: {
    label: 'Diperbarui',
    textClass: 'text-sky-700 dark:text-sky-400'
  },
  disetujui: {
    label: 'Disetujui (ACC)',
    textClass: 'text-emerald-700 dark:text-emerald-400'
  },
  revisi: {
    label: 'Perlu Revisi',
    textClass: 'text-red-700 dark:text-red-400'
  },
  dihapus: {
    label: 'Dihapus',
    textClass: 'text-neutral-500 dark:text-slate-500'
  }
};

/**
 * Generates realistic initial submission and ACC history events from the seeded logs
 * so every employee sees their per-date submission timeline and approvers see past decisions.
 */
export function createSeedHistoryEvents(seedLogs: TimeLogEntry[]): LogHistoryEvent[] {
  const events: LogHistoryEvent[] = [];
  const bureauHead = getBureauHead();

  for (const log of seedLogs) {
    const baseTime = `${log.workDate}T${log.endTime}:00.000Z`;

    // 1. Submission / draft creation event by the employee
    events.push({
      id: `hist_sub_${log.id}`,
      logId: log.id,
      workDate: log.workDate,
      actionDate: log.workDate,
      timestampIso: baseTime,
      action: log.status === 'draf' ? 'dibuat' : 'diajukan',
      actorUid: log.ownerId,
      actorName: log.employeeName,
      actorRole: 'pegawai',
      targetEmployeeName: log.employeeName,
      divisionId: log.divisionId,
      teamId: log.teamId,
      outputTitle: log.outputTitle,
      durationHours: log.durationHours,
      outputQuantity: log.outputQuantity,
      outputUnit: log.outputUnit,
      note:
        log.status === 'draf'
          ? 'Disimpan sebagai draf log harian.'
          : 'Diajukan untuk verifikasi ACC pimpinan unit.'
    });

    // 2. If already approved in seed data, attach authentic approver ACC event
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
        timestampIso: `${log.workDate}T16:30:00.000Z`,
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
 * (their submissions, edits, and any ACC/revisi decisions received on their logs).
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
        (ev.action === 'disetujui' || ev.action === 'revisi') &&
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
        submittedCount: sorted.filter((e) => e.action === 'diajukan' || e.action === 'dibuat')
          .length,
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
