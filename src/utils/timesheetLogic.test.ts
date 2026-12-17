import test from 'node:test';
import assert from 'node:assert/strict';
import { DIVISIONS, TEAMS, getTeamsByDivision } from '../data/organization.ts';
import {
  EMPLOYEES,
  getBureauHead,
  getDivisionHead,
  getEmployeesByTeam,
  getTeamLead,
  sanitizeNipForForm
} from '../data/employees.ts';
import { createSeedTimeLogs } from '../data/seedLogs.ts';
import {
  buildTimesheetCsv,
  calculateDurationHours,
  computeBureauMetrics,
  computeEmployeeAggregates,
  computeUnitAggregates,
  filterTimeLogs,
  type TimeLogEntry,
  type TimeLogFormInput,
  validateTimeLogInput
} from './timesheetLogic.ts';

test('organizational structure has exactly 2 Bagian (8 Tim) and 1 Subbagian Tata Usaha', () => {
  const bagianList = DIVISIONS.filter((d) => d.type === 'bagian');
  const subbagList = DIVISIONS.filter((d) => d.type === 'subbagian');
  assert.equal(bagianList.length, 2);
  assert.equal(subbagList.length, 1);

  const bag1Teams = getTeamsByDivision('bagian-1');
  const bag2Teams = getTeamsByDivision('bagian-2');
  const tuUnits = getTeamsByDivision('subbag-tu');

  assert.equal(bag1Teams.length, 4);
  assert.equal(bag2Teams.length, 4);
  assert.equal(bag1Teams.length + bag2Teams.length, 8);
  assert.equal(tuUnits.length, 1);
  assert.equal(TEAMS.length, 9);
});

test('official employee directory contains all 55 employees mapped accurately to org chart leadership and teams', () => {
  assert.equal(EMPLOYEES.length, 55);
  const uniqueIds = new Set(EMPLOYEES.map((e) => e.id));
  assert.equal(uniqueIds.size, 55);

  assert.equal(getBureauHead().nama, 'Yenita Sari, S.H., M.H.');
  assert.equal(getDivisionHead('bagian-1')?.nama, 'Rendhi Mirad, S.Sos., M.S.E.');
  assert.equal(getDivisionHead('bagian-2')?.nama, 'Arif Fajar Alfalaqy, S.Sos., M.Sc.');
  assert.equal(getDivisionHead('subbag-tu')?.nama, 'Ahmad Jayadi, S.Hum, M.T.');

  assert.equal(getTeamLead('tim-media-sosial')?.nama, 'Refly Saprilaturyandi, S.Kom.');
  assert.equal(getTeamLead('tim-peliputan-publikasi')?.nama, 'Erwin Alimudin, S.Ds.');
  assert.equal(getTeamLead('tim-ppid')?.nama, 'Ishaq Abdullah, S.Ars.');
  assert.equal(getTeamLead('tim-pelayanan-publik')?.nama, 'Vera Siringo Ringo, S.Ikom.');
  assert.equal(getTeamLead('tim-hubungan-media')?.nama, 'Ristyan Mega Putra, S.Sos, M.Si.');
  assert.equal(getTeamLead('tim-strategi-monitoring')?.nama, 'Bio Bhirawan, S.T., M.Si.');
  assert.equal(getTeamLead('tim-hubungan-antar-lembaga')?.nama, 'Nur Rahma Aziza, S.I.Kom.');
  assert.equal(getTeamLead('tim-dokumentasi-jafung')?.nama, 'Madya Puspa Faradina, B.A.');
  assert.equal(getTeamLead('subbag-tata-usaha')?.nama, 'Ahmad Jayadi, S.Hum, M.T.');

  // Verify team sizes (lead + members)
  assert.equal(getEmployeesByTeam('tim-media-sosial').length, 9);
  assert.equal(getEmployeesByTeam('tim-peliputan-publikasi').length, 9);
  assert.equal(getEmployeesByTeam('tim-ppid').length, 4);
  assert.equal(getEmployeesByTeam('tim-pelayanan-publik').length, 4);
  assert.equal(getEmployeesByTeam('tim-hubungan-media').length, 8);
  assert.equal(getEmployeesByTeam('tim-strategi-monitoring').length, 3);
  assert.equal(getEmployeesByTeam('tim-hubungan-antar-lembaga').length, 3);
  assert.equal(getEmployeesByTeam('tim-dokumentasi-jafung').length, 2);
  assert.equal(getEmployeesByTeam('subbag-tata-usaha').length, 10);

  // Removed non-bureau personnel must not exist
  assert.equal(EMPLOYEES.some((e) => /yogi andre|adolfus manuel/i.test(e.nama)), false);

  assert.equal(sanitizeNipForForm('-'), '');
  assert.equal(sanitizeNipForForm('200205302025062010'), '200205302025062010');
});

