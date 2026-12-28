// Ringkasan biro untuk Kepala Biro: semua tim, dipindah dari pages/Biro.tsx aplikasi lama.
import { ChevronDown } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ingatan, URUT_BAGIAN, pesan, useKantor } from '@/lib/data';
import { batasLemburBanyak, hariAntara, jam, tglPendek } from '@/lib/hitung';
import { muatRekap, type Orang } from '@/lib/rekap';
import { cn } from '@/lib/utils';
import { Galat, KOTAK, Kosong } from '../bagian';
import { Angka, Muncul, Lipat } from '../lentur';
import { BAGIAN } from '../tu/bersama';
import { usePeriode } from './periode';

const adaHasil = (o: Orang) => o.kg.filter((x) => x.url || x.bukti.length).length;
const kurang = (o: Orang) => o.tot < o.target;

export default function Biro() {
  const k = useKantor();
  const orang = k.users.filter((u) => u.aktif && u.tim);
  const { dari, sampai, panel } = usePeriode(false);
  const [data, setData] = useState<Orang[] | null>(null);
  const [galat, setGalat] = useState('');
  const [ulang, setUlang] = useState(0);
  const [fBagian, setFBagian] = useState('');
  const [buka, setBuka] = useState('');

  useEffect(() => {
    let batal = false;
    const kunci = 'biro ' + k.me.id + dari + sampai;
    setData(ingatan.get(kunci) ?? null);
    setGalat('');
    muatRekap(k, orang, dari, sampai).then((d) => { ingatan.set(kunci, d); if (!batal) setData(d); }).catch((e) => !batal && setGalat(pesan(e)));
    return () => { batal = true; };
  }, [dari, sampai, ulang]);

  const semuaTim = k.tim.filter((t) => orang.some((u) => u.tim === t.id));
  const bagian = [...new Set(semuaTim.map((t) => t.bagian))]; // k.tim sudah urut per bagian
  const lingkupTim = semuaTim.filter((t) => !fBagian || t.bagian === fBagian);
  const terpilih = (data || []).filter((o) => lingkupTim.some((t) => t.id === o.u.tim));
  const tim = lingkupTim.map((t) => {
    const a = terpilih.filter((o) => o.u.tim === t.id), tot = a.reduce((s, o) => s + o.tot, 0), target = a.reduce((s, o) => s + o.target, 0);
    return { t, a, pct: target ? Math.round((tot / target) * 100) : 100, lem: a.reduce((s, o) => s + o.l, 0), cuti: a.reduce((s, o) => s + o.nOff, 0), hasil: a.reduce((s, o) => s + adaHasil(o), 0), krg: a.filter(kurang).length };
  }).sort((a, b) => URUT_BAGIAN.indexOf(a.t.bagian) - URUT_BAGIAN.indexOf(b.t.bagian) || a.pct - b.pct);
  const banyak = batasLemburBanyak(hariAntara(dari, sampai));
  const perhatian: [string, Orang[], (o: Orang) => string][] = [
    ['Lembur paling banyak', terpilih.filter((o) => o.l >= banyak).sort((a, b) => b.l - a.l).slice(0, 3), (o) => jam(o.l) + ' jam lembur'],
    ['Paling jauh dari target', terpilih.filter(kurang).sort((a, b) => a.tot - a.target - (b.tot - b.target)).slice(0, 3), (o) => 'kurang ' + jam(o.target - o.tot) + ' jam'],
  ];
  const jumlah = (f: (o: Orang) => number) => terpilih.reduce((s, o) => s + f(o), 0);
  const kpi: [string, number, string, string][] = [
    ['Masuk target', terpilih.filter((o) => !kurang(o)).length, 'orang', `dari ${terpilih.length} orang`],
    ['Total lembur', jumlah((o) => o.l) / 60, 'jam', `${terpilih.filter((o) => o.l).length} orang lembur`],
    ['Libur dan cuti', jumlah((o) => o.nOff), 'hari', 'hari kerja pada rentang ini'],
    ['Hasil kerja', jumlah(adaHasil), 'output', 'kegiatan bertautan atau berfile'],
  ];
  const nama = (id: string) => k.tim.find((t) => t.id === id)?.nama || '';

  return (
    <>
      <p className="mb-4 text-sm text-muted-foreground">Semua tim di Biro Komunikasi Publik, {tglPendek(dari)} sampai {tglPendek(sampai)}.</p>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="order-2 flex min-w-0 flex-col gap-4 lg:order-1">
          <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            {kpi.map(([label, v, u, kaki], i) => (
              <Muncul key={label} i={i} className={cn(KOTAK, 'p-4')}>
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="text-2xl font-medium tracking-tight tabular-nums">{data ? <Angka nilai={v} /> : '–'} <small className="text-xs font-normal text-muted-foreground">{u}</small></dd>
                <dd className="text-xs text-muted-foreground">{data ? kaki : ' '}</dd>
              </Muncul>
            ))}
          </dl>
          {galat ? <Galat pesan={galat} ulang={() => setUlang((x) => x + 1)} /> : !data ? <Kosong>Menghitung…</Kosong> : (
            <>
              <div className={cn(KOTAK, 'rounded-3xl px-5 py-1')}>
                {!tim.length && <Kosong>Belum ada pegawai yang dimasukkan ke tim.</Kosong>}
                <ul>
                  {tim.map((x) => {
                    const terbuka = buka === x.t.id;
                    return (
                      <li key={x.t.id} className="border-t border-border first:border-t-0">
                        <button type="button" aria-expanded={terbuka} onClick={() => setBuka(terbuka ? '' : x.t.id)} className="grid w-full cursor-pointer items-center gap-x-4 gap-y-2 py-3 text-left md:grid-cols-[minmax(0,1fr)_minmax(0,14rem)_4rem_1rem]">
                          <span className="min-w-0">
                            <b className="block text-sm font-medium break-words">{x.t.nama}</b>
                            <small className="block text-xs text-muted-foreground break-words">{BAGIAN[x.t.bagian]}, {x.a.length} orang{x.krg ? `, ${x.krg} belum masuk target` : ''}</small>
                          </span>
                          <span aria-hidden className="h-2 overflow-hidden rounded-full bg-muted"><i className="block h-full rounded-full bg-primary" style={{ width: Math.min(100, x.pct) + '%' }} /></span>
                          <span className="text-sm tabular-nums md:text-right">{x.pct}%</span>
                          <ChevronDown aria-hidden className={cn('size-4 text-muted-foreground transition-transform', terbuka && 'rotate-180')} />
                        </button>
                        <Lipat malas buka={terbuka}>
                          <div className="mb-4 rounded-2xl bg-muted/60 p-4">
                            <p className="mb-2 text-xs text-muted-foreground">Lembur {jam(x.lem)} jam, libur/cuti {x.cuti} hari, hasil {x.hasil}</p>
                            <ul className="rounded-2xl bg-card px-4">
                              {x.a.map((o) => (
                                <li key={o.u.id} className="grid grid-cols-2 gap-x-4 gap-y-1 border-t border-border py-2 text-sm first:border-t-0 xl:grid-cols-[minmax(0,1fr)_9rem_7rem]">
                                  <span className="col-span-2 min-w-0 font-medium break-words xl:col-span-1">{o.u.name}</span>
                                  <span className={cn('tabular-nums xl:text-right', kurang(o) && 'text-rose-600 dark:text-rose-400')}>{jam(o.tot)} / {jam(o.target)} jam</span>
                                  <span className="text-xs text-muted-foreground xl:text-right">{jam(o.l)} jam lembur</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </Lipat>
                      </li>
                    );
                  })}
                </ul>
              </div>
              <div className={cn(KOTAK, 'rounded-3xl p-5')}>
                <h2 className="mb-3 text-[15px]">Perlu perhatian</h2>
                <div className="grid gap-4 md:grid-cols-2">
                  {perhatian.map(([judul, d, teks]) => (
                    <div key={judul} className="min-w-0">
                      <p className="mb-1 text-xs font-medium text-muted-foreground">{judul}</p>
                      {d.length ? d.map((o) => (
                        <div key={o.u.id} className="flex items-start justify-between gap-3 border-t border-border py-2 text-sm first-of-type:border-t-0">
                          <span className="min-w-0"><b className="block font-medium break-words">{o.u.name}</b><small className="block text-xs text-muted-foreground break-words">{nama(o.u.tim)}</small></span>
                          <span className="shrink-0 text-xs tabular-nums">{teks(o)}</span>
                        </div>
                      )) : <p className="text-sm text-muted-foreground">Tidak ada.</p>}
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
        <div className="order-1 flex flex-col gap-4 lg:sticky lg:top-4 lg:order-2 lg:max-h-[calc(100svh-2rem)] lg:overflow-y-auto lg:overscroll-contain [&>*]:shrink-0 lg:[&>*]:!static">
          <div className={cn(KOTAK, 'rounded-3xl p-4')} role="group" aria-label="Saring bagian">
            <h2 className="mb-2 text-xs font-medium text-muted-foreground">Bagian</h2>
            {[['', 'Semua bagian'], ...bagian.map((b) => [b, BAGIAN[b]])].map(([id, teks]) => (
              <button key={id} type="button" aria-pressed={fBagian === id} onClick={() => { setFBagian(id); setBuka(''); }}
                className={cn('flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm transition-colors', fBagian === id ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}>
                <span className="min-w-0 break-words">{teks}</span>
                <span className="shrink-0 text-xs tabular-nums">{orang.filter((u) => !id || k.tim.find((t) => t.id === u.tim)?.bagian === id).length}</span>
              </button>
            ))}
          </div>
          {panel}
        </div>
      </div>
    </>
  );
}
