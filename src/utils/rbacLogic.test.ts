import test from 'node:test';
import assert from 'node:assert/strict';
import { getEmployeeById } from '../data/employees.ts';
import { createSeedTimeLogs } from '../data/seedLogs.ts';
import {
  canApproveLog,
  canDeleteLog,
  canEditLog,
  canRevokeApproval,
  createActorFromEmployee,
  isApproverRole
} from './rbacLogic.ts';
import { groupLogsByDateOrdered } from './timesheetLogic.ts';

const kepalaBiro = createActorFromEmployee(getEmployeeById(0)!); // Yenita Sari
const kabag1 = createActorFromEmployee(getEmployeeById(2)!); // Rendhi Mirad (Bagian I)
const kabag2 = createActorFromEmployee(getEmployeeById(1)!); // Arif Fajar Alfalaqy (Bagian II)
const kasubbagTu = createActorFromEmployee(getEmployeeById(5)!); // Ahmad Jayadi (Subbag TU)
const ketuaTim1 = createActorFromEmployee(getEmployeeById(14)!); // Refly (TIM-01 Media Sosial)
const ketuaTim5 = createActorFromEmployee(getEmployeeById(4)!); // Ristyan (TIM-05 Hubungan Media)
const stafTu = createActorFromEmployee(getEmployeeById(21)!); // Aqyun (Staf Subbag TU)
const stafTim1 = createActorFromEmployee(getEmployeeById(22)!); // Ardilamita (Staf TIM-01)

const seedLogs = createSeedTimeLogs('demo-user');
const logTim1Pending = seedLogs.find((l) => l.teamId === 'tim-media-sosial')!;
const logTim5Pending = seedLogs.find((l) => l.teamId === 'tim-hubungan-media')!;
const logTuPending = seedLogs.find((l) => l.employeeName.includes('Aqyun'))!;
const logTim2Approved = seedLogs.find((l) => l.teamId === 'tim-peliputan-publikasi')!;

test('Staf biasa (pegawai) cannot ACC any log, can only edit/delete own non-approved logs, and cannot edit colleague logs', () => {
  assert.equal(isApproverRole(stafTu.role), false);
  assert.equal(canApproveLog(stafTu, logTuPending), false);
  assert.equal(canApproveLog(stafTu, logTim1Pending), false);
  assert.equal(canApproveLog(stafTim1, logTim1Pending), false);

  // Staf can edit & delete their own non-approved log
  assert.equal(canEditLog(stafTu, logTuPending), true);
  assert.equal(canDeleteLog(stafTu, logTuPending), true);

  // Staf CANNOT edit or delete another colleague's log (view-only)
  assert.equal(canEditLog(stafTu, logTim1Pending), false);
  assert.equal(canDeleteLog(stafTu, logTim1Pending), false);
});

test('Ketua Tim can ACC logs ONLY for anggota tim within their own Tim Kerja (never self, other Katim, Kabag, or Kepala Biro)', () => {
  assert.equal(ketuaTim1.role, 'ketua-tim');
  // Anggota TIM-01 -> ALLOWED
  assert.equal(canApproveLog(ketuaTim1, logTim1Pending), true);
  // Anggota tim lain -> BLOCKED
  assert.equal(canApproveLog(ketuaTim1, logTim5Pending), false);
  assert.equal(canApproveLog(ketuaTim1, logTuPending), false);

  assert.equal(canApproveLog(ketuaTim5, logTim5Pending), true);
  assert.equal(canApproveLog(ketuaTim5, logTim1Pending), false);

  // Self-ACC blocked
  const ownKetuaLog = { ...logTim1Pending, employeeName: ketuaTim1.nama, employeeNip: ketuaTim1.nip };
  assert.equal(canApproveLog(ketuaTim1, ownKetuaLog), false);

  // Another Ketua Tim, Kabag, or Kepala Biro logging under TIM-01 -> BLOCKED for Katim
  const kabagLogInTim1 = { ...logTim1Pending, employeeName: kabag1.nama, employeeNip: kabag1.nip };
  const kabiroLogInTim1 = {
    ...logTim1Pending,
    employeeName: kepalaBiro.nama,
    employeeNip: kepalaBiro.nip
  };
  const otherKatimLogInTim1 = {
    ...logTim1Pending,
    employeeName: ketuaTim5.nama,
    employeeNip: ketuaTim5.nip
  };
  assert.equal(canApproveLog(ketuaTim1, kabagLogInTim1), false);
  assert.equal(canApproveLog(ketuaTim1, kabiroLogInTim1), false);
  assert.equal(canApproveLog(ketuaTim1, otherKatimLogInTim1), false);
});

