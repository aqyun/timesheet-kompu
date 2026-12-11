import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeedTimeLogs, getTodayIso } from '../data/seedLogs.ts';
import { getEmployeeById } from '../data/employees.ts';
import { buildVerifiedActor } from './nipAuthLogic.ts';
import {
  createSeedHistoryEvents,
  filterApprovalHistoryForActor,
  filterSubmissionHistoryForActor,
  groupHistoryByDateOrdered
} from './historyLogic.ts';

test('Seed history generates per-employee submission history and per-approver ACC history', () => {
  const seedLogs = createSeedTimeLogs('seed-biro-kp');
  const events = createSeedHistoryEvents(seedLogs);

  // Staf Aqyun (id 21) should have her submission event in Riwayat Pengajuan
  const aqyun = buildVerifiedActor(getEmployeeById(21)!);
  const aqyunSubs = filterSubmissionHistoryForActor(events, aqyun);
  assert.ok(aqyunSubs.length >= 1);
  assert.equal(aqyunSubs[0].targetEmployeeName, aqyun.nama);

  // Staf Aqyun should have zero ACC/revisi events
  const aqyunApprovals = filterApprovalHistoryForActor(events, aqyun);
  assert.equal(aqyunApprovals.length, 0);

  // Ketua Tim TIM-02 (Erwin Alimudin, id 6) approved Avifah's seed log
  const erwin = buildVerifiedActor(getEmployeeById(6)!);
  const erwinApprovals = filterApprovalHistoryForActor(events, erwin);
  assert.ok(erwinApprovals.length >= 1);
  assert.equal(erwinApprovals[0].action, 'disetujui');
});

test('groupHistoryByDateOrdered groups history events newest date first with accurate counts', () => {
  const today = getTodayIso();
  const seedLogs = createSeedTimeLogs('seed-biro-kp');
  const events = createSeedHistoryEvents(seedLogs);
  const grouped = groupHistoryByDateOrdered(events, today);

  assert.ok(grouped.length >= 2);
  // Strictly newest date first
  for (let i = 1; i < grouped.length; i += 1) {
    assert.ok(grouped[i - 1].dateIso > grouped[i].dateIso);
  }
  assert.equal(grouped[0].isToday, grouped[0].dateIso === today);
  const totalGrouped = grouped.reduce((s, g) => s + g.events.length, 0);
  assert.equal(totalGrouped, events.length);
});
