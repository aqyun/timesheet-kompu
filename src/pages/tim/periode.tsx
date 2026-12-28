// Panel periode di sebelah kanan, dipakai Rekap Tim dan Laporan.
import { useState } from 'react';
import { addD, addM, hariIni } from '@/lib/hitung';
import { cn } from '@/lib/utils';
import { KOTAK } from '../bagian';
import { KalenderRentang, Pilihan } from '../rentang';

export type Cepat = '7' | 'bulan' | 'lalu' | 'triwulan' | 'pilih';
const akhirBulan = (ym: string) => addD(addM(ym, 1) + '-01', -1);

/* penuh: bulan dan triwulan dihitung utuh, supaya periode laporan tidak berubah tiap hari */
export function usePeriode(penuh: boolean) {
  const hi = hariIni(), bulan = hi.slice(0, 7);
  const [cepat, setCepat] = useState<Cepat>('bulan');
  const [pilihan, setPilihan] = useState({ dari: hi, sampai: hi });
  const [ym, setYm] = useState(bulan);
  const [awal, setAwal] = useState('');
  const awalTw = bulan.slice(0, 5) + String(Math.floor((+bulan.slice(5) - 1) / 3) * 3 + 1).padStart(2, '0');
  const RENTANG: Record<Cepat, [string, string]> = {
    '7': [addD(hi, -6), hi],
    bulan: [bulan + '-01', penuh ? akhirBulan(bulan) : hi],
    lalu: [addM(bulan, -1) + '-01', akhirBulan(addM(bulan, -1))],
    triwulan: [awalTw + '-01', penuh ? akhirBulan(addM(awalTw, 2)) : hi],
    pilih: [pilihan.dari, pilihan.sampai],
  };
  const [dari, sampai] = RENTANG[cepat];

  const panel = (
    <div aria-label="Periode" className={cn(KOTAK, 'order-1 flex flex-col gap-4 p-4 lg:sticky lg:top-4 lg:order-2')}>
      <Pilihan<Cepat> judul="Periode" kolom nilai={cepat} ubah={(v) => { setCepat(v); setAwal(''); setYm(v === 'lalu' ? addM(bulan, -1) : bulan); }}
        opsi={[penuh ? ['lalu', 'Bulan lalu'] : ['7', '7 hari'], ['bulan', 'Bulan ini'], ['triwulan', 'Triwulan'], ['pilih', 'Pilih sendiri']]} />
      <div className="border-t border-border pt-3">
        <KalenderRentang ym={ym} setYm={setYm} dari={dari} sampai={sampai} awal={awal}
          pilih={(d) => { setPilihan(!awal ? { dari: d, sampai: d } : d < awal ? { dari: d, sampai: awal } : { dari: awal, sampai: d }); setAwal(awal ? '' : d); setCepat('pilih'); }} />
      </div>
    </div>
  );
  return { dari, sampai, panel };
}
