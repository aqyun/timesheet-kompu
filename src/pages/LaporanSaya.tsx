// Rekap pribadi pegawai: angka, kegiatan, dan kendala pada periode yang dipilih, bisa diunduh sebagai PDF.
import { Magnetic } from '@/components/motion/magnetic';
import { CalendarOff, ClipboardList, Clock, MessageSquareWarning, Paperclip, Timer } from 'lucide-react';
import { useState } from 'react';
import { TombolUnduh } from './unduh';
import { ATASAN_BIRO, CAT, ST, adalahFile, namaTim, petaLibur, useKantor, useSaya } from '@/lib/data';
import { addD, fmt, hariBulan, hariIni, jam, m2d, targetRentang, tglPanjang, tglPendek } from '@/lib/hitung';
import { cn } from '@/lib/utils';
import { Galat, KOTAK, Kosong, LinkHasil, Pil, hasil } from './bagian';
import { lemburDay, type Saya } from './FormKegiatan';
import { Hitung, Ganti, Muncul, TglInput } from './lentur';
import { KalenderRentang, Pilihan } from './rentang';

export default function LaporanSaya() {
  const saya = useSaya();
  if (saya.galat) return <Galat pesan={saya.galat} ulang={saya.muat} />;
  if (!saya.siap) return <Kosong>Menyusun laporanmu…</Kosong>;
  return <Isi saya={saya} />;
}

type Periode = 'hari' | 'bulan' | '1' | '2' | '3' | '4' | 'semua' | 'custom';

