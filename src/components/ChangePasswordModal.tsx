import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldAlert,
  X
} from 'lucide-react';
import { ActiveActor } from '../utils/rbacLogic';

interface ChangePasswordModalProps {
  isOpen: boolean;
  activeActor: ActiveActor;
  mustChangePassword: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (currentPassword: string, newPassword: string) => Promise<string | null>;
}

export function ChangePasswordModal({
  isOpen,
  activeActor,
  mustChangePassword,
  isSubmitting,
  onClose,
  onSubmit
}: ChangePasswordModalProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowCurrent(false);
      setShowNew(false);
      setShowConfirm(false);
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword.trim()) {
      setError('Masukkan password saat ini terlebih dahulu.');
      return;
    }
    if (newPassword.trim().length < 8) {
      setError('Password baru minimal harus 8 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Konfirmasi password baru tidak sama.');
      return;
    }
    if (currentPassword.trim() === newPassword.trim()) {
      setError('Password baru harus berbeda dari password saat ini.');
      return;
    }

    setError(null);
    const serverErr = await onSubmit(currentPassword, newPassword);
    if (serverErr) {
      setError(serverErr);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-password-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        className="fixed inset-0 bg-neutral-950/45 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-md bg-white dark:bg-night-900 border border-neutral-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-neutral-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-brand-50 dark:bg-brand-500/15 text-brand-600 dark:text-brand-300 inline-flex items-center justify-center shrink-0">
              <KeyRound className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2
                id="change-password-title"
                className="text-sm font-bold text-neutral-950 dark:text-white truncate"
              >
                Perbarui Password Akun
              </h2>
              <p className="text-[11px] text-neutral-500 dark:text-slate-400 truncate">
                {activeActor.nama}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela ganti password"
            className="p-1.5 text-neutral-400 hover:text-neutral-900 dark:hover:text-white rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} noValidate className="p-6 space-y-4">
          {mustChangePassword && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/90 dark:border-amber-800/70 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
              <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <span className="leading-relaxed">
                Akun Anda masih menggunakan password default. Gunakan kombinasi huruf, angka, atau simbol minimal 8 karakter.
              </span>
            </div>
          )}

          <div>
            <label
              htmlFor="current-password-input"
              className="block text-xs font-semibold text-neutral-700 dark:text-slate-300 mb-1.5"
            >
              Password Saat Ini
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-neutral-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="current-password-input"
                type={showCurrent ? 'text' : 'password'}
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => {
                  setCurrentPassword(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Masukkan password yang aktif saat ini"
                className="w-full pl-9 pr-10 py-2.5 text-sm bg-neutral-50 dark:bg-slate-900 border border-neutral-300 dark:border-slate-700 rounded-xl text-neutral-950 dark:text-white focus:outline-none focus:border-brand-500"
              />
              <button
                type="button"
                onClick={() => setShowCurrent((v) => !v)}
                aria-label={showCurrent ? 'Sembunyikan password saat ini' : 'Tampilkan password saat ini'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-slate-200"
              >
                {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="new-password-input"
              className="block text-xs font-semibold text-neutral-700 dark:text-slate-300 mb-1.5"
            >
              Password Baru
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-neutral-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="new-password-input"
                type={showNew ? 'text' : 'password'}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Minimal 8 karakter (bukan password default / NIP)"
                className="w-full pl-9 pr-10 py-2.5 text-sm bg-neutral-50 dark:bg-slate-900 border border-neutral-300 dark:border-slate-700 rounded-xl text-neutral-950 dark:text-white focus:outline-none focus:border-brand-500"
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                aria-label={showNew ? 'Sembunyikan password baru' : 'Tampilkan password baru'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-slate-200"
              >
                {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="confirm-password-input"
              className="block text-xs font-semibold text-neutral-700 dark:text-slate-300 mb-1.5"
            >
              Konfirmasi Password Baru
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-neutral-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="confirm-password-input"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Ulangi password baru"
                className="w-full pl-9 pr-10 py-2.5 text-sm bg-neutral-50 dark:bg-slate-900 border border-neutral-300 dark:border-slate-700 rounded-xl text-neutral-950 dark:text-white focus:outline-none focus:border-brand-500"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                aria-label={showConfirm ? 'Sembunyikan konfirmasi password' : 'Tampilkan konfirmasi password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-slate-200"
              >
                {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200/90 dark:border-red-900/70 flex items-start gap-2 text-xs text-red-800 dark:text-red-200"
            >
              <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-neutral-600 dark:text-slate-300 hover:bg-neutral-100 dark:hover:bg-slate-800 rounded-full transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 text-xs font-semibold text-white bg-brand-gradient hover:brightness-110 rounded-full transition-colors disabled:opacity-60"
            >
              {isSubmitting ? 'Menyimpan...' : 'Simpan Password Baru'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
