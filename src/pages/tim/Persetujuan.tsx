// Persetujuan atasan. Alur sama dengan aplikasi lama: setujui, minta revisi (wajib catatan), atau batalkan.
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { HoldActionButton } from '@/components/motion/hold-action-button';
import { ExpandingArrowButton } from '@/components/motion/expanding-arrow-button';
import { TombolProses } from '../proses';
import { Button } from '@/components/motion/button/base';
import { Check, ChevronDown, Search } from 'lucide-react';
import { useEffect, useState, useRef } from 'react';
import { toast } from '@/components/motion/animated-toast-stack';
import { Checkbox } from '@/components/motion/checkbox';
import { ingatan, CAT, bertoken, fileUrl, keKg, lingkup, pesan, salahSatu, useKantor, type Kat, type Kg, type St, URUT_BAGIAN, type User } from '@/lib/data';
import { BULAN, addD, dlabel, fmt, hariIni, lemburHari, m2d, pd, t2m } from '@/lib/hitung';
import { pb } from '@/lib/pb';
import { cn } from '@/lib/utils';
import { GARIS, Galat, INPUT, KOTAK, Kosong, LinkHasil, PilKat, UTAMA } from '../bagian';
import { Ganti, Muncul, Lipat } from '../lentur';
import { KalenderRentang, Pilihan } from '../rentang';
import { Pilih } from '../tu/bersama';
import SaringTim from './SaringTim';
import { BAGIAN } from '../tu/bersama';

type Tab = Exclude<St, 'draf'>;
const TAB: [Tab, string][] = [['diajukan', 'Menunggu keputusan'], ['revisi', 'Menunggu perbaikan'], ['disetujui', 'Sudah disetujui']];
const ulang = (x: Kg) => x.status === 'diajukan' && !!x.catatan; // dikirim lagi setelah diminta revisi
const CAP = 'rounded-full px-2 py-0.5 text-[11px] font-medium';
// selama berstatus diajukan kegiatan terkunci, jadi waktu ubah terakhir = waktu diajukan
const waktu = (x: Kg) => String(x.rec.updated || x.rec.created || '');
const tglJam = (t: string) => {
  const d = new Date(t.replace(' ', 'T'));
  return isNaN(+d) ? '' : `${d.getDate()} ${BULAN[d.getMonth()]}, ${m2d(d.getHours() * 60 + d.getMinutes())}`;
};
const KAPAN: Record<Tab, string> = { diajukan: 'Diajukan', revisi: 'Dikembalikan', disetujui: 'Disetujui' };
const inisial = (n: string) => (n || '?').split(/\s+/).slice(0, 2).map((k) => k[0]).join('').toUpperCase();

