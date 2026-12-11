import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search } from 'lucide-react';

/**
 * Drop-in replacement for a native <select>: same <option>/<optgroup> children,
 * same `onChange={(e) => e.target.value}` shape, but a themed popover instead of
 * the browser's own dropdown. Long lists (more than SEARCH_THRESHOLD options)
 * get a search field.
 */

interface ParsedOption {
  value: string;
  label: string;
  group?: string;
  disabled?: boolean;
}

export interface SelectChangeEvent {
  target: { value: string };
}

interface SelectProps {
  id?: string;
  value: string;
  onChange: (event: SelectChangeEvent) => void;
  className?: string;
  disabled?: boolean;
  children: React.ReactNode;
  'aria-label'?: string;
}

const SEARCH_THRESHOLD = 12;
const POPOVER_MAX_HEIGHT = 320;

function textOf(node: React.ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) return textOf(node.props.children);
  return '';
}

function parseOptions(children: React.ReactNode, group?: string): ParsedOption[] {
  const out: ParsedOption[] = [];
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement<Record<string, unknown>>(child)) return;
    if (child.type === React.Fragment) {
      out.push(...parseOptions(child.props.children as React.ReactNode, group));
    } else if (child.type === 'optgroup') {
      out.push(...parseOptions(child.props.children as React.ReactNode, String(child.props.label ?? '')));
    } else if (child.type === 'option') {
      const label = textOf(child.props.children as React.ReactNode).trim();
      out.push({
        value: String(child.props.value ?? label),
        label,
        group,
        disabled: Boolean(child.props.disabled)
      });
    }
  });
  return out;
}

