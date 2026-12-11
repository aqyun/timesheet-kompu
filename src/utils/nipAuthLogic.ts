import crypto from 'node:crypto';
import { EMPLOYEES, type EmployeeDirectoryRecord } from '../data/employees.ts';
import { type ActiveActor, createActorFromEmployee } from './rbacLogic.ts';

export const NON_ASN_USERNAME_MAP: Record<number, string> = {};

export interface VerifiedSessionPayload {
  sub: number;
  nip: string;
  role: ActiveActor['role'];
  iat: number;
  exp: number;
  jti: string;
}

export function normalizeNipInput(raw: string): string {
  return raw.replace(/[\s-]+/g, '').trim();
}

/**
 * Verifies a login username against the official 55-employee Biro Komunikasi Publik registry.
 * - Accepts exact 18-digit NIP (spaces or hyphens tolerated).
 * - Rejects empty strings, '-', partial numbers, or any unregistered value.
 */
export function verifyEmployeeByNipUsername(
  rawUsername: string
): EmployeeDirectoryRecord | null {
  if (typeof rawUsername !== 'string') return null;
  const trimmed = rawUsername.trim();
  if (!trimmed || trimmed === '-' || trimmed.length > 64) {
    return null;
  }

  // Check exact 18-digit NIP match (digits only after stripping spaces/hyphens)
  const digitsOnly = normalizeNipInput(trimmed);
  if (/^\d{18}$/.test(digitsOnly)) {
    const matched = EMPLOYEES.find((emp) => {
      const empDigits = normalizeNipInput(emp.nip);
      return /^\d{18}$/.test(empDigits) && empDigits === digitsOnly;
    });
    return matched ?? null;
  }

  // Check non-ASN username mapping (for employee without 18-digit NIP)
  const lower = trimmed.toLowerCase();
  for (const [idStr, allowedUsername] of Object.entries(NON_ASN_USERNAME_MAP)) {
    if (lower === allowedUsername) {
      return EMPLOYEES.find((emp) => emp.id === Number(idStr)) ?? null;
    }
  }

  return null;
}

export function buildVerifiedActor(emp: EmployeeDirectoryRecord): ActiveActor {
  const uid = emp.nip && emp.nip !== '-' ? `nip_${normalizeNipInput(emp.nip)}` : `emp_${emp.id}`;
  return createActorFromEmployee(emp, uid);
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

export function signSessionToken(
  emp: EmployeeDirectoryRecord,
  secret: Buffer,
  ttlSeconds = 8 * 60 * 60,
  nowEpochSec = Math.floor(Date.now() / 1000)
): { token: string; payload: VerifiedSessionPayload; actor: ActiveActor } {
  const actor = buildVerifiedActor(emp);
  const payload: VerifiedSessionPayload = {
    sub: emp.id,
    nip: actor.nip || NON_ASN_USERNAME_MAP[emp.id] || String(emp.id),
    role: actor.role,
    iat: nowEpochSec,
    exp: nowEpochSec + ttlSeconds,
    jti: crypto.randomBytes(16).toString('hex')
  };

  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest();
  const encodedSig = base64UrlEncode(signature);

  return {
    token: `${encodedPayload}.${encodedSig}`,
    payload,
    actor
  };
}

export function verifySessionToken(
  token: string,
  secret: Buffer,
  revokedJtis: Set<string>,
  nowEpochSec = Math.floor(Date.now() / 1000)
): { payload: VerifiedSessionPayload; actor: ActiveActor } | null {
  if (typeof token !== 'string' || !token.includes('.')) {
    return null;
  }

  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSigBuf = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest();
  const expectedSig = base64UrlEncode(expectedSigBuf);

  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(base64UrlDecode(encodedPayload)) as VerifiedSessionPayload;
    if (
      typeof parsed.sub !== 'number' ||
      typeof parsed.exp !== 'number' ||
      typeof parsed.jti !== 'string'
    ) {
      return null;
    }

    if (parsed.exp <= nowEpochSec) {
      return null;
    }

    if (revokedJtis.has(parsed.jti)) {
      return null;
    }

    const emp = EMPLOYEES.find((e) => e.id === parsed.sub);
    if (!emp) return null;

    // Always re-derive actor & role from authoritative employee directory
    const actor = buildVerifiedActor(emp);
    return { payload: parsed, actor };
  } catch {
    return null;
  }
}

export interface RateLimitEntry {
  failures: number;
  resetAtMs: number;
}

export function checkLoginRateLimit(
  store: Map<string, RateLimitEntry>,
  clientKey: string,
  nowMs = Date.now(),
  maxAttempts = 20,
  windowMs = 15 * 60 * 1000
): { allowed: boolean; retryAfterSec: number } {
  const existing = store.get(clientKey);
  if (!existing || existing.resetAtMs <= nowMs) {
    return { allowed: true, retryAfterSec: 0 };
  }
  if (existing.failures >= maxAttempts) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAtMs - nowMs) / 1000))
    };
  }
  return { allowed: true, retryAfterSec: 0 };
}

export function recordFailedLoginAttempt(
  store: Map<string, RateLimitEntry>,
  clientKey: string,
  nowMs = Date.now(),
  windowMs = 15 * 60 * 1000
): void {
  const existing = store.get(clientKey);
  if (!existing || existing.resetAtMs <= nowMs) {
    store.set(clientKey, { failures: 1, resetAtMs: nowMs + windowMs });
  } else {
    existing.failures += 1;
  }
}

export function clearFailedLoginAttempts(
  store: Map<string, RateLimitEntry>,
  clientKey: string
): void {
  store.delete(clientKey);
}