export default function Persetujuan() {
  const k = useKantor(), me = k.me, cakup = lingkup(k), awalBulan = hariIni().slice(0, 8) + '01';
  const [l, setL] = useState<Kg[] | null>(() => ingatan.get('setuju ' + me.id)?.l ?? null);
  const [galat, setGalat] = useState('');
  const [pres, setPres] = useState<Record<string, number>>(() => ingatan.get('setuju ' + me.id)?.pres ?? {});
  const [tab, setTab] = useState<Tab>('diajukan');
  const [lemSaja, setLemSaja] = useState(false);
  const hi = hariIni();
  const [q, setQ] = useState('');
  const [fTim, setFTim] = useState('');
  const [fBagian, setFBagian] = useState(''); // hanya dipakai Kepala Biro
  const [kat, setKat] = useState<'' | Kat>('');
  const [range, setRange] = useState<'1' | '7' | '31' | 'semua' | 'pilih'>('semua');
  const [pilihan, setPilihan] = useState({ dari: hi, sampai: hi });
  const [ym, setYm] = useState(hi.slice(0, 7));
  const [awal, setAwal] = useState('');
  const [tulis, setTulis] = useState<Record<string, string>>({});
  const [err, setErr] = useState<Record<string, string>>({});
  const [buka, setBuka] = useState('');
  const kurangi = useReducedMotion();
  const diputus = useRef(new Set<string>());
  const [tampil, setTampil] = useState<'orang' | 'antrean'>(() => (localStorage.getItem('tampil-persetujuan') === 'antrean' ? 'antrean' : 'orang'));

  const muat = async () => {
    const ids = cakup.map((u) => u.id);
    if (!ids.length) return setL([]);
    try {
      // yang sudah disetujui hanya bulan berjalan
      const kg = await pb.collection('kegiatan').getFullList({ filter: `${salahSatu('pegawai', ids)} && (status = "diajukan" || status = "revisi" || (status = "disetujui" && tanggal >= "${awalBulan}"))`, sort: '-tanggal,mulai', requestKey: null });
      const lem = kg.filter((x) => x.lembur);
      const ps = lem.length ? await pb.collection('presensi').getFullList({ filter: `${salahSatu('pegawai', [...new Set(lem.map((x) => x.pegawai as string))])} && tanggal >= "${lem.map((x) => x.tanggal).sort()[0]}"`, requestKey: null }) : [];
      const baru = { l: kg.map(keKg), pres: Object.fromEntries(ps.filter((p) => p.masuk).map((p) => [p.pegawai + p.tanggal, t2m(p.masuk)])) };
      ingatan.set('setuju ' + me.id, baru);
      setPres(baru.pres);
      setL(baru.l);
      setGalat('');
    } catch (e) {
      setGalat(pesan(e));
    }
  };
  useEffect(() => { muat(); }, [me.id]);

  if (galat) return <Galat pesan={galat} ulang={muat} />;
  if (!cakup.length) return <Kosong>Tidak ada pegawai di bawahmu.</Kosong>;
  if (!l) return <Kosong>Memuat ajuan…</Kosong>;

  const nama = (id: string) => k.byId.get(id)?.name || '';
  const karo = me.peran === 'pimpinan';
  // Kabag tidak punya tim: bagiannya diambil dari tim yang ketuanya melapor kepadanya
  const bagianOrang = (u?: User) => (u ? (k.tim.find((t) => t.id === u.tim) || k.tim.find((t) => k.byId.get(t.ketua)?.atasan === u.id && t.bagian !== 'TU'))?.bagian || '' : '');
  const bagianLingkup = URUT_BAGIAN.filter((b) => cakup.some((u) => bagianOrang(u) === b)).map((b) => ({ id: b as string, nama: BAGIAN[b] }));
  const timLingkup = k.tim.filter((t) => cakup.some((u) => u.tim === t.id) || (k.me.peran === 'kabag' && k.byId.get(t.ketua)?.atasan === k.me.id));
  const dari = range === 'semua' ? '' : range === 'pilih' ? pilihan.dari : range === '1' ? hi : range === '7' ? addD(hi, -6) : awalBulan;
  const sampai = range === 'semua' ? '' : range === 'pilih' ? pilihan.sampai : hi;
  const cari = q.trim().toLowerCase();
  // kartu status ikut filter; tab hanya memilih status yang ditampilkan
  const saring = l.filter((x) => (!fTim || k.byId.get(x.pegawai)?.tim === fTim) && (!fBagian || bagianOrang(k.byId.get(x.pegawai)) === fBagian) && (!kat || x.kategori === kat) && (!lemSaja || x.lembur)
    && (!dari || (x.tanggal >= dari && x.tanggal <= sampai)) && (!cari || `${nama(x.pegawai)} ${x.judul} ${x.uraian}`.toLowerCase().includes(cari)));
  const f = saring.filter((x) => x.status === tab);
  const diubah = !!q || !!fTim || !!fBagian || !!kat || lemSaja || range !== 'semua';
  const reset = () => { setQ(''); setFTim(''); setFBagian(''); setKat(''); setLemSaja(false); setRange('semua'); setAwal(''); setYm(hi.slice(0, 7)); };
  const pilihTanggal = (d: string) => {
    setPilihan(!awal ? { dari: d, sampai: d } : d < awal ? { dari: d, sampai: awal } : { dari: awal, sampai: d });
    setAwal(awal ? '' : d);
    setRange('pilih');
  };
  const orang = [...new Set(f.map((x) => x.pegawai))].sort((a, b) => nama(a).localeCompare(nama(b)));
  const lemburJam = (x: Kg) =>
    lemburHari(x.tanggal, l.filter((y) => y.pegawai === x.pegawai && y.tanggal === x.tanggal && y.lembur).map((y) => ({ id: y.id, s: y.s, e: y.e, lanjut: y.lanjut })), pres[x.pegawai + x.tanggal], k.aturan).jam;

  const ubah = (x: Kg, status: St, catatan: string) => pb.collection('kegiatan').update(x.id, { status, catatan, oleh: me.id }, { requestKey: null });
  const jalankan = async (kerjakan: () => Promise<unknown>, berhasil: string) => {
    let ok = true;
    try { await kerjakan(); toast.success(berhasil); } catch (e) { toast.error(pesan(e)); ok = false; }
    // bila berhasil, barisnya ditahan sebentar supaya centangnya terlihat
    if (ok) window.setTimeout(muat, 800);
    else await muat();
    return ok;
  };
  const putus = async (x: Kg, status: St) => {
    if (diputus.current.has(x.id)) return; // barisnya masih tampil selama jeda centang
    const c = (tulis[x.id] || '').trim();
    if (status === 'revisi' && !c) return (setErr({ [x.id]: 'Tulis dulu apa yang perlu diperbaiki.' }), false);
    setErr({});
    diputus.current.add(x.id);
    const ok = await jalankan(async () => {
      const kini = await pb.collection('kegiatan').getOne(x.id, { requestKey: null });
      if (kini.status !== 'diajukan') throw { status: 400, response: { message: 'Ajuan ini sudah berubah' } };
      await ubah(x, status, c);
    }, status === 'revisi' ? 'Dikembalikan untuk direvisi' : 'Disetujui');
    window.setTimeout(() => diputus.current.delete(x.id), 1500);
    return ok;
  };

  // baris atau kartu yang masuk melebar dan yang keluar menyusut, pelan; yang di bawahnya bergeser mengikuti
  const pergi = {
    initial: { height: 0, opacity: 0 },
    animate: { height: 'auto', opacity: 1 },
    exit: { height: 0, opacity: 0 },
    transition: { duration: kurangi ? 0 : 0.45, ease: [0.4, 0, 0.2, 1] as const, opacity: { duration: kurangi ? 0 : 0.25 } },
  };

  // baris ringkas; rinciannya terbuka saat diklik
  const baris = (x: Kg, urutan?: number) => {
    const pemutus = x.oleh && x.oleh !== me.id ? nama(x.oleh) : '';
    const terbuka = buka === x.id;
    const periksa = x.lembur || ulang(x); // harus dibuka dulu sebelum disetujui
    return (
      <motion.li key={x.id} {...pergi} className="overflow-hidden border-t border-border">
        <div className="flex items-center gap-4 py-3">
          {urutan != null && <b className="w-6 shrink-0 text-center text-sm font-medium text-muted-foreground tabular-nums">{urutan}</b>}
          <button type="button" aria-expanded={terbuka} onClick={() => setBuka(terbuka ? '' : x.id)} className="flex min-w-0 flex-1 cursor-pointer items-center gap-4 text-left">
            <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-2xl bg-muted leading-none">
              <span className="text-center"><b className="block text-base font-semibold tabular-nums">{pd(x.tanggal).getDate()}</b><small className="text-[10px] uppercase text-muted-foreground">{BULAN[pd(x.tanggal).getMonth()]}</small></span>
            </span>
            <span className="min-w-0 flex-1">
              {urutan == null ? <span className="block text-sm font-medium break-words">{x.judul}</span> : (
                <>
                  <span className="block text-sm font-semibold break-words">{nama(x.pegawai)}</span>
                  <span className="block text-sm break-words">{x.judul}{waktu(x) && <span className="text-xs text-muted-foreground"> - {KAPAN[tab].toLowerCase()} {tglJam(waktu(x))}</span>}</span>
                </>
              )}
              <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-xs text-muted-foreground tabular-nums">{m2d(x.s)} – {m2d(x.e)}, {fmt(x.e - x.s)}</span>
                <PilKat kat={x.kategori} />
                {x.lembur && <span className={cn(CAP, 'bg-amber-200 text-amber-900')}>Lembur</span>}
                {ulang(x) && <span className={cn(CAP, 'bg-rose-600 text-white')}>Diajukan ulang</span>}
              </span>
            </span>
          </button>
          <div className="flex w-32 shrink-0 justify-end">
            {x.status === 'diajukan' && !terbuka && (
              periksa ? <Button sound ripple variant="outline" type="button" className={cn(GARIS, 'w-full')} onClick={() => setBuka(x.id)}>Periksa</Button>
                : <TombolProses type="button" kotak="w-full" className={UTAMA} aksi={() => putus(x, 'disetujui')} icon={<Check className="size-4" />}>Setujui</TombolProses>
            )}
          </div>
          <button type="button" aria-label={(terbuka ? 'Tutup rincian ' : 'Lihat rincian ') + x.judul} onClick={() => setBuka(terbuka ? '' : x.id)} className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-muted">
            <ChevronDown aria-hidden className={cn('size-4 text-muted-foreground transition-transform', terbuka && 'rotate-180')} />
          </button>
        </div>
        <Lipat malas buka={terbuka}>
          <div className="mb-4 grid gap-5 rounded-2xl bg-muted/60 p-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
            <dl className="grid min-w-0 content-start gap-x-4 gap-y-2 text-sm sm:grid-cols-[5.5rem_minmax(0,1fr)]">
              <dt className="text-xs text-muted-foreground sm:pt-0.5">Tanggal</dt><dd>{dlabel(x.tanggal)}</dd>
              <dt className="text-xs text-muted-foreground sm:pt-0.5">Uraian</dt><dd className="break-words">{x.uraian || '–'}</dd>
              <dt className="text-xs text-muted-foreground sm:pt-0.5">Kendala</dt><dd className="break-words">{x.kendala || '–'}</dd>
              <dt className="text-xs text-muted-foreground sm:pt-0.5">Bukti</dt>
              <dd className="flex flex-wrap items-center gap-3">{x.url || x.bukti.length ? <LinkHasil x={x} /> : 'Tidak dilampirkan'}</dd>
              {ulang(x) && <><dt className="text-xs text-muted-foreground sm:pt-0.5">Catatan lalu</dt><dd className="break-words">{x.catatan}</dd></>}
              {x.lembur && (
                <>
                  <dt className="text-xs text-muted-foreground sm:pt-0.5">Lembur</dt>
                  <dd className="space-y-2">
                    <p>{lemburJam(x)} jam hari itu{pres[x.pegawai + x.tanggal] != null ? ', presensi masuk ' + m2d(pres[x.pegawai + x.tanggal]) : x.lanjut ? ', sambungan dari hari sebelumnya' : ''}</p>
                    {x.foto_lembur.length ? (
                      <div className="flex flex-wrap gap-2">
                        {x.foto_lembur.map((b) => (
                          <a key={b} href={fileUrl(x, b)} target="_blank" rel="noopener noreferrer"><img src={bertoken(fileUrl(x, b, '100x100'))} alt={'Timestamp ' + x.judul} className="size-16 rounded-xl object-cover" /></a>
                        ))}
                      </div>
                    ) : <p className="text-xs font-medium text-amber-700 dark:text-amber-400">Belum ada foto timestamp.</p>}
                  </dd>
                </>
              )}
            </dl>
            <div className="flex flex-col gap-2">
              {x.status === 'diajukan' ? (
                <>
                  <textarea rows={3} className={cn(INPUT, 'h-auto resize-none bg-card py-2')} aria-label={'Catatan untuk ' + nama(x.pegawai)} placeholder="Catatan (wajib kalau minta revisi)" value={tulis[x.id] || ''} onChange={(e) => setTulis({ ...tulis, [x.id]: e.target.value })} />
                  <p className="min-h-4 text-xs text-destructive" role="alert">{err[x.id]}</p>
                  <div className="grid grid-cols-2 gap-2">
                    <TombolProses variant="outline" type="button" className={GARIS} aksi={() => putus(x, 'revisi')}>Minta revisi</TombolProses>
                    <TombolProses type="button" className={UTAMA} aksi={() => putus(x, 'disetujui')}>Setujui</TombolProses>
                  </div>
                </>
              ) : (
                <>
                  {x.catatan ? <p className="text-xs"><b className="font-medium">{pemutus ? 'Catatan ' + pemutus : 'Catatanmu'}:</b> {x.catatan}</p>
                    : pemutus && <p className="text-xs">{x.status === 'disetujui' ? 'Disetujui' : 'Dikembalikan'} oleh {pemutus}</p>}
                  {x.status === 'revisi'
                    ? <HoldActionButton type="horizontal" holdDuration={1200} holdingLabel="Tahan terus…" completeLabel="Ditarik" onHoldComplete={() => jalankan(() => ubah(x, 'diajukan', ''), 'Kembali ke antrean')} className="h-12 w-full min-w-0 shrink-0 px-3" labelClassName="text-sm whitespace-nowrap">Tahan untuk tarik revisi</HoldActionButton>
                    : <ExpandingArrowButton className="h-12 w-full min-w-0 shrink-0" onClick={() => jalankan(() => ubah(x, 'diajukan', ''), 'Kembali ke antrean')}>Batalkan persetujuan</ExpandingArrowButton>}
                </>
              )}
            </div>
          </div>
        </Lipat>
      </motion.li>
    );
  };

  return (
    <>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_17rem]">
      <div className="order-2 min-w-0 lg:order-1">
        <div className="mb-3 grid gap-1 rounded-3xl bg-card p-1.5 xl:grid-cols-3 xl:rounded-full" role="group" aria-label="Status ajuan">
          {TAB.map(([s, teks]) => (
            <button key={s} type="button" aria-pressed={tab === s} onClick={() => { setTab(s); setBuka(''); }}
              className={cn('press flex h-11 cursor-pointer items-center justify-center gap-3 rounded-full px-4 text-sm font-medium', tab === s ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted')}>
              {teks}
              <b className={cn('w-8 rounded-full py-0.5 text-center text-xs tabular-nums', tab === s ? 'bg-card text-foreground' : 'bg-muted text-foreground')}>{saring.filter((x) => x.status === s).length}</b>
            </button>
          ))}
        </div>
        <div className="relative mb-3">
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground" />
          <input type="search" className={cn(INPUT, 'rounded-full bg-card pl-11')} aria-label="Cari nama atau pekerjaan" placeholder="Cari nama atau pekerjaan" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      <Ganti kunci={[tab, tampil, lemSaja, fTim, fBagian, kat, dari, sampai].join()} className="order-2 flex min-w-0 flex-col">
        {tampil === 'antrean' && !!f.length && (
          <div className={cn(KOTAK, 'rounded-3xl px-5 py-1')}>
            {/* yang paling dulu masuk ada di atas */}
            <ul className="[&>li:first-child]:border-t-0"><AnimatePresence initial={false}>{[...f].sort((a, b) => waktu(a).localeCompare(waktu(b))).map((x, i) => baris(x, i + 1))}</AnimatePresence></ul>
          </div>
        )}
        <AnimatePresence initial={false}>{tampil === 'orang' && orang.map((p, i) => {
          const kg = f.filter((x) => x.pegawai === p);
          // lembur dan ajuan ulang tetap diperiksa satu per satu
          const biasa = kg.filter((x) => !x.lembur && !ulang(x));
          return (
            <motion.div key={p} {...pergi} className="shrink-0 overflow-hidden">
            <Muncul i={Math.min(i, 6)} className={cn(KOTAK, 'mb-4 rounded-3xl px-5 pt-4 pb-1')}>
              <div className="flex min-h-12 items-center gap-3 pb-3">
                <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">{inisial(nama(p))}</span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-[15px] break-words">{nama(p)}</h2>
                  <p className="text-xs text-muted-foreground">{kg.length} kegiatan{k.byId.get(p)?.atasan !== me.id && ', bukan bawahan langsung'}</p>
                </div>
                {tab === 'diajukan' && biasa.length > 1 && (
                  <Button sound ripple variant="outline" type="button" className={GARIS} onClick={() => jalankan(() => Promise.all(biasa.map((x) => ubah(x, 'disetujui', (tulis[x.id] || '').trim()))), biasa.length + ' kegiatan disetujui')}>
                    Setujui {biasa.length} kegiatan biasa
                  </Button>
                )}
              </div>
              <ul><AnimatePresence initial={false}>{kg.map((x) => baris(x))}</AnimatePresence></ul>
            </Muncul>
            </motion.div>
          );
        })}</AnimatePresence>
        {!f.length && <p className={cn(KOTAK, 'rounded-3xl p-10 text-center text-sm text-muted-foreground')}>Tidak ada ajuan di sini.</p>}
      </Ganti>
      </div>
      {/* ikut layar; kalau lebih tinggi dari layar, panelnya digulir sendiri */}
      <div role="search" aria-label="Filter" className="order-1 flex flex-col gap-4 lg:sticky lg:top-4 lg:max-h-[calc(100svh-2rem)] lg:overflow-y-auto lg:overscroll-contain [&>*]:shrink-0 lg:order-2">
        {karo && (
          <div className={cn(KOTAK, 'rounded-3xl p-4')}>
            <SaringTim judul="Bagian" kunci={bagianOrang} tim={bagianLingkup} orang={cakup} nilai={fBagian} ubah={(v) => { setFBagian(v); setFTim(''); }} />
          </div>
        )}
        {(karo || k.me.peran === 'kabag' || timLingkup.length > 1) && (
          <div className={cn(KOTAK, 'rounded-3xl p-4')}>
            <SaringTim tim={timLingkup.filter((t) => !fBagian || t.bagian === fBagian)} orang={cakup.filter((u) => !fBagian || bagianOrang(u) === fBagian)} nilai={fTim} ubah={(v) => { setFTim(v); }} />
          </div>
        )}
        <div className={cn(KOTAK, 'flex flex-col gap-3 rounded-3xl p-5')}>
        <div className="flex items-center justify-between">
          <h2 className="text-[15px]">Filter</h2>
          {diubah && <button type="button" className="cursor-pointer text-xs font-medium text-primary hover:underline" onClick={reset}>Atur ulang</button>}
        </div>
        <Pilihan judul="Tampilan" nilai={tampil} ubah={(v) => { setTampil(v); setBuka(''); localStorage.setItem('tampil-persetujuan', v); }} opsi={[['orang', 'Per orang'], ['antrean', 'Antrean']]} />
        <Pilih label="Kategori" value={kat} onChange={(v) => setKat(v as '' | Kat)}>
          <option value="">Semua kategori</option>
          {(Object.keys(CAT) as Kat[]).map((c) => <option key={c} value={c}>{CAT[c]}</option>)}
        </Pilih>
        <Checkbox label="Hanya lembur" checked={lemSaja} onCheckedChange={setLemSaja} />
        </div>
        <div className={cn(KOTAK, 'flex flex-col gap-3 rounded-3xl p-5')}>
        <Pilihan judul="Rentang" nilai={range} ubah={(v) => { setRange(v); setAwal(''); setYm(hi.slice(0, 7)); }} kolom opsi={[['1', 'Hari ini'], ['7', '7 hari'], ['31', 'Bulan ini'], ['semua', 'Semua data']]} />
        <fieldset className="border-t border-border pt-3">
          <legend className="sr-only">Tanggal</legend>
          <KalenderRentang ym={ym} setYm={setYm} dari={dari} sampai={sampai} awal={awal} pilih={pilihTanggal} />
        </fieldset>
        </div>
      </div>
      </div>
    </>
  );
}