export function Select({
  id,
  value,
  onChange,
  className = '',
  disabled,
  children,
  'aria-label': ariaLabel
}: SelectProps) {
  const options = useMemo(() => parseOptions(children), [children]);
  const listId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const typeahead = useRef({ text: '', at: 0 });

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const [pos, setPos] = useState<{ top: number; left: number; width: number; maxHeight: number; up: boolean } | null>(null);

  const selected = options.find((o) => o.value === value);
  const searchable = options.length > SEARCH_THRESHOLD;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => `${o.label} ${o.group ?? ''}`.toLowerCase().includes(q));
  }, [options, query]);

  const place = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const gap = 6;
    const below = window.innerHeight - r.bottom - gap - 8;
    const above = r.top - gap - 8;
    const up = below < 220 && above > below;
    setPos({
      top: up ? r.top - gap : r.bottom + gap,
      left: Math.min(r.left, window.innerWidth - Math.max(r.width, 220) - 8),
      width: Math.max(r.width, 220),
      maxHeight: Math.min(POPOVER_MAX_HEIGHT, up ? above : below),
      up
    });
  }, []);

  const openList = useCallback(() => {
    if (disabled) return;
    place();
    setQuery('');
    setActiveIndex(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  }, [disabled, options, place, value]);

  const close = useCallback((refocus = true) => {
    setOpen(false);
    if (refocus) triggerRef.current?.focus();
  }, []);

  const choose = useCallback(
    (opt: ParsedOption | undefined) => {
      if (!opt || opt.disabled) return;
      if (opt.value !== value) onChange({ target: { value: opt.value } });
      close();
    },
    [close, onChange, value]
  );

  // Keep the popover attached to the trigger while open.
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

  // Close on outside click.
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

  // Focus the search field or the list when opening.
  useEffect(() => {
    if (!open) return;
    (searchable ? searchRef.current : listRef.current)?.focus({ preventScroll: true });
  }, [open, searchable]);

  // Keep the active option in view.
  useEffect(() => {
    if (!open || activeIndex < 0) return;
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [open, activeIndex]);

  const move = (delta: number) => {
    if (visible.length === 0) return;
    let i = activeIndex;
    for (let n = 0; n < visible.length; n++) {
      i = (i + delta + visible.length) % visible.length;
      if (!visible[i].disabled) break;
    }
    setActiveIndex(i);
  };

  const onListKeyDown = (e: React.KeyboardEvent) => {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        move(1);
        break;
      case 'ArrowUp':
        e.preventDefault();
        move(-1);
        break;
      case 'Home':
        e.preventDefault();
        setActiveIndex(0);
        break;
      case 'End':
        e.preventDefault();
        setActiveIndex(visible.length - 1);
        break;
      case 'Enter':
        e.preventDefault();
        choose(visible[activeIndex]);
        break;
      case ' ':
        if (!searchable) {
          e.preventDefault();
          choose(visible[activeIndex]);
        }
        break;
      case 'Escape':
        // Close only the dropdown, not the dialog underneath.
        e.preventDefault();
        e.stopPropagation();
        close();
        break;
      case 'Tab':
        close(false);
        break;
      default:
        if (!searchable && e.key.length === 1 && !e.metaKey && !e.ctrlKey) {
          const now = Date.now();
          const t = typeahead.current;
          t.text = now - t.at > 600 ? e.key.toLowerCase() : t.text + e.key.toLowerCase();
          t.at = now;
          const hit = visible.findIndex((o) => o.label.toLowerCase().startsWith(t.text));
          if (hit >= 0) setActiveIndex(hit);
        }
    }
  };

  const onTriggerKeyDown = (e: React.KeyboardEvent) => {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
      e.preventDefault();
      openList();
    }
  };

  let lastGroup: string | undefined;

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={ariaLabel}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onTriggerKeyDown}
        className={`${className} relative !flex items-center gap-2 text-left !pr-9 disabled:opacity-60 disabled:cursor-not-allowed ${
          open ? '!border-brand-500 ring-2 ring-brand-500/15' : ''
        }`}
      >
        <span className={`flex-1 min-w-0 truncate ${selected ? '' : 'text-neutral-400 dark:text-slate-500'}`}>
          {selected?.label ?? 'Pilih…'}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400 dark:text-slate-500 transition-transform duration-150 ${
            open ? 'rotate-180 text-brand-500' : ''
          }`}
        />
      </button>

      {open &&
        pos &&
        createPortal(
          <div
            ref={popoverRef}
            style={{
              position: 'fixed',
              left: pos.left,
              width: pos.width,
              ...(pos.up ? { bottom: window.innerHeight - pos.top } : { top: pos.top })
            }}
            className="z-[80] flex flex-col overflow-hidden rounded-xl border border-neutral-200 dark:border-slate-700 bg-white dark:bg-night-900 shadow-[0_16px_40px_-12px_rgba(16,24,64,0.28)] animate-[select-pop_120ms_ease-out]"
          >
            {searchable && (
              <div className="shrink-0 p-2 border-b border-neutral-100 dark:border-slate-800">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-neutral-400" aria-hidden="true" />
                  <input
                    ref={searchRef}
                    type="text"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setActiveIndex(0);
                    }}
                    onKeyDown={onListKeyDown}
                    placeholder="Cari…"
                    aria-label="Cari opsi"
                    aria-controls={listId}
                    aria-activedescendant={activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
                    className="w-full pl-8 pr-2.5 py-1.5 text-[13px] bg-neutral-50 dark:bg-slate-800/60 border border-neutral-200 dark:border-slate-700 rounded-lg text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:border-brand-400"
                  />
                </div>
              </div>
            )}
            <ul
              ref={listRef}
              id={listId}
              role="listbox"
              tabIndex={-1}
              aria-labelledby={id}
              aria-activedescendant={activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
              onKeyDown={onListKeyDown}
              style={{ maxHeight: pos.maxHeight - (searchable ? 52 : 0) }}
              className="overflow-y-auto p-1.5 focus:outline-none"
            >
              {visible.length === 0 && (
                <li className="px-3 py-2.5 text-xs text-neutral-400 dark:text-slate-500">Tidak ada yang cocok.</li>
              )}
              {visible.map((opt, i) => {
                const showGroup = opt.group && opt.group !== lastGroup;
                lastGroup = opt.group;
                const isSelected = opt.value === value;
                const isActive = i === activeIndex;
                return (
                  <React.Fragment key={`${opt.group ?? ''}:${opt.value}`}>
                    {showGroup && (
                      <li
                        role="presentation"
                        className="px-2.5 pt-2.5 pb-1 text-[10.5px] font-semibold uppercase tracking-wide text-brand-500 dark:text-brand-300 first:pt-1"
                      >
                        {opt.group}
                      </li>
                    )}
                    <li
                      id={`${listId}-${i}`}
                      data-index={i}
                      role="option"
                      aria-selected={isSelected}
                      aria-disabled={opt.disabled || undefined}
                      onPointerEnter={() => setActiveIndex(i)}
                      onClick={() => choose(opt)}
                      className={`flex items-center gap-2 px-2.5 py-2 rounded-lg text-[13px] cursor-pointer select-none ${
                        opt.disabled
                          ? 'opacity-40 cursor-not-allowed'
                          : isActive
                            ? 'bg-brand-50 dark:bg-brand-500/15 text-brand-800 dark:text-brand-100'
                            : 'text-neutral-800 dark:text-slate-200'
                      } ${isSelected ? 'font-semibold' : ''} ${opt.group ? 'pl-4' : ''}`}
                    >
                      <span className="flex-1 min-w-0">{opt.label}</span>
                      {isSelected && <Check className="w-3.5 h-3.5 shrink-0 text-brand-600 dark:text-brand-300" />}
                    </li>
                  </React.Fragment>
                );
              })}
            </ul>
          </div>,
          document.body
        )}
    </>
  );
}
