// Kontrol periode yang dipakai Log & Output dan Laporan Saya.
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { motion } from 'motion/react';
import { addD, addM, dlabel, hariIni, kerja, mlabel, monday, pd, tglPendek } from '@/lib/hitung';
import { cn } from '@/lib/utils';

const NAV = 'press grid size-7 cursor-pointer place-items-center rounded-full bg-muted hover:bg-border';

export function KalenderRentang({ ym, setYm, dari, sampai, awal, pilih: pilihTanggal }: { ym: string; setYm: (v: string) => void; dari: string; sampai: string; awal: string; pilih: (d: string) => void }) {
  const hi = hariIni();
  return (
    <>
      <div className="mb-2 flex items-center justify-between gap-2">
        <b className="pl-1 text-sm font-medium">{mlabel(ym)}</b>
        <span className="flex gap-1">
          <button type="button" className={NAV} aria-label="Bulan sebelumnya" onClick={() => setYm(addM(ym, -1))}><ChevronLeft className="size-4" /></button>
          <button type="button" className={NAV} aria-label="Bulan berikutnya" onClick={() => setYm(addM(ym, 1))}><ChevronRight className="size-4" /></button>
        </span>
      </div>
      <div className="grid grid-cols-7 gap-y-0.5 text-center text-xs">
        {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((x) => <span key={x} className="pb-1 text-[11px] text-muted-foreground">{x}</span>)}
        {Array.from({ length: 42 }, (_, i) => addD(monday(ym + '-01'), i)).map((d, i) => {
          if (d.slice(0, 7) !== ym) return <span key={d} className="h-8" />;
          const ujung = d === dari || d === sampai, dalam = d >= dari && d <= sampai;
          // pita rentang menyambung antar hari dan membulat di tepi minggu atau bulan
          const kiri = i % 7 === 0 || d.endsWith('-01'), kanan = i % 7 === 6 || addD(d, 1).slice(0, 7) !== ym;
          return (
            <span key={d} className="relative grid h-8 place-items-center">
              {dalam && dari !== sampai && <i aria-hidden className={cn('absolute inset-y-0 bg-primary/12', d === dari ? 'left-1/2' : 'left-0', d === sampai ? 'right-1/2' : 'right-0', kiri && d !== dari && 'rounded-l-full', kanan && d !== sampai && 'rounded-r-full')} />}
              <button type="button" aria-label={dlabel(d)} aria-pressed={dalam} onClick={() => pilihTanggal(d)}
                className={cn('press relative size-8 cursor-pointer rounded-full tabular-nums', ujung ? 'bg-primary font-medium text-primary-foreground' : 'hover:bg-muted', !dalam && !kerja(d) && 'text-muted-foreground', d === hi && !ujung && 'font-semibold text-primary')}>
                {pd(d).getDate()}
              </button>
            </span>
          );
        })}
      </div>
      <p className="mt-3 rounded-full bg-muted px-3 py-1.5 text-center text-xs text-muted-foreground" aria-live="polite">
        {!dari ? 'Semua tanggal' : awal ? `${tglPendek(dari)}, pilih tanggal akhir` : dari === sampai ? tglPendek(dari) : `${tglPendek(dari)} – ${tglPendek(sampai)}`}
      </p>
    </>
  );
}

export function Pilihan<T extends string>({ judul, nilai, ubah, opsi, kolom }: { kolom?: boolean; judul: string; nilai: T; ubah: (v: T) => void; opsi: [T, string][] }) {
  return (
    <fieldset>
      <legend className="mb-1.5 pl-1 text-xs font-medium text-muted-foreground">{judul}</legend>
      <div className={cn('rounded-full bg-muted p-1', kolom ? 'grid grid-cols-2 rounded-3xl' : 'flex')}>
        {opsi.map(([v, teks]) => (
          <label key={v} className={cn('relative flex-auto cursor-pointer rounded-full px-2.5 py-1.5 text-center text-[13px] whitespace-nowrap has-focus-visible:ring-2 has-focus-visible:ring-ring', nilai === v ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>
            <input type="radio" name={judul} className="sr-only" checked={nilai === v} onChange={() => ubah(v)} />
            {nilai === v && <motion.span aria-hidden layoutId={'pilih-' + judul} className="absolute inset-0 rounded-full bg-primary" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
            <span className="relative">{teks}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
