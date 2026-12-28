import { WheelPicker } from '@/components/motion/wheel-picker';
import { ChevronDown } from 'lucide-react';
// Potongan yang bergerak: popup di samping elemen, isian jam 24 jam, pemilih bulan dan tanggal, angka bergerak.
import { DateRangePicker } from '@/components/motion/date-range-picker/root';
import { DateRangePickerTrigger } from '@/components/motion/date-range-picker/trigger';
import { DateRangePickerContent } from '@/components/motion/date-range-picker/content';
import { DateRangePickerCalendar } from '@/components/motion/date-range-picker/calendar';
import { DateRangePickerHeader } from '@/components/motion/date-range-picker/header';
import { DateRangePickerGrid } from '@/components/motion/date-range-picker/grid';
import { MorphPopover, MorphPopoverContent, MorphPopoverTrigger } from '@/components/motion/popover-morph';
import { Button } from '@/components/motion/button/base';
import { CalendarDays, Clock, Minus, Plus } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatedNumber } from '@/components/motion/animated-number';
import { toast } from '@/components/motion/animated-toast-stack';
import { NumberTicker } from '@/components/motion/number-ticker';
import { BULAN, addD, dlabel, hariBulan, hariIni, kerja, m2t, mlabel, monday, pd, t2m } from '@/lib/hitung';
import { cn } from '@/lib/utils';
import { GARIS, Geser, INPUT } from './bagian';

const PEMICU = 'h-11 w-full justify-center gap-1 border-0 bg-muted px-1.5 text-[13px] text-foreground hover:bg-muted/70 [&>span:nth-child(3)]:hidden';
const dua = (n: number) => String(n).padStart(2, '0');
const ANGKA_JAM = Array.from({ length: 24 }, (_, i) => dua(i)), ANGKA_MENIT = Array.from({ length: 60 }, (_, i) => dua(i));
const LABEL_TANGGAL = {
  singlePlaceholder: 'Pilih tanggal', triggerLabel: '{label}: {summary}', chooseMonth: 'Pilih bulan', chooseYear: 'Pilih tahun',
  previousMonth: 'Bulan sebelumnya', nextMonth: 'Bulan berikutnya', previousYear: 'Tahun sebelumnya', nextYear: 'Tahun berikutnya',
  previousYears: 'Tahun-tahun sebelumnya', nextYears: 'Tahun-tahun berikutnya', monthChoices: 'Pilih bulan di {year}', yearChoices: 'Pilih tahun {start} sampai {end}',
  singleSelected: '{date} dipilih.', help: 'Pakai tombol panah untuk berpindah tanggal, Enter untuk memilih.',
};

export type Jangkar = DOMRect | undefined;
export const jangkar = (e: { currentTarget: Element }) => e.currentTarget.getBoundingClientRect();

