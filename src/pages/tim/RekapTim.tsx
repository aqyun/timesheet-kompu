// Rekap tim: jam, lembur, dan target tiap bawahan langsung.
import { ChevronDown } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ingatan, lingkup, pesan, salahSatu, useKantor } from '@/lib/data';
import { batasLemburBanyak, hariAntara, jam, kerja, statusRekap, targetRentang, tglPendek, type StatusRekap } from '@/lib/hitung';
import { pb } from '@/lib/pb';
import { bawahan, muatRekap, type Orang } from '@/lib/rekap';
import { cn } from '@/lib/utils';
import { Galat, KOTAK, Kosong } from '../bagian';
import { Angka, Muncul, Lipat } from '../lentur';
import SaringTim from './SaringTim';
import { usePeriode } from './periode';

const ST: Record<StatusRekap, string> = { banyak: 'Kurang, lembur banyak', kurang: 'Kurang dari target', karena: 'Tercapai karena lembur', ok: 'Tercapai' };
const WARNA: Record<StatusRekap, string> = { banyak: 'bg-rose-600 text-white', kurang: 'bg-rose-600 text-white', karena: 'bg-amber-200 text-amber-900', ok: 'bg-primary text-primary-foreground' };
const URUT: Record<StatusRekap, number> = { banyak: 0, kurang: 1, karena: 2, ok: 3 };

function Bar({ b, l, max }: { b: number; l: number; max: number }) {
  const p = Math.min(100, (b / (max || 1)) * 100);
  return (
    <div aria-hidden className="flex h-2 overflow-hidden rounded-full bg-muted">
      <i className="bg-primary" style={{ width: p + '%' }} />
      <i style={{ width: Math.min(100 - p, (l / (max || 1)) * 100) + '%', background: 'repeating-linear-gradient(45deg, #f5c451 0 4px, #fdeec2 4px 8px)' }} />
    </div>
  );
}

