import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Building2,
  CalendarDays,
  ClipboardList,
  FileSpreadsheet,
  History,
  Home,
  KeyRound,
  Menu,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  X
} from 'lucide-react';
import { DivisionId, LogStatus, TeamId } from './data/organization';
import { getTodayIso } from './data/seedLogs';
import { LogHistoryEvent } from './utils/historyLogic';
import {
  ActiveActor,
  canApproveLog,
  canDeleteLog,
  canEditLog,
  canRevokeApproval,
  isApproverRole
} from './utils/rbacLogic';
import {
  computeBureauMetrics,
  computeUnitAggregates,
  filterTimeLogs,
  LogAttachment,
  LogFilters,
  TimeLogEntry
} from './utils/timesheetLogic';
import { AttachmentApiProvider } from './components/Attachments';
import { ActiveTab, Sidebar } from './components/Sidebar';
import { LoginGateView } from './components/LoginGateView';
import { OverviewView } from './components/OverviewView';
import { CalendarLogView } from './components/CalendarLogView';
import { LogsTableView } from './components/LogsTableView';
import { HistoryView } from './components/HistoryView';
import { StructureView } from './components/StructureView';
import { ReportsView } from './components/ReportsView';
import { LogFormModal } from './components/LogFormModal';
import { LogDetailModal } from './components/LogDetailModal';
import { InterventionLogSummary } from './components/InterventionLogSummary';
import { ChangePasswordModal } from './components/ChangePasswordModal';

const THEME_STORAGE_KEY = 'logkerja_pkp_theme_v1';

const DEFAULT_FILTERS: LogFilters = {
  search: '',
  divisionId: 'all',
  teamId: 'all',
  status: 'all',
  dateScope: 'all'
};

const TAB_HEADER_META: Record<
  ActiveTab,
  { label: string; icon: React.ComponentType<{ className?: string }> }
> = {
  overview: { label: 'Beranda', icon: Home },
  calendar: { label: 'Kalender Log', icon: CalendarDays },
  logs: { label: 'Log & Output', icon: ClipboardList },
  history: { label: 'Riwayat', icon: History },
  structure: { label: 'Struktur Biro', icon: Building2 },
  reports: { label: 'Rekap & Ekspor', icon: FileSpreadsheet }
};

