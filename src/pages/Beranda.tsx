// Beranda pegawai: ringkasan jam, yang perlu ditindaklanjuti, hari ini, kalender bulan, dan kegiatan rekan.
import { Pesan } from './bagian';
import { MagneticButton } from '@/components/motion/button/magnetic';
import { Button } from '@/components/motion/button/base';
import { CalendarCheck, CalendarClock, CalendarDays, CheckCheck, ChevronRight, Plus, X, type LucideIcon } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useReducedMotion } from 'motion/react';
import { ShaderBackground } from '@/components/motion/shader-background';
import { TiltCard } from '@/components/motion/tilt-card';
import { toast } from '@/components/motion/animated-toast-stack';
import { ingatan, CAT, keKg, lingkup, namaTim, pesan, petaLibur, useKantor, useSaya, type Kg } from '@/lib/data';
import { BULAN, addD, addM, dlabel, fmt, hariBulan, hariIni, jam, jam1, kerja, m2d, mlabel, monday, pd, targetRentang } from '@/lib/hitung';
import { pb } from '@/lib/pb';
import { cn } from '@/lib/utils';
import { GARIS, Galat, Geser, IKON, INPUT, KOTAK, Kosong, LinkHasil, Pil, Segmen, UTAMA, WARNA_KAT, hasil } from './bagian';
import { Angka, Muncul, PilihTanggal, Popup, TombolBulan, jangkar, type Jangkar } from './lentur';
import PanelKegiatan, { lemburDay, type Saya, type Target } from './FormKegiatan';
import { mintaCatat } from './Kalender';

const ke = (h: string) => {
  location.hash = '#/' + h;
};
const JENIS = ['Cuti', 'Sakit', 'Lainnya']; // libur nasional hanya diisi Admin TU
const WARNA_HARI: Record<string, string> = {
  ok: 'bg-teal-500', sub: 'bg-blue-500', dr: 'bg-slate-400',
  rev: 'bg-rose-500', miss: 'bg-amber-500', off: 'bg-indigo-500',
};
const NAMA_HARI: Record<string, string> = { ok: 'disetujui', sub: 'diajukan', dr: 'ada draf', rev: 'perlu revisi', miss: 'kosong', off: 'libur/cuti' };

/* Latar bergerak seperti menu kiri; di mode gelap lapisannya jauh lebih pekat, sama seperti menunya. */
function LatarKartu({ i }: { i: number }) {
  const reduce = useReducedMotion();
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit]">
      <ShaderBackground variant="mesh-gradient" colors={['#0b1b4d', '#1d3fbf', '#1fa5d8', '#2b1a6b', '#c98a2b']} distortion={0.85} swirl={0.35} speed={reduce ? 0 : 0.25} frame={i * 24000} minPixelRatio={1} maxPixelCount={60000} className="absolute inset-0" />
      <div className="absolute inset-0 bg-[linear-gradient(to_bottom_right,rgb(11_27_77/0.92)_0%,rgb(11_27_77/0.75)_55%,rgb(11_27_77/0.3)_100%)] dark:bg-[linear-gradient(to_bottom_right,rgb(8_11_22/0.95)_0%,rgb(8_11_22/0.88)_55%,rgb(8_11_22/0.64)_100%)]" />
    </div>
  );
}

export default function Beranda({ bukaHari }: { bukaHari: (d: string) => void }) {
  const saya = useSaya();
  if (saya.galat) return <Galat pesan={saya.galat} ulang={saya.muat} />;
  if (!saya.siap) return <Kosong>Memuat kegiatanmu…</Kosong>;
  return <Isi saya={saya} bukaHari={bukaHari} />;
}

