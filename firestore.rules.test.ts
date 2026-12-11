import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = fs.existsSync(path.resolve('firestore.rules'))
  ? path.resolve('firestore.rules')
  : path.resolve('DRAFT_firestore.rules');
const rulesContent = fs.readFileSync(rulesPath, 'utf-8');

test('Dirty Dozen #1: Global default-deny safety net and strict hasOnly key allowlisting exist', () => {
  assert.match(rulesContent, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
  assert.match(rulesContent, /data\.keys\(\)\.hasAll\(/);
  assert.match(rulesContent, /data\.keys\(\)\.hasOnly\(/);
  assert.match(rulesContent, /affectedKeys\(\)\.hasOnly\(/);
});

test('Dirty Dozen #2 & #11: Ownership integrity and server timestamp immutability enforced', () => {
  assert.match(rulesContent, /incoming\(\)\.ownerId == request\.auth\.uid/);
  assert.match(rulesContent, /incoming\(\)\.ownerId == existing\(\)\.ownerId/);
  assert.match(rulesContent, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesContent, /incoming\(\)\.createdAt == existing\(\)\.createdAt/);
  assert.match(rulesContent, /incoming\(\)\.updatedAt == request\.time/);
});

test('Dirty Dozen #3: Admin check strictly requires verified email', () => {
  assert.match(rulesContent, /function isVerifiedEmail\(\)[\s\S]*request\.auth\.token\.email_verified == true/);
  assert.match(rulesContent, /function isAdmin\(\)[\s\S]*isVerifiedEmail\(\)/);
});

test('Dirty Dozen #4 & #5: Self-assigned admin role and role escalation are blocked', () => {
  assert.match(rulesContent, /userId == request\.auth\.uid && incoming\(\)\.role == 'pegawai'/);
  assert.match(rulesContent, /incoming\(\)\.role == existing\(\)\.role/);
});

test('Dirty Dozen #6: Structural division-to-team mapping enforces 2 Bagian (8 Tim) + 1 Subbagian TU', () => {
  const requiredTeams = [
    'tim-media-sosial',
    'tim-peliputan-publikasi',
    'tim-ppid',
    'tim-pelayanan-publik',
    'tim-hubungan-media',
    'tim-strategi-monitoring',
    'tim-hubungan-antar-lembaga',
    'tim-dokumentasi-jafung',
    'subbag-tata-usaha'
  ];
  for (const teamId of requiredTeams) {
    assert.ok(rulesContent.includes(`'${teamId}'`), `Missing teamId ${teamId} in rules`);
  }
  assert.match(rulesContent, /isValidDivisionAndTeam\(data\.divisionId, data\.teamId\)/);
});

test('Dirty Dozen #7 & #8: Terminal state locking on disetujui and self-approval prevention', () => {
  assert.match(rulesContent, /incoming\(\)\.status in \['draf', 'diajukan'\]/);
  assert.match(rulesContent, /existing\(\)\.status != 'disetujui'/);
});

test('Dirty Dozen #9 & #10: Path ID hardening and explicit string size limits on every string field', () => {
  assert.match(rulesContent, /function isValidId\(id\)/);
  assert.match(rulesContent, /data\.activityDescription\.size\(\) <= 400/);
  assert.match(rulesContent, /data\.outputTitle\.size\(\) <= 200/);
  assert.match(rulesContent, /data\.evidenceUrl\.size\(\) <= 300/);
});

test('Dirty Dozen #12: PII isolation on /users and bureau-scoped verified list query enforcement on /timeLogs', () => {
  assert.match(rulesContent, /match \/users\/\{userId\}[\s\S]*allow get: if isSignedIn\(\) && isValidId\(userId\) && \(userId == request\.auth\.uid \|\| isAdmin\(\)\);/);
  assert.match(rulesContent, /match \/timeLogs\/\{logId\}[\s\S]*allow list: if \(\s*isVerifiedEmail\(\) &&\s*resource\.data\.divisionId in \['bagian-1', 'bagian-2', 'subbag-tu'\]/);
});

test('Hierarchical ACC RBAC: Only Ketua Tim, Kasubbag TU, Kepala Bagian, Kepala Biro, or Admin can approve/revise logs', () => {
  assert.match(rulesContent, /function isApproverForLog\(targetDivisionId, targetTeamId\)/);
  assert.match(rulesContent, /currentUserDoc\(\)\.role == 'kepala-biro'/);
  assert.match(rulesContent, /currentUserDoc\(\)\.role == 'kabag' && currentUserDoc\(\)\.divisionId == targetDivisionId/);
  assert.match(rulesContent, /currentUserDoc\(\)\.role == 'kasubbag' && targetDivisionId == 'subbag-tu'/);
  assert.match(rulesContent, /currentUserDoc\(\)\.role == 'ketua-tim' && currentUserDoc\(\)\.teamId == targetTeamId/);
  assert.match(rulesContent, /existing\(\)\.ownerId != request\.auth\.uid/);
  assert.match(rulesContent, /incoming\(\)\.status in \['disetujui', 'revisi'\]/);
});

