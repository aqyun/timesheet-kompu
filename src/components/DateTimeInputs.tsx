import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarDays, ChevronLeft, ChevronRight, Clock } from 'lucide-react';

/**
 * Themed replacements for <input type="date"> and <input type="time">.
 * Values keep the native formats (YYYY-MM-DD and HH:mm, 24-hour) and
 * onChange receives `{ target: { value } }`, so call sites stay unchanged.
 */

export interface PickerChangeEvent {
  target: { value: string };
}

interface BaseProps {
  id?: string;
  value: string;
  onChange: (event: PickerChangeEvent) => void;
  className?: string;
  disabled?: boolean;
}

/* ------------------------------------------------------------------ */
/* Shared anchored popover                                             */
/* ------------------------------------------------------------------ */

function useAnchoredPopover(width: number) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number } | null>(null);

  const place = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const height = popoverRef.current?.offsetHeight ?? 340;
    const gap = 6;
    const below = window.innerHeight - r.bottom - gap;
    const up = below < height + 8 && r.top > below;
    const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
    setPos(up ? { left, bottom: window.innerHeight - r.top + gap } : { left, top: r.bottom + gap });
  }, [width]);

  const close = useCallback((refocus = true) => {
    setOpen(false);
    setPos(null);
    if (refocus) triggerRef.current?.focus();
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    place();
    const onMove = () => place();
    window.addEventListener('resize', onMove);
    window.addEventListener('scroll', onMove, true);
    return () => {
      window.removeEventListener('resize', onMove);
      window.removeEventListener('scroll', onMove, true);
    };
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (triggerRef.current?.contains(t) || popoverRef.current?.contains(t)) return;
      close(false);
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => document.removeEventListener('pointerdown', onDown, true);
  }, [open, close]);

  return { triggerRef, popoverRef, open, setOpen, pos, close, place };
}

function Trigger({
  triggerRef,
  id,
  className,
  disabled,
  open,
  icon: Icon,
  label,
  placeholder,
  onToggle,
  onKeyDown
}: {
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  id?: string;
  className: string;
  disabled?: boolean;
  open: boolean;
  icon: typeof CalendarDays;
  label: string;
  placeholder: string;
  onToggle: () => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
}) {
  return (
    <button
      ref={triggerRef}
      id={id}
      type="button"
      disabled={disabled}
      aria-haspopup="dialog"
      aria-expanded={open}
      onClick={onToggle}
      onKeyDown={onKeyDown}
      className={`${className} relative !flex items-center gap-2 text-left !pr-9 disabled:opacity-60 disabled:cursor-not-allowed ${
        open ? '!border-brand-500 ring-2 ring-brand-500/15' : ''
      }`}
    >
      <span className={`flex-1 min-w-0 truncate ${label ? '' : 'text-neutral-400 dark:text-slate-500'}`}>
        {label || placeholder}
      </span>
      <Icon
        aria-hidden="true"
        className={`absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 ${open ? 'text-brand-500' : 'text-neutral-400 dark:text-slate-500'}`}
      />
    </button>
  );
}

const PANEL =
  'z-[80] rounded-xl border border-neutral-200 dark:border-slate-700 bg-white dark:bg-night-900 shadow-[0_16px_40px_-12px_rgba(16,24,64,0.28)] animate-[select-pop_120ms_ease-out]';

/* ------------------------------------------------------------------ */
/* Date                                                                */
/* ------------------------------------------------------------------ */

const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

function pad(n: number) {
  return String(n).padStart(2, '0');
}

