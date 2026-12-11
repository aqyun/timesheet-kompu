import React from 'react';
import {
  Building2,
  CalendarDays,
  ClipboardList,
  FileSpreadsheet,
  FolderKanban,
  History,
  Home,
  KeyRound,
  LogOut,
  Moon,
  Plus,
  Search,
  ShieldCheck,
  Sun,
  X
} from 'lucide-react';
import { DIVISIONS, DivisionId, getTeamById } from '../data/organization';
import {
  ActiveActor,
  getApprovalScopeSummary,
  getRoleLabel,
  isApproverRole
} from '../utils/rbacLogic';

export type ActiveTab =
  | 'overview'
  | 'calendar'
  | 'logs'
  | 'history'
  | 'structure'
  | 'reports';

interface SidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onQuickFilterDivision: (divisionId: DivisionId) => void;
  onNewLog: () => void;
  onFocusSearch: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  activeActor: ActiveActor;
  mustChangePassword: boolean;
  onOpenChangePassword: () => void;
  onLogoutNip: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  totalLogsCount: number;
  historyCount: number;
}

const NAV_ITEMS: {
  id: ActiveTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'overview', label: 'Beranda', icon: Home },
  { id: 'calendar', label: 'Kalender Log', icon: CalendarDays },
  { id: 'logs', label: 'Log & Output', icon: ClipboardList },
  { id: 'history', label: 'Riwayat', icon: History },
  { id: 'structure', label: 'Struktur Biro', icon: Building2 },
  { id: 'reports', label: 'Rekap & Ekspor', icon: FileSpreadsheet }
];