/* Popup di samping jangkar (kanan, kiri kalau tidak muat). Di HP jadi lembar dari bawah. */
export function Popup({ open, onClose, anchor, lebar = 360, tinggi = 600, label, children }: { open: boolean; onClose: () => void; anchor?: Jangkar; lebar?: number; tinggi?: number; label: string; children: ReactNode }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: 0, top: 0, maks: 600 });
  const hp = innerWidth < 640;
  const tutup = useRef(onClose);
  tutup.current = onClose;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!open || !el || hp) return;
    const atur = () => {
      const w = el.offsetWidth;
      let left = anchor ? anchor.right + 12 : (innerWidth - w) / 2;
      if (anchor && left + w > innerWidth - 12) left = anchor.left - w - 12;
      if (left < 12) left = Math.max(12, Math.min(anchor?.left ?? 0, innerWidth - w - 12));
      // sisakan ruang untuk isi yang bertambah; tidak bergantung pada tinggi isi saat ini
      const ruang = Math.min(tinggi, innerHeight - 24);
      const top = Math.max(12, Math.min(anchor?.top ?? (innerHeight - ruang) / 2, innerHeight - ruang - 12));
      setPos({ left, top, maks: innerHeight - top - 12 });
    };
    atur();
    addEventListener('resize', atur);
    return () => removeEventListener('resize', atur);
  }, [open, anchor, hp, tinggi]);

  useEffect(() => {
    if (!open) return;
    const asal = document.activeElement as HTMLElement | null;
    // Escape yang sudah dipakai lapisan di atasnya (pratinjau lampiran) tidak ikut menutup popup
    const k = (e: KeyboardEvent) => e.key === 'Escape' && !e.defaultPrevented && tutup.current();
    document.addEventListener('keydown', k);
    ref.current?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener('keydown', k);
      asal?.focus({ preventScroll: true });
    };
  }, [open]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div key="latar" className="fixed inset-0 z-40 max-sm:bg-black/30" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onPointerDown={() => tutup.current()} />
      )}
      {open && (
        <motion.div
          key="panel" ref={ref} role="dialog" aria-label={label} tabIndex={-1}
          initial={reduce ? { opacity: 0 } : hp ? { y: '100%' } : { opacity: 0, scale: 0.94, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={reduce ? { opacity: 0 } : hp ? { y: '100%' } : { opacity: 0, scale: 0.96, y: 6 }}
          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
          style={hp ? undefined : { left: pos.left, top: pos.top, width: lebar, maxHeight: pos.maks }}
          className={cn('fixed z-50 overflow-y-auto overscroll-contain border border-foreground/[0.08] bg-card shadow-[0_24px_60px_-20px_rgba(15,27,61,0.35)] outline-none',
            hp ? 'inset-x-0 bottom-0 max-h-[88svh] rounded-t-3xl' : 'rounded-3xl')}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/* Pilih jam: ketik di angka besar ("743" jadi 07.43), atau scroll roda jam dan menit. */
export function JamInput({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const [buka, setBuka] = useState(false);
  const [teks, setTeks] = useState<string | null>(null);
  const [j, m] = value ? value.split(':') : ['', ''];
  const ketik = () => {
    if (teks === null) return;
    const d = teks.replace(/\D/g, '');
    const h = +(d.length <= 2 ? d : d.slice(0, -2)), mm = d.length <= 2 ? 0 : +d.slice(-2);
    onChange(!d ? '' : h < 24 && mm < 60 ? m2t(h * 60 + mm) : value);
    setTeks(null);
  };
  const roda = (judul: string, daftar: string[], aktif: string, pilih: (v: string) => void) => (
    <div className="min-w-0 flex-1">
      <p className="mb-1 text-center text-[11px] font-medium text-muted-foreground">{judul}</p>
      <WheelPicker sound options={daftar} value={aktif} onValueChange={pilih} aria-label={`${label} ${judul.toLowerCase()}`} />
    </div>
  );
  const bawah = 'press cursor-pointer rounded-full px-3 py-2 text-xs font-medium';
  return (
    <MorphPopover open={buka} onOpenChange={(v) => { setBuka(v); setTeks(null); }} className="flex w-full">
      <MorphPopoverTrigger>
        <button type="button" className={cn('inline-flex cursor-pointer items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring', PEMICU)} aria-label={`${label}: ${value.replace(':', '.') || 'belum diisi'}`}>
          <Clock className="size-[15px] shrink-0 text-muted-foreground" aria-hidden />
          <span className="tabular-nums">{value.replace(':', '.') || '--.--'}</span>
        </button>
      </MorphPopoverTrigger>
      <MorphPopoverContent align="start" radius={24} className="w-72 border border-border bg-card p-4">
        <input inputMode="numeric" aria-label={label + ' diketik'} placeholder="--.--" value={teks ?? value.replace(':', '.')}
          onFocus={(e) => e.target.select()} onChange={(e) => setTeks(e.target.value)} onBlur={ketik}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); ketik(); setBuka(false); } }}
          className="h-14 w-full rounded-2xl bg-muted text-center text-3xl font-medium tracking-tight text-foreground tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring/40" />
        <div className="mt-3 flex gap-2">
          {roda('Jam', ANGKA_JAM, j || '08', (v) => { setTeks(null); onChange(`${v}:${m || '00'}`); })}
          {roda('Menit', ANGKA_MENIT, m || '00', (v) => { setTeks(null); onChange(`${j || '08'}:${v}`); })}
        </div>
        <div className="mt-3 flex items-center gap-1 border-t border-border pt-3">
          <button type="button" className={cn(bawah, 'text-muted-foreground hover:bg-muted')} onClick={() => { setTeks(null); onChange(''); setBuka(false); }}>Kosongkan</button>
          <button type="button" className={cn(bawah, 'text-primary hover:bg-muted')} onClick={() => { const d = new Date(); setTeks(null); onChange(m2t(d.getHours() * 60 + d.getMinutes())); }}>Sekarang</button>
          <button type="button" className={cn(bawah, 'ml-auto bg-primary px-5 text-primary-foreground')} onClick={() => { if (!value && teks === null) onChange('08:00'); ketik(); setBuka(false); }}>Selesai</button>
        </div>
      </MorphPopoverContent>
    </MorphPopover>
  );
}

export function PilihBulan({ nilai, pilih }: { nilai: string; pilih: (ym: string) => void }) {
  const [th, setTh] = useState(+nilai.slice(0, 4));
  const kini = hariIni().slice(0, 7);
  return (
    <div className="p-4">
      <div className="mb-3 flex items-center justify-between">
        <b className="text-base font-semibold">{th}</b>
        <Geser geser={(n) => setTh(th + n)} />
      </div>
      <div className="grid grid-cols-4 gap-1">
        {BULAN.map((b, i) => {
          const v = `${th}-${String(i + 1).padStart(2, '0')}`;
          return (
            <button key={b} type="button" aria-pressed={v === nilai} onClick={() => pilih(v)}
              className={cn('press cursor-pointer rounded-full py-2 text-sm hover:bg-muted', v === kini && 'font-semibold text-primary', v === nilai && 'bg-primary text-primary-foreground hover:bg-primary')}>
              {b}
            </button>
          );
        })}
      </div>
      <Button sound ripple variant="outline" type="button" className={cn(GARIS, 'mt-3 w-full')} onClick={() => pilih(kini)}>Bulan ini</Button>
    </div>
  );
}

/* Kisi tanggal satu bulan untuk memilih tanggal libur. */
export function PilihTanggal({ ym, nilai, terisi, pilih }: { ym: string; nilai: string; terisi: Record<string, string>; pilih: (d: string) => void }) {
  return (
    <div className="grid grid-cols-7 gap-1 text-center text-xs">
      {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((x) => <span key={x} className="text-muted-foreground">{x}</span>)}
      {Array.from({ length: 42 }, (_, i) => addD(monday(ym + '-01'), i)).map((d) =>
        d.slice(0, 7) !== ym ? <span key={d} className="h-8" /> : (
          <button key={d} type="button" title={terisi[d]} aria-label={dlabel(d)} aria-pressed={d === nilai} onClick={() => pilih(d)}
            className={cn('press h-8 cursor-pointer rounded-full hover:bg-muted', !kerja(d) && 'text-muted-foreground', terisi[d] && 'bg-indigo-600 text-white', d === nilai && 'bg-primary text-primary-foreground hover:bg-primary')}>
            {pd(d).getDate()}
          </button>
        ),
      )}
    </div>
  );
}

/* judul bulan yang membuka pemilih bulan */
export function TombolBulan({ ym, teks, pilih }: { ym: string; teks?: string; pilih: (ym: string) => void }) {
  const [anchor, setAnchor] = useState<Jangkar>();
  return (
    <>
      <button type="button" className={cn('press inline-flex cursor-pointer items-center gap-2 rounded-full px-2 py-1 text-base font-semibold whitespace-nowrap tabular-nums hover:bg-muted', teks ? 'w-72' : 'w-48')} aria-haspopup="dialog" onClick={(e) => setAnchor(jangkar(e))}>
        {/* ikon di depan: posisinya tetap, sepanjang apa pun nama bulannya */}
        <CalendarDays aria-hidden className="size-4 shrink-0 text-muted-foreground" />{teks ?? mlabel(ym)}
      </button>
      <Popup open={!!anchor} onClose={() => setAnchor(undefined)} anchor={anchor} lebar={260} label="Pilih bulan">
        <PilihBulan nilai={ym} pilih={(v) => { pilih(v); setAnchor(undefined); }} />
      </Popup>
    </>
  );
}

const tulisAngka = (desimal: number) => (v: number) => v.toLocaleString('id-ID', { maximumFractionDigits: desimal });

// angka bergulir per digit: untuk kartu yang nilainya berubah mengikuti saringan
export function Angka({ nilai, desimal = 1 }: { nilai: number; desimal?: number }) {
  return <NumberTicker value={nilai} decimals={desimal} format={tulisAngka(desimal)} />;
}

// angka menghitung naik: untuk ringkasan laporan
export function Hitung({ nilai, desimal = 1 }: { nilai: number; desimal?: number }) {
  // tempatnya sudah selebar angka akhir, jadi satuan di sebelahnya tidak ikut bergeser
  return (
    <span className="inline-grid tabular-nums">
      <span aria-hidden className="invisible [grid-area:1/1]">{tulisAngka(desimal)(nilai)}</span>
      <AnimatedNumber value={nilai} format={tulisAngka(desimal)} className="[grid-area:1/1]" />
    </span>
  );
}

/* Animasi masuk ditulis sebagai `transform` utuh, supaya dijalankan browser di luar thread utama
   dan tidak tersendat saat halaman masih menggambar atau memuat data. */
export const HALUS = [0.22, 1, 0.36, 1] as const;

/* Bagian yang bisa dilipat. Tingginya ditransisikan oleh CSS (baris grid 0fr ke 1fr), jadi isi di bawahnya
   ikut bergeser bertahap dan tidak bergantung pada hitungan JavaScript.
   `malas`: isi baru dipasang saat pertama kali dibuka, lalu dibiarkan supaya bisa menutup dengan halus. */
export function Lipat({ buka, malas, children }: { buka: boolean; malas?: boolean; children: ReactNode }) {
  const [pasang, setPasang] = useState(!malas || buka);
  const [lebar, setLebar] = useState(buka);
  useEffect(() => {
    if (!buka) return setLebar(false);
    setPasang(true);
    // tunggu satu gambar dalam keadaan tertutup, supaya transisinya punya titik awal
    let id = requestAnimationFrame(() => { id = requestAnimationFrame(() => setLebar(true)); });
    return () => cancelAnimationFrame(id);
  }, [buka]);
  if (!pasang) return null;
  return (
    <div inert={!buka} className={cn('grid transition-[grid-template-rows,opacity] duration-[420ms] ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none', lebar ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0')}>
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}

/* Daftar kartu yang bisa dibuka satu per satu; kartu terbuka terpisah sedikit dari yang lain. */
export function Akordeon({ items }: { items: { id: string; icon: ReactNode; title: ReactNode; description: ReactNode }[] }) {
  const [buka, setBuka] = useState('');
  const ke = items.findIndex((x) => x.id === buka);
  return (
    <div>
      {items.map((x, i) => {
        const terbuka = i === ke;
        const atas = i === 0 || terbuka || (ke >= 0 && i === ke + 1);
        const bawah = i === items.length - 1 || terbuka || i === ke - 1;
        return (
          <div key={x.id} className={cn('overflow-hidden bg-card text-card-foreground transition-[margin,border-radius] duration-[420ms] ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none',
            atas ? 'rounded-t-[28px]' : 'rounded-t-none', bawah ? 'rounded-b-[28px]' : 'rounded-b-none', ke >= 0 && i > 0 && (i === ke || i === ke + 1) ? 'mt-3' : 'mt-0')}>
            <button type="button" aria-expanded={terbuka} onClick={() => setBuka(terbuka ? '' : x.id)} className="flex min-h-16 w-full cursor-pointer items-center gap-3 px-4 text-left">
              {x.icon}
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{x.title}</span>
              <ChevronDown aria-hidden className={cn('size-4 shrink-0 text-muted-foreground transition-transform duration-[420ms]', terbuka && 'rotate-180')} />
            </button>
            <Lipat malas buka={terbuka}>
              <div className="px-5 pb-5 text-sm leading-6 text-muted-foreground">{x.description}</div>
            </Lipat>
          </div>
        );
      })}
    </div>
  );
}

/* kartu yang muncul bergiliran */
export function Muncul({ i = 0, className, children }: { i?: number; className?: string; children: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.section className={className} initial={reduce ? false : { opacity: 0, transform: 'translateY(8px)' }} animate={{ opacity: 1, transform: 'translateY(0px)' }} transition={{ delay: i * 0.04, duration: 0.5, ease: HALUS }}>
      {children}
    </motion.section>
  );
}

/* Isi yang berganti (periode, filter, tampilan) muncul halus. Hanya masuk, supaya ref di dalamnya tidak tertunda. */
export function Ganti({ kunci, geser = true, className, children }: { kunci: string; geser?: boolean; className?: string; children: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.div key={kunci} initial={{ opacity: 0, transform: reduce || !geser ? 'translateY(0px)' : 'translateY(6px)' }} animate={{ opacity: 1, transform: 'translateY(0px)' }} transition={{ duration: 0.45, ease: HALUS }} className={className}>
      {children}
    </motion.div>
  );
}

/* Butir daftar yang muncul atau hilang: tingginya membuka/menyusut pelan, jadi yang di bawahnya tidak meloncat.
   Bungkus daftarnya dengan <AnimatePresence initial={false}> dan beri key pada tiap butir. */
export function Susut({ li, className, children }: { li?: boolean; className?: string; children: ReactNode }) {
  const reduce = useReducedMotion();
  const Tag = li ? motion.li : motion.div;
  return (
    <Tag className={cn('shrink-0 overflow-hidden', className)} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
      transition={{ duration: reduce ? 0 : 0.45, ease: [0.4, 0, 0.2, 1], opacity: { duration: reduce ? 0 : 0.25 } }}>
      {children}
    </Tag>
  );
}

/* Pilih tanggal dari kalender (beUI date picker). */
export function TglInput({ label, value, ubah }: { label: string; value: string; ubah: (v: string) => void }) {
  return (
    <div className="text-xs font-medium text-muted-foreground">
      <span className="mb-1 block pl-1">{label}</span>
      <DateRangePicker mode="single" closeOnSelect autoFocus showSummary={false} locale="id-ID" label={label} labels={LABEL_TANGGAL} min="2020-01-01" max="2100-12-31"
        value={value ? { from: value, to: value } : null} onValueChange={(r) => r && ubah(r.from)} className="flex w-full">
        <DateRangePickerTrigger className={PEMICU} />
        <DateRangePickerContent autoFocus shadow className="border border-border bg-card">
          <DateRangePickerCalendar className="w-full rounded-none border-0 bg-card">
            <DateRangePickerHeader />
            <DateRangePickerGrid />
          </DateRangePickerCalendar>
        </DateRangePickerContent>
      </DateRangePicker>
    </div>
  );
}