function Isi({ saya, bukaHari }: { saya: Saya; bukaHari: (d: string) => void }) {
  const k = useKantor(), A = k.aturan, me = k.me, hi = hariIni(), { ev, pres, libur } = saya;
  const [bulan, setBulan] = useState(hi.slice(0, 7));
  const [target, setTarget] = useState<Target | null>(null);
  const [mates, setMates] = useState<Kg[]>(() => ingatan.get('rekan ' + me.id) ?? []);
  const [timSaja, setTimSaja] = useState<'biro' | 'tim'>('biro');
  const [liburBuka, setLiburBuka] = useState<Jangkar>();

  useEffect(() => {
    pb.collection('kegiatan')
      .getList(1, 40, { filter: pb.filter('pegawai != {:me} && status != "draf" && tanggal >= {:a}', { me: me.id, a: addD(hi, -14) }), sort: '-tanggal,-mulai', requestKey: null })
      .then((r) => { const d = r.items.map(keKg); ingatan.set('rekan ' + me.id, d); setMates(d); })
      .catch(() => {});
  }, [me.id, hi]);

  const off = petaLibur(k.liburKantor, libur);
  const dayEv = (d: string) => ev.filter((x) => x.tanggal === d).sort((a, b) => a.s - b.s);
  // hari sebelum pegawai mulai memakai aplikasi tidak dihitung kosong
  const mulaiApp = [me.created?.slice(0, 10) || hi, ev[0]?.tanggal || hi].sort()[0];
  const status = (d: string) => {
    const l = dayEv(d);
    if (!l.length) return off[d] ? 'off' : kerja(d) && d < hi && d >= mulaiApp ? 'miss' : '';
    return l.some((x) => x.status === 'revisi') ? 'rev' : l.some((x) => x.status === 'draf') ? 'dr' : l.some((x) => x.status === 'diajukan') ? 'sub' : 'ok';
  };
  const sum = (l: Kg[]) => l.reduce((a, x) => a + x.e - x.s, 0);
  const lbr = (ds: string[]) => ds.reduce((a, d) => a + lemburDay(ev, A, d, pres[d]?.masuk ?? null).jam * 60, 0);
  const bulanIni = hariBulan(hi.slice(0, 7)), minggu = [0, 1, 2, 3, 4, 5, 6].map((i) => addD(monday(hi), i));
  const td = dayEv(hi), wev = minggu.flatMap(dayEv), mev = bulanIni.flatMap(dayEv);

  const kartu = (i: number, label: string, Ikon: LucideIcon, angka: ReactNode, satuan: string, batang: [number, number], keterangan: string, tanda?: ReactNode, aksi?: ReactNode) => {
    return (
      <Muncul i={i}>
        {/* kilaunya hanya muncul saat kursor di atas kartu */}
        <TiltCard max={8} className={cn(KOTAK, 'kartu-biru flex h-full flex-col p-5 [&>div[aria-hidden]:last-child]:opacity-0 [&>div[aria-hidden]:last-child]:transition-opacity [&:hover>div[aria-hidden]:last-child]:opacity-10')}>
        <LatarKartu i={i} />
        <div className="flex items-center gap-2">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground"><Ikon className="size-4" aria-hidden /></span>
          <p className="mr-auto text-sm font-medium">{label}</p>
          {aksi}
        </div>
        <p className="mt-4 flex items-baseline gap-1.5 tabular-nums">
          <span className="text-[2.5rem] leading-none font-medium tracking-[-0.04em]">{angka}</span>
          <small className="text-sm text-muted-foreground">{satuan}</small>
        </p>
        <div aria-hidden className="mt-3 flex h-1.5 overflow-hidden rounded-full bg-muted">
          <i className="rounded-full bg-white transition-[width] duration-700 dark:bg-primary" style={{ width: batang[0] + '%' }} />
          <i className="rounded-full bg-amber-500" style={{ width: batang[1] + '%' }} />
        </div>
        <div className="mt-3 flex min-h-6 flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs text-muted-foreground">
          <span className="whitespace-nowrap">{keterangan}</span>
          {tanda}
        </div>
        </TiltCard>
      </Muncul>
    );
  };
  const kpi = (i: number, label: string, Ikon: LucideIcon, m: number, l: number, t: number, aksi?: ReactNode) => {
    const p = t ? Math.min(100, ((m - l) / t) * 100) : 0;
    const sisa = !t ? 'Hari libur' : m < t ? `Kurang ${jam(t - m)} jam` : l && m - l < t ? 'Tercapai karena lembur' : 'Target tercapai';
    return kartu(i, label, Ikon, <Angka nilai={m / 60} />, t ? `/ ${jam(t)} jam` : 'jam', [p, t ? Math.min(100 - p, (l / t) * 100) : 0], sisa,
      l > 0 && <span className="font-medium whitespace-nowrap text-amber-400">Lembur {jam(l)} j</span>, aksi);
  };
  const setuju = mev.filter((x) => x.status === 'disetujui').length;

  const rev = ev.filter((x) => x.status === 'revisi'), drafs = ev.filter((x) => x.status === 'draf'), miss = bulanIni.filter((d) => status(d) === 'miss');
  const tanggalan = (l: string[]) => [...new Set(l)].map((d) => pd(d).getDate()).join(', ') + ' ' + BULAN[pd(l[0]).getMonth()];
  const tindak = (warna: string, n: number, judul: string, rinci: string, d: string) => (
    <button type="button" onClick={() => bukaHari(d)} className="flex w-full cursor-pointer items-center gap-3 rounded-xl p-2 text-left hover:bg-muted">
      <span className={cn('grid size-9 shrink-0 place-items-center rounded-full text-sm font-medium', warna)}>{n}</span>
      <span className="min-w-0 flex-1">
        <b className="block text-sm font-medium">{judul}</b>
        <small className="block truncate text-xs text-muted-foreground">{rinci}</small>
      </span>
      <ChevronRight className="size-4 text-muted-foreground" />
    </button>
  );

  const rows = (['utama', 'tambahan', 'manajerial'] as const).map((c) => [c, sum(mev.filter((x) => x.kategori === c))] as const);
  const mx = Math.max(1, ...rows.map((r) => r[1]));
  // Kabag dan Kepala Biro tidak punya tim: pakai orang di bawahnya
  const sekitar = new Set((me.tim ? k.users.filter((u) => u.tim === me.tim) : lingkup(k)).map((u) => u.id));
  const matesL = mates.filter((x) => timSaja === 'biro' || sekitar.has(x.pegawai)).slice(0, 5);
  const pc = (m: number) => Math.max(0, Math.min(100, ((m - 420) / 720) * 100));

  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">{dlabel(hi)} {pd(hi).getFullYear()}</p>
          <h2 className="text-[1.625rem]">Selamat bekerja, {me.name || me.nip}</h2>
        </div>
        <MagneticButton strength={0.25} sound ripple type="button" className={UTAMA} onClick={mintaCatat}><Plus className="size-4" />Catat kegiatan</MagneticButton>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpi(0, 'Hari ini', CalendarClock, sum(td), lbr([hi]), targetRentang([hi], off, A))}
        {kpi(1, 'Minggu ini', CalendarDays, sum(wev), lbr(minggu), targetRentang(minggu, off, A))}
        {kpi(2, 'Bulan ini', CalendarCheck, sum(mev), lbr(bulanIni), targetRentang(bulanIni, off, A),
          <button type="button" className="press cursor-pointer rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium whitespace-nowrap hover:bg-border" title="Libur, cuti, dan jam kerja" onClick={(e) => setLiburBuka(jangkar(e))}>Libur &amp; cuti</button>)}
        {kartu(3, 'Disetujui', CheckCheck, <Angka nilai={setuju} desimal={0} />, `dari ${mev.length} kegiatan`, [mev.length ? (setuju / mev.length) * 100 : 0, 0], 'Oleh atasan, bulan ini')}
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        <Muncul i={5} className={cn(KOTAK, 'p-5')}>
          <h3 className="mb-2 text-[15px]">Perlu ditindaklanjuti</h3>
          {rev.length > 0 && tindak('bg-rose-600 text-white', rev.length, 'Diminta revisi', `“${rev[0].catatan || 'lihat catatan atasan'}”`, rev[0].tanggal)}
          {drafs.length > 0 && tindak('bg-primary text-primary-foreground', drafs.length, 'Draf belum dikirim', `${tanggalan(drafs.map((x) => x.tanggal))}, total ${fmt(sum(drafs))}`, drafs[0].tanggal)}
          {miss.length > 0 && tindak('bg-amber-500 text-white', miss.length, 'Hari kerja kosong', tanggalan(miss), miss[0])}
          {!rev.length && !drafs.length && !miss.length && <Kosong>Tidak ada yang tertunda.</Kosong>}
        </Muncul>

        <Muncul i={6} className={cn(KOTAK, 'p-5')}>
          <div className="mb-3 flex justify-between text-sm"><h3 className="text-[15px]">Hari ini</h3><span className="text-muted-foreground">{jam1(sum(td))} jam</span></div>
          <div className="relative h-3 overflow-hidden rounded-full bg-muted">
            {td.map((x) => <i key={x.id} title={x.judul} className="absolute inset-y-0" style={{ left: pc(x.s) + '%', width: pc(x.e) - pc(x.s) + '%', background: WARNA_KAT[x.kategori], opacity: x.status === 'draf' ? 0.45 : 1 }} />)}
          </div>
          <div className="mt-1 flex justify-between text-[11px] text-muted-foreground"><span>07.00</span><span>10.00</span><span>13.00</span><span>16.00</span><span>19.00</span></div>
          {td.map((x) => (
            <button key={x.id} type="button" onClick={(e) => setTarget({ kg: x, tanggal: x.tanggal, s: x.s, e: x.e, jangkar: jangkar(e) })} className="mt-3 block w-full cursor-pointer border-t border-foreground/[0.06] pt-3 text-left">
              <span className="flex justify-between gap-2"><span className="text-xs tabular-nums text-muted-foreground">{m2d(x.s)} – {m2d(x.e)}</span><Pil st={x.status} /></span>
              <b className="block text-sm font-medium">{x.judul}</b>
              <small className="text-xs text-muted-foreground">{CAT[x.kategori]}, {fmt(x.e - x.s)}</small>
            </button>
          ))}
          {!td.length && <Kosong>Belum ada kegiatan.</Kosong>}
        </Muncul>

        <Muncul i={7} className={cn(KOTAK, 'p-5')}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <TombolBulan ym={bulan} pilih={setBulan} />
            <Geser geser={(n) => setBulan(addM(bulan, n))} />
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-xs">
            {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((x) => <span key={x} className="text-muted-foreground">{x}</span>)}
            {Array.from({ length: 42 }, (_, i) => addD(monday(bulan + '-01'), i)).map((d) => {
              const st = status(d), m = sum(dayEv(d));
              const tip = dlabel(d) + (m ? ', ' + fmt(m) : '') + (st ? ', ' + NAMA_HARI[st] : '') + (off[d] ? ', ' + off[d] : '');
              return (
                <button key={d} type="button" title={tip} aria-label={tip} onClick={() => bukaHari(d)}
                  className={cn('press relative mx-auto size-9 max-w-full cursor-pointer rounded-full tabular-nums hover:bg-muted', !kerja(d) && 'text-muted-foreground', d.slice(0, 7) !== bulan && 'opacity-30', d === hi && 'bg-primary text-primary-foreground hover:bg-primary')}>
                  {pd(d).getDate()}
                  {st && <i aria-hidden className={cn('absolute inset-x-0 bottom-1 mx-auto size-1.5 rounded-full', d === hi ? 'bg-primary-foreground' : WARNA_HARI[st])} />}
                </button>
              );
            })}
          </div>
          <ul className="mt-4 grid grid-cols-3 gap-x-2 gap-y-2 border-t border-foreground/[0.06] pt-3 text-xs text-muted-foreground">
            {Object.entries(NAMA_HARI).map(([st, teks]) => (
              <li key={st} className="flex items-center gap-1.5 whitespace-nowrap">
                <i aria-hidden className={cn('size-2.5 shrink-0 rounded-full', WARNA_HARI[st])} />
                <span className="first-letter:uppercase">{teks}</span>
              </li>
            ))}
          </ul>
        </Muncul>

        <Muncul i={8} className={cn(KOTAK, 'p-5')}>
          <h3 className="mb-3 text-[15px]">Jam kamu bulan ini</h3>
          {rows.map(([c, m]) => (
            <div key={c} className="mb-3">
              <div className="flex justify-between text-xs"><span>Tugas {c}</span><b className="font-medium tabular-nums">{jam1(m)} j</b></div>
              <div className="mt-1 h-1.5 rounded-full bg-muted"><i className="block h-full rounded-full" style={{ width: (m / mx) * 100 + '%', background: WARNA_KAT[c] }} /></div>
            </div>
          ))}
        </Muncul>

        <Muncul i={9} className={cn(KOTAK, 'p-5 lg:col-span-2')}>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[15px]">Log &amp; Output <button type="button" className="ml-2 cursor-pointer text-xs text-primary hover:underline" onClick={() => ke('log')}>Lihat semua</button></h3>
            <Segmen label="Cakupan kegiatan rekan" nilai={timSaja} ubah={setTimSaja} opsi={[['biro', 'Semua biro'], ['tim', me.tim ? 'Tim saya' : 'Bagian saya']]} />
          </div>
          {matesL.map((x) => {
            const u = k.byId.get(x.pegawai);
            return (
              <div key={x.id} className="flex justify-between gap-3 border-t border-foreground/[0.06] py-2.5">
                <div className="min-w-0"><b className="block truncate text-sm font-medium">{x.judul}</b><small className="text-xs text-muted-foreground">{u?.name}, {namaTim(k, u) || u?.jabatan}</small></div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="flex items-center gap-2"><small className="text-xs text-muted-foreground">{x.tanggal === hi ? 'Hari ini' : `${pd(x.tanggal).getDate()} ${BULAN[pd(x.tanggal).getMonth()]}`}</small><Pil st={x.status} /></span>
                  {hasil(x).length > 0 && <span className="flex gap-2"><LinkHasil x={x} /></span>}
                </div>
              </div>
            );
          })}
          {!matesL.length && <Kosong>Belum ada kegiatan rekan yang tercatat.</Kosong>}
        </Muncul>
      </div>

      <PanelKegiatan target={target} saya={saya} tutup={() => setTarget(null)} />
      <Libur anchor={liburBuka} tutup={() => setLiburBuka(undefined)} saya={saya} off={off} />
    </>
  );
}