export function Sidebar({
  activeTab,
  onSelectTab,
  onQuickFilterDivision,
  onNewLog,
  onFocusSearch,
  mobileOpen,
  onCloseMobile,
  activeActor,
  mustChangePassword,
  onOpenChangePassword,
  onLogoutNip,
  theme,
  onToggleTheme,
  totalLogsCount,
  historyCount
}: SidebarProps) {
  const activeUnitLabel =
    activeActor.role === 'kepala-biro' || activeActor.role === 'admin'
      ? 'Biro Komunikasi Publik'
      : activeActor.role === 'kabag'
        ? DIVISIONS.find((d) => d.id === activeActor.divisionId)?.shortName ?? 'Biro KP'
        : getTeamById(activeActor.teamId).shortName;
  const canVerifyAny = isApproverRole(activeActor.role);

  const content = (
    <div className="flex flex-col h-full bg-white dark:bg-night-900 text-neutral-900 dark:text-slate-100 border-r border-neutral-200/80 dark:border-slate-800/90 w-[256px]">
      {/* Brand Row */}
      <div className="h-14 px-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <svg
            width="24"
            height="24"
            viewBox="0 0 30 30"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <defs>
              <linearGradient id="logo-grad-sidebar" x1="0" y1="0" x2="30" y2="30" gradientUnits="userSpaceOnUse">
                <stop stopColor="#4F46E5" />
                <stop offset="0.55" stopColor="#2563EB" />
                <stop offset="1" stopColor="#06B6D4" />
              </linearGradient>
            </defs>
            <rect width="30" height="30" rx="8" fill="url(#logo-grad-sidebar)" />
            <path d="M7.5 21V12.6L15 8L22.5 12.6V21H17.6V15.5H12.4V21H7.5Z" fill="#FFFFFF" />
            <rect x="13.6" y="17.2" width="2.8" height="3.8" fill="#A5F3FC" />
          </svg>
          <span className="font-display font-bold text-[15px] tracking-tight text-neutral-950 dark:text-white whitespace-nowrap truncate">
            LogKerja PKP
          </span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup menu navigasi"
          className="lg:hidden p-1.5 text-neutral-500 hover:text-neutral-900 dark:text-slate-400 dark:hover:text-white rounded-lg"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Quick Action Row (+ Catat Log + Search icon) */}
      <div className="px-3.5 pb-3 flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            onNewLog();
            onCloseMobile();
          }}
          className="flex-1 inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-brand-gradient rounded-full hover:brightness-110 transition whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Catat Log</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onFocusSearch();
            onCloseMobile();
          }}
          aria-label="Cari log harian"
          className="w-8 h-8 inline-flex items-center justify-center text-neutral-500 dark:text-slate-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/60 dark:hover:bg-slate-800 rounded-full transition-colors shrink-0"
        >
          <Search className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation & Unit Shortcuts */}
      <nav
        aria-label="Navigasi utama"
        className="flex-1 px-2.5 py-1 space-y-5 overflow-y-auto"
      >
        <div className="space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile();
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-[13px] rounded-xl transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-brand-500 ${
                  isActive
                    ? 'bg-brand-50 dark:bg-brand-500/15 text-brand-800 dark:text-white font-semibold'
                    : 'text-neutral-600 dark:text-slate-400 font-medium hover:bg-neutral-200/50 dark:hover:bg-slate-800/40 hover:text-neutral-950 dark:hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive
                        ? 'text-brand-600 dark:text-brand-300'
                        : 'text-neutral-400 dark:text-slate-500'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'logs' && (
                  <span className="font-mono tabular-nums text-[11px] text-neutral-400 dark:text-slate-500 shrink-0">
                    {totalLogsCount}
                  </span>
                )}
                {item.id === 'history' && historyCount > 0 && (
                  <span className="font-mono tabular-nums text-[11px] text-neutral-400 dark:text-slate-500 shrink-0">
                    {historyCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Unit Kerja Quick Links */}
        <div className="space-y-1">
          <p className="px-3 text-[11px] font-medium text-neutral-400 dark:text-slate-500">
            Unit Biro KP
          </p>
          <div className="space-y-0.5">
            {DIVISIONS.map((div) => (
              <button
                key={div.id}
                type="button"
                onClick={() => {
                  onQuickFilterDivision(div.id);
                  onCloseMobile();
                }}
                className="w-full flex items-center justify-between gap-2 px-3 py-1.5 text-[12.5px] font-medium text-neutral-600 dark:text-slate-400 hover:bg-neutral-200/50 dark:hover:bg-slate-800/40 hover:text-neutral-950 dark:hover:text-slate-100 rounded-xl transition-colors whitespace-nowrap"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <FolderKanban className="w-3.5 h-3.5 text-neutral-400 dark:text-slate-500 shrink-0" />
                  <span className="truncate">{div.shortName}</span>
                </span>
                <span className="text-[10px] font-mono tabular-nums text-neutral-400 dark:text-slate-500 shrink-0">
                  {div.type === 'bagian' ? '4 tim' : '1 unit'}
                </span>
              </button>
            ))}
          </div>
        </div>
      </nav>

      {/* Bottom Verified NIP Identity & Compact Controls */}
      <div className="p-3 space-y-2.5 shrink-0 border-t border-neutral-200/70 dark:border-slate-800/80">
        <div
          data-testid="verified-nip-identity"
          className="bg-white dark:bg-night-850 border border-neutral-200/85 dark:border-slate-800 rounded-2xl p-3 space-y-2 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-neutral-700 dark:text-slate-200 min-w-0">
              <ShieldCheck
                className={`w-3.5 h-3.5 shrink-0 ${
                  canVerifyAny
                    ? 'text-brand-600 dark:text-brand-300'
                    : 'text-neutral-400 dark:text-slate-500'
                }`}
              />
              <span className="truncate">{getRoleLabel(activeActor.role)}</span>
            </span>
            <button
              type="button"
              onClick={onLogoutNip}
              aria-label="Keluar dari sesi NIP"
              className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3 h-3" />
              <span>Keluar</span>
            </button>
          </div>

          <div className="min-w-0">
            <p className="text-xs font-semibold text-neutral-950 dark:text-white truncate">
              {activeActor.nama}
            </p>
            <p className="text-[10.5px] font-mono tabular-nums text-neutral-500 dark:text-slate-400 truncate mt-0.5">
              {activeActor.nip ? `NIP ${activeActor.nip}` : activeUnitLabel}
            </p>
          </div>

          <p className="text-[10.5px] text-neutral-500 dark:text-slate-400 leading-snug pt-1.5 border-t border-neutral-100 dark:border-slate-800/80">
            {getApprovalScopeSummary(activeActor)}
          </p>

          <button
            type="button"
            onClick={() => {
              onOpenChangePassword();
              onCloseMobile();
            }}
            className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition-colors ${
              mustChangePassword
                ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 hover:bg-amber-100/80 dark:hover:bg-amber-500/25'
                : 'bg-neutral-50 dark:bg-slate-800/70 text-neutral-700 dark:text-slate-300 hover:bg-neutral-100 dark:hover:bg-slate-800'
            }`}
          >
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <KeyRound className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Ganti Password</span>
            </span>
            {mustChangePassword && (
              <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300 shrink-0">
                Default
              </span>
            )}
          </button>
        </div>

        {/* Clean Theme Toggle Row */}
        <div className="px-1 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center gap-1.5 text-[11px] font-medium text-neutral-600 dark:text-slate-400 hover:text-neutral-950 dark:hover:text-white transition-colors whitespace-nowrap"
          >
            {theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5 text-amber-400" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-neutral-500" />
            )}
            <span>{theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}</span>
          </button>
          <span className="text-[10.5px] text-neutral-400 dark:text-slate-500 truncate">
            {activeUnitLabel}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:flex lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">{content}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-neutral-950/40 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full">{content}</div>
        </div>
      )}
    </>
  );
}