function readInitialTheme(): 'light' | 'dark' {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore
  }
  return 'light';
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => readInitialTheme());
  const [calendarFocusDate, setCalendarFocusDate] = useState<string>(getTodayIso());
  const globalSearchRef = useRef<HTMLInputElement>(null);

  // Server-verified NIP + Password session (Bearer token strictly in JS memory, never localStorage)
  const [defaultPasswordMode, setDefaultPasswordMode] = useState<'env' | 'nip8'>('nip8');
  const [nipToken, setNipToken] = useState<string | null>(null);
  const [activeActor, setActiveActor] = useState<ActiveActor | null>(null);
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Change password & revision note modal state
  const [changePasswordModalOpen, setChangePasswordModalOpen] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [revisionTargetLog, setRevisionTargetLog] = useState<TimeLogEntry | null>(null);
  const [revisionNote, setRevisionNote] = useState('');
  const [isSubmittingRevision, setIsSubmittingRevision] = useState(false);

  // Fetch public default password hint mode once on mount
  useEffect(() => {
    let active = true;
    fetch('/api/auth/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { defaultPasswordMode?: 'env' | 'nip8' } | null) => {
        if (
          active &&
          (data?.defaultPasswordMode === 'env' || data?.defaultPasswordMode === 'nip8')
        ) {
          setDefaultPasswordMode(data.defaultPasswordMode);
        }
      })
      .catch(() => {
        // Default fallback 'nip8'
      });
    return () => {
      active = false;
    };
  }, []);

  // Sync Tailwind v4 .dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore
    }
  }, [theme]);

  // Reset viewport scroll on tab switch so banners and headers stay aligned
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [activeTab]);

  // Cmd+K / Ctrl+K shortcut for global search
  useEffect(() => {
    if (!activeActor) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        globalSearchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeActor]);

  // Data State
  const [isSyncing, setIsSyncing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [logs, setLogs] = useState<TimeLogEntry[]>([]);
  const [mySubmissionHistory, setMySubmissionHistory] = useState<LogHistoryEvent[]>([]);
  const [myApprovalHistory, setMyApprovalHistory] = useState<LogHistoryEvent[]>([]);
  const [filters, setFilters] = useState<LogFilters>(DEFAULT_FILTERS);

  // Drawer & Modal State
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [editingLog, setEditingLog] = useState<TimeLogEntry | null>(null);
  const [inspectingLogId, setInspectingLogId] = useState<string | null>(null);
  const [presetDivisionId, setPresetDivisionId] = useState<DivisionId | undefined>(undefined);
  const [presetTeamId, setPresetTeamId] = useState<TeamId | undefined>(undefined);
  const [presetWorkDate, setPresetWorkDate] = useState<string | undefined>(undefined);
  const [presetActivityText, setPresetActivityText] = useState<string | undefined>(undefined);
  const [presetEmployeeName, setPresetEmployeeName] = useState<string | undefined>(undefined);
  const [presetEmployeeNip, setPresetEmployeeNip] = useState<string | undefined>(undefined);

  // Notification banner
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showNotice = useCallback((type: 'success' | 'error', text: string) => {
    setNotice({ type, text });
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  // Authenticated fetch helper using in-memory Bearer token
  const authFetch = useCallback(
    async (url: string, init: RequestInit = {}) => {
      if (!nipToken) {
        throw new Error('Sesi NIP belum aktif.');
      }
      const headers = new Headers(init.headers);
      headers.set('Authorization', `Bearer ${nipToken}`);
      if (init.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      const response = await fetch(url, { ...init, headers });
      if (response.status === 401) {
        setNipToken(null);
        setActiveActor(null);
        setMustChangePassword(false);
        setLogs([]);
        setMySubmissionHistory([]);
        setMyApprovalHistory([]);
        setLoginError('Sesi Anda telah berakhir. Silakan masuk ulang dengan NIP dan password.');
      }
      return response;
    },
    [nipToken]
  );

  const loadLogActivity = useCallback(
    async (logId: string): Promise<LogHistoryEvent[]> => {
      const res = await authFetch(`/api/logs/${encodeURIComponent(logId)}/activity`);
      if (!res.ok) throw new Error('Gagal memuat log aktivitas.');
      const data = (await res.json()) as { events?: LogHistoryEvent[] };
      return Array.isArray(data.events) ? data.events : [];
    },
    [authFetch]
  );

  const attachmentApi = useMemo(
    () => ({
      upload: async (file: File): Promise<LogAttachment> => {
        const res = await authFetch('/api/attachments', {
          method: 'POST',
          headers: {
            'Content-Type': file.type,
            'X-File-Name': encodeURIComponent(file.name)
          },
          body: file
        });
        const data = (await res.json().catch(() => ({}))) as {
          attachment?: LogAttachment;
          error?: string;
        };
        if (!res.ok || !data.attachment) throw new Error(data.error || 'gagal diunggah');
        return data.attachment;
      },
      fetchBlob: async (id: string): Promise<Blob> => {
        const res = await authFetch(`/api/attachments/${encodeURIComponent(id)}`);
        if (!res.ok) throw new Error('Lampiran gagal dimuat.');
        return res.blob();
      }
    }),
    [authFetch]
  );

  const loadServerHistory = useCallback(async (token: string) => {
    try {
      const res = await fetch('/api/history', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        mySubmissions?: LogHistoryEvent[];
        myApprovals?: LogHistoryEvent[];
      };
      setMySubmissionHistory(Array.isArray(data.mySubmissions) ? data.mySubmissions : []);
      setMyApprovalHistory(Array.isArray(data.myApprovals) ? data.myApprovals : []);
    } catch {
      // Ignore transient history refresh failure
    }
  }, []);

  const loadServerLogs = useCallback(
    async (token: string) => {
      setIsSyncing(true);
      try {
        const [logsRes, historyRes] = await Promise.all([
          fetch('/api/logs', { headers: { Authorization: `Bearer ${token}` } }),
          fetch('/api/history', { headers: { Authorization: `Bearer ${token}` } })
        ]);
        if (!logsRes.ok) {
          throw new Error('Gagal memuat log harian dari server.');
        }
        const logsData = (await logsRes.json()) as { logs: TimeLogEntry[] };
        setLogs(Array.isArray(logsData.logs) ? logsData.logs : []);

        if (historyRes.ok) {
          const histData = (await historyRes.json()) as {
            mySubmissions?: LogHistoryEvent[];
            myApprovals?: LogHistoryEvent[];
          };
          setMySubmissionHistory(
            Array.isArray(histData.mySubmissions) ? histData.mySubmissions : []
          );
          setMyApprovalHistory(Array.isArray(histData.myApprovals) ? histData.myApprovals : []);
        }
      } catch {
        showNotice('error', 'Gagal memuat daftar log harian pegawai.');
      } finally {
        setIsSyncing(false);
      }
    },
    [showNotice]
  );

  const handleNipLogin = async (username: string, password: string) => {
    setIsLoggingIn(true);
    setLoginError(null);
    try {
      const res = await fetch('/api/auth/nip-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = (await res.json()) as {
        token?: string;
        actor?: ActiveActor;
        mustChangePassword?: boolean;
        error?: string;
      };
      if (!res.ok || !data.token || !data.actor) {
        setLoginError(
          data.error ||
            'NIP atau password tidak sesuai. Pastikan akun Anda terdaftar di Biro Komunikasi Publik.'
        );
        return;
      }

      setNipToken(data.token);
      setActiveActor(data.actor);
      setMustChangePassword(Boolean(data.mustChangePassword));
      setActiveTab('overview');
      setFilters(DEFAULT_FILTERS);
      setInspectingLogId(null);

      await loadServerLogs(data.token);
      showNotice('success', `Selamat datang, ${data.actor.nama.replace(/\.$/, '')}.`);
    } catch {
      setLoginError('Gagal menghubungi layanan autentikasi. Coba lagi sebentar.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogoutNip = async () => {
    const currentToken = nipToken;
    setNipToken(null);
    setActiveActor(null);
    setMustChangePassword(false);
    setLogs([]);
    setMySubmissionHistory([]);
    setMyApprovalHistory([]);
    setInspectingLogId(null);
    setLogModalOpen(false);
    setChangePasswordModalOpen(false);
    setRevisionTargetLog(null);
    setEditingLog(null);
    setMobileMenuOpen(false);
    setLoginError(null);
    if (currentToken) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${currentToken}` }
        });
      } catch {
        // Ignore network error during logout
      }
    }
  };

  const handleChangePassword = async (
    currentPassword: string,
    newPassword: string
  ): Promise<string | null> => {
    setIsChangingPassword(true);
    try {
      const res = await authFetch('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword })
      });
      const data = (await res.json()) as {
        token?: string;
        actor?: ActiveActor;
        mustChangePassword?: boolean;
        error?: string;
      };
      if (!res.ok || !data.token) {
        return data.error || 'Gagal memperbarui password.';
      }
      setNipToken(data.token);
      if (data.actor) setActiveActor(data.actor);
      setMustChangePassword(Boolean(data.mustChangePassword));
      setChangePasswordModalOpen(false);
      showNotice('success', 'Password berhasil diperbarui. Akun Anda kini lebih aman.');
      return null;
    } catch {
      return 'Gagal menghubungi server untuk memperbarui password.';
    } finally {
      setIsChangingPassword(false);
    }
  };

  const sortedLogs = useMemo(() => {
    return [...logs].sort((a, b) => {
      if (a.workDate !== b.workDate) return b.workDate.localeCompare(a.workDate);
      return b.startTime.localeCompare(a.startTime);
    });
  }, [logs]);

  const filteredLogs = useMemo(
    () => filterTimeLogs(sortedLogs, filters, getTodayIso()),
    [sortedLogs, filters]
  );

  const inspectingLog = useMemo(
    () => (inspectingLogId ? sortedLogs.find((item) => item.id === inspectingLogId) ?? null : null),
    [inspectingLogId, sortedLogs]
  );

  const metrics = useMemo(() => computeBureauMetrics(sortedLogs), [sortedLogs]);
  const unitAggregates = useMemo(() => computeUnitAggregates(sortedLogs), [sortedLogs]);

  // Strict NIP + Password Login Gate — block all unauthenticated access
  if (!activeActor || !nipToken) {
    return (
      <LoginGateView
        theme={theme}
        defaultPasswordMode={defaultPasswordMode}
        isSubmitting={isLoggingIn}
        errorMessage={loginError}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        onSubmitCredentials={handleNipLogin}
        onClearError={() => setLoginError(null)}
      />
    );
  }

  const handleOpenNewLog = (opts?: {
    divisionId?: DivisionId;
    teamId?: TeamId;
    workDate?: string;
    activityText?: string;
    employeeName?: string;
    employeeNip?: string;
  }) => {
    const staffOnly = activeActor.role === 'pegawai';
    setEditingLog(null);
    setPresetDivisionId(
      staffOnly ? activeActor.divisionId : (opts?.divisionId ?? activeActor.divisionId)
    );
    setPresetTeamId(staffOnly ? activeActor.teamId : (opts?.teamId ?? activeActor.teamId));
    setPresetWorkDate(opts?.workDate);
    setPresetActivityText(opts?.activityText);
    setPresetEmployeeName(staffOnly ? activeActor.nama : (opts?.employeeName ?? activeActor.nama));
    setPresetEmployeeNip(staffOnly ? activeActor.nip : (opts?.employeeNip ?? activeActor.nip));
    setLogModalOpen(true);
  };

  const handleEditLog = (log: TimeLogEntry) => {
    if (!canEditLog(activeActor, log, false)) {
      showNotice(
        'error',
        'Anda hanya dapat mengubah log milik sendiri yang belum berstatus Disetujui.'
      );
      return;
    }
    setEditingLog(log);
    setPresetDivisionId(undefined);
    setPresetTeamId(undefined);
    setPresetWorkDate(undefined);
    setPresetActivityText(undefined);
    setPresetEmployeeName(undefined);
    setPresetEmployeeNip(undefined);
    setLogModalOpen(true);
  };

  const handleSaveLog = async (
    payload: {
      employeeName: string;
      employeeNip: string;
      divisionId: DivisionId;
      teamId: TeamId;
      workDate: string;
      startTime: string;
      endTime: string;
      durationHours: number;
      activityDescription: string;
      outputCategory: string;
      outputTitle: string;
      outputQuantity: number;
      outputUnit: string;
      evidenceUrl: string;
      attachmentIds: string[];
      notes: string;
      status: LogStatus;
    },
    editingId: string | null
  ) => {
    setIsSaving(true);

    const safePayload =
      activeActor.role === 'pegawai'
        ? {
            ...payload,
            employeeName: activeActor.nama,
            employeeNip: activeActor.nip,
            divisionId: activeActor.divisionId,
            teamId: activeActor.teamId,
            status:
              payload.status === 'disetujui' || payload.status === 'revisi'
                ? ('diajukan' as LogStatus)
                : payload.status
          }
        : activeActor.role !== 'admin' &&
            (payload.status === 'disetujui' || payload.status === 'revisi')
          ? { ...payload, status: 'diajukan' as LogStatus }
          : payload;

    try {
      if (editingId) {
        const res = await authFetch(`/api/logs/${encodeURIComponent(editingId)}`, {
          method: 'PUT',
          body: JSON.stringify(safePayload)
        });
        const data = (await res.json()) as { log?: TimeLogEntry; error?: string };
        if (!res.ok || !data.log) {
          throw new Error(data.error || 'Gagal menyimpan perubahan log.');
        }
        setLogs((prev) => prev.map((item) => (item.id === editingId ? data.log! : item)));
        void loadServerHistory(nipToken);
        showNotice('success', 'Perubahan log harian berhasil disimpan.');
      } else {
        const res = await authFetch('/api/logs', {
          method: 'POST',
          body: JSON.stringify(safePayload)
        });
        const data = (await res.json()) as { log?: TimeLogEntry; error?: string };
        if (!res.ok || !data.log) {
          throw new Error(data.error || 'Gagal mencatat log harian.');
        }
        setLogs((prev) => [data.log!, ...prev]);
        void loadServerHistory(nipToken);
        showNotice('success', 'Log harian & output baru berhasil dicatat.');
      }
      setLogModalOpen(false);
      setEditingLog(null);
    } catch (err) {
      showNotice(
        'error',
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan log harian. Periksa hak akses dan isian formulir.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const commitStatusUpdate = async (
    log: TimeLogEntry,
    nextStatus: LogStatus,
    note?: string
  ) => {
    const isRevokeAction = log.status === 'disetujui' && nextStatus === 'diajukan';
    const isApprovalAction = nextStatus === 'disetujui' || nextStatus === 'revisi';
    if (isRevokeAction && !canRevokeApproval(activeActor, log, false)) {
      showNotice('error', 'Akses ditolak. Persetujuan hanya dapat dibatalkan oleh pimpinan yang berwenang ACC.');
      return;
    }

    if (isApprovalAction && !canApproveLog(activeActor, log, false)) {
      showNotice(
        'error',
        'Akses ditolak. ACC hanya dapat dilakukan oleh Ketua Tim, Kepala Bagian, Kasubbag TU, atau Kepala Biro sesuai unit kerja.'
      );
      return;
    }

    if (!isRevokeAction && !isApprovalAction && !canEditLog(activeActor, log, false)) {
      showNotice('error', 'Anda tidak memiliki izin mengubah status log ini.');
      return;
    }

    try {
      const res = await authFetch(`/api/logs/${encodeURIComponent(log.id)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus, note: note?.trim() || undefined })
      });
      const data = (await res.json()) as { log?: TimeLogEntry; error?: string };
      if (!res.ok || !data.log) {
        throw new Error(data.error || 'Gagal memperbarui status log.');
      }
      setLogs((prev) => prev.map((item) => (item.id === log.id ? data.log! : item)));
      void loadServerHistory(nipToken);

      const statusText = isRevokeAction
        ? `Persetujuan log "${log.outputTitle}" dibatalkan. Log kembali menunggu persetujuan.`
        : nextStatus === 'disetujui'
          ? `Log "${log.outputTitle}" telah disetujui (ACC).`
          : nextStatus === 'revisi'
            ? `Log "${log.outputTitle}" ditandai Perlu Intervensi.`
            : `Log "${log.outputTitle}" berhasil diajukan untuk ACC.`;
      showNotice('success', statusText);
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Gagal memperbarui status log.');
    }
  };

  const handleUpdateStatus = async (log: TimeLogEntry, nextStatus: LogStatus) => {
    if (nextStatus === 'revisi' && canApproveLog(activeActor, log, false)) {
      setRevisionTargetLog(log);
      setRevisionNote('');
      return;
    }
    await commitStatusUpdate(log, nextStatus);
  };

  const handleConfirmRevision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revisionTargetLog) return;
    setIsSubmittingRevision(true);
    try {
      await commitStatusUpdate(revisionTargetLog, 'revisi', revisionNote);
      setRevisionTargetLog(null);
      setRevisionNote('');
    } finally {
      setIsSubmittingRevision(false);
    }
  };

  const handleDeleteLog = async (log: TimeLogEntry) => {
    if (!canDeleteLog(activeActor, log, false)) {
      showNotice(
        'error',
        'Anda hanya dapat menghapus log milik sendiri yang belum berstatus Disetujui.'
      );
      return;
    }

    try {
      const res = await authFetch(`/api/logs/${encodeURIComponent(log.id)}`, {
        method: 'DELETE'
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        throw new Error(data.error || 'Gagal menghapus log.');
      }
      setLogs((prev) => prev.filter((item) => item.id !== log.id));
      void loadServerHistory(nipToken);
      if (inspectingLogId === log.id) {
        setInspectingLogId(null);
      }
      showNotice('success', `Log "${log.outputTitle}" berhasil dihapus.`);
    } catch (err) {
      showNotice(
        'error',
        err instanceof Error
          ? err.message
          : 'Gagal menghapus log. Log yang sudah disetujui hanya dapat dihapus oleh admin.'
      );
    }
  };

  const handleFilterByTeam = (divisionId: DivisionId, teamId: TeamId) => {
    setFilters({
      ...DEFAULT_FILTERS,
      divisionId,
      teamId
    });
    setActiveTab('logs');
  };

  const handleQuickFilterDivision = (divisionId: DivisionId) => {
    setFilters({
      ...DEFAULT_FILTERS,
      divisionId,
      teamId: 'all'
    });
    setActiveTab('logs');
  };

  const handleOpenCalendarDate = (dateIso?: string) => {
    if (dateIso) setCalendarFocusDate(dateIso);
    setActiveTab('calendar');
  };

  const ActiveHeaderMeta = TAB_HEADER_META[activeTab];
  const ActiveHeaderIcon = ActiveHeaderMeta.icon;
  const totalHistoryBadgeCount = isApproverRole(activeActor.role)
    ? mySubmissionHistory.length + myApprovalHistory.length
    : mySubmissionHistory.length;

  return (
    <AttachmentApiProvider api={attachmentApi}>
    <div className="min-h-screen flex bg-canvas dark:bg-night-950 text-neutral-900 dark:text-slate-100 transition-colors duration-200">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onQuickFilterDivision={handleQuickFilterDivision}
        onNewLog={() => handleOpenNewLog()}
        onFocusSearch={() => globalSearchRef.current?.focus()}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        activeActor={activeActor}
        mustChangePassword={mustChangePassword}
        onOpenChangePassword={() => setChangePasswordModalOpen(true)}
        onLogoutNip={handleLogoutNip}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        totalLogsCount={sortedLogs.length}
        historyCount={totalHistoryBadgeCount}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Airy Top Bar */}
        <header className="h-14 bg-white/85 dark:bg-night-950/85 backdrop-blur-md border-b border-neutral-200/75 dark:border-slate-800/80 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-1.5 -ml-1.5 text-neutral-600 dark:text-slate-300 hover:text-neutral-950 dark:hover:text-white rounded-lg hover:bg-neutral-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <ActiveHeaderIcon className="w-4 h-4 text-neutral-500 dark:text-slate-400 shrink-0 hidden sm:block" />
            <p className="text-sm font-semibold text-neutral-900 dark:text-white truncate">
              {ActiveHeaderMeta.label}
            </p>
          </div>

          {/* Global Search Box */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setActiveTab('logs');
            }}
            className="hidden md:flex items-center flex-1 max-w-sm relative"
          >
            <label htmlFor="global-search-input" className="sr-only">
              Cari log harian, pegawai, atau output
            </label>
            <Search
              className="w-3.5 h-3.5 text-neutral-400 dark:text-slate-500 absolute left-3 pointer-events-none"
              aria-hidden="true"
            />
            <input
              ref={globalSearchRef}
              id="global-search-input"
              type="search"
              value={filters.search}
              onChange={(e) => {
                setFilters((prev) => ({ ...prev, search: e.target.value }));
                if (activeTab !== 'logs' && e.target.value.trim().length > 0) {
                  setActiveTab('logs');
                }
              }}
              placeholder="Cari log, pegawai, atau output..."
              className="w-full pl-8 pr-11 py-1.5 text-xs bg-neutral-100/80 dark:bg-slate-900/90 border border-neutral-200/70 dark:border-slate-800 rounded-xl text-neutral-900 dark:text-slate-100 placeholder:text-neutral-400 dark:placeholder:text-slate-500 focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-brand-500 transition-colors"
            />
            <span
              aria-hidden="true"
              className="absolute right-2.5 text-[10px] font-mono text-neutral-400 dark:text-slate-500 pointer-events-none"
            >
              ⌘K
            </span>
          </form>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleOpenNewLog()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-brand-gradient hover:brightness-110 rounded-full transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Catat Log</span>
            </button>
          </div>
        </header>

        {/* Security Announcement Banner when still using Default Password */}
        {mustChangePassword && (
          <div
            role="region"
            aria-label="Pengumuman keamanan password default"
            data-testid="default-password-banner"
            className="bg-amber-50 dark:bg-amber-950/55 border-b border-amber-200/90 dark:border-amber-800/80 px-4 sm:px-6 lg:px-8 py-2.5"
          >
            <div className="max-w-[1220px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-start sm:items-center gap-2.5 text-xs text-amber-950 dark:text-amber-100">
                <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
                <p className="leading-snug">
                  <strong className="font-semibold">Pengumuman Keamanan:</strong> Password Anda saat ini masih menggunakan password default. Segera ganti password agar akun Anda tetap aman.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setChangePasswordModalOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-amber-950 dark:text-amber-950 bg-amber-300 hover:bg-amber-400 rounded-full transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Ganti Password Sekarang</span>
              </button>
            </div>
          </div>
        )}

        {/* Feedback Toast Bar */}
        {notice && (
          <div
            role="status"
            aria-live="polite"
            className={`px-4 sm:px-6 lg:px-8 py-2.5 text-xs font-medium border-b ${
              notice.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 border-emerald-200 dark:border-emerald-900'
                : 'bg-red-50 dark:bg-red-950/60 text-red-900 dark:text-red-200 border-red-200 dark:border-red-900'
            }`}
          >
            {notice.text}
          </div>
        )}

        {/* Main Workspace Viewport */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-7 max-w-[1220px] w-full mx-auto">
          {isSyncing ? (
            <div className="space-y-4" aria-busy="true" aria-label="Memuat data timesheet">
              <div className="h-8 w-64 bg-neutral-200 dark:bg-slate-800 rounded-xl" />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-28 bg-white dark:bg-night-900 border border-neutral-200 dark:border-slate-800 rounded-2xl"
                  />
                ))}
              </div>
              <div className="h-72 bg-white dark:bg-night-900 border border-neutral-200 dark:border-slate-800 rounded-2xl" />
            </div>
          ) : (
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeTab === 'overview' && (
                <OverviewView
                  metrics={metrics}
                  unitAggregates={unitAggregates}
                  recentLogs={sortedLogs}
                  activeActor={activeActor}
                  isCloudMode={false}
                  onFilterByTeam={handleFilterByTeam}
                  onViewAllLogs={() => setActiveTab('logs')}
                  onOpenCalendarDate={handleOpenCalendarDate}
                  onInspectLog={(log) => setInspectingLogId(log.id)}
                  onUpdateStatus={handleUpdateStatus}
                  onQuickCreateWithText={(activityText) =>
                    handleOpenNewLog({ activityText: activityText || undefined })
                  }
                />
              )}

              {activeTab === 'calendar' && (
                <CalendarLogView
                  key={calendarFocusDate}
                  logs={sortedLogs}
                  initialSelectedDate={calendarFocusDate}
                  activeActor={activeActor}
                  isCloudMode={false}
                  onAddLogForDate={(dateIso, divisionId) =>
                    handleOpenNewLog({ workDate: dateIso, divisionId })
                  }
                  onInspectLog={(log) => setInspectingLogId(log.id)}
                  onEditLog={handleEditLog}
                  onUpdateStatus={handleUpdateStatus}
                  onDeleteLog={handleDeleteLog}
                />
              )}

              {activeTab === 'logs' && (
                <LogsTableView
                  logs={filteredLogs}
                  totalUnfilteredCount={sortedLogs.length}
                  filters={filters}
                  activeActor={activeActor}
                  isCloudMode={false}
                  onChangeFilters={setFilters}
                  onResetFilters={() => setFilters(DEFAULT_FILTERS)}
                  onInspectLog={(log) => setInspectingLogId(log.id)}
                  onEditLog={handleEditLog}
                  onUpdateStatus={handleUpdateStatus}
                  onDeleteLog={handleDeleteLog}
                  onOpenNewLog={(workDate) => handleOpenNewLog({ workDate })}
                  loadActivity={loadLogActivity}
                />
              )}

              {activeTab === 'history' && (
                <HistoryView
                  activeActor={activeActor}
                  mySubmissions={mySubmissionHistory}
                  myApprovals={myApprovalHistory}
                  logs={sortedLogs}
                  onInspectLog={(log) => setInspectingLogId(log.id)}
                  onNewLog={() => handleOpenNewLog()}
                />
              )}

              {activeTab === 'structure' && (
                <StructureView
                  unitAggregates={unitAggregates}
                  activeActor={activeActor}
                  onViewTeamLogs={handleFilterByTeam}
                  onAddLogForTeam={(divId, teamId) =>
                    handleOpenNewLog({ divisionId: divId, teamId })
                  }
                  onAddLogForEmployee={(emp) =>
                    handleOpenNewLog({
                      divisionId: emp.divisionId,
                      teamId: emp.teamId,
                      employeeName: emp.nama,
                      employeeNip: emp.nip
                    })
                  }
                />
              )}

              {activeTab === 'reports' && <ReportsView logs={sortedLogs} />}
            </motion.div>
          )}
        </main>
      </div>

      {/* Right Slide-Over Daily Log Drawer */}
      <LogFormModal
        isOpen={logModalOpen}
        editingLog={editingLog}
        presetDivisionId={presetDivisionId}
        presetTeamId={presetTeamId}
        presetWorkDate={presetWorkDate}
        presetActivityText={presetActivityText}
        presetEmployeeName={presetEmployeeName}
        presetEmployeeNip={presetEmployeeNip}
        activeActor={activeActor}
        isSaving={isSaving}
        onClose={() => {
          setLogModalOpen(false);
          setEditingLog(null);
        }}
        onSubmit={handleSaveLog}
      />

      {/* Read-Only / Approver Log Detail Slide-Over */}
      <LogDetailModal
        log={inspectingLog}
        canApprove={inspectingLog ? canApproveLog(activeActor, inspectingLog, false) : false}
        canRevoke={inspectingLog ? canRevokeApproval(activeActor, inspectingLog, false) : false}
        canEdit={inspectingLog ? canEditLog(activeActor, inspectingLog, false) : false}
        onClose={() => setInspectingLogId(null)}
        onEdit={handleEditLog}
        onUpdateStatus={handleUpdateStatus}
        loadActivity={loadLogActivity}
      />

      {/* Change Password Modal */}
      <ChangePasswordModal
        isOpen={changePasswordModalOpen}
        activeActor={activeActor}
        mustChangePassword={mustChangePassword}
        isSubmitting={isChangingPassword}
        onClose={() => setChangePasswordModalOpen(false)}
        onSubmit={handleChangePassword}
      />

      {/* Revision Note Dialog for Approvers */}
      {revisionTargetLog && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="revision-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-neutral-950/45 backdrop-blur-xs"
            onClick={() => setRevisionTargetLog(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-lg max-h-full flex flex-col bg-white dark:bg-night-900 border border-neutral-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden">
            <div className="shrink-0 px-5 py-4 border-b border-neutral-100 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <RotateCcw className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
                <h2
                  id="revision-dialog-title"
                  className="text-sm font-bold text-neutral-950 dark:text-white truncate"
                >
                  Catatan Permintaan Intervensi
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setRevisionTargetLog(null)}
                aria-label="Tutup dialog intervensi"
                className="p-1 text-neutral-400 hover:text-neutral-900 dark:hover:text-white rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmRevision} className="flex flex-col min-h-0">
              <div className="min-h-0 overflow-y-auto p-5 space-y-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-400 dark:text-slate-500 mb-1.5">
                  Kegiatan yang akan diintervensi
                </p>
                <InterventionLogSummary log={revisionTargetLog} />
              </div>
              <div>
                <label
                  htmlFor="revision-note-textarea"
                  className="block text-xs font-semibold text-neutral-700 dark:text-slate-300 mb-1.5"
                >
                  Alasan / Arahan Perbaikan
                </label>
                <textarea
                  id="revision-note-textarea"
                  rows={3}
                  maxLength={300}
                  value={revisionNote}
                  onChange={(e) => setRevisionNote(e.target.value)}
                  placeholder="Contoh: Mohon lengkapi tautan bukti dukung dan rincian volume output."
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-900 border border-neutral-300 dark:border-slate-700 rounded-xl text-neutral-950 dark:text-white focus:outline-none focus:border-rose-400 focus:ring-2 focus:ring-rose-100 dark:focus:ring-rose-500/20"
                />
              </div>
              </div>
              <div className="shrink-0 px-5 py-3 border-t border-neutral-100 dark:border-slate-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRevisionTargetLog(null)}
                  className="px-4 py-2 text-xs font-semibold text-neutral-600 dark:text-slate-300 hover:bg-neutral-100 dark:hover:bg-slate-800 rounded-full transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingRevision}
                  className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-full transition-colors disabled:opacity-60"
                >
                  {isSubmittingRevision ? 'Mengirim...' : 'Kirim Intervensi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
    </AttachmentApiProvider>
  );
}
