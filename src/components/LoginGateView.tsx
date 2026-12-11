import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Moon,
  ShieldCheck,
  Sun
} from 'lucide-react';
import { BUREAU_INFO, TEAMS, TeamId } from '../data/organization';
import { Select } from './Select';

interface LoginGateViewProps {
  theme: 'light' | 'dark';
  defaultPasswordMode: 'env' | 'nip8';
  isSubmitting: boolean;
  errorMessage: string | null;
  onToggleTheme: () => void;
  onSubmitCredentials: (username: string, password: string) => Promise<void> | void;
  onClearError: () => void;
}

const ACCESS_TIERS = [
  {
    index: '01.',
    title: 'Kepala Biro Komunikasi Publik',
    detail: 'Memantau capaian dan memberikan ACC lintas Bagian PPP, Bagian PDHM, dan Subbagian Tata Usaha.'
  },
  {
    index: '02.',
    title: 'Kabag PPP/PDHM, Kasubbag TU & Ketua Tim',
    detail: 'Kabag memverifikasi ACC Ketua Tim & anggota di bagiannya, sedangkan Ketua Tim memverifikasi ACC anggota timnya.'
  },
  {
    index: '03.',
    title: 'Staf / Anggota Tim',
    detail: 'Mencatat log harian dan output pribadi, memantau riwayat pengajuan, serta meninjau rekap log seluruh anggota biro.'
  }
];

const GOLONGAN_OPTIONS = ['IV/b', 'IV/a', 'III/d', 'III/b', 'III/a', 'IX', 'VII', '-'] as const;