function Libur({ anchor, tutup, saya, off }: { anchor: Jangkar; tutup: () => void; saya: Saya; off: Record<string, string> }) {
  const k = useKantor(), A = k.aturan;
  const [ym, setYm] = useState(hariIni().slice(0, 7));
  const [f, setF] = useState({ tgl: '', jenis: 'Cuti', ket: '' });
  const [err, setErr] = useState('');
  const hari = hariBulan(ym), hk = hari.filter(kerja).length, l = hari.filter((d) => off[d] && kerja(d)).length;
  const tambah = async () => {
    if (!f.tgl.startsWith(ym)) return setErr(`Pilih tanggal di ${mlabel(ym)}.`);
    if (off[f.tgl]) return setErr('Tanggal itu sudah tercatat.');
    try {
      await pb.collection('libur').create({ pegawai: k.me.id, tanggal: f.tgl, jenis: f.jenis, ket: f.ket.trim() });
      setF({ ...f, tgl: '', ket: '' });
      await saya.muat();
    } catch (e) {
      setErr(pesan(e));
    }
  };
  const hapus = async (id: string) => {
    try {
      await pb.collection('libur').delete(id);
      await saya.muat();
    } catch (e) {
      setErr(pesan(e));
    }
  };
  return (
    <Popup open={!!anchor} onClose={tutup} anchor={anchor} lebar={340} label="Libur, cuti, dan jam kerja">
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base">Jam kerja {mlabel(ym)}</h2>
          <button type="button" className={IKON} aria-label="Tutup" onClick={tutup}><X className="size-4" /></button>
        </div>
        <Geser geser={(n) => setYm(addM(ym, n))} />
        <p className="text-sm text-muted-foreground">Libur dan cuti hanya keterangan, tidak perlu persetujuan di sini.</p>
        {Object.keys(off).filter((d) => d.startsWith(ym)).sort().map((d) => {
          const milik = saya.libur.find((x) => x.tanggal === d);
          return (
            <div key={d} className="flex items-center justify-between gap-2 border-t border-foreground/[0.06] pt-3">
              <span><b className="block text-sm font-medium">{dlabel(d)}</b><small className="text-xs text-muted-foreground">{off[d]}</small></span>
              {milik ? <button type="button" className={IKON} aria-label={'Hapus ' + dlabel(d)} onClick={() => hapus(milik.id)}><X className="size-4" /></button> : <small className="text-xs text-muted-foreground">dari TU</small>}
            </div>
          );
        })}
        <div className="grid grid-cols-2 gap-2">
          <div className="col-span-2"><PilihTanggal ym={ym} nilai={f.tgl} terisi={off} pilih={(d) => { setF({ ...f, tgl: d }); setErr(''); }} /></div>
          <div className="col-span-2 flex flex-wrap gap-1" role="group" aria-label="Jenis">
            {JENIS.map((j) => (
              <button key={j} type="button" aria-pressed={f.jenis === j} onClick={() => setF({ ...f, jenis: j })}
                className={cn('press cursor-pointer rounded-full px-3 py-1.5 text-xs', f.jenis === j ? 'bg-primary text-primary-foreground' : 'bg-muted')}>{j}</button>
            ))}
          </div>
          <input className={cn(INPUT, 'col-span-2')} aria-label="Catatan" placeholder="Catatan (boleh kosong)" value={f.ket} onChange={(e) => setF({ ...f, ket: e.target.value })} />
          <Button sound ripple variant="outline" type="button" className={cn(GARIS, 'col-span-2')} onClick={tambah}>Tambah</Button>
        </div>
        <Pesan>{err}</Pesan>
        <p className="rounded-xl bg-muted p-3 text-sm">
          <b className="block text-base font-medium">{jam(targetRentang(hari, off, A))} jam</b>
          {Math.max(0, hk - l)} hari kerja × jam harian ({hk} hari Senin–Jumat{l ? `, dikurangi ${l} libur/cuti` : ''})
        </p>
      </div>
    </Popup>
  );
}