test('all seed logs belong to valid official teams and pass validation', () => {
  const seeds = createSeedTimeLogs('test-owner');
  assert.equal(seeds.length, 10);
  for (const log of seeds) {
    const check = validateTimeLogInput({
      employeeName: log.employeeName,
      employeeNip: log.employeeNip,
      divisionId: log.divisionId,
      teamId: log.teamId,
      workDate: log.workDate,
      startTime: log.startTime,
      endTime: log.endTime,
      activityDescription: log.activityDescription,
      outputCategory: log.outputCategory,
      outputTitle: log.outputTitle,
      outputQuantity: log.outputQuantity,
      outputUnit: log.outputUnit,
      evidenceUrl: log.evidenceUrl,
      notes: log.notes,
      status: log.status
    });
    assert.equal(check.valid, true, `Seed log ${log.id} failed validation: ${JSON.stringify(check.errors)}`);
  }
});

test('calculateDurationHours computes exact decimal hours and rejects reversed times', () => {
  assert.equal(calculateDurationHours('08:00', '11:30'), 3.5);
  assert.equal(calculateDurationHours('09:15', '10:45'), 1.5);
  assert.equal(calculateDurationHours('14:00', '14:00'), 0);
  assert.equal(calculateDurationHours('15:00', '12:00'), 0);
});

test('validateTimeLogInput rejects empty required fields, reversed time, and division-team mismatch', () => {
  const badInput: TimeLogFormInput = {
    employeeName: '',
    employeeNip: 'ABC-123',
    divisionId: 'bagian-1',
    teamId: 'subbag-tata-usaha',
    workDate: '2026-12-10',
    startTime: '14:00',
    endTime: '10:00',
    activityDescription: 'abc',
    outputCategory: 'Siaran Pers & Hubungan Media',
    outputTitle: 'A',
    outputQuantity: 0,
    outputUnit: 'Rilis',
    evidenceUrl: 'ftp://invalid.example',
    notes: '',
    status: 'diajukan'
  };

  const result = validateTimeLogInput(badInput);
  assert.equal(result.valid, false);
  assert.ok(result.errors.employeeName);
  assert.ok(result.errors.employeeNip);
  assert.ok(result.errors.teamId);
  assert.ok(result.errors.endTime);
  assert.ok(result.errors.activityDescription);
  assert.ok(result.errors.outputTitle);
  assert.ok(result.errors.outputQuantity);
  assert.ok(result.errors.evidenceUrl);
});

test('validateTimeLogInput accepts valid input and computes durationHours', () => {
  const validInput: TimeLogFormInput = {
    employeeName: 'Ristyan Mega Putra, S.Sos, M.Si.',
    employeeNip: '198310142010121001',
    divisionId: 'bagian-2',
    teamId: 'tim-hubungan-media',
    workDate: '2026-12-10',
    startTime: '08:30',
    endTime: '11:30',
    activityDescription: 'Menyusun naskah siaran pers progres program perumahan rakyat.',
    outputCategory: 'Siaran Pers & Hubungan Media',
    outputTitle: 'Siaran Pers Program 3 Juta Rumah',
    outputQuantity: 2,
    outputUnit: 'Rilis',
    evidenceUrl: 'https://pkp.go.id/berita/siaran-pers-01',
    notes: 'Telah ditinjau Kabag.',
    status: 'diajukan'
  };

  const result = validateTimeLogInput(validInput);
  assert.equal(result.valid, true);
  assert.equal(result.durationHours, 3);
  assert.equal(result.parsedQuantity, 2);
});

const SAMPLE_LOGS: TimeLogEntry[] = [
  {
    id: 'l1',
    ownerId: 'u1',
    employeeName: 'Ristyan Mega Putra, S.Sos, M.Si.',
    employeeNip: '198310142010121001',
    divisionId: 'bagian-2',
    teamId: 'tim-hubungan-media',
    workDate: '2026-12-10',
    startTime: '08:00',
    endTime: '11:00',
    durationHours: 3,
    activityDescription: 'Menyusun rilis pers konferensi perumahan bersubsidi.',
    outputCategory: 'Siaran Pers & Hubungan Media',
    outputTitle: 'Siaran Pers FLPP Triwulan IV',
    outputQuantity: 2,
    outputUnit: 'Rilis',
    evidenceUrl: '',
    notes: '',
    status: 'disetujui',
    createdAtIso: '2026-12-10T01:00:00Z',
    updatedAtIso: '2026-12-10T01:00:00Z'
  },
  {
    id: 'l2',
    ownerId: 'u2',
    employeeName: 'Aqyun Rista Maulidin, S.Tr.Kom.',
    employeeNip: '200205302025062010',
    divisionId: 'subbag-tu',
    teamId: 'subbag-tata-usaha',
    workDate: '2026-12-08',
    startTime: '09:00',
    endTime: '13:30',
    durationHours: 4.5,
    activityDescription: 'Rekapitulasi SPJ perjalanan dinas liputan daerah.',
    outputCategory: 'Administrasi & Tata Usaha',
    outputTitle: 'Berkas SPJ Liputan Desember',
    outputQuantity: 6,
    outputUnit: 'Berkas',
    evidenceUrl: '',
    notes: '',
    status: 'diajukan',
    createdAtIso: '2026-12-08T02:00:00Z',
    updatedAtIso: '2026-12-08T02:00:00Z'
  }
];

