import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  type DivisionId,
  type LogStatus,
  type TeamId,
  TEAMS
} from './src/data/organization.ts';
import {
  type EmployeeDirectoryRecord,
  getEmployeeById
} from './src/data/employees.ts';
import { createSeedTimeLogs, getTodayIso } from './src/data/seedLogs.ts';
import {
  type ActiveActor,
  canApproveLog,
  canDeleteLog,
  canEditLog,
  isApproverRole
} from './src/utils/rbacLogic.ts';
import {
  type TimeLogEntry,
  type TimeLogFormInput,
  validateTimeLogInput
} from './src/utils/timesheetLogic.ts';
import {
  type RateLimitEntry,
  checkLoginRateLimit,
  clearFailedLoginAttempts,
  recordFailedLoginAttempt,
  signSessionToken,
  verifyEmployeeByNipUsername,
  verifySessionToken
} from './src/utils/nipAuthLogic.ts';
import {
  type UserPasswordRecord,
  createInitialPasswordRecord,
  hashPassword,
  signResetToken,
  validateNewPassword,
  verifyForgotPasswordIdentity,
  verifyPasswordHash,
  verifyResetToken
} from './src/utils/passwordAuthLogic.ts';
import {
  type HistoryActionType,
  type LogHistoryEvent,
  createSeedHistoryEvents,
  filterApprovalHistoryForActor,
  filterSubmissionHistoryForActor
} from './src/utils/historyLogic.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// Ephemeral CSPRNG fallback when SESSION_SECRET is unset (never hardcoded)
const SESSION_SECRET = process.env.SESSION_SECRET
  ? Buffer.from(process.env.SESSION_SECRET, 'utf8')
  : crypto.randomBytes(32);

const ENV_DEFAULT_PASSWORD = (process.env.DEFAULT_USER_PASSWORD ?? '').trim();
const DEFAULT_PASSWORD_MODE: 'env' | 'nip8' =
  ENV_DEFAULT_PASSWORD.length >= 8 ? 'env' : 'nip8';

const revokedJtis = new Set<string>();
const usedResetJtis = new Set<string>();
const loginRateLimits = new Map<string, RateLimitEntry>();
const passwordStore = new Map<number, UserPasswordRecord>();

// Server-authoritative timesheet & audit history stores
let timeLogsStore: TimeLogEntry[] = createSeedTimeLogs('seed-biro-kp');
let historyEventsStore: LogHistoryEvent[] = createSeedHistoryEvents(timeLogsStore);

const VALID_TEAM_IDS: ReadonlySet<string> = new Set(TEAMS.map((t) => t.id));
const VALID_STATUSES: ReadonlySet<LogStatus> = new Set([
  'draf',
  'diajukan',
  'disetujui',
  'revisi'
]);

interface AuthenticatedRequest extends Request {
  actor?: ActiveActor;
  sessionJti?: string;
}

function getOrInitPasswordRecord(emp: EmployeeDirectoryRecord): UserPasswordRecord {
  const existing = passwordStore.get(emp.id);
  if (existing) return existing;
  const created = createInitialPasswordRecord(emp, ENV_DEFAULT_PASSWORD);
  passwordStore.set(emp.id, created);
  return created;
}