test('Kepala Bagian can ACC ONLY Ketua Tim and Anggota Tim within their own Bagian (PPP / PDHM)', () => {
  assert.equal(kabag1.role, 'kabag');
  // Anggota & Ketua Tim in Bagian PPP -> ALLOWED
  assert.equal(canApproveLog(kabag1, logTim1Pending), true);
  const katimPppLog = {
    ...logTim1Pending,
    employeeName: ketuaTim1.nama,
    employeeNip: ketuaTim1.nip
  };
  assert.equal(canApproveLog(kabag1, katimPppLog), true);

  // Anggota & Ketua Tim in Bagian PDHM / Subbag TU -> BLOCKED for Kabag PPP
  assert.equal(canApproveLog(kabag1, logTim5Pending), false);
  assert.equal(canApproveLog(kabag1, logTuPending), false);
  const katimPdhmLog = {
    ...logTim5Pending,
    employeeName: ketuaTim5.nama,
    employeeNip: ketuaTim5.nip
  };
  assert.equal(canApproveLog(kabag1, katimPdhmLog), false);

  // Kepala Biro or another Kabag logging under Bagian PPP -> BLOCKED for Kabag PPP
  const kabiroLogInPpp = {
    ...logTim1Pending,
    employeeName: kepalaBiro.nama,
    employeeNip: kepalaBiro.nip
  };
  const kabag2LogInPpp = {
    ...logTim1Pending,
    employeeName: kabag2.nama,
    employeeNip: kabag2.nip
  };
  const ownKabag1Log = {
    ...logTim1Pending,
    employeeName: kabag1.nama,
    employeeNip: kabag1.nip
  };
  assert.equal(canApproveLog(kabag1, kabiroLogInPpp), false);
  assert.equal(canApproveLog(kabag1, kabag2LogInPpp), false);
  assert.equal(canApproveLog(kabag1, ownKabag1Log), false);

  // Kabag PDHM can ACC Katim & anggota PDHM, not PPP
  assert.equal(kabag2.role, 'kabag');
  assert.equal(canApproveLog(kabag2, logTim5Pending), true);
  assert.equal(canApproveLog(kabag2, katimPdhmLog), true);
  assert.equal(canApproveLog(kabag2, logTim1Pending), false);

  // Kasubbag TU can ACC anggota Subbag TU only
  assert.equal(kasubbagTu.role, 'kasubbag');
  assert.equal(canApproveLog(kasubbagTu, logTuPending), true);
  assert.equal(canApproveLog(kasubbagTu, logTim1Pending), false);
  const kabiroLogInTu = {
    ...logTuPending,
    employeeName: kepalaBiro.nama,
    employeeNip: kepalaBiro.nip
  };
  assert.equal(canApproveLog(kasubbagTu, kabiroLogInTu), false);
});

test('Kepala Biro can ACC pending logs across Bagian PPP, Bagian PDHM, and Subbagian TU (including Kabag & Katim), while already-approved logs stay locked', () => {
  assert.equal(kepalaBiro.role, 'kepala-biro');
  assert.equal(canApproveLog(kepalaBiro, logTim1Pending), true);
  assert.equal(canApproveLog(kepalaBiro, logTim5Pending), true);
  assert.equal(canApproveLog(kepalaBiro, logTuPending), true);
  assert.equal(
    canApproveLog(kepalaBiro, { ...logTim1Pending, employeeName: kabag1.nama, employeeNip: kabag1.nip }),
    true
  );
  assert.equal(canApproveLog(kepalaBiro, logTim2Approved), false);
});

test('groupLogsByDateOrdered categorizes logs strictly by date newest-first with accurate daily totals', () => {
  const todayIso = logTim1Pending.workDate;
  const groups = groupLogsByDateOrdered(seedLogs, todayIso);

  assert.equal(groups.length, 4);
  assert.equal(groups[0].dateIso, todayIso);
  assert.equal(groups[0].relativeTag, 'Hari Ini');
  assert.equal(groups[0].logs.length, 6);
  assert.equal(groups[0].totalHours, 21);

  assert.equal(groups[1].relativeTag, 'Kemarin');
  assert.equal(groups[1].logs.length, 2);

  // Strict descending date order
  for (let i = 1; i < groups.length; i++) {
    assert.ok(groups[i - 1].dateIso > groups[i].dateIso);
  }
});

test('Batal Setuju: only approvers with ACC authority over the unit can revoke an approved log', () => {
  assert.equal(logTim2Approved.status, 'disetujui');
  // Kepala Biro has authority over every unit
  assert.equal(canRevokeApproval(kepalaBiro, logTim2Approved), true);
  // Staf can never revoke
  assert.equal(canRevokeApproval(stafTim1, logTim2Approved), false);
  // Approver of another unit cannot revoke
  assert.equal(canRevokeApproval(kasubbagTu, logTim2Approved), false);
  // Nothing to revoke on a log that is not approved yet
  assert.equal(canRevokeApproval(kepalaBiro, logTim1Pending), false);
});
