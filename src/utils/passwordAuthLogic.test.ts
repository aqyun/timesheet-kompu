import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { getEmployeeById } from '../data/employees.ts';
import {
  createInitialPasswordRecord,
  getInitialDefaultPassword,
  hashPassword,
  signResetToken,
  validateNewPassword,
  verifyForgotPasswordIdentity,
  verifyPasswordHash,
  verifyResetToken
} from './passwordAuthLogic.ts';

test('Initial default password derives from 8-digit NIP prefix or configured env var and hashes with scrypt', () => {
  const staf = getEmployeeById(21)!; // Aqyun Rista Maulidin, NIP 200205302025062010
  assert.equal(getInitialDefaultPassword(staf), '20020530');
  assert.equal(getInitialDefaultPassword(staf, 'CustomPkp#2026'), 'CustomPkp#2026');

  const record = createInitialPasswordRecord(staf);
  assert.equal(record.isDefaultPassword, true);
  assert.equal(verifyPasswordHash('20020530', record.saltHex, record.hashHex), true);
  assert.equal(verifyPasswordHash('wrongpass', record.saltHex, record.hashHex), false);
});

test('validateNewPassword enforces minimum length and blocks default password or full NIP', () => {
  const staf = getEmployeeById(21)!;
  assert.equal(validateNewPassword('1234567', staf).valid, false);
  assert.equal(validateNewPassword('20020530', staf).valid, false);
  assert.equal(validateNewPassword('200205302025062010', staf).valid, false);
  assert.equal(validateNewPassword('BiroKP#2026!', staf).valid, true);

  const hashed = hashPassword('BiroKP#2026!');
  assert.equal(verifyPasswordHash('BiroKP#2026!', hashed.saltHex, hashed.hashHex), true);
});

test('Forgot password 3-factor identity check and single-use reset token enforce strict verification', () => {
  const staf = getEmployeeById(21)!; // gol III/a, subbag-tata-usaha
  assert.equal(verifyForgotPasswordIdentity(staf, 'III/a', 'subbag-tata-usaha'), true);
  assert.equal(verifyForgotPasswordIdentity(staf, 'IV/b', 'subbag-tata-usaha'), false);
  assert.equal(verifyForgotPasswordIdentity(staf, 'III/a', 'tim-media-sosial'), false);

  const secret = crypto.randomBytes(32);
  const used = new Set<string>();
  const now = 1_700_000_000;
  const { token, payload } = signResetToken(staf.id, secret, 600, now);

  const verified = verifyResetToken(token, secret, used, now + 60);
  assert.ok(verified);
  assert.equal(verified.sub, staf.id);

  // Expired token fails
  assert.equal(verifyResetToken(token, secret, used, now + 601), null);

  // Single-use enforcement fails after jti marked used
  used.add(payload.jti);
  assert.equal(verifyResetToken(token, secret, used, now + 60), null);
});
