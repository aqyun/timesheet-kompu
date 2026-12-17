import crypto from 'node:crypto';
import type { EmployeeDirectoryRecord } from '../data/employees.ts';
import type { TeamId } from '../data/organization.ts';
import { NON_ASN_USERNAME_MAP, normalizeNipInput } from './nipAuthLogic.ts';

export interface UserPasswordRecord {
  employeeId: number;
  saltHex: string;
  hashHex: string;
  isDefaultPassword: boolean;
  updatedAtIso: string;
  minSessionIat: number; // Tokens issued before this epoch sec are invalidated
}

export interface ResetTokenPayload {
  sub: number;
  purpose: 'password-reset';
  iat: number;
  exp: number;
  jti: string;
}

const SCRYPT_KEYLEN = 64;
const MIN_PASSWORD_LENGTH = 8;

/**
 * Derives an employee's initial default password when no custom password is set yet:
 * - If DEFAULT_USER_PASSWORD env var is configured (non-empty), uses that value.
 * - Otherwise uses the first 8 digits of the employee's NIP (YYYYMMDD), or their
 *   registered non-ASN username if the employee has no 18-digit NIP.
 */
export function getInitialDefaultPassword(
  emp: EmployeeDirectoryRecord,
  envDefaultPassword?: string
): string {
  const configured = typeof envDefaultPassword === 'string' ? envDefaultPassword.trim() : '';
  // development: sandi pendek boleh, supaya uji coba mudah
  if (configured.length >= MIN_PASSWORD_LENGTH || (configured && process.env.NODE_ENV !== 'production')) {
    return configured;
  }
  const digits = normalizeNipInput(emp.nip);
  if (/^\d{18}$/.test(digits)) {
    return digits.slice(0, 8);
  }
  return NON_ASN_USERNAME_MAP[emp.id] ?? `pkp${String(emp.id).padStart(5, '0')}`;
}

export function hashPassword(password: string, saltHex?: string): { saltHex: string; hashHex: string } {
  const salt = saltHex ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN);
  return {
    saltHex: salt,
    hashHex: derived.toString('hex')
  };
}

export function verifyPasswordHash(
  password: string,
  saltHex: string,
  expectedHashHex: string
): boolean {
  if (typeof password !== 'string' || !saltHex || !expectedHashHex) {
    return false;
  }
  try {
    const actual = crypto.scryptSync(password, saltHex, SCRYPT_KEYLEN);
    const expected = Buffer.from(expectedHashHex, 'hex');
    if (actual.length !== expected.length) return false;
    return crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export function createInitialPasswordRecord(
  emp: EmployeeDirectoryRecord,
  envDefaultPassword?: string
): UserPasswordRecord {
  const initialPw = getInitialDefaultPassword(emp, envDefaultPassword);
  const { saltHex, hashHex } = hashPassword(initialPw);
  return {
    employeeId: emp.id,
    saltHex,
    hashHex,
    isDefaultPassword: true,
    updatedAtIso: new Date().toISOString(),
    minSessionIat: 0
  };
}

export function validateNewPassword(
  newPassword: string,
  emp: EmployeeDirectoryRecord,
  envDefaultPassword?: string
): { valid: boolean; error?: string } {
  if (typeof newPassword !== 'string') {
    return { valid: false, error: 'Password baru wajib diisi.' };
  }
  const trimmed = newPassword.trim();
  if (trimmed.length < MIN_PASSWORD_LENGTH) {
    return {
      valid: false,
      error: `Password baru minimal ${MIN_PASSWORD_LENGTH} karakter.`
    };
  }
  if (trimmed.length > 72) {
    return { valid: false, error: 'Password baru maksimal 72 karakter.' };
  }
  const defaultPw = getInitialDefaultPassword(emp, envDefaultPassword);
  if (trimmed === defaultPw) {
    return {
      valid: false,
      error: 'Password baru tidak boleh sama dengan password default awal.'
    };
  }
  const nipDigits = normalizeNipInput(emp.nip);
  if (nipDigits && trimmed === nipDigits) {
    return {
      valid: false,
      error: 'Password baru tidak boleh sama dengan nomor NIP Anda.'
    };
  }
  return { valid: true };
}

/**
 * Verifies 3-factor employee directory identity for self-service Forgot Password:
 * NIP/username + Golongan Ruang + Unit/Tim Kerja must all match the official record.
 */
export function verifyForgotPasswordIdentity(
  emp: EmployeeDirectoryRecord,
  providedGol: string,
  providedTeamId: TeamId
): boolean {
  const normProvidedGol = providedGol.trim().toLowerCase();
  const normActualGol = emp.gol.trim().toLowerCase();
  return normProvidedGol === normActualGol && providedTeamId === emp.teamId;
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf8');
}

export function signResetToken(
  employeeId: number,
  secret: Buffer,
  ttlSeconds = 10 * 60,
  nowEpochSec = Math.floor(Date.now() / 1000)
): { token: string; payload: ResetTokenPayload } {
  const payload: ResetTokenPayload = {
    sub: employeeId,
    purpose: 'password-reset',
    iat: nowEpochSec,
    exp: nowEpochSec + ttlSeconds,
    jti: crypto.randomBytes(16).toString('hex')
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const sig = crypto.createHmac('sha256', secret).update(encodedPayload).digest();
  return {
    token: `${encodedPayload}.${base64UrlEncode(sig)}`,
    payload
  };
}

export function verifyResetToken(
  token: string,
  secret: Buffer,
  usedResetJtis: Set<string>,
  nowEpochSec = Math.floor(Date.now() / 1000)
): ResetTokenPayload | null {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = base64UrlEncode(
    crypto.createHmac('sha256', secret).update(encodedPayload).digest()
  );
  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(base64UrlDecode(encodedPayload)) as ResetTokenPayload;
    if (
      parsed.purpose !== 'password-reset' ||
      typeof parsed.sub !== 'number' ||
      typeof parsed.exp !== 'number' ||
      typeof parsed.jti !== 'string'
    ) {
      return null;
    }
    if (parsed.exp <= nowEpochSec || usedResetJtis.has(parsed.jti)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