export function LoginGateView({
  theme,
  defaultPasswordMode,
  isSubmitting,
  errorMessage,
  onToggleTheme,
  onSubmitCredentials,
  onClearError
}: LoginGateViewProps) {
  const [mode, setMode] = useState<'login' | 'forgot'>('login');

  // Login state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  // Forgot password 2-step state
  const [forgotStep, setForgotStep] = useState<1 | 2>(1);
  const [forgotNip, setForgotNip] = useState('');
  const [forgotGol, setForgotGol] = useState<string>('III/a');
  const [forgotTeamId, setForgotTeamId] = useState<TeamId>(TEAMS[0].id);
  const [forgotToken, setForgotToken] = useState<string | null>(null);
  const [verifiedName, setVerifiedName] = useState<string>('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');
  const [showResetNew, setShowResetNew] = useState(false);
  const [isForgotBusy, setIsForgotBusy] = useState(false);
  const [forgotError, setForgotError] = useState<string | null>(null);

  const displayError = localError || errorMessage;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedUser = username.trim();
    if (!cleanedUser) {
      setLocalError('Masukkan 18 digit NIP pegawai Biro Komunikasi Publik terlebih dahulu.');
      return;
    }
    if (!password) {
      setLocalError('Masukkan password akun Anda terlebih dahulu.');
      return;
    }
    setLocalError(null);
    setSuccessNotice(null);
    await onSubmitCredentials(cleanedUser, password);
  };

  const openForgotFlow = () => {
    setMode('forgot');
    setForgotStep(1);
    setForgotNip(username.trim());
    setForgotToken(null);
    setVerifiedName('');
    setResetNewPassword('');
    setResetConfirmPassword('');
    setForgotError(null);
    setLocalError(null);
    setSuccessNotice(null);
    onClearError();
  };

  const backToLogin = (noticeText?: string) => {
    setMode('login');
    setForgotStep(1);
    setForgotToken(null);
    setForgotError(null);
    setPassword('');
    if (noticeText) {
      setSuccessNotice(noticeText);
    }
  };

  const handleVerifyForgotIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = forgotNip.trim();
    if (!cleaned) {
      setForgotError('Masukkan 18 digit NIP atau username terdaftar Anda.');
      return;
    }

    setIsForgotBusy(true);
    setForgotError(null);
    try {
      const res = await fetch('/api/auth/forgot-password/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: cleaned,
          gol: forgotGol,
          teamId: forgotTeamId
        })
      });
      const data = (await res.json()) as {
        resetToken?: string;
        employeeName?: string;
        error?: string;
      };
      if (!res.ok || !data.resetToken) {
        setForgotError(
          data.error ||
            'Verifikasi identitas gagal. Pastikan NIP, Golongan, dan Tim Kerja sesuai daftar resmi.'
        );
        return;
      }

      setForgotToken(data.resetToken);
      setVerifiedName(data.employeeName || '');
      setForgotStep(2);
    } catch {
      setForgotError('Gagal menghubungi layanan verifikasi. Coba lagi sebentar.');
    } finally {
      setIsForgotBusy(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotToken) {
      setForgotError('Sesi verifikasi tidak ditemukan. Ulangi langkah pertama.');
      return;
    }
    if (resetNewPassword.trim().length < 8) {
      setForgotError('Password baru minimal harus 8 karakter.');
      return;
    }
    if (resetNewPassword !== resetConfirmPassword) {
      setForgotError('Konfirmasi password baru tidak sama.');
      return;
    }

    setIsForgotBusy(true);
    setForgotError(null);
    try {
      const res = await fetch('/api/auth/forgot-password/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resetToken: forgotToken,
          newPassword: resetNewPassword
        })
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setForgotError(data.error || 'Gagal menyimpan password baru.');
        return;
      }

      setUsername(forgotNip.trim());
      backToLogin('Password berhasil diperbarui. Silakan masuk dengan password baru Anda.');
    } catch {
      setForgotError('Gagal menghubungi layanan reset password. Coba lagi sebentar.');
    } finally {
      setIsForgotBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas dark:bg-night-950 text-neutral-900 dark:text-slate-100 flex flex-col transition-colors duration-200">
      {/* Minimal Top Bar */}
      <header className="h-16 px-6 lg:px-10 max-w-6xl w-full mx-auto flex items-center justify-between gap-6">
        <div className="flex items-center gap-2.5 min-w-0">
          <svg
            width="28"
            height="28"
            viewBox="0 0 30 30"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <defs>
              <linearGradient id="logo-grad-login" x1="0" y1="0" x2="30" y2="30" gradientUnits="userSpaceOnUse">
                <stop stopColor="#4F46E5" />
                <stop offset="0.55" stopColor="#2563EB" />
                <stop offset="1" stopColor="#06B6D4" />
              </linearGradient>
            </defs>
            <rect width="30" height="30" rx="8" fill="url(#logo-grad-login)" />
            <path d="M7.5 21V12.6L15 8L22.5 12.6V21H17.6V15.5H12.4V21H7.5Z" fill="#FFFFFF" />
            <rect x="13.6" y="17.2" width="2.8" height="3.8" fill="#A5F3FC" />
          </svg>
          <span className="font-display text-sm font-bold tracking-tight text-neutral-950 dark:text-white whitespace-nowrap shrink-0">
            LogKerja PKP
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-600 dark:text-slate-300 hover:text-neutral-950 dark:hover:text-white rounded-full border border-neutral-200/80 dark:border-slate-800 bg-white dark:bg-night-900 transition-colors whitespace-nowrap shrink-0"
        >
          {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          <span>{theme === 'dark' ? 'Terang' : 'Gelap'}</span>
        </button>
      </header>

      {/* Main Split Workspace Gate */}
      <main className="flex-1 flex items-center justify-center px-6 py-8 lg:py-12">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch"
        >
          {/* Left Editorial Institutional Briefing */}
          <section className="lg:col-span-6 order-2 lg:order-1 flex flex-col justify-between space-y-8 py-2">
            <div className="space-y-4">
              <p className="text-xs font-medium text-brand-600 dark:text-brand-300">
                {BUREAU_INFO.name} · {BUREAU_INFO.ministry}
              </p>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-neutral-950 dark:text-white leading-[1.15] [text-wrap:balance]">
                Masuk dengan NIP & Password Pegawai
              </h1>
              <p className="text-sm sm:text-[15px] text-neutral-600 dark:text-slate-400 leading-relaxed max-w-lg">
                Sistem timesheet dan logbook harian Biro Komunikasi Publik dilindungi autentikasi NIP dan password agar hanya pegawai resmi yang dapat mencatat log, meninjau riwayat, serta memberikan ACC.
              </p>
            </div>

            <div className="divide-y divide-neutral-200/80 dark:divide-slate-800/80 border-t border-b border-neutral-200/80 dark:border-slate-800/80">
              {ACCESS_TIERS.map((tier) => (
                <div key={tier.index} className="py-3.5 flex items-baseline gap-3">
                  <span className="text-xs font-mono tabular-nums font-semibold text-brand-600 dark:text-brand-300 shrink-0">
                    {tier.index}
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-sm font-semibold text-neutral-900 dark:text-slate-100">
                      {tier.title}
                    </h2>
                    <p className="text-xs text-neutral-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      {tier.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Right Auth / Forgot Password Card */}
          <section className="lg:col-span-6 order-1 lg:order-2 flex">
            <div className="w-full bg-white dark:bg-night-900 border border-neutral-200/90 dark:border-slate-800 rounded-2xl p-7 sm:p-9 flex flex-col justify-between shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              {mode === 'login' ? (
                <div className="space-y-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <h2 className="text-xl font-bold tracking-tight text-neutral-950 dark:text-white">
                        Verifikasi Akses Pegawai
                      </h2>
                      <p className="text-xs text-neutral-500 dark:text-slate-400 leading-relaxed">
                        Hak akses dan unit kerja ditetapkan otomatis berdasarkan daftar resmi 55 pegawai Biro KP.
                      </p>
                    </div>
                    <span className="w-10 h-10 rounded-xl bg-brand-50 dark:bg-brand-500/15 text-brand-600 dark:text-brand-300 inline-flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-5 h-5" />
                    </span>
                  </div>

                  {successNotice && (
                    <div
                      role="status"
                      className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/90 dark:border-emerald-900/70 flex items-start gap-2.5 text-xs text-emerald-800 dark:text-emerald-200"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{successNotice}</span>
                    </div>
                  )}

                  <form onSubmit={handleLoginSubmit} noValidate className="space-y-4">
                    <div>
                      <label
                        htmlFor="nip-login-input"
                        className="block text-xs font-semibold text-neutral-700 dark:text-slate-300 mb-1.5"
                      >
                        Username (NIP Pegawai)
                      </label>
                      <div className="relative">
                        <KeyRound
                          className="w-4 h-4 text-neutral-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                          aria-hidden="true"
                        />
                        <input
                          id="nip-login-input"
                          name="username"
                          type="text"
                          autoFocus
                          autoComplete="username"
                          spellCheck={false}
                          maxLength={40}
                          value={username}
                          onChange={(e) => {
                            setUsername(e.target.value);
                            if (localError) setLocalError(null);
                            if (errorMessage) onClearError();
                          }}
                          placeholder="Masukkan 18 digit NIP"
                          className={`w-full pl-10 pr-4 py-2.5 text-sm font-mono tabular-nums bg-neutral-50/80 dark:bg-slate-900 border rounded-xl text-neutral-950 dark:text-white placeholder:font-sans placeholder:text-neutral-400 dark:placeholder:text-slate-500 focus:outline-none focus:bg-white dark:focus:bg-slate-950 transition-colors ${
                            displayError
                              ? 'border-red-500 focus:border-red-600'
                              : 'border-neutral-300 dark:border-slate-700 focus:border-brand-500 dark:focus:border-brand-500'
                          }`}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <label
                          htmlFor="nip-password-input"
                          className="block text-xs font-semibold text-neutral-700 dark:text-slate-300"
                        >
                          Password
                        </label>
                      </div>
                      <div className="relative">
                        <Lock
                          className="w-4 h-4 text-neutral-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                          aria-hidden="true"
                        />
                        <input
                          id="nip-password-input"
                          name="password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          maxLength={128}
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            if (localError) setLocalError(null);
                            if (errorMessage) onClearError();
                          }}
                          placeholder="Masukkan password akun Anda"
                          className={`w-full pl-10 pr-10 py-2.5 text-sm bg-neutral-50/80 dark:bg-slate-900 border rounded-xl text-neutral-950 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-slate-500 focus:outline-none focus:bg-white dark:focus:bg-slate-950 transition-colors ${
                            displayError
                              ? 'border-red-500 focus:border-red-600'
                              : 'border-neutral-300 dark:border-slate-700 focus:border-brand-500 dark:focus:border-brand-500'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-slate-200"
                        >
                          {showPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                      <p className="mt-2 text-[11px] text-neutral-500 dark:text-slate-400 leading-relaxed">
                        {defaultPasswordMode === 'nip8'
                          ? 'Login pertama menggunakan password default berupa 8 digit pertama NIP Anda (YYYYMMDD). Segera ganti password setelah masuk.'
                          : 'Gunakan password default resmi yang dibagikan Admin Biro, lalu segera perbarui password setelah masuk.'}
                      </p>
                    </div>

                    {displayError && (
                      <div
                        role="alert"
                        className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200/90 dark:border-red-900/70 flex items-start gap-2.5 text-xs text-red-800 dark:text-red-200"
                      >
                        <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                        <span className="leading-relaxed">{displayError}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-brand-gradient hover:brightness-110 rounded-full transition-colors disabled:opacity-60 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
                    >
                      <span>{isSubmitting ? 'Memverifikasi akun...' : 'Verifikasi & Masuk'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>

                    <p className="text-center text-xs text-neutral-500 dark:text-slate-400">
                      <button
                        type="button"
                        onClick={openForgotFlow}
                        className="font-semibold text-brand-600 dark:text-brand-300 hover:underline"
                      >
                        Lupa password?
                      </button>
                    </p>
                  </form>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => backToLogin()}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500 dark:text-slate-400 hover:text-neutral-950 dark:hover:text-white transition-colors"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Kembali ke halaman masuk</span>
                    </button>

                    <h2 className="text-xl font-bold tracking-tight text-neutral-950 dark:text-white">
                      {forgotStep === 1 ? 'Lupa Password' : 'Atur Password Baru'}
                    </h2>
                    <p className="text-xs text-neutral-500 dark:text-slate-400 leading-relaxed">
                      {forgotStep === 1
                        ? 'Verifikasi 3 data resmi kepegawaian Anda (NIP, Golongan Ruang, dan Tim Kerja) untuk mengatur ulang password.'
                        : `Identitas terverifikasi untuk ${verifiedName.replace(/\.$/, '')}. Buat password baru minimal 8 karakter.`}
                    </p>
                  </div>

                  {forgotStep === 1 ? (
                    <form onSubmit={handleVerifyForgotIdentity} noValidate className="space-y-3.5">
                      <div>
                        <label
                          htmlFor="forgot-nip-input"
                          className="block text-xs font-semibold text-neutral-700 dark:text-slate-300 mb-1.5"
                        >
                          Username (NIP Pegawai)
                        </label>
                        <input
                          id="forgot-nip-input"
                          type="text"
                          value={forgotNip}
                          onChange={(e) => {
                            setForgotNip(e.target.value);
                            if (forgotError) setForgotError(null);
                          }}
                          placeholder="Masukkan 18 digit NIP"
                          className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-neutral-50/80 dark:bg-slate-900 border border-neutral-300 dark:border-slate-700 rounded-xl text-neutral-950 dark:text-white placeholder:font-sans focus:outline-none focus:border-brand-500"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor="forgot-gol-select"
                            className="block text-xs font-semibold text-neutral-700 dark:text-slate-300 mb-1.5"
                          >
                            Golongan Ruang
                          </label>
                          <Select
                            id="forgot-gol-select"
                            value={forgotGol}
                            onChange={(e) => {
                              setForgotGol(e.target.value);
                              if (forgotError) setForgotError(null);
                            }}
                            className="w-full px-3 py-2.5 text-sm bg-neutral-50/80 dark:bg-slate-900 border border-neutral-300 dark:border-slate-700 rounded-xl text-neutral-950 dark:text-white focus:outline-none focus:border-brand-500"
                          >
                            {GOLONGAN_OPTIONS.map((g) => (
                              <option key={g} value={g}>
                                {g === '-' ? 'Non-ASN (-)' : `Golongan ${g}`}
                              </option>
                            ))}
                          </Select>
                        </div>

                        <div>
                          <label
                            htmlFor="forgot-team-select"
                            className="block text-xs font-semibold text-neutral-700 dark:text-slate-300 mb-1.5"
                          >
                            Tim Kerja / Unit
                          </label>
                          <Select
                            id="forgot-team-select"
                            value={forgotTeamId}
                            onChange={(e) => {
                              setForgotTeamId(e.target.value as TeamId);
                              if (forgotError) setForgotError(null);
                            }}
                            className="w-full px-3 py-2.5 text-sm bg-neutral-50/80 dark:bg-slate-900 border border-neutral-300 dark:border-slate-700 rounded-xl text-neutral-950 dark:text-white focus:outline-none focus:border-brand-500"
                          >
                            {TEAMS.map((team) => (
                              <option key={team.id} value={team.id}>
                                {team.shortName}
                              </option>
                            ))}
                          </Select>
                        </div>
                      </div>

                      {forgotError && (
                        <div
                          role="alert"
                          className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200/90 dark:border-red-900/70 flex items-start gap-2 text-xs text-red-800 dark:text-red-200"
                        >
                          <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                          <span>{forgotError}</span>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={isForgotBusy}
                        className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-brand-gradient hover:brightness-110 rounded-full transition-colors disabled:opacity-60"
                      >
                        <span>{isForgotBusy ? 'Memverifikasi data...' : 'Verifikasi Identitas'}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleResetPasswordSubmit} noValidate className="space-y-3.5">
                      <div>
                        <label
                          htmlFor="reset-new-password-input"
                          className="block text-xs font-semibold text-neutral-700 dark:text-slate-300 mb-1.5"
                        >
                          Password Baru
                        </label>
                        <div className="relative">
                          <input
                            id="reset-new-password-input"
                            type={showResetNew ? 'text' : 'password'}
                            autoComplete="new-password"
                            value={resetNewPassword}
                            onChange={(e) => {
                              setResetNewPassword(e.target.value);
                              if (forgotError) setForgotError(null);
                            }}
                            placeholder="Minimal 8 karakter"
                            className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-neutral-50/80 dark:bg-slate-900 border border-neutral-300 dark:border-slate-700 rounded-xl text-neutral-950 dark:text-white focus:outline-none focus:border-brand-500"
                          />
                          <button
                            type="button"
                            onClick={() => setShowResetNew((v) => !v)}
                            aria-label={showResetNew ? 'Sembunyikan password baru' : 'Tampilkan password baru'}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-slate-200"
                          >
                            {showResetNew ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="reset-confirm-password-input"
                          className="block text-xs font-semibold text-neutral-700 dark:text-slate-300 mb-1.5"
                        >
                          Konfirmasi Password Baru
                        </label>
                        <input
                          id="reset-confirm-password-input"
                          type={showResetNew ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={resetConfirmPassword}
                          onChange={(e) => {
                            setResetConfirmPassword(e.target.value);
                            if (forgotError) setForgotError(null);
                          }}
                          placeholder="Ulangi password baru"
                          className="w-full px-3.5 py-2.5 text-sm bg-neutral-50/80 dark:bg-slate-900 border border-neutral-300 dark:border-slate-700 rounded-xl text-neutral-950 dark:text-white focus:outline-none focus:border-brand-500"
                        />
                      </div>

                      {forgotError && (
                        <div
                          role="alert"
                          className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200/90 dark:border-red-900/70 flex items-start gap-2 text-xs text-red-800 dark:text-red-200"
                        >
                          <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                          <span>{forgotError}</span>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={isForgotBusy}
                        className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-brand-gradient hover:brightness-110 rounded-full transition-colors disabled:opacity-60"
                      >
                        <span>{isForgotBusy ? 'Menyimpan password...' : 'Simpan Password Baru'}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </form>
                  )}
                </div>
              )}

              <div className="mt-8 pt-5 border-t border-neutral-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-500 dark:text-slate-400">
                <span>Akses internal Biro KP</span>
                <span className="font-mono tabular-nums whitespace-nowrap shrink-0">
                  Bagian PPP · Bagian PDHM · Subbag TU
                </span>
              </div>
            </div>
          </section>
        </motion.div>
      </main>
    </div>
  );
}