function toIso(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function fromIso(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

function addDays(d: Date, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

function formatLong(d: Date) {
  return d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

export function DateInput({ id, value, onChange, className = '', disabled }: BaseProps) {
  const WIDTH = 296;
  const { triggerRef, popoverRef, open, setOpen, pos, close } = useAnchoredPopover(WIDTH);
  const selected = fromIso(value);
  const todayIso = toIso(new Date());

  const [focusDate, setFocusDate] = useState<Date>(selected ?? new Date());
  const gridRef = useRef<HTMLDivElement>(null);

  const openPanel = () => {
    if (disabled) return;
    setFocusDate(selected ?? new Date());
    setOpen(true);
  };

  const pick = (d: Date) => {
    const iso = toIso(d);
    if (iso !== value) onChange({ target: { value: iso } });
    close();
  };

  // 6-week grid starting on the Monday on/before the 1st of the visible month.
  const cells = useMemo(() => {
    const first = new Date(focusDate.getFullYear(), focusDate.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7;
    const start = addDays(first, -offset);
    return Array.from({ length: 42 }, (_, i) => addDays(start, i));
  }, [focusDate]);

  const positioned = open && pos !== null;
  useEffect(() => {
    if (!positioned) return;
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-iso="${toIso(focusDate)}"]`)?.focus({ preventScroll: true });
  }, [positioned, focusDate]);

  const shiftMonth = (n: number) => {
    const d = new Date(focusDate);
    const day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + n);
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, last));
    setFocusDate(d);
  };

  const onGridKeyDown = (e: React.KeyboardEvent) => {
    const map: Record<string, () => void> = {
      ArrowLeft: () => setFocusDate(addDays(focusDate, -1)),
      ArrowRight: () => setFocusDate(addDays(focusDate, 1)),
      ArrowUp: () => setFocusDate(addDays(focusDate, -7)),
      ArrowDown: () => setFocusDate(addDays(focusDate, 7)),
      PageUp: () => shiftMonth(-1),
      PageDown: () => shiftMonth(1),
      Home: () => setFocusDate(addDays(focusDate, -((focusDate.getDay() + 6) % 7))),
      End: () => setFocusDate(addDays(focusDate, 6 - ((focusDate.getDay() + 6) % 7))),
      Enter: () => pick(focusDate),
      ' ': () => pick(focusDate)
    };
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
      return;
    }
    const fn = map[e.key];
    if (fn) {
      e.preventDefault();
      fn();
    }
  };

  return (
    <>
      <Trigger
        triggerRef={triggerRef}
        id={id}
        className={className}
        disabled={disabled}
        open={open}
        icon={CalendarDays}
        label={
          selected
            ? selected.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
            : ''
        }
        placeholder="Pilih tanggal"
        onToggle={() => (open ? close() : openPanel())}
        onKeyDown={(e) => {
          if (['ArrowDown', 'Enter', ' '].includes(e.key)) {
            e.preventDefault();
            openPanel();
          }
        }}
      />
      {open &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label="Pilih tanggal"
            style={{ position: 'fixed', width: WIDTH, visibility: pos ? 'visible' : 'hidden', ...pos }}
            className={`${PANEL} p-3`}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                close();
              }
            }}
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Bulan sebelumnya"
                className="p-1.5 rounded-lg text-neutral-500 hover:text-brand-600 hover:bg-brand-50 dark:hover:bg-brand-500/15 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <p className="text-sm font-semibold text-neutral-900 dark:text-white" aria-live="polite">
                {MONTHS[focusDate.getMonth()]} {focusDate.getFullYear()}
              </p>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Bulan berikutnya"
                className="p-1.5 rounded-lg text-neutral-500 hover:text-brand-600 hover:bg-brand-50 dark:hover:bg-brand-500/15 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 mb-1">
              {WEEKDAYS.map((w, i) => (
                <span
                  key={w}
                  className={`text-center text-[10.5px] font-semibold py-1 ${
                    i >= 5 ? 'text-rose-500 dark:text-rose-300' : 'text-neutral-400 dark:text-slate-500'
                  }`}
                >
                  {w}
                </span>
              ))}
            </div>

            <div ref={gridRef} role="grid" className="grid grid-cols-7 gap-0.5" onKeyDown={onGridKeyDown}>
              {cells.map((d, i) => {
                const iso = toIso(d);
                const inMonth = d.getMonth() === focusDate.getMonth();
                const isSelected = iso === value;
                const isToday = iso === todayIso;
                const isFocus = iso === toIso(focusDate);
                const weekend = i % 7 >= 5;
                return (
                  <button
                    key={iso}
                    type="button"
                    data-iso={iso}
                    tabIndex={isFocus ? 0 : -1}
                    aria-selected={isSelected}
                    aria-label={formatLong(d)}
                    onClick={() => pick(d)}
                    className={`h-9 rounded-lg text-[13px] font-mono tabular-nums transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                      isSelected
                        ? 'bg-brand-gradient text-white font-bold shadow-sm'
                        : isToday
                          ? 'text-brand-700 dark:text-brand-200 font-bold ring-1 ring-inset ring-brand-300 dark:ring-brand-500/50 hover:bg-brand-50 dark:hover:bg-brand-500/15'
                          : inMonth
                            ? `${weekend ? 'text-rose-500 dark:text-rose-300' : 'text-neutral-800 dark:text-slate-200'} hover:bg-brand-50 dark:hover:bg-brand-500/15`
                            : 'text-neutral-300 dark:text-slate-600 hover:bg-neutral-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {d.getDate()}
                  </button>
                );
              })}
            </div>

            <div className="mt-2 pt-2 border-t border-neutral-100 dark:border-slate-800 flex justify-between">
              <button
                type="button"
                onClick={() => pick(new Date())}
                className="px-2.5 py-1 text-xs font-semibold text-brand-600 dark:text-brand-300 hover:bg-brand-50 dark:hover:bg-brand-500/15 rounded-lg transition-colors"
              >
                Hari ini
              </button>
              <button
                type="button"
                onClick={() => close()}
                className="px-2.5 py-1 text-xs font-medium text-neutral-500 hover:text-neutral-900 dark:hover:text-white rounded-lg transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Time (24-hour)                                                      */
/* ------------------------------------------------------------------ */

const HOURS = Array.from({ length: 24 }, (_, i) => pad(i));
const MINUTE_STEP = 5;

function parseTime(v: string): [string, string] | null {
  const m = /^(\d{2}):(\d{2})/.exec(v);
  return m ? [m[1], m[2]] : null;
}

export function TimeInput({ id, value, onChange, className = '', disabled }: BaseProps) {
  const WIDTH = 200;
  const { triggerRef, popoverRef, open, setOpen, pos, close } = useAnchoredPopover(WIDTH);
  const parsed = parseTime(value);
  const [hour, minute] = parsed ?? ['08', '00'];

  const minutes = useMemo(() => {
    const list = Array.from({ length: 60 / MINUTE_STEP }, (_, i) => pad(i * MINUTE_STEP));
    if (parsed && !list.includes(parsed[1])) list.push(parsed[1]);
    return list.sort();
  }, [parsed]);

  const hourCol = useRef<HTMLDivElement>(null);
  const minCol = useRef<HTMLDivElement>(null);

  const emit = (h: string, m: string) => {
    const next = `${h}:${m}`;
    if (next !== value) onChange({ target: { value: next } });
  };

  // Scroll the current hour/minute into view and focus the hour column on open.
  const positioned = open && pos !== null;
  useEffect(() => {
    if (!positioned) return;
    for (const col of [hourCol.current, minCol.current]) {
      const sel = col?.querySelector<HTMLElement>('[aria-selected="true"]');
      if (col && sel) col.scrollTop = sel.offsetTop - col.clientHeight / 2 + sel.clientHeight / 2;
    }
    hourCol.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus({ preventScroll: true });
  }, [positioned]);

  const colKeyDown = (kind: 'h' | 'm') => (e: React.KeyboardEvent) => {
    const list = kind === 'h' ? HOURS : minutes;
    const cur = kind === 'h' ? hour : minute;
    const idx = list.indexOf(cur);
    const go = (n: number) => {
      const next = list[(idx + n + list.length) % list.length];
      if (kind === 'h') emit(next, minute);
      else emit(hour, next);
      requestAnimationFrame(() =>
        (kind === 'h' ? hourCol : minCol).current
          ?.querySelector<HTMLElement>(`[data-v="${next}"]`)
          ?.focus()
      );
    };
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        go(1);
        break;
      case 'ArrowUp':
        e.preventDefault();
        go(-1);
        break;
      case 'ArrowRight':
        if (kind === 'h') {
          e.preventDefault();
          minCol.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
        }
        break;
      case 'ArrowLeft':
        if (kind === 'm') {
          e.preventDefault();
          hourCol.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
        }
        break;
      case 'Enter':
        e.preventDefault();
        close();
        break;
      case 'Escape':
        e.preventDefault();
        e.stopPropagation();
        close();
        break;
    }
  };

  const column = (kind: 'h' | 'm', list: string[], current: string, ref: React.RefObject<HTMLDivElement | null>) => (
    <div className="flex-1 min-w-0">
      <p className="text-center text-[10.5px] font-semibold uppercase tracking-wide text-brand-500 dark:text-brand-300 pb-1">
        {kind === 'h' ? 'Jam' : 'Menit'}
      </p>
      <div
        ref={ref}
        role="listbox"
        aria-label={kind === 'h' ? 'Jam' : 'Menit'}
        onKeyDown={colKeyDown(kind)}
        className="relative h-48 overflow-y-auto px-1 space-y-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {list.map((v) => {
          const sel = v === current;
          return (
            <button
              key={v}
              type="button"
              role="option"
              data-v={v}
              aria-selected={sel}
              tabIndex={sel ? 0 : -1}
              onClick={() => {
                if (kind === 'h') emit(v, minute);
                else {
                  emit(hour, v);
                  close();
                }
              }}
              className={`w-full py-1.5 rounded-lg font-mono tabular-nums text-[13px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                sel
                  ? 'bg-brand-gradient text-white font-bold'
                  : 'text-neutral-700 dark:text-slate-200 hover:bg-brand-50 dark:hover:bg-brand-500/15'
              }`}
            >
              {v}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <>
      <Trigger
        triggerRef={triggerRef}
        id={id}
        className={className}
        disabled={disabled}
        open={open}
        icon={Clock}
        label={parsed ? `${parsed[0]}:${parsed[1]}` : ''}
        placeholder="--:--"
        onToggle={() => (open ? close() : !disabled && setOpen(true))}
        onKeyDown={(e) => {
          if (['ArrowDown', 'Enter', ' '].includes(e.key)) {
            e.preventDefault();
            if (!disabled) setOpen(true);
          }
        }}
      />
      {open &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label="Pilih jam"
            style={{ position: 'fixed', width: WIDTH, visibility: pos ? 'visible' : 'hidden', ...pos }}
            className={`${PANEL} p-2.5`}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                close();
              }
            }}
          >
            <div className="flex gap-1.5">
              {column('h', HOURS, hour, hourCol)}
              <div className="w-px bg-neutral-100 dark:bg-slate-800 mt-5" aria-hidden="true" />
              {column('m', minutes, minute, minCol)}
            </div>
            <p className="mt-2 pt-2 border-t border-neutral-100 dark:border-slate-800 text-center text-[11px] text-neutral-500 dark:text-slate-400">
              Pilih jam, lalu menit
            </p>
          </div>,
          document.body
        )}
    </>
  );
}