test('filterTimeLogs filters accurately by division, team, status, dateScope, and search query', () => {
  assert.equal(
    filterTimeLogs(
      SAMPLE_LOGS,
      { search: '', divisionId: 'subbag-tu', teamId: 'all', status: 'all', dateScope: 'all' },
      '2026-12-10'
    ).length,
    1
  );

  assert.equal(
    filterTimeLogs(
      SAMPLE_LOGS,
      { search: 'FLPP', divisionId: 'all', teamId: 'all', status: 'disetujui', dateScope: 'today' },
      '2026-12-10'
    ).length,
    1
  );

  assert.equal(
    filterTimeLogs(
      SAMPLE_LOGS,
      { search: 'SPJ', divisionId: 'all', teamId: 'all', status: 'all', dateScope: 'today' },
      '2026-12-10'
    ).length,
    0
  );
});

test('computeBureauMetrics, computeUnitAggregates, computeEmployeeAggregates, and CSV export work accurately', () => {
  const metrics = computeBureauMetrics(SAMPLE_LOGS);
  assert.equal(metrics.totalLogs, 2);
  assert.equal(metrics.totalHours, 7.5);
  assert.equal(metrics.totalOutputVolume, 8);
  assert.equal(metrics.approvedLogs, 1);
  assert.equal(metrics.approvalRatePercent, 50);
  assert.equal(metrics.activeTeamsCount, 2);
  assert.equal(metrics.totalTeamsCount, 9);

  const unitAgg = computeUnitAggregates(SAMPLE_LOGS);
  assert.equal(unitAgg.length, 9);
  const tuAgg = unitAgg.find((u) => u.teamId === 'subbag-tata-usaha');
  assert.equal(tuAgg?.totalHours, 4.5);

  const empAgg = computeEmployeeAggregates(SAMPLE_LOGS);
  assert.equal(empAgg[0].employeeName, 'Aqyun Rista Maulidin, S.Tr.Kom.');

  const csv = buildTimesheetCsv(SAMPLE_LOGS);
  assert.ok(csv.startsWith('\uFEFFTanggal,Jam Mulai'));
  assert.ok(csv.includes('Siaran Pers FLPP Triwulan IV'));
  assert.ok(csv.includes('Bagian Pengelolaan Dokumentasi dan Hubungan Media'));
  assert.ok(csv.includes('Subbagian Tata Usaha'));
});

test('computeDailyTrend and addHoursToTime calculate 7-day trend and preset end times', async () => {
  const { computeDailyTrend, addHoursToTime } = await import('./timesheetLogic.ts');
  const trend = computeDailyTrend(SAMPLE_LOGS, '2026-12-10', 7);
  assert.equal(trend.length, 7);
  assert.equal(trend[6].dateIso, '2026-12-10');
  assert.equal(trend[6].totalHours, 3);
  assert.equal(trend[4].dateIso, '2026-12-08');
  assert.equal(trend[4].totalHours, 4.5);

  assert.equal(addHoursToTime('08:30', 3), '11:30');
  assert.equal(addHoursToTime('08:00', 7.5), '15:30');
  assert.equal(addHoursToTime('22:00', 5), '23:45');
});

test('buildMonthCalendarGrid and buildWeekCalendarDays group logs onto exact calendar dates', async () => {
  const { buildMonthCalendarGrid, buildWeekCalendarDays, shiftMonth } = await import('./timesheetLogic.ts');
  const grid = buildMonthCalendarGrid(2026, 11, SAMPLE_LOGS, '2026-12-10'); // December 2026
  assert.ok(grid.length === 35 || grid.length === 42);
  const dec10 = grid.find((c) => c.dateIso === '2026-12-10');
  assert.ok(dec10);
  assert.equal(dec10.isToday, true);
  assert.equal(dec10.logs.length, 1);
  assert.equal(dec10.totalHours, 3);

  const dec08 = grid.find((c) => c.dateIso === '2026-12-08');
  assert.ok(dec08);
  assert.equal(dec08.logs.length, 1);
  assert.equal(dec08.totalHours, 4.5);

  const week = buildWeekCalendarDays('2026-12-10', SAMPLE_LOGS, '2026-12-10');
  assert.equal(week.length, 7);
  assert.equal(week[0].dateIso, '2026-12-07'); // Monday
  assert.equal(week[6].dateIso, '2026-12-13'); // Sunday
  assert.equal(week[3].totalHours, 3); // Thursday Dec 10

  assert.deepEqual(shiftMonth(2026, 11, 1), { year: 2027, month: 0 });
  assert.deepEqual(shiftMonth(2026, 0, -1), { year: 2025, month: 11 });
});
