// Kalender satu bulan dengan tanggal bertanda, dipakai Libur Kantor dan WFH / WFA.
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addD, addM, dlabel, hariIni, kerja, monday, pd } from '@/lib/hitung';
import { cn } from '@/lib/utils';
import { IKON, KOTAK } from '../bagian';
import { Ganti, TombolBulan, jangkar, type Jangkar } from '../lentur';

export type Tanda = { warna: string; ket: string };

export function Penanggalan({ ym, setYm, tanda, terpilih, klik, legenda }: {
  ym: string;
  setYm: (v: string) => void;
  tanda: (d: string) => Tanda | undefined;
  terpilih?: string;
  klik: (d: string, anchor: Jangkar) => void;
  legenda: [string, string][];
}) {
  const hi = hariIni();
  return (
    <div className={cn(KOTAK, 'rounded-3xl p-5')}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <TombolBulan ym={ym} pilih={setYm} />
        <span className="flex gap-1">
          <button type="button" className={IKON} aria-label="Bulan sebelumnya" onClick={() => setYm(addM(ym, -1))}><ChevronLeft className="size-4" /></button>
          <button type="button" className={IKON} aria-label="Bulan berikutnya" onClick={() => setYm(addM(ym, 1))}><ChevronRight className="size-4" /></button>
        </span>
      </div>
      <Ganti kunci={ym} geser={false}>
        <div className="grid grid-cols-7 justify-items-center gap-y-1 text-center text-sm">
          {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((x) => <span key={x} className="pb-1 text-xs text-muted-foreground">{x}</span>)}
          {Array.from({ length: 42 }, (_, i) => addD(monday(ym + '-01'), i)).map((d) => {
            if (d.slice(0, 7) !== ym) return <span key={d} className="size-11" />;
            const t = tanda(d), judul = `${dlabel(d)}${t ? ', ' + t.ket : ''}`;
            return (
              <button key={d} type="button" title={judul} aria-label={judul} onClick={(e) => klik(d, jangkar(e))}
                className={cn('press grid size-11 cursor-pointer place-items-center rounded-full tabular-nums', t ? t.warna : cn('hover:bg-muted', !kerja(d) && 'text-muted-foreground'),
                  d === hi && !t && 'font-semibold text-primary', d === terpilih && 'ring-2 ring-primary ring-offset-2 ring-offset-card')}>
                {pd(d).getDate()}
              </button>
            );
          })}
        </div>
      </Ganti>
      <div className="mt-3 flex flex-wrap gap-4 border-t border-border pt-3 text-xs text-muted-foreground">
        {legenda.map(([teks, warna]) => <span key={teks} className="flex items-center gap-1.5"><i aria-hidden className={cn('size-2.5 rounded-full', warna)} />{teks}</span>)}
      </div>
    </div>
  );
}