export default function RekapTim() {
  const k = useKantor();
  // Kabag melihat semua orang di bagiannya, ketua hanya bawahan langsung
  const kabag = k.me.peran === 'kabag';
  const anggota = kabag ? lingkup(k).filter((u) => u.aktif) : bawahan(k);
  const [fTim, setFTim] = useState('');
  const timLingkup = k.tim.filter((t) => anggota.some((u) => u.tim === t.id) || (kabag && k.byId.get(t.ketua)?.atasan === k.me.id));
  const { dari, sampai, panel } = usePeriode(false);
  const [filt, setFilt] = useState<'semua' | StatusRekap>('semua');
  const [buka, setBuka] = useState('');
  const [data, setData] = useState<Orang[] | null>(null);
  const [galat, setGalat] = useState('');
  const [tunggu, setTunggu] = useState<Record<string, number>>({});
  const [ulang, setUlang] = useState(0);

  useEffect(() => {
    let batal = false;
    const kunci = 'rekap ' + k.me.id + dari + sampai;
    setData(ingatan.get(kunci) ?? null);
    setGalat('');
    muatRekap(k, anggota, dari, sampai).then((d) => { ingatan.set(kunci, d); if (!batal) setData(d); }).catch((e) => !batal && setGalat(pesan(e)));
    return () => { batal = true; };
  }, [dari, sampai, ulang]);
  useEffect(() => { // menunggu persetujuan, semua tanggal
    if (!anggota.length) return;
    pb.collection('kegiatan').getFullList({ filter: `${salahSatu('pegawai', anggota.map((u) => u.id))} && status = "diajukan"`, fields: 'pegawai', requestKey: null })
      .then((l) => setTunggu(l.reduce<Record<string, number>>((a, x) => ({ ...a, [x.pegawai]: (a[x.pegawai] || 0) + 1 }), {}))).catch(() => {});
  }, []);

  const hari = hariAntara(dari, sampai), nk = hari.filter(kerja).length, banyak = batasLemburBanyak(hari);
  const all = (data || []).filter((o) => !fTim || o.u.tim === fTim).map((o) => ({ o, s: statusRekap(o.tot, o.l, o.target, banyak) })).sort((a, b) => URUT[a.s] - URUT[b.s] || a.o.tot - b.o.tot);
  const n = (s: StatusRekap) => all.filter((x) => x.s === s).length, max = Math.max(1, ...all.map((x) => Math.max(x.o.target, x.o.tot)));
  const list = all.filter((x) => filt === 'semua' || x.s === filt);
  const jenis = (o: Orang) => { // jam per judul kerja, enam terbesar
    const m = new Map<string, number>();
    o.kg.forEach((x) => m.set(x.judul, (m.get(x.judul) || 0) + x.e - x.s));
    return [...m].sort((a, b) => b[1] - a[1]).slice(0, 6);
  };

  const menunggu = Object.entries(tunggu).filter(([id]) => !fTim || k.byId.get(id)?.tim === fTim);
  const kpi: [string, number, string, string][] = [
    ['Target rentang ini', targetRentang(hari, {}, k.aturan) / 60, 'jam', `${nk} hari kerja`],
    ['Belum masuk target', n('banyak') + n('kurang'), 'orang', `${n('banyak')} di antaranya lembur banyak`],
    ['Total lembur', all.reduce((a, x) => a + x.o.l, 0) / 60, 'jam', `${all.filter((x) => x.o.l).length} orang lembur`],
    ['Menunggu persetujuan', menunggu.reduce((a, [, x]) => a + x, 0), 'kegiatan', `${menunggu.length} orang`],
  ];

  return (
    <>
      <p className="mb-4 text-sm text-muted-foreground">{anggota.length} orang {kabag ? 'di bagianmu' : 'di bawahmu langsung'}, {tglPendek(dari)} sampai {tglPendek(sampai)}.</p>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="order-2 min-w-0 lg:order-1">
          <dl className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
            {kpi.map(([label, v, u, kaki], i) => (
              <Muncul key={label} i={i} className={cn(KOTAK, 'p-4')}>
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="text-2xl font-medium tracking-tight tabular-nums">{data ? <Angka nilai={v} /> : '–'} <small className="text-xs font-normal text-muted-foreground">{u}</small></dd>
                <dd className="text-xs text-muted-foreground">{data ? kaki : ' '}</dd>
              </Muncul>
            ))}
          </dl>
          {galat ? <Galat pesan={galat} ulang={() => setUlang((x) => x + 1)} /> : (
            <div className={cn(KOTAK, 'p-4')}>
              <div className="mb-2 flex flex-wrap gap-2" role="group" aria-label="Saring status">
                {(['semua', 'banyak', 'kurang', 'karena', 'ok'] as const).map((s) => (
                  <button key={s} type="button" aria-pressed={filt === s} onClick={() => setFilt(s)}
                    className={cn('press inline-flex cursor-pointer items-center gap-2 rounded-full py-1.5 pr-1.5 pl-3 text-[13px]', filt === s ? 'bg-primary text-primary-foreground' : 'bg-muted')}>
                    {s === 'semua' ? 'Semua' : ST[s]}
                    <span className="w-6 rounded-full bg-card text-center text-[11px] text-foreground tabular-nums">{s === 'semua' ? all.length : n(s)}</span>
                  </button>
                ))}
              </div>
              {!data ? <Kosong>Menghitung…</Kosong> : !list.length ? <Kosong>{anggota.length ? 'Tidak ada pegawai dengan status ini.' : 'Belum ada bawahan langsung.'}</Kosong> : list.map(({ o, s }) => (
                <div key={o.u.id} className="border-t border-border">
                  <button type="button" aria-expanded={buka === o.u.id} onClick={() => setBuka(buka === o.u.id ? '' : o.u.id)}
                    className="grid w-full cursor-pointer items-center gap-x-4 gap-y-2 py-3 text-left md:grid-cols-[12rem_minmax(0,1fr)_4rem_4rem_11rem_1rem]">
                    <span className="min-w-0"><b className="block text-sm font-medium break-words">{o.u.name}</b><small className="block text-xs text-muted-foreground">{o.u.jabatan}</small></span>
                    <span className="min-w-0"><Bar b={o.b} l={o.l} max={max} /><small className="mt-1 block text-xs text-muted-foreground">{jam(o.b)} jam biasa{o.l ? `, ${jam(o.l)} jam lembur` : ''}{o.tot < o.target ? `, kurang ${jam(o.target - o.tot)}` : ''}{o.nOff ? `, ${o.nOff} hari libur/cuti` : ''}</small></span>
                    <span className="text-right text-sm tabular-nums">{jam(o.tot)}<small className="block text-[11px] text-muted-foreground">total</small></span>
                    <span className="text-right text-sm tabular-nums">{jam(o.l)}<small className="block text-[11px] text-muted-foreground">lembur</small></span>
                    <span className={cn('justify-self-start rounded-full px-2.5 py-1 text-[11px] font-medium', WARNA[s])}>{ST[s]}</span>
                    <ChevronDown aria-hidden className={cn('size-4 text-muted-foreground transition-transform', buka === o.u.id && 'rotate-180')} />
                  </button>
                  <Lipat malas buka={buka === o.u.id}>
                    <div className="grid gap-6 pb-4 text-sm md:grid-cols-2">
                      <div>
                        <h3 className="mb-2 text-sm">Per hari</h3>
                        {o.hari.filter((x) => kerja(x.t) || x.b + x.l).map((x) => (
                          <div key={x.t} className="grid grid-cols-[3.5rem_minmax(0,1fr)_9rem] items-center gap-3 py-0.5 text-xs">
                            <span>{tglPendek(x.t)}</span><Bar b={x.b} l={x.l} max={12 * 60} />
                            <span className="truncate text-muted-foreground">{[x.b + x.l ? jam(x.b + x.l) + ' jam' + (x.l ? `, ${jam(x.l)} lembur` : '') : '', x.off || ''].filter(Boolean).join(', ') || 'kosong'}</span>
                          </div>
                        ))}
                      </div>
                      <div>
                        <h3 className="mb-2 text-sm">Jenis pekerjaan</h3>
                        <ul>{jenis(o).map(([j, m]) => <li key={j} className="flex justify-between gap-3 py-0.5 text-xs"><span>{j}</span><b className="shrink-0 font-medium">{jam(m)} jam</b></li>)}</ul>
                        {o.kendala && <p className="mt-2 text-xs"><b className="font-medium">Kendala:</b> {o.kendala}</p>}
                        <p className="mt-2 text-xs text-muted-foreground">{tunggu[o.u.id] ? `${tunggu[o.u.id]} kegiatan menunggu persetujuanmu.` : 'Tidak ada yang menunggu persetujuan.'}</p>
                      </div>
                    </div>
                  </Lipat>
                </div>
              ))}
              <p className="border-t border-border pt-3 text-xs text-muted-foreground">Lembur banyak berarti minimal {jam(banyak)} jam pada rentang ini. Kegiatan draf belum ikut dihitung.</p>
            </div>
          )}
        </div>
        <div className="order-1 flex flex-col gap-4 lg:sticky lg:top-4 lg:max-h-[calc(100svh-2rem)] lg:overflow-y-auto lg:overscroll-contain [&>*]:shrink-0 lg:order-2 lg:[&>*]:!static">
          {(kabag || timLingkup.length > 1) && (
            <div className={cn(KOTAK, 'rounded-3xl p-4')}>
              <SaringTim tim={timLingkup} orang={anggota} nilai={fTim} ubah={setFTim} />
            </div>
          )}
          {panel}
        </div>
      </div>
    </>
  );
}
