import {
  type DivisionId,
  type TeamId,
  getDivisionById,
  getTeamById
} from '../data/organization.ts';
import {
  EMPLOYEES,
  type EmployeeDirectoryRecord,
  type StructuralRole,
  findEmployeeByName,
  sanitizeNipForForm
} from '../data/employees.ts';
import type { TimeLogEntry } from './timesheetLogic.ts';

export type AccessRole =
  | 'pegawai'
  | 'ketua-tim'
  | 'kasubbag'
  | 'kabag'
  | 'kepala-biro'
  | 'admin';

export interface ActiveActor {
  uid: string;
  employeeId?: number;
  nama: string;
  nip: string;
  jabatan: string;
  divisionId: DivisionId;
  teamId: TeamId;
  role: AccessRole;
}

export function mapStructuralRoleToAccessRole(structuralRole: StructuralRole): AccessRole {
  switch (structuralRole) {
    case 'kepala-biro':
      return 'kepala-biro';
    case 'kabag':
      return 'kabag';
    case 'kasubbag':
      return 'kasubbag';
    case 'ketua-tim':
      return 'ketua-tim';
    default:
      return 'pegawai';
  }
}

export function createActorFromEmployee(
  emp: EmployeeDirectoryRecord,
  uid = 'demo-user',
  roleOverride?: AccessRole
): ActiveActor {
  return {
    uid,
    employeeId: emp.id,
    nama: emp.nama,
    nip: sanitizeNipForForm(emp.nip),
    jabatan: emp.jabatan,
    divisionId: emp.divisionId,
    teamId: emp.teamId,
    role: roleOverride ?? mapStructuralRoleToAccessRole(emp.structuralRole)
  };
}

export function isApproverRole(role: AccessRole): boolean {
  return role !== 'pegawai';
}

export function getRoleLabel(role: AccessRole): string {
  switch (role) {
    case 'kepala-biro':
      return 'Kepala Biro';
    case 'kabag':
      return 'Kepala Bagian';
    case 'kasubbag':
      return 'Kasubbag TU';
    case 'ketua-tim':
      return 'Ketua Tim';
    case 'admin':
      return 'Admin Biro';
    default:
      return 'Staf / Anggota';
  }
}

export function getApprovalScopeSummary(actor: ActiveActor): string {
  switch (actor.role) {
    case 'kepala-biro':
      return 'Wewenang ACC: Seluruh Biro Komunikasi Publik';
    case 'admin':
      return 'Wewenang ACC: Administrator seluruh Biro';
    case 'kabag':
      return `Wewenang ACC: Ketua Tim & Anggota ${getDivisionById(actor.divisionId).shortName}`;
    case 'kasubbag':
      return 'Wewenang ACC: Anggota Subbagian Tata Usaha';
    case 'ketua-tim':
      return `Wewenang ACC: Anggota ${getTeamById(actor.teamId).shortName}`;
    default:
      return 'Akses Staf: Catat log pribadi & lihat log seluruh anggota';
  }
}

export function isLogOwner(
  actor: ActiveActor,
  log: Pick<TimeLogEntry, 'ownerId' | 'employeeName'>,
  isCloudMode: boolean
): boolean {
  if (isCloudMode) {
    return log.ownerId === actor.uid;
  }
  return log.employeeName.trim().toLowerCase() === actor.nama.trim().toLowerCase();
}

export function resolveLogOwnerRole(
  log: Pick<TimeLogEntry, 'employeeName'> & { employeeNip?: string }
): AccessRole {
  const byName = findEmployeeByName(log.employeeName);
  if (byName) {
    return mapStructuralRoleToAccessRole(byName.structuralRole);
  }
  const cleanNip = (log.employeeNip ?? '').replace(/\s+/g, '');
  if (cleanNip.length >= 15) {
    const byNip = EMPLOYEES.find(
      (e) => e.nip !== '-' && e.nip.replace(/\s+/g, '') === cleanNip
    );
    if (byNip) {
      return mapStructuralRoleToAccessRole(byNip.structuralRole);
    }
  }
  return 'pegawai';
}

/**
 * Strict Hierarchical ACC permission check:
 * - Kepala Biro / Admin: can ACC any non-self log across Biro Komunikasi Publik
 * - Kepala Bagian (PPP / PDHM): can ACC ONLY Ketua Tim & Anggota Tim within their own Bagian
 * - Kasubbag TU: can ACC ONLY Anggota within Subbagian Tata Usaha
 * - Ketua Tim (Katim): can ACC ONLY Anggota Tim within their own Tim Kerja
 * - Staf / Anggota biasa: NEVER allowed to ACC
 */
export function canApproveLog(
  actor: ActiveActor,
  log: Pick<TimeLogEntry, 'divisionId' | 'teamId' | 'employeeName' | 'ownerId' | 'status'> & {
    employeeNip?: string;
  },
  isCloudMode = false
): boolean {
  if (actor.role === 'pegawai') {
    return false;
  }

  if (actor.role === 'admin') {
    return true;
  }

  // Already approved logs are locked from non-admin approvers
  if (log.status === 'disetujui') {
    return false;
  }

  const isSelfLog = isLogOwner(actor, log, isCloudMode);
  if (isSelfLog) {
    return false;
  }

  const targetRole = resolveLogOwnerRole(log);

  if (actor.role === 'kepala-biro') {
    return true;
  }

  if (actor.role === 'kabag') {
    return (
      log.divisionId === actor.divisionId &&
      (targetRole === 'ketua-tim' || targetRole === 'pegawai')
    );
  }

  if (actor.role === 'kasubbag') {
    return log.divisionId === 'subbag-tu' && targetRole === 'pegawai';
  }

  if (actor.role === 'ketua-tim') {
    return log.teamId === actor.teamId && targetRole === 'pegawai';
  }

  return false;
}

/**
 * Pimpinan yang berwenang ACC dapat membatalkan persetujuan (Batal Setuju)
 * sehingga log kembali ke status "diajukan".
 */
export function canRevokeApproval(
  actor: ActiveActor,
  log: Pick<TimeLogEntry, 'divisionId' | 'teamId' | 'employeeName' | 'ownerId' | 'status'> & {
    employeeNip?: string;
  },
  isCloudMode = false
): boolean {
  if (log.status !== 'disetujui') {
    return false;
  }
  return canApproveLog(actor, { ...log, status: 'diajukan' }, isCloudMode);
}

export function canEditLog(
  actor: ActiveActor,
  log: Pick<TimeLogEntry, 'ownerId' | 'employeeName' | 'status'>,
  isCloudMode = false
): boolean {
  if (actor.role === 'admin') {
    return true;
  }
  return isLogOwner(actor, log, isCloudMode) && log.status !== 'disetujui';
}

export function canDeleteLog(
  actor: ActiveActor,
  log: Pick<TimeLogEntry, 'ownerId' | 'employeeName' | 'status'>,
  isCloudMode = false
): boolean {
  if (actor.role === 'admin') {
    return true;
  }
  return isLogOwner(actor, log, isCloudMode) && log.status !== 'disetujui';
}