function Isi({ saya }: { saya: Saya }) {
  const k = useKantor(), me = k.me, A = k.aturan, hi = hariIni(), { ev, pres, libur } = saya;
  const tahun = hi.slice(0, 4);
  // yang dibuka pertama adalah triwulan sekarang; 'custom' kalau tanggalnya dipilih atau diketik sendiri
  const [periode, setPeriode] = useState<Periode>(() => String(Math.ceil(+hi.slice(5, 7) / 3)) as Periode);
  const [pilihan, setPilihan] = useState({ dari: hi, sampai: hi });
  const [ym, setYm] = useState(hi.slice(0, 7));
  const [awal, setAwal] = useState('');

  // 'semua' membentang dari catatan paling awal sampai yang paling akhir, paling sedikit sampai hari ini
  const tercatat = [hi, ...ev.map((x) => x.tanggal), ...libur.map((x) => x.tanggal), ...Object.keys(pres)].sort();
  const bulan = (n: number) => `${tahun}-${String(n).padStart(2, '0')}`;
  const rentang = (p: Periode): [string, string] =>
    p === 'custom' ? [pilihan.dari, pilihan.sampai]
      : p === 'semua' ? [tercatat[0], tercatat.at(-1)!]
      : p === 'hari' ? [hi, hi]
      : p === 'bulan' ? [hi.slice(0, 8) + '01', hariBulan(hi.slice(0, 7)).at(-1)!]
      : [bulan(+p * 3 - 2) + '-01', hariBulan(bulan(+p * 3)).at(-1)!];
  const [dari, sampai] = rentang(periode);
  const pakai = (p: Periode) => {
    const [a, b] = rentang(p);
    setPeriode(p);
    setAwal('');
    setYm((a <= hi && hi <= b ? hi : a).slice(0, 7));
  };
  const atur = (a: string, b: string) => {
    setPilihan({ dari: a, sampai: b });
    setPeriode('custom');
    setAwal('');
    setYm(a.slice(0, 7));
  };
  // klik sekali: satu hari; klik tanggal kedua: jadi rentang
  const pilihTanggal = (d: string) => {
    setPilihan(!awal ? { dari: d, sampai: d } : d < awal ? { dari: d, sampai: awal } : { dari: awal, sampai: d });
    setAwal(awal ? '' : d);
    setPeriode('custom');
  };

  const hari: string[] = [];
  for (let d = dari; d <= sampai; d = addD(d, 1)) hari.push(d);
  const off = petaLibur(k.liburKantor, libur);
  const isi = ev.filter((x) => x.tanggal >= dari && x.tanggal <= sampai).sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.s - b.s);
  const total = isi.reduce((a, x) => a + x.e - x.s, 0);
  const target = targetRentang(hari, off, A);
  const lembur = hari.reduce((a, d) => a + lemburDay(ev, A, d, pres[d]?.masuk ?? null).jam, 0);
  const cuti = hari.filter((d) => off[d] && ![0, 6].includes(new Date(d + 'T00:00').getDay())).length;
  const draf = isi.filter((x) => x.status === 'draf').length;
  const kendala = isi.filter((x) => x.kendala.trim());
  // tahun ditulis dua kali kalau rentangnya lintas tahun
  const tahunDari = dari.slice(0, 4) === sampai.slice(0, 4) ? '' : ' ' + dari.slice(0, 4);
  const labelPeriode = (sambung: string) => `${tglPendek(dari)}${dari !== sampai ? `${tahunDari}${sambung}${tglPendek(sampai)}` : ''} ${sampai.slice(0, 4)}`;
  const atasan = k.byId.get(me.atasan)?.name || (me.peran === 'pimpinan' ? ATASAN_BIRO : undefined);

  // pustaka PDF baru dimuat saat tombol ditekan
  const unduh = async () => {
    const { susunPdf } = await import('@/lib/laporanPdf');
    susunPdf({
      periode: labelPeriode(' - '),
      nama: me.name || me.nip,
      rincian: [me.jabatan, namaTim(k, me), atasan && `atasan langsung: ${atasan}`].filter(Boolean).join(', '),
      angka: angka.map((a) => [a.label, `${a.n.toLocaleString('id-ID', { maximumFractionDigits: a.desimal })} ${a.satuan}`]),
      kegiatan: isi.map((x) => [tglPendek(x.tanggal), `${m2d(x.s)}-${m2d(x.e)}`, `${x.judul}\n${CAT[x.kategori]}, ${fmt(x.e - x.s)}${x.lembur ? ', lembur' : ''}`, ST[x.status], hasil(x).map((_, i, h) => (h.length > 1 ? `Hasil ${i + 1}` : 'Lihat')).join('\n')]),
      tautan: isi.map((x) => hasil(x).map((h) => (adalahFile(h.href) ? '' : h.href))), // file perlu login, tidak ditautkan
      kendala: kendala.map((x) => [tglPendek(x.tanggal), `${x.kendala}\n${x.judul}`]),
    }).save(`laporan-${dari}-sd-${sampai}.pdf`);
  };

  const angka = [
    { label: 'Jam kerja', n: total / 60, desimal: 1, satuan: `/ ${jam(target)} jam`, Ikon: Clock },
    { label: 'Lembur', n: lembur, desimal: 0, satuan: 'jam', Ikon: Timer },
    { label: 'Libur & cuti', n: cuti, desimal: 0, satuan: 'hari', Ikon: CalendarOff },
    { label: 'Hasil', n: isi.flatMap(hasil).length, desimal: 0, satuan: 'lampiran', Ikon: Paperclip },
  ];

  const kosong = (Ikon: typeof Clock, teks: string) => (
    <div className="flex flex-col items-center gap-3 px-4 py-8 text-center text-sm text-muted-foreground">
      <span className="grid size-11 place-items-center rounded-full bg-muted"><Ikon className="size-5" aria-hidden /></span>
      {teks}
    </div>
  );

  return (
    <div className="grid w-full items-start gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="order-2 flex min-w-0 flex-col gap-5 lg:order-1">
        <section className={cn(KOTAK, 'rounded-3xl p-6')}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex min-w-0 flex-1 items-center gap-4">
              <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-full bg-primary text-lg font-medium text-primary-foreground">
                {(me.name || me.nip).split(/\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase()}
              </span>
              <div className="min-w-0">
                <h2 className="text-[1.375rem] leading-tight">{me.name || me.nip}</h2>
                <p className="text-sm text-muted-foreground">{[me.jabatan, namaTim(k, me)].filter(Boolean).join(', ')}</p>
                <p className="text-xs text-muted-foreground">
                  Periode {labelPeriode(' – ')}{atasan && `, atasan langsung: ${atasan}`}
                </p>
              </div>
            </div>
            <Magnetic strength={0.25}><TombolUnduh unduh={unduh} /></Magnetic>
          </div>

          <dl className="mt-6 grid grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] gap-3">
            {angka.map((a, i) => (
              <Muncul key={a.label} i={i} className="rounded-2xl border border-border p-4">
                <dt className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary/10 text-primary"><a.Ikon className="size-3.5" aria-hidden /></span>
                  {a.label}
                </dt>
                <dd className="mt-3 flex items-baseline gap-1.5 tabular-nums">
                  <span className="text-3xl leading-none font-medium tracking-tight"><Hitung nilai={a.n} desimal={a.desimal} /></span>
                  <small className="text-xs text-muted-foreground">{a.satuan}</small>
                </dd>
              </Muncul>
            ))}
          </dl>
        </section>

        <Ganti kunci={dari + sampai} className="flex min-w-0 flex-col gap-5">
          <section className={cn(KOTAK, 'rounded-3xl p-6')}>
            <h3 className="text-[15px]">
              Kegiatan <span className="text-muted-foreground">({isi.length}{draf > 0 && `, termasuk ${draf} draf`})</span>
            </h3>
            {[...new Set(isi.map((x) => x.tanggal))].map((d) => (
              <div key={d} className="mt-4">
                <h4 className="text-xs font-medium text-muted-foreground">{tglPanjang(d)}</h4>
                {isi.filter((x) => x.tanggal === d).map((x) => (
                  <div key={x.id} className="flex gap-3 border-b border-border py-2.5 last:border-b-0">
                    <span className="w-24 shrink-0 text-xs leading-5 text-muted-foreground tabular-nums">{m2d(x.s)}–{m2d(x.e)}</span>
                    <div className="min-w-0 flex-1">
                      <b className="block text-sm font-medium">{x.judul}</b>
                      <small className="block text-xs text-muted-foreground">
                        {CAT[x.kategori]}, {fmt(x.e - x.s)}
                        {x.lembur && <span className="text-amber-700 dark:text-amber-400">, lembur</span>}
                      </small>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <Pil st={x.status} />
                      <LinkHasil x={x} />
                    </div>
                  </div>
                ))}
              </div>
            ))}
            {!isi.length && kosong(ClipboardList, 'Belum ada kegiatan pada periode ini.')}
          </section>

          <section className={cn(KOTAK, 'rounded-3xl p-6')}>
            <h3 className="mb-1 text-[15px]">Kendala</h3>
            {kendala.map((x) => (
              <p key={x.id} className="border-b border-border py-2.5 text-sm last:border-b-0">
                {x.kendala}
                <small className="block text-xs text-muted-foreground">{tglPendek(x.tanggal)}, {x.judul}</small>
              </p>
            ))}
            {!kendala.length && kosong(MessageSquareWarning, 'Tidak ada kendala yang dicatat.')}
          </section>
        </Ganti>

      </div>

        <div className={cn(KOTAK, 'order-1 flex flex-col gap-4 rounded-3xl p-5 lg:sticky lg:top-4 lg:order-2')}>
          <Pilihan judul="Periode" nilai={periode} ubah={pakai} opsi={[['hari', 'Hari ini'], ['bulan', 'Bulan ini'], ['semua', 'Semua data']]} />
          <Pilihan judul="Triwulan" nilai={periode} ubah={pakai} opsi={[['1', 'I'], ['2', 'II'], ['3', 'III'], ['4', 'IV']]} />
          <fieldset className="border-t border-border pt-3">
            <legend className="sr-only">Tanggal</legend>
            <div className="mb-3 grid grid-cols-2 gap-2">
              <TglInput label="Dari" value={dari} ubah={(d) => atur(d, d > sampai ? d : sampai)} />
              <TglInput label="Sampai" value={sampai} ubah={(d) => atur(d < dari ? d : dari, d)} />
            </div>
            <KalenderRentang ym={ym} setYm={setYm} dari={dari} sampai={sampai} awal={awal} pilih={pilihTanggal} />
          </fieldset>
        </div>
    </div>
  );
}