function recordHistoryEvent(params: {
  log: TimeLogEntry;
  action: HistoryActionType;
  actor: ActiveActor;
  note: string;
}): void {
  const nowIso = new Date().toISOString();
  const event: LogHistoryEvent = {
    id: `hist_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    logId: params.log.id,
    workDate: params.log.workDate,
    actionDate: getTodayIso(),
    timestampIso: nowIso,
    action: params.action,
    actorUid: params.actor.uid,
    actorName: params.actor.nama,
    actorRole: params.actor.role,
    targetEmployeeName: params.log.employeeName,
    divisionId: params.log.divisionId,
    teamId: params.log.teamId,
    outputTitle: params.log.outputTitle,
    durationHours: params.log.durationHours,
    outputQuantity: params.log.outputQuantity,
    outputUnit: params.log.outputUnit,
    note: params.note.trim().slice(0, 300)
  };
  historyEventsStore = [event, ...historyEventsStore];
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) {
    return null;
  }
  const token = header.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

function requireNipAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Sesi tidak ditemukan. Silakan masuk menggunakan NIP terdaftar.' });
    return;
  }

  const verified = verifySessionToken(token, SESSION_SECRET, revokedJtis);
  if (!verified) {
    res.status(401).json({ error: 'Sesi tidak valid atau telah berakhir. Silakan masuk ulang.' });
    return;
  }

  // Invalidate older tokens issued before the user's most recent password change/reset
  const pwRecord = passwordStore.get(verified.payload.sub);
  if (pwRecord && verified.payload.iat < pwRecord.minSessionIat) {
    res.status(401).json({ error: 'Password telah diperbarui. Silakan masuk kembali.' });
    return;
  }

  req.actor = verified.actor;
  req.sessionJti = verified.payload.jti;
  next();
}

function sortLogsNewestFirst(items: TimeLogEntry[]): TimeLogEntry[] {
  return [...items].sort((a, b) => {
    if (a.workDate !== b.workDate) return b.workDate.localeCompare(a.workDate);
    return b.startTime.localeCompare(a.startTime);
  });
}

function parseLogBody(body: unknown, actor: ActiveActor): TimeLogFormInput | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return null;
  }
  const b = body as Record<string, unknown>;
  const isStaff = actor.role === 'pegawai';
  const rawStatus =
    typeof b.status === 'string' && VALID_STATUSES.has(b.status as LogStatus)
      ? (b.status as LogStatus)
      : 'diajukan';

  // Enforce server-side staff identity lock & prevent self-approval during create/edit
  const safeStatus: LogStatus =
    actor.role !== 'admin' && (rawStatus === 'disetujui' || rawStatus === 'revisi')
      ? 'diajukan'
      : rawStatus;

  return {
    employeeName: isStaff ? actor.nama : String(b.employeeName ?? '').trim().slice(0, 100),
    employeeNip: isStaff ? actor.nip : String(b.employeeNip ?? '').trim().slice(0, 24),
    divisionId: isStaff ? actor.divisionId : (String(b.divisionId ?? '') as DivisionId),
    teamId: isStaff ? actor.teamId : (String(b.teamId ?? '') as TeamId),
    workDate: String(b.workDate ?? '').trim(),
    startTime: String(b.startTime ?? '').trim(),
    endTime: String(b.endTime ?? '').trim(),
    activityDescription: String(b.activityDescription ?? '').trim().slice(0, 400),
    outputCategory: String(b.outputCategory ?? '').trim().slice(0, 80),
    outputTitle: String(b.outputTitle ?? '').trim().slice(0, 200),
    outputQuantity:
      typeof b.outputQuantity === 'number' || typeof b.outputQuantity === 'string'
        ? b.outputQuantity
        : 1,
    outputUnit: String(b.outputUnit ?? '').trim().slice(0, 40),
    evidenceUrl: String(b.evidenceUrl ?? '').trim().slice(0, 300),
    notes: String(b.notes ?? '').trim().slice(0, 300),
    status: safeStatus
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // Public auth mode hint (never exposes any secret or NIP)
  app.get('/api/auth/config', (_req: Request, res: Response) => {
    res.json({ defaultPasswordMode: DEFAULT_PASSWORD_MODE });
  });

  // 1. NIP + Password Login (scrypt-verified on server, rate-limited)
  app.post('/api/auth/nip-login', (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    const rateCheck = checkLoginRateLimit(loginRateLimits, clientIp);
    if (!rateCheck.allowed) {
      res.setHeader('Retry-After', String(rateCheck.retryAfterSec));
      res.status(429).json({
        error: `Terlalu banyak percobaan gagal. Silakan coba lagi dalam ${Math.ceil(rateCheck.retryAfterSec / 60)} menit.`
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const rawUsername = typeof body?.username === 'string' ? body.username : '';
    const rawPassword = typeof body?.password === 'string' ? body.password : '';

    const employee = verifyEmployeeByNipUsername(rawUsername);
    if (!employee || !rawPassword) {
      recordFailedLoginAttempt(loginRateLimits, clientIp);
      res.status(401).json({
        error:
          'NIP atau password tidak sesuai. Pastikan akun Anda terdaftar di Biro Komunikasi Publik Kementerian PKP.'
      });
      return;
    }

    const pwRecord = getOrInitPasswordRecord(employee);
    const passwordMatches = verifyPasswordHash(
      rawPassword,
      pwRecord.saltHex,
      pwRecord.hashHex
    );

    if (!passwordMatches) {
      recordFailedLoginAttempt(loginRateLimits, clientIp);
      res.status(401).json({
        error:
          'NIP atau password tidak sesuai. Pastikan akun Anda terdaftar di Biro Komunikasi Publik Kementerian PKP.'
      });
      return;
    }

    clearFailedLoginAttempts(loginRateLimits, clientIp);
    const { token, actor } = signSessionToken(employee, SESSION_SECRET);
    res.json({
      token,
      actor,
      mustChangePassword: pwRecord.isDefaultPassword
    });
  });

  // 2. Verify Active Bearer Session
  app.get('/api/auth/me', requireNipAuth, (req: AuthenticatedRequest, res: Response) => {
    const emp =
      typeof req.actor?.employeeId === 'number'
        ? getEmployeeById(req.actor.employeeId)
        : undefined;
    const pwRecord = emp ? getOrInitPasswordRecord(emp) : null;
    res.json({
      actor: req.actor,
      mustChangePassword: pwRecord ? pwRecord.isDefaultPassword : false
    });
  });

  // 3. Change Password (Authenticated)
  app.post('/api/auth/change-password', requireNipAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.actor!;
    const emp =
      typeof actor.employeeId === 'number' ? getEmployeeById(actor.employeeId) : undefined;
    if (!emp) {
      res.status(404).json({ error: 'Data pegawai tidak ditemukan.' });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const currentPassword = typeof body?.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';

    const existingRecord = getOrInitPasswordRecord(emp);
    if (!verifyPasswordHash(currentPassword, existingRecord.saltHex, existingRecord.hashHex)) {
      res.status(400).json({ error: 'Password saat ini tidak sesuai.' });
      return;
    }

    const policy = validateNewPassword(newPassword, emp, ENV_DEFAULT_PASSWORD);
    if (!policy.valid) {
      res.status(400).json({ error: policy.error });
      return;
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const { saltHex, hashHex } = hashPassword(newPassword.trim());
    passwordStore.set(emp.id, {
      employeeId: emp.id,
      saltHex,
      hashHex,
      isDefaultPassword: false,
      updatedAtIso: new Date().toISOString(),
      minSessionIat: nowSec
    });

    // Issue fresh token so current user stays signed in while old tokens become invalid
    if (req.sessionJti) {
      revokedJtis.add(req.sessionJti);
    }
    const { token: nextToken, actor: refreshedActor } = signSessionToken(
      emp,
      SESSION_SECRET,
      8 * 60 * 60,
      nowSec
    );

    res.json({
      token: nextToken,
      actor: refreshedActor,
      mustChangePassword: false
    });
  });

  // 4. Forgot Password — Step 1: 3-Factor Directory Verification (NIP + Golongan + Tim Kerja)
  app.post('/api/auth/forgot-password/verify', (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    const rateCheck = checkLoginRateLimit(loginRateLimits, clientIp);
    if (!rateCheck.allowed) {
      res.setHeader('Retry-After', String(rateCheck.retryAfterSec));
      res.status(429).json({
        error: `Terlalu banyak percobaan gagal. Silakan coba lagi dalam ${Math.ceil(rateCheck.retryAfterSec / 60)} menit.`
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const rawUsername = typeof body?.username === 'string' ? body.username : '';
    const rawGol = typeof body?.gol === 'string' ? body.gol : '';
    const rawTeamId = typeof body?.teamId === 'string' ? body.teamId : '';

    const emp = verifyEmployeeByNipUsername(rawUsername);
    if (
      !emp ||
      !VALID_TEAM_IDS.has(rawTeamId) ||
      !verifyForgotPasswordIdentity(emp, rawGol, rawTeamId as TeamId)
    ) {
      recordFailedLoginAttempt(loginRateLimits, clientIp);
      res.status(401).json({
        error:
          'Verifikasi identitas gagal. Pastikan NIP, Golongan, dan Tim Kerja sesuai daftar resmi pegawai Biro KP.'
      });
      return;
    }

    clearFailedLoginAttempts(loginRateLimits, clientIp);
    const { token: resetToken } = signResetToken(emp.id, SESSION_SECRET);
    res.json({
      resetToken,
      employeeName: emp.nama
    });
  });

  // 5. Forgot Password — Step 2: Set New Password using Single-Use Reset Token
  app.post('/api/auth/forgot-password/reset', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | undefined;
    const resetToken = typeof body?.resetToken === 'string' ? body.resetToken : '';
    const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';

    const payload = verifyResetToken(resetToken, SESSION_SECRET, usedResetJtis);
    if (!payload) {
      res.status(401).json({
        error: 'Token reset password tidak valid atau sudah kedaluwarsa. Ulangi verifikasi identitas.'
      });
      return;
    }

    const emp = getEmployeeById(payload.sub);
    if (!emp) {
      res.status(404).json({ error: 'Data pegawai tidak ditemukan.' });
      return;
    }

    const policy = validateNewPassword(newPassword, emp, ENV_DEFAULT_PASSWORD);
    if (!policy.valid) {
      res.status(400).json({ error: policy.error });
      return;
    }

    usedResetJtis.add(payload.jti);
    const nowSec = Math.floor(Date.now() / 1000);
    const { saltHex, hashHex } = hashPassword(newPassword.trim());
    passwordStore.set(emp.id, {
      employeeId: emp.id,
      saltHex,
      hashHex,
      isDefaultPassword: false,
      updatedAtIso: new Date().toISOString(),
      minSessionIat: nowSec
    });

    res.json({ ok: true });
  });

  // 6. Logout & Revoke Bearer Token
  app.post('/api/auth/logout', requireNipAuth, (req: AuthenticatedRequest, res: Response) => {
    if (req.sessionJti) {
      revokedJtis.add(req.sessionJti);
    }
    res.json({ ok: true });
  });

  // 7. History Feed (Per-user submission history + approver ACC/revisi history)
  app.get('/api/history', requireNipAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.actor!;
    const mySubmissions = filterSubmissionHistoryForActor(historyEventsStore, actor);
    const myApprovals = isApproverRole(actor.role)
      ? filterApprovalHistoryForActor(historyEventsStore, actor)
      : [];
    res.json({ mySubmissions, myApprovals });
  });

  // 8. List All Biro KP Logs
  app.get('/api/logs', requireNipAuth, (_req: AuthenticatedRequest, res: Response) => {
    res.json({ logs: sortLogsNewestFirst(timeLogsStore) });
  });

  // 9. Create New Log
  app.post('/api/logs', requireNipAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.actor!;
    const formInput = parseLogBody(req.body, actor);
    if (!formInput) {
      res.status(400).json({ error: 'Format data log tidak valid.' });
      return;
    }

    const validation = validateTimeLogInput(formInput);
    if (!validation.valid) {
      res.status(400).json({ error: 'Isian formulir belum valid.', errors: validation.errors });
      return;
    }

    const nowIso = new Date().toISOString();
    const newEntry: TimeLogEntry = {
      id: `log_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      ownerId: actor.uid,
      employeeName: formInput.employeeName,
      employeeNip: formInput.employeeNip,
      divisionId: formInput.divisionId,
      teamId: formInput.teamId,
      workDate: formInput.workDate,
      startTime: formInput.startTime,
      endTime: formInput.endTime,
      durationHours: validation.durationHours,
      activityDescription: formInput.activityDescription,
      outputCategory: formInput.outputCategory,
      outputTitle: formInput.outputTitle,
      outputQuantity: validation.parsedQuantity,
      outputUnit: formInput.outputUnit,
      evidenceUrl: formInput.evidenceUrl,
      notes: formInput.notes,
      status: formInput.status,
      createdAtIso: nowIso,
      updatedAtIso: nowIso
    };

    timeLogsStore = [newEntry, ...timeLogsStore];
    recordHistoryEvent({
      log: newEntry,
      action: newEntry.status === 'draf' ? 'dibuat' : 'diajukan',
      actor,
      note:
        newEntry.status === 'draf'
          ? 'Log harian disimpan sebagai draf.'
          : 'Log harian diajukan untuk verifikasi ACC pimpinan.'
    });

    res.status(201).json({ log: newEntry });
  });

  // 10. Update Existing Log
  app.put('/api/logs/:id', requireNipAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.actor!;
    const logId = String(req.params.id ?? '');
    const existing = timeLogsStore.find((item) => item.id === logId);
    if (!existing) {
      res.status(404).json({ error: 'Log harian tidak ditemukan.' });
      return;
    }

    if (!canEditLog(actor, existing, false)) {
      res.status(403).json({
        error: 'Anda hanya dapat mengubah log milik sendiri yang belum berstatus Disetujui.'
      });
      return;
    }

    const formInput = parseLogBody(req.body, actor);
    if (!formInput) {
      res.status(400).json({ error: 'Format data log tidak valid.' });
      return;
    }

    const validation = validateTimeLogInput(formInput);
    if (!validation.valid) {
      res.status(400).json({ error: 'Isian formulir belum valid.', errors: validation.errors });
      return;
    }

    const updated: TimeLogEntry = {
      ...existing,
      employeeName: formInput.employeeName,
      employeeNip: formInput.employeeNip,
      divisionId: formInput.divisionId,
      teamId: formInput.teamId,
      workDate: formInput.workDate,
      startTime: formInput.startTime,
      endTime: formInput.endTime,
      durationHours: validation.durationHours,
      activityDescription: formInput.activityDescription,
      outputCategory: formInput.outputCategory,
      outputTitle: formInput.outputTitle,
      outputQuantity: validation.parsedQuantity,
      outputUnit: formInput.outputUnit,
      evidenceUrl: formInput.evidenceUrl,
      notes: formInput.notes,
      status: formInput.status,
      updatedAtIso: new Date().toISOString()
    };

    timeLogsStore = timeLogsStore.map((item) => (item.id === logId ? updated : item));
    recordHistoryEvent({
      log: updated,
      action:
        existing.status !== 'diajukan' && updated.status === 'diajukan' ? 'diajukan' : 'diubah',
      actor,
      note:
        existing.status === 'revisi' && updated.status === 'diajukan'
          ? 'Log diperbaiki dan diajukan ulang untuk verifikasi ACC.'
          : 'Rincian log harian diperbarui.'
    });

    res.json({ log: updated });
  });

  // 11. Hierarchical ACC / Revision Status Update
  app.patch('/api/logs/:id/status', requireNipAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.actor!;
    const logId = String(req.params.id ?? '');
    const existing = timeLogsStore.find((item) => item.id === logId);
    if (!existing) {
      res.status(404).json({ error: 'Log harian tidak ditemukan.' });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const nextStatus = typeof body?.status === 'string' ? (body.status as LogStatus) : null;
    const actionNote = typeof body?.note === 'string' ? body.note.trim().slice(0, 300) : '';

    if (!nextStatus || !VALID_STATUSES.has(nextStatus)) {
      res.status(400).json({ error: 'Status log tidak valid.' });
      return;
    }

    const isApprovalAction = nextStatus === 'disetujui' || nextStatus === 'revisi';
    if (isApprovalAction) {
      if (!canApproveLog(actor, existing, false)) {
        res.status(403).json({
          error:
            'Akses ditolak. ACC hanya dapat dilakukan oleh Ketua Tim, Kepala Bagian, Kasubbag TU, atau Kepala Biro sesuai unit kerja.'
        });
        return;
      }
    } else if (!canEditLog(actor, existing, false)) {
      res.status(403).json({ error: 'Anda tidak memiliki izin mengubah status log ini.' });
      return;
    }

    const updated: TimeLogEntry = {
      ...existing,
      status: nextStatus,
      notes:
        nextStatus === 'revisi' && actionNote
          ? `[Revisi] ${actionNote}`.slice(0, 300)
          : existing.notes,
      updatedAtIso: new Date().toISOString()
    };
    timeLogsStore = timeLogsStore.map((item) => (item.id === logId ? updated : item));

    const historyAction: HistoryActionType =
      nextStatus === 'disetujui'
        ? 'disetujui'
        : nextStatus === 'revisi'
          ? 'revisi'
          : 'diajukan';

    const defaultNote =
      nextStatus === 'disetujui'
        ? 'Log harian dan output disetujui (ACC).'
        : nextStatus === 'revisi'
          ? 'Diminta revisi oleh pimpinan unit.'
          : 'Log diajukan kembali untuk verifikasi ACC.';

    recordHistoryEvent({
      log: updated,
      action: historyAction,
      actor,
      note: actionNote || defaultNote
    });

    res.json({ log: updated });
  });

  // 12. Delete Log
  app.delete('/api/logs/:id', requireNipAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.actor!;
    const logId = String(req.params.id ?? '');
    const existing = timeLogsStore.find((item) => item.id === logId);
    if (!existing) {
      res.status(404).json({ error: 'Log harian tidak ditemukan.' });
      return;
    }

    if (!canDeleteLog(actor, existing, false)) {
      res.status(403).json({
        error: 'Anda hanya dapat menghapus log milik sendiri yang belum berstatus Disetujui.'
      });
      return;
    }

    timeLogsStore = timeLogsStore.filter((item) => item.id !== logId);
    recordHistoryEvent({
      log: existing,
      action: 'dihapus',
      actor,
      note: 'Entri log harian dihapus oleh pemilik.'
    });

    res.json({ ok: true });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
  });

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output tidak ditemukan.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LogKerja PKP server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
