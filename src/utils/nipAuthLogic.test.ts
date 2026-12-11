import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  buildVerifiedActor,
  checkLoginRateLimit,
  clearFailedLoginAttempts,
  recordFailedLoginAttempt,
  signSessionToken,
  verifyEmployeeByNipUsername,
  verifySessionToken
} from './nipAuthLogic.ts';

test('verifyEmployeeByNipUsername authenticates registered NIPs (plain and spaced) and derives exact role', () => {
  // Kepala Biro
  const kabiro = verifyEmployeeByNipUsername('197905172002122002');
  assert.ok(kabiro);
  assert.equal(kabiro.nama, 'Yenita Sari, S.H., M.H.');
  assert.equal(buildVerifiedActor(kabiro).role, 'kepala-biro');

  // Kepala Bagian I (with spaces)
  const kabag1 = verifyEmployeeByNipUsername('19820521 200604 1 002');
  assert.ok(kabag1);
  assert.equal(kabag1.nama, 'Rendhi Mirad, S.Sos., M.S.E.');
  assert.equal(buildVerifiedActor(kabag1).role, 'kabag');

  // Ketua Tim TIM-01
  const kt1 = verifyEmployeeByNipUsername('198504232025211049');
  assert.ok(kt1);
  assert.equal(kt1.nama, 'Refly Saprilaturyandi, S.Kom.');
  assert.equal(buildVerifiedActor(kt1).role, 'ketua-tim');

  // Staf Biasa
  const staf = verifyEmployeeByNipUsername('200205302025062010');
  assert.ok(staf);
  assert.equal(staf.nama, 'Aqyun Rista Maulidin, S.Tr.Kom.');
  assert.equal(buildVerifiedActor(staf).role, 'pegawai');
});

test('verifyEmployeeByNipUsername strictly rejects random, partial, empty, dash, removed non-bureau, or malformed usernames', () => {
  const invalidInputs = [
    '',
    '   ',
    '-',
    '12345',
    '123456789012345678',
    '000000000000000000',
    '199511272025061006', // Removed non-bureau personnel (Yogi Andre Pakpahan)
    'adolfus.manuel', // Removed non-bureau personnel (Adolfus Manuel)
    'admin',
    'yenita.sari',
    '19790517200212200', // 17 digits
    '1979051720021220029', // 19 digits
    '{"$gt": ""}',
    '197905172002122002; DROP TABLE users;'
  ];

  for (const input of invalidInputs) {
    assert.equal(
      verifyEmployeeByNipUsername(input),
      null,
      `Expected "${input}" to be rejected`
    );
  }
});

test('HMAC session token signs, verifies, rejects tampering, rejects expiration, and respects revocation', () => {
  const secret = crypto.randomBytes(32);
  const revoked = new Set<string>();
  const emp = verifyEmployeeByNipUsername('200205302025062010');
  assert.ok(emp);

  const now = 1_700_000_000;
  const { token, payload } = signSessionToken(emp, secret, 3600, now);

  // Valid token
  const verified = verifySessionToken(token, secret, revoked, now + 100);
  assert.ok(verified);
  assert.equal(verified.actor.nama, 'Aqyun Rista Maulidin, S.Tr.Kom.');
  assert.equal(verified.actor.role, 'pegawai');

  // Tampered payload rejected
  const [rawPayload, sig] = token.split('.');
  const forgedPayload = Buffer.from(
    JSON.stringify({ ...payload, sub: 0, role: 'kepala-biro' })
  )
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
  assert.equal(verifySessionToken(`${forgedPayload}.${sig}`, secret, revoked, now + 100), null);

  // Tampered signature rejected
  assert.equal(verifySessionToken(`${rawPayload}.invalidSig`, secret, revoked, now + 100), null);

  // Expired token rejected
  assert.equal(verifySessionToken(token, secret, revoked, now + 3601), null);

  // Revoked token rejected
  revoked.add(payload.jti);
  assert.equal(verifySessionToken(token, secret, revoked, now + 100), null);
});

test('Login rate limiter blocks repeated failed attempts and resets on success', () => {
  const store = new Map();
  const key = '10.0.0.1';
  const now = 10_000;

  for (let i = 0; i < 5; i += 1) {
    assert.equal(checkLoginRateLimit(store, key, now, 5, 60_000).allowed, true);
    recordFailedLoginAttempt(store, key, now, 60_000);
  }

  const blocked = checkLoginRateLimit(store, key, now + 1000, 5, 60_000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 59);

  // Window expiry allows again
  assert.equal(checkLoginRateLimit(store, key, now + 61_000, 5, 60_000).allowed, true);

  // Clear resets immediately
  clearFailedLoginAttempts(store, key);
  assert.equal(checkLoginRateLimit(store, key, now + 1000, 5, 60_000).allowed, true);
});
