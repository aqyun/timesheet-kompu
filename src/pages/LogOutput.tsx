// Log & Output: siapa mengerjakan apa.
import { ListChecks, Paperclip, Search, SearchX, Users } from 'lucide-react';
import { startTransition, useEffect, useState, type ReactNode } from 'react';
import { Akordeon } from './lentur';
import { ingatan, keKg, lingkup, namaTim, pesan, salahSatu, useKantor, type Kg } from '@/lib/data';
import { addD, hariIni, jam, tglPanjang, tglPendek } from '@/lib/hitung';
import { pb } from '@/lib/pb';
import { Angka, Ganti, Muncul } from './lentur';
import { KalenderRentang, Pilihan } from './rentang';
import { cn } from '@/lib/utils';
import { Galat, INPUT, KOTAK, Kosong, LinkHasil, WARNA_KAT, hasil } from './bagian';


export default function LogOutput() {
  const k = useKantor(), me = k.me, hi = hariIni(), atasan = me.peran !== 'pegawai';
  const [view, setView] = useState<'orang' | 'hasil'>('orang');
  const [scope, setScope] = useState<'tim' | 'biro'>('biro');
  const [range, setRange] = useState<'1' | '7' | '31' | 'semua' | 'pilih'>('7');
  const [pilihan, setPilihan] = useState({ dari: hi, sampai: hi });
  const [ym, setYm] = useState(hi.slice(0, 7));
  const [awal, setAwal] = useState(''); // klik pertama, menunggu tanggal akhir
  // rentang yang sedang dipakai, dari tombol cepat atau tanggal pilihan sendiri
  // 'semua' tidak punya batas tanggal
  const dari = range === 'semua' ? '' : range === 'pilih' ? pilihan.dari : range === '1' ? hi : range === '7' ? addD(hi, -6) : hi.slice(0, 8) + '01';
  const sampai = range === 'semua' ? '' : range === 'pilih' ? pilihan.sampai : hi;
  const [q, setQ] = useState('');
  const [l, setL] = useState<Kg[] | null>(null);
  const [galat, setGalat] = useState('');
  const [ulang, setUlang] = useState(0);
  // Daftarnya ratusan baris: gambar dulu yang kelihatan, sisanya menyusul setelah halaman selesai muncul,
  // supaya animasi perpindahannya tidak tersendat.
  const [penuh, setPenuh] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => startTransition(() => setPenuh(true)), 550);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    // tim sendiri; Kabag dan Kepala Biro tidak punya tim, jadi pakai orang di bawahnya
    const ids = me.tim ? k.users.filter((u) => u.tim === me.tim).map((u) => u.id) : [me.id, ...lingkup(k).map((u) => u.id)];
    let filter = 'status != "draf"';
    if (dari) filter += pb.filter(' && tanggal >= {:a} && tanggal <= {:b}', { a: dari, b: sampai });
    if (scope === 'tim') filter += ' && ' + salahSatu('pegawai', ids);
    let batal = false;
    const kunci = 'log ' + me.id + filter;
    setL(ingatan.get(kunci) ?? null);
    setGalat('');
    pb.collection('kegiatan')
      .getFullList({ filter, sort: '-tanggal,mulai', requestKey: null })
      .then((r) => { const d = r.map(keKg); ingatan.set(kunci, d); if (!batal) setL(d); })
      .catch((e) => !batal && setGalat(pesan(e)));
    return () => {
      batal = true;
    };
  }, [scope, dari, sampai, ulang]);

  // klik sekali: satu hari; klik tanggal kedua: jadi rentang
  const pilihTanggal = (d: string) => {
    setPilihan(!awal ? { dari: d, sampai: d } : d < awal ? { dari: d, sampai: awal } : { dari: awal, sampai: d });
    setAwal(awal ? '' : d);
    setRange('pilih');
  };

  const nama = (x: Kg) => k.byId.get(x.pegawai)?.name || '';
  const sub = (id: string) => namaTim(k, k.byId.get(id)) || k.byId.get(id)?.jabatan || '';
  const cari = q.trim().toLowerCase();
  const f = (l || []).filter((x) => !cari || `${nama(x)} ${x.judul} ${x.uraian}`.toLowerCase().includes(cari));

  const kosong = (Ikon: typeof Users, teks: string) => (
    <div className={cn(KOTAK, 'flex flex-col items-center gap-3 rounded-3xl px-4 py-14 text-center text-sm text-muted-foreground')}>
      <span className="grid size-11 place-items-center rounded-full bg-muted"><Ikon className="size-5" aria-hidden /></span>
      {teks}
    </div>
  );

  let isi: ReactNode;
  if (galat) isi = <Galat pesan={galat} ulang={() => setUlang((n) => n + 1)} />;
  else if (!l) isi = <div className="min-h-48"><Kosong>Memuat…</Kosong></div>;
  else if (view === 'hasil') {
    const g = f.filter((x) => hasil(x).length);
    isi = g.length ? (
      <div className="grid gap-3 sm:grid-cols-2">
        {(penuh ? g : g.slice(0, 12)).map((x, i) => (
          <Muncul key={x.id} i={Math.min(i, 8)} className={cn(KOTAK, 'flex flex-col gap-1 rounded-3xl p-5')}>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{hasil(x)[0].jenis}</span>
            <b className="text-sm font-medium">{x.judul}</b>
            <small className="text-xs text-muted-foreground">
              {nama(x)}, {tglPendek(x.tanggal)}
              {atasan ? `, ${jam(x.e - x.s)} jam` : ''}
            </small>
            <span className="mt-2 flex flex-wrap gap-3">
              <LinkHasil x={x} />
            </span>
          </Muncul>
        ))}
      </div>
    ) : (
      kosong(Paperclip, 'Belum ada hasil yang dilampirkan di rentang ini.')
    );
  } else if (!f.length) isi = kosong(SearchX, 'Tidak ada yang cocok. Coba rentang atau kata lain.');
  else
    isi = [...new Set(f.map((x) => x.tanggal))].slice(0, penuh ? undefined : 1).map((d) => {
      const hari = f.filter((x) => x.tanggal === d);
      const urut = (id: string) => sub(id) + (k.byId.get(id)?.name || '');
      const orang = [...new Set(hari.map((x) => x.pegawai))].sort((a, b) => urut(a).localeCompare(urut(b))).slice(0, penuh ? undefined : 12);
      return (
        <section key={d}>
          <h3 className="mb-2 pl-1 text-sm font-medium text-muted-foreground">
            {d === hi ? 'Hari ini, ' : ''}
            {tglPanjang(d)}
          </h3>
          <Akordeon
            items={orang.map((p) => {
              const kg = hari.filter((x) => x.pegawai === p).sort((a, b) => a.s - b.s);
              const nm = k.byId.get(p)?.name || '';
              return {
                id: p,
                icon: (
                  <span className="grid size-9 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                    {(nm || '?').split(/\s+/).slice(0, 2).map((n) => n[0]).join('').toUpperCase()}
                  </span>
                ),
                title: (
                  <span className="flex items-center gap-3">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{nm}</span>
                      <span className="block truncate text-xs font-normal text-muted-foreground">
                        {sub(p)}{atasan && `, ${jam(kg.reduce((a, x) => a + x.e - x.s, 0))} jam`}
                        {kg.some((x) => x.lembur) && <span className="text-amber-700 dark:text-amber-400">, ada lembur</span>}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs font-normal text-muted-foreground">{kg.length} kegiatan</span>
                  </span>
                ),
                description: (
                  <div className="space-y-3">
                    {kg.map((x) => (
                      <div key={x.id} className="flex gap-3 border-t border-border pt-3">
                        <i aria-hidden className="mt-2 size-2 shrink-0 rounded-full" style={{ background: WARNA_KAT[x.kategori] }} />
                        <div className="min-w-0 flex-1">
                          <b className="text-sm font-medium text-foreground">{x.judul}</b>
                          {x.uraian && <p className="text-xs leading-5">{x.uraian}</p>}
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1 text-xs">
                          {atasan && <span>{jam(x.e - x.s)} jam</span>}
                          <LinkHasil x={x} />
                        </div>
                      </div>
                    ))}
                  </div>
                ),
              };
            })}
          />
        </section>
      );
    });

  const diubah = view !== 'orang' || scope !== 'biro' || range !== '7' || !!q;
  const reset = () => {
    setView('orang');
    setScope('biro');
    setRange('7');
    setAwal('');
    setYm(hi.slice(0, 7));
    setQ('');
  };

  return (
    <div className="grid w-full items-start gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="order-2 flex min-w-0 flex-col gap-5 lg:order-1">
        <section className={cn(KOTAK, 'rounded-3xl p-6')}>
          <h2 className="text-[1.375rem] leading-tight">Jejak Kerja Biro Komunikasi Publik</h2>
          <p className="text-sm text-muted-foreground">
            Kegiatan dan hasil kerja rekan-rekan.
          </p>
          {/* ringkasan mengikuti filter yang sedang dipakai */}
          <dl className="mt-5 grid grid-cols-3 gap-3">
            {([
              ['Total kegiatan', f.length, ListChecks],
              ['Total orang', new Set(f.map((x) => x.pegawai)).size, Users],
              ['Total hasil', f.flatMap(hasil).length, Paperclip],
            ] as const).map(([label, n, Ikon], i) => (
              <Muncul key={label} i={i} className="min-w-0 rounded-2xl border border-border p-4">
                <dt className="flex flex-col items-start gap-2 text-xs text-muted-foreground xl:flex-row xl:items-center">
                  <span aria-hidden className="hidden size-7 shrink-0 place-items-center rounded-full bg-primary/10 text-primary sm:grid"><Ikon className="size-3.5" /></span>
                  <span>{label}</span>
                </dt>
                <dd className="mt-3 text-3xl leading-none font-medium tracking-tight tabular-nums">{l ? <Angka nilai={n} desimal={0} /> : '–'}</dd>
              </Muncul>
            ))}
          </dl>
          <div className="relative mt-4">
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground" />
            <input type="search" className={cn(INPUT, 'h-11 rounded-full pl-11')} aria-label="Cari nama atau pekerjaan" placeholder="Cari nama atau pekerjaan" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </section>
        <Ganti kunci={[view, scope, range, pilihan.dari, pilihan.sampai, !!l].join()} className="flex flex-col gap-5">{isi}</Ganti>
      </div>

        <div role="search" aria-label="Filter" className={cn(KOTAK, 'order-1 flex flex-col gap-4 rounded-3xl p-5 lg:sticky lg:top-4 lg:order-2')}>
          <div className="flex items-center justify-between">
            <h2 className="text-[15px]">Filter</h2>
            {diubah && <button type="button" className="cursor-pointer text-xs font-medium text-primary hover:underline" onClick={reset}>Atur ulang</button>}
          </div>
          <Pilihan judul="Tampilan" nilai={view} ubah={setView} opsi={[['orang', 'Per orang'], ['hasil', 'Per hasil']]} />
          <Pilihan judul="Lingkup" nilai={scope} ubah={setScope} opsi={[['tim', me.tim ? 'Tim saya' : 'Bagian saya'], ['biro', 'Seluruh biro']]} />
          <Pilihan judul="Rentang" nilai={range} ubah={(v) => { setRange(v); setAwal(''); setYm(hi.slice(0, 7)); }} kolom opsi={[['1', 'Hari ini'], ['7', '7 hari'], ['31', 'Bulan ini'], ['semua', 'Semua data']]} />
          <fieldset className="border-t border-border pt-3">
            <legend className="sr-only">Tanggal</legend>
            <KalenderRentang ym={ym} setYm={setYm} dari={dari} sampai={sampai} awal={awal} pilih={pilihTanggal} />
          </fieldset>
        </div>
    </div>
  );
}
