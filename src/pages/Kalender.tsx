// Kalender: hari, minggu, bulan. Klik atau seret slot kosong untuk mencatat; seret blok untuk memindah.
import { MagneticButton } from '@/components/motion/button/magnetic';
import { TombolKirim } from './kirim';
import { Button } from '@/components/motion/button/base';
import { Check, ChevronLeft, ChevronRight, CircleAlert, PencilLine, Plus, Send } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useRef, useState, type PointerEvent as RPE } from 'react';
import { toast } from '@/components/motion/animated-toast-stack';
import { Checkbox } from '@/components/motion/checkbox';
import { pesan, petaLibur, useKantor, useSaya, type Kg } from '@/lib/data';
import { BULAN, HARI, addD, addM, dlabel, fmt, hariBulan, hariIni, jam1, kerja, m2d, m2t, mlabel, monday, pd } from '@/lib/hitung';
import { pb } from '@/lib/pb';
import { cn } from '@/lib/utils';
import { GARIS, Galat, KOTAK, Kosong, Segmen, UTAMA, WARNA_KAT } from './bagian';
import { Popup, TombolBulan, jangkar, type Jangkar } from './lentur';
import PanelKegiatan, { bentrok, lemburDay, lemburInfo, terkunci, type Saya, type Target } from './FormKegiatan';

const HPX = 56, PPM = HPX / 60, SNAP = 15;
const NAV = 'press grid size-8 cursor-pointer place-items-center rounded-full hover:bg-muted';
const snapF = (m: number) => Math.floor(m / SNAP) * SNAP, snapR = (m: number) => Math.round(m / SNAP) * SNAP;
type Mode = 'day' | 'week' | 'month';

/* slot kosong berikutnya hari ini, untuk tombol "Catat kegiatan" */
export function slotBaru(ev: Kg[]): Target | null {
  const hi = hariIni(), now = new Date();
  let s = Math.max(8 * 60, snapF(now.getHours() * 60 + now.getMinutes()));
  while (s < 1440 && bentrok(ev, hi, s, s + SNAP)) s += SNAP;
  const batas = Math.min(1440, ...ev.filter((x) => x.tanggal === hi && x.s >= s).map((x) => x.s));
  const e = Math.min(s + 60, batas);
  return e - s < SNAP ? null : { tanggal: hi, s, e };
}

// blok berwarna penuh; draf putih bergaris putus
const gayaBlok = (x: Kg) => {
  // blok berwarna menurut kategori (satu keluarga biru); revisi rose, draf hanya bergaris
  const w = x.status === 'revisi' ? '#e11d48' : WARNA_KAT[x.kategori];
  if (x.status === 'draf') return { background: 'var(--card)', border: `1.5px dashed ${w}`, color: 'var(--foreground)' };
  return { background: w, border: `1px solid ${w}`, color: '#fff' };
};
// lembur: garis kuning hangat, selanya tembus ke warna blok; teks diberi bayangan supaya terbaca
const ARSIR = 'repeating-linear-gradient(135deg, rgb(255 201 60 / .5) 0 3px, transparent 3px 12px)';
const ARSIR_DRAF = 'repeating-linear-gradient(135deg, rgb(234 179 8 / .22) 0 6px, rgb(234 179 8 / .1) 6px 12px)';

const ST_BLOK = {
  draf: { Ikon: PencilLine, teks: 'Draf', warna: 'text-muted-foreground' },
  diajukan: { Ikon: Send, teks: 'Diajukan', warna: 'text-primary' },
  disetujui: { Ikon: Check, teks: 'Disetujui', warna: 'text-teal-600 dark:text-teal-400' },
  revisi: { Ikon: CircleAlert, teks: 'Perlu revisi', warna: 'text-rose-600 dark:text-rose-400' },
};

// diminta dari Beranda: begitu Kalender terbuka, langsung tampilkan isian kegiatan baru
let catatDiminta = false;
export const mintaCatat = () => {
  catatDiminta = true;
  location.hash = '#/kalender';
};

const PIL_LIBUR = 'max-w-full truncate rounded-full border px-2 text-[10px] leading-4 font-medium';
const GAYA_LIBUR: Record<string, { angka: string; pil: string }> = {
  'Libur nasional': { angka: 'text-rose-600 dark:text-rose-400', pil: 'border-rose-600 bg-rose-600 text-white' },
  'Cuti bersama': { angka: 'text-rose-600 dark:text-rose-400', pil: 'border-rose-600 text-rose-700 dark:text-rose-300' },
  lain: { angka: 'text-primary', pil: 'border-primary text-primary' },
};

export default function Kalender({ fokusAwal }: { fokusAwal?: string }) {
  const saya = useSaya();
  if (saya.galat) return <Galat pesan={saya.galat} ulang={saya.muat} />;
  if (!saya.siap) return <Kosong>Memuat kegiatanmu…</Kosong>;
  return <Isi saya={saya} fokusAwal={fokusAwal} />;
}

type Drag = { jenis: 'klik' | 'buat' | 'pindah' | 'durasi'; x?: Kg; col: HTMLElement; a: number; y0: number; x0: number; gerak: boolean; off: number };
type Bayang = { tanggal: string; s: number; e: number; buruk?: boolean; id?: string };

function Isi({ saya, fokusAwal }: { saya: Saya; fokusAwal?: string }) {
  const k = useKantor(), A = k.aturan, { ev, setEv, pres, libur } = saya, hi = hariIni();
  const [mode, setMode] = useState<Mode>(() => (innerWidth < 768 ? 'day' : 'week'));
  const [fokus, setFokus] = useState(fokusAwal || hi);
  const [target, setTarget] = useState<Target | null>(null);
  const [bayang, setBayang] = useState<Bayang | null>(null);
  const [drafBuka, setDrafBuka] = useState<Jangkar>();
  const [lewati, setLewati] = useState<Set<string>>(new Set());

  const off = petaLibur(k.liburKantor, libur);
  // tanda hari libur: warna menunjukkan jenisnya, tulisannya nama hari liburnya
  const tandaLibur = (d: string) => {
    if (!off[d]) return null;
    const [jenis, ...sisa] = off[d].split(': ');
    const g = GAYA_LIBUR[jenis] || GAYA_LIBUR.lain;
    return { ...g, nama: sisa.join(': ') || jenis, ket: off[d] };
  };
  const dayEv = (d: string) => ev.filter((x) => x.tanggal === d).sort((a, b) => a.s - b.s);
  const presM = (d: string) => pres[d]?.masuk ?? null;
  const jumlah = (l: Kg[]) => l.reduce((a, x) => a + x.e - x.s, 0);
  const days = mode === 'day' ? [fokus] : [0, 1, 2, 3, 4, 5, 6].map((i) => addD(monday(fokus), i));
  const drafs = ev.filter((x) => x.status === 'draf').sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.s - b.s);
  const kurang = (x: Kg) => (!x.lembur ? '' : kerja(x.tanggal) && !x.lanjut && presM(x.tanggal) == null ? 'Presensi belum diisi' : !x.foto_lembur.length ? 'Foto timestamp belum ada' : '');

  // hari sebelum pegawai mulai memakai aplikasi tidak dihitung kosong
  const mulaiApp = [k.me.created?.slice(0, 10) || hi, ev[0]?.tanggal || hi].sort()[0];
  const gulir = useRef<HTMLDivElement | null>(null), badan = useRef<HTMLDivElement | null>(null);
  // selama peralihan ada dua tampilan sekaligus: ref hanya diisi oleh yang baru, tidak dikosongkan oleh yang pergi
  const posisi = useRef(7 * HPX - 12);
  const pasangGulir = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    gulir.current = el;
    el.scrollTop = posisi.current; // dipasang sebelum tergambar, jadi tidak meloncat
  }, []);
  const pasangBadan = useCallback((el: HTMLDivElement | null) => {
    if (el) badan.current = el;
  }, []);
  // arah geser: -1 ke sebelumnya, 1 ke berikutnya, 0 ganti jenis tampilan
  const [arah, setArah] = useState(0);
  const tenang = useReducedMotion();
  const peralihan = {
    masuk: (a: number) => ({ opacity: 0, x: tenang ? 0 : a * 28, scale: tenang || a ? 1 : 0.99 }),
    diam: { opacity: 1, x: 0, scale: 1, transition: { duration: 0.34, delay: 0.07, ease: [0.22, 1, 0.36, 1] as const } },
    pergi: (a: number) => ({ opacity: 0, x: tenang ? 0 : a * -28, pointerEvents: 'none' as const, transition: { duration: 0.14, ease: 'easeOut' as const } }),
  };

  /* ---------- seret ---------- */
  const drag = useRef<Drag | null>(null), bayangRef = useRef<Bayang | null>(null);
  const tandai = (b: Bayang | null) => {
    bayangRef.current = b;
    setBayang(b);
  };
  const minAt = (col: Element, y: number) => (y - col.getBoundingClientRect().top) / PPM;
  const batas = (d: string, anchor: number, ex?: string): [number, number] => {
    let lo = 0, up = 1440;
    for (const x of dayEv(d)) {
      if (x.id === ex) continue;
      if (x.e <= anchor) lo = Math.max(lo, x.e);
      if (x.s >= anchor) up = Math.min(up, x.s);
    }
    return [lo, up];
  };
  const onDown = (e: RPE) => {
    const el = e.target as HTMLElement, blok = el.closest<HTMLElement>('[data-id]'), col = el.closest<HTMLElement>('[data-date]');
    if (e.button !== 0 || !col) return;
    const x = blok ? ev.find((y) => y.id === blok.dataset.id) : undefined;
    // di layar sentuh, geser jari dipakai untuk menggulir: cukup ketuk
    const sentuh = e.pointerType === 'touch';
    const m = minAt(col, e.clientY);
    drag.current = {
      jenis: x ? (terkunci(x) || sentuh ? 'klik' : el.dataset.rz ? 'durasi' : 'pindah') : 'buat',
      x, col, a: snapF(m), x0: e.clientX, y0: e.clientY, gerak: false, off: x ? m - x.s : 0,
    };
    if (!sentuh) e.preventDefault();
  };
  const gerak = useRef<(e: PointerEvent) => void>(() => {}), lepas = useRef<(e: PointerEvent) => void>(() => {});
  gerak.current = (e) => {
    const d = drag.current;
    if (!d || d.jenis === 'klik' || e.pointerType === 'touch') return;
    if (!d.gerak && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 4) return;
    d.gerak = true;
    if (d.jenis === 'buat') {
      const [lo, up] = batas(d.col.dataset.date!, d.a), c = snapF(minAt(d.col, e.clientY));
      const s = Math.max(lo, Math.min(c, d.a)), en = Math.min(up, Math.max(c, d.a) + SNAP);
      tandai({ tanggal: d.col.dataset.date!, s, e: en });
    } else if (d.jenis === 'pindah') {
      const col = [...badan.current!.querySelectorAll<HTMLElement>('[data-date]')].find((c) => {
        const r = c.getBoundingClientRect();
        return e.clientX >= r.left && e.clientX < r.right;
      }) || d.col;
      const dur = d.x!.e - d.x!.s, s = Math.max(0, Math.min(1440 - dur, snapR(minAt(col, e.clientY) - d.off)));
      tandai({ tanggal: col.dataset.date!, s, e: s + dur, id: d.x!.id, buruk: !!bentrok(ev, col.dataset.date!, s, s + dur, d.x!.id) });
    } else {
      const x = d.x!, [, up] = batas(x.tanggal, x.s + 1, x.id);
      tandai({ tanggal: x.tanggal, s: x.s, e: Math.max(x.s + SNAP, Math.min(snapR(minAt(d.col, e.clientY)), up)), id: x.id });
    }
  };
  lepas.current = (e) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    const b = bayangRef.current;
    tandai(null);
    // jari yang menggulir bukan ketukan
    if (e.pointerType === 'touch' && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > 8) return;
    if (d.jenis === 'buat') {
      const tanggal = d.col.dataset.date!, [, up] = batas(tanggal, d.a);
      const [s, en] = d.gerak && b ? [b.s, b.e] : [d.a, Math.min(d.a + 60, up)];
      if (en - s < SNAP) return void toast.info('Tidak ada ruang kosong di sini');
      return setTarget({ tanggal, s, e: en, jangkar: jangkarSlot(d.col, s, en) });
    }
    const x = d.x!;
    if (!d.gerak || !b) return setTarget({ kg: x, tanggal: x.tanggal, s: x.s, e: x.e, jangkar: jangkarSlot(d.col, x.s, x.e) });
    if (b.buruk) return void toast.warning('Bertumpuk dengan blok lain, dikembalikan');
    let lembur = d.jenis === 'pindah' && kerja(b.tanggal) !== kerja(x.tanggal) ? !kerja(b.tanggal) : x.lembur;
    const lanjut = x.lanjut && b.s === 0;
    if (!lemburInfo(A, b.tanggal, b.e, lanjut)) lembur = false;
    setEv((l) => l.map((y) => (y.id === x.id ? { ...y, tanggal: b.tanggal, s: b.s, e: b.e, lembur, lanjut } : y)));
    pb.collection('kegiatan')
      .update(x.id, { tanggal: b.tanggal, mulai: m2t(b.s), selesai: m2t(b.e), lembur, lanjut })
      .then(() => toast.success(d.jenis === 'pindah' ? `Blok dipindah ke ${dlabel(b.tanggal)}, ${m2d(b.s)}` : 'Durasi jadi ' + fmt(b.e - b.s)))
      .catch((er) => {
        toast.error(pesan(er));
        saya.muat();
      });
  };
  useEffect(() => {
    const m = (e: PointerEvent) => gerak.current(e), u = (e: PointerEvent) => lepas.current(e);
    const c = () => {
      drag.current = null;
      tandai(null);
    };
    addEventListener('pointermove', m);
    addEventListener('pointerup', u);
    addEventListener('pointercancel', c);
    return () => {
      removeEventListener('pointermove', m);
      removeEventListener('pointerup', u);
      removeEventListener('pointercancel', c);
    };
  }, []);

  const geser = (n: number) => {
    setArah(n);
    if (mode === 'month') {
      const m = addM(fokus.slice(0, 7), n);
      setFokus(m === hi.slice(0, 7) ? hi : m + '-01');
    } else setFokus(addD(fokus, mode === 'day' ? n : n * 7));
  };
  const catat = () => {
    const t = slotBaru(ev);
    if (!t) return void toast.info('Tidak ada ruang kosong lagi hari ini');
    setFokus(hi);
    setTarget(t);
  };
  useEffect(() => {
    if (!catatDiminta) return;
    // tunggu kisi tergambar dan tergulir, lalu buka di samping slotnya
    const t = setTimeout(() => {
      catatDiminta = false;
      const slot = slotBaru(ev);
      if (!slot) return void toast.info('Tidak ada ruang kosong lagi hari ini');
      // jam sore: gulirkan dulu supaya slotnya kelihatan
      const g = gulir.current;
      if (g && (slot.e * PPM > g.scrollTop + g.clientHeight - 130 || slot.s * PPM < g.scrollTop)) g.scrollTop = slot.s * PPM - 60;
      const col = badan.current?.querySelector(`[data-date="${slot.tanggal}"]`);
      setTarget({ ...slot, jangkar: col ? jangkarSlot(col, slot.s, slot.e) : undefined });
    }, 350);
    return () => clearTimeout(t);
  }, []);
  /* buka isian di samping blok; blok digulirkan ke layar dulu */
  const bukaBlok = (x: Kg) => {
    setFokus(x.tanggal);
    if (mode === 'month') setMode('week');
    setTimeout(() => {
      const el = document.querySelector(`[data-id="${x.id}"]`);
      el?.scrollIntoView({ block: 'nearest' });
      setTarget({ kg: x, tanggal: x.tanggal, s: x.s, e: x.e, jangkar: el?.getBoundingClientRect() });
    }, 60);
  };
  const jangkarSlot = (col: Element, s: number, en: number) => {
    const r = col.getBoundingClientRect();
    return new DOMRect(r.left, r.top + s * PPM, r.width, (en - s) * PPM);
  };
  // Kepala Biro tidak punya atasan di aplikasi: kirimannya langsung disetujui
  const pimpinan = k.me.peran === 'pimpinan';
  const terkirim = useRef(false); // popup masih terbuka selama jeda centang
  const kirim = async () => {
    if (terkirim.current) return;
    terkirim.current = true;
    const l = drafs.filter((x) => !lewati.has(x.id));
    try {
      await Promise.all(l.map((x) => pb.collection('kegiatan').update(x.id, { status: pimpinan ? 'disetujui' : 'diajukan' }, { requestKey: null })));
      toast.success(l.length + (pimpinan ? ' kegiatan langsung disetujui' : ' kegiatan dikirim ke atasan langsung'));
    } catch (e) {
      terkirim.current = false;
      toast.error(pesan(e));
      await saya.muat();
      return false;
    }
    // cukup lama sampai tulisan "Terkirim" terbaca
    window.setTimeout(() => { terkirim.current = false; setDrafBuka(undefined); void saya.muat(); }, 1800);
    return true;
  };

  const f0 = pd(days[0]), f1 = pd(days[days.length - 1]);
  const judul = mode === 'month' ? mlabel(fokus.slice(0, 7))
    : mode === 'day' ? `${dlabel(fokus)} ${f0.getFullYear()}`
    : `${f0.getDate()}${f0.getMonth() !== f1.getMonth() ? ' ' + BULAN[f0.getMonth()] : ''} – ${f1.getDate()} ${BULAN[f1.getMonth()]} ${f1.getFullYear()}`;
  const ym = fokus.slice(0, 7), mDays = hariBulan(ym), grid: string[] = [];
  // selalu enam minggu, supaya tinggi kalender sama di bulan apa pun
  for (let i = 0; i < 42; i++) grid.push(addD(monday(mDays[0]), i));
  const cols = { gridTemplateColumns: `56px repeat(${days.length}, minmax(0, 1fr))` };
  const nowM = new Date().getHours() * 60 + new Date().getMinutes();
  // ringkasan rentang yang sedang dilihat
  const rentang = mode === 'month' ? mDays : days;
  const totalM = jumlah(rentang.flatMap(dayEv)), totalL = rentang.reduce((a, d) => a + lemburDay(ev, A, d, presM(d)).jam, 0);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="mr-auto w-72">
          <h2 className="-ml-2"><TombolBulan ym={ym} teks={judul} pilih={(v) => setFokus(v === hi.slice(0, 7) ? hi : v + '-01')} /></h2>
          <p className="text-xs text-muted-foreground tabular-nums">
            {totalM ? `${fmt(totalM)} tercatat` : 'Belum ada catatan'}
            {totalL > 0 && <span className="text-amber-700 dark:text-amber-400">, lembur {totalL} jam</span>}
          </p>
        </div>
        {/* selalu ada: kalau tombolnya hilang saat draf habis, seluruh deretan ini meloncat */}
          <Button sound ripple variant="outline" type="button" className={GARIS} disabled={!drafs.length} onClick={(e) => { setLewati(new Set()); setDrafBuka(jangkar(e)); }}>
            <Send className="size-4" />Kirim draf
            <span className="grid min-w-5 place-items-center rounded-full bg-primary px-1 text-[11px] text-primary-foreground">{drafs.length}</span>
          </Button>
        <div className="flex items-center rounded-full border border-border bg-card p-0.5">
          <button type="button" className={NAV} aria-label="Sebelumnya" onClick={() => geser(-1)}><ChevronLeft className="size-4" /></button>
          <button type="button" className="press h-8 cursor-pointer rounded-full px-3 text-sm font-medium hover:bg-muted" onClick={() => { setArah(0); setFokus(hi); }}>Hari ini</button>
          <button type="button" className={NAV} aria-label="Berikutnya" onClick={() => geser(1)}><ChevronRight className="size-4" /></button>
        </div>
        <Segmen label="Tampilan kalender" nilai={mode} ubah={(m: Mode) => { setArah(0); setMode(m); }} opsi={[['day', 'Hari'], ['week', 'Minggu'], ['month', 'Bulan']]} />
        <MagneticButton strength={0.25} sound ripple type="button" className={UTAMA} onClick={catat}><Plus className="size-4" />Catat kegiatan</MagneticButton>
      </div>

      <div className="grid h-[calc(100svh-14rem)] min-h-96 grid-cols-1 grid-rows-1">
      <AnimatePresence initial={false} custom={arah}>
      {mode === 'month' ? (
        <motion.div key={'bulan' + ym} custom={arah} variants={peralihan} initial="masuk" animate="diam" exit="pergi" className={cn(KOTAK, 'flex min-h-0 min-w-0 flex-col overflow-hidden [grid-area:1/1]')}>
          <div className="grid grid-cols-7 border-b border-foreground/[0.08] text-center text-xs text-muted-foreground">
            {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((x) => <div key={x} className="py-2">{x}</div>)}
          </div>
          <div className="grid min-h-0 flex-1 auto-rows-[minmax(7.5rem,1fr)] grid-cols-7 overflow-auto">
            {grid.map((d) => {
              const l = dayEv(d), m = jumlah(l);
              const kosong = !l.length && !off[d] && kerja(d) && d < hi && d >= mulaiApp;
              const lb = tandaLibur(d);
              return (
                <button key={d} type="button" aria-label={'Buka ' + dlabel(d)} onClick={() => { setArah(0); setFokus(d); setMode('day'); }}
                  className={cn('flex min-h-0 min-w-0 cursor-pointer overflow-hidden flex-col justify-start gap-1 border-r border-b border-foreground/[0.06] p-2 text-left hover:bg-muted/60 nth-[7n]:border-r-0', d.slice(0, 7) !== ym && 'opacity-40', !kerja(d) && 'bg-muted/30')}>
                  <span className="mb-0.5 flex h-6 items-center justify-between gap-1 text-xs">
                    <b className={cn('grid size-6 shrink-0 place-items-center rounded-full font-medium', d === hi ? 'bg-primary text-primary-foreground' : lb && cn('font-semibold', lb.angka))}>{pd(d).getDate()}</b>
                    <small className={cn('flex min-w-0 items-center gap-1 text-[11px] tabular-nums', kosong ? 'text-amber-600 dark:text-amber-400' : 'text-muted-foreground')}>
                      {kosong && <i aria-hidden className="size-1.5 shrink-0 rounded-full bg-amber-500" />}
                      {m ? <span className="truncate">{jam1(m)} j</span> : kosong ? <span className="truncate">Kosong</span> : lb && <span className={cn(PIL_LIBUR, lb.pil)} title={lb.ket}>{lb.nama}</span>}
                    </small>
                  </span>
                  {l.slice(0, 3).map((x) => <span key={x.id} className="truncate rounded-full px-2.5 py-0.5 text-[11px] leading-4" style={gayaBlok(x)}>{x.judul}</span>)}
                  {l.length > 3 && <small className="text-[11px] text-muted-foreground">{l.length - 3} lagi</small>}
                </button>
              );
            })}
          </div>
        </motion.div>
      ) : (
        <motion.div key={mode + days[0]} custom={arah} variants={peralihan} initial="masuk" animate="diam" exit="pergi" ref={pasangGulir} onScroll={(e) => { posisi.current = e.currentTarget.scrollTop; }} className={cn(KOTAK, 'min-h-0 min-w-0 overflow-auto [grid-area:1/1]')}>
          <div style={{ minWidth: days.length > 1 ? 680 : undefined }}>
            <div className="sticky top-0 z-20 grid border-b border-foreground/[0.08] bg-card" style={cols}>
              <div />
              {days.map((d) => {
                const t = jumlah(dayEv(d)), lj = lemburDay(ev, A, d, presM(d)).jam, lb = tandaLibur(d);
                return (
                  <button key={d} type="button" onClick={() => { setArah(0); setFokus(d); setMode('day'); }} className="group flex cursor-pointer flex-col items-center gap-1 py-2.5">
                    <span className={cn('text-[11px] font-medium', d === hi ? 'text-primary' : 'text-muted-foreground')}>{HARI[pd(d).getDay()]}</span>
                    <b className={cn('grid size-8 place-items-center rounded-full text-base font-medium tabular-nums', d === hi ? 'bg-primary text-primary-foreground' : cn('group-hover:bg-muted', lb && cn('font-semibold', lb.angka)))}>{pd(d).getDate()}</b>
                    <span className="flex h-5 max-w-full items-center gap-1 px-1 text-[11px] whitespace-nowrap">
                      {!t && lb ? <span className={cn(PIL_LIBUR, lb.pil)} title={lb.ket}>{lb.nama}</span>
                        : <span className="truncate text-muted-foreground tabular-nums">{t ? fmt(t) : d <= hi && d >= mulaiApp && kerja(d) ? 'belum terisi' : ''}</span>}
                      {lj > 0 && <span className="font-medium text-amber-600 dark:text-amber-400" title={`Lembur ${lj} jam`}>+{lj}j</span>}
                    </span>
                  </button>
                );
              })}
            </div>
            <div ref={pasangBadan} className="grid select-none" style={cols} onPointerDown={onDown}>
              <div className="relative" style={{ height: 24 * HPX }}>
                {Array.from({ length: 23 }, (_, i) => <span key={i} className="absolute right-2.5 -translate-y-1/2 text-[11px] text-muted-foreground tabular-nums" style={{ top: (i + 1) * HPX }}>{m2d((i + 1) * 60)}</span>)}
              </div>
              {days.map((d) => {
                const D = lemburDay(ev, A, d, presM(d));
                return (
                  <div key={d} data-date={d} className={cn('relative cursor-cell border-l border-foreground/[0.06]', !kerja(d) && 'bg-muted/30', d === hi && 'bg-primary/[0.035]')}
                    style={{ height: 24 * HPX, backgroundImage: `repeating-linear-gradient(to bottom, transparent 0 ${HPX - 1}px, rgb(15 27 61 / 0.055) ${HPX - 1}px ${HPX}px)` }}>
                    {dayEv(d).map((x) => {
                      const tinggi = (x.e - x.s) * PPM, lc = x.lembur && D.jam ? D.part[x.id] : null;
                      const teksLembur = !x.lembur ? '' : lc?.jam ? `Lembur ${lc.jam} jam` : 'Lembur';
                      const st = ST_BLOK[x.status];
                      return (
                        <motion.div key={x.id} initial={false} animate={{ opacity: bayang?.id === x.id ? 0.3 : 1, scale: 1 }} data-id={x.id} role="button" tabIndex={0} aria-label={`${x.judul}, ${m2d(x.s)} sampai ${m2d(x.e)}, ${st.teks}`}
                          onKeyDown={(e) => e.key === 'Enter' && setTarget({ kg: x, tanggal: x.tanggal, s: x.s, e: x.e, jangkar: jangkar(e) })}
                          className={cn('absolute inset-x-1 overflow-hidden rounded-lg pt-1 pr-1.5 pl-2 text-left transition-[filter] hover:brightness-[0.96]', terkunci(x) ? 'cursor-pointer' : 'cursor-grab')}
                          style={{ top: x.s * PPM + 1, height: tinggi - 2, ...gayaBlok(x), ...(lc && x.status !== 'draf' && { textShadow: '0 1px 2px rgb(60 35 0 / .55)' }), ...(tinggi < 34 && { paddingTop: 0 }) }}>
                          {/* arsir setona yang hangat, hanya di bagian yang sudah masuk jam lembur */}
                          {lc && lc.end > lc.start && <i aria-hidden className="pointer-events-none absolute inset-x-0" style={{ top: (lc.start - x.s) * PPM, height: (lc.end - lc.start) * PPM, background: x.status === 'draf' ? ARSIR_DRAF : ARSIR }} />}
                          <span className="relative flex items-start gap-1">
                            {x.status === 'draf' && <i aria-hidden className="mt-[5px] size-1.5 shrink-0 rounded-full" style={{ background: WARNA_KAT[x.kategori] }} />}
                            <b className={cn('min-w-0 flex-1 text-xs leading-4 font-semibold break-words', tinggi >= 90 ? 'line-clamp-3' : tinggi >= 60 ? 'line-clamp-2' : 'line-clamp-1')}>{x.judul}</b>
                            <span className={'grid size-4 shrink-0 place-items-center'} title={st.teks}><st.Ikon className="size-3" aria-hidden /></span>
                          </span>
                          {tinggi >= 34 && <span className="relative block truncate text-[11px] tabular-nums opacity-90">{m2d(x.s)}–{m2d(x.e)}</span>}
                          {tinggi >= 90 && <span className="relative block truncate text-[11px] opacity-90">{fmt(x.e - x.s)}</span>}
                          {x.lembur && tinggi >= 50 && <span className="relative mt-1 inline-block max-w-full truncate rounded-full bg-white px-2 text-[11px] leading-[18px] font-semibold text-amber-800 [text-shadow:none]">{teksLembur}</span>}
                          {!terkunci(x) && <div data-rz="1" className="absolute inset-x-0 bottom-0 h-1.5 cursor-ns-resize" />}
                        </motion.div>
                      );
                    })}
                    {bayang && bayang.tanggal === d && (
                      <div className={cn('pointer-events-none absolute inset-x-1 rounded-lg border border-dashed px-1.5 text-[11px]', bayang.buruk ? 'border-rose-600 bg-rose-600/20' : 'border-primary bg-primary/10')} style={{ top: bayang.s * PPM, height: (bayang.e - bayang.s) * PPM - 1 }}>
                        {m2d(bayang.s)}–{m2d(bayang.e)}
                      </div>
                    )}
                    {target && !target.kg && target.tanggal === d && (
                      <div className="pointer-events-none absolute inset-x-1 rounded-xl border border-dashed border-primary bg-primary/10 px-2 text-xs" style={{ top: target.s * PPM, height: (target.e - target.s) * PPM - 1 }}>Kegiatan baru {m2d(target.s)}–{m2d(target.e)}</div>
                    )}
                    {d === hi && (
                      <div aria-hidden className="pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-[#f43f5e]" style={{ top: nowM * PPM }}>
                        <i className="absolute -top-1 -left-1 size-2.5 rounded-full bg-[#f43f5e]" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </motion.div>
      )}
      </AnimatePresence>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {(['utama', 'tambahan', 'manajerial'] as const).map((c) => (
          <span key={c} className="inline-flex items-center gap-1.5 capitalize"><i className="size-2 rounded-full" style={{ background: WARNA_KAT[c] }} />{c}</span>
        ))}
        <span aria-hidden className="h-3 w-px bg-border" />
        {Object.values(ST_BLOK).map(({ Ikon, teks, warna }) => (
          <span key={teks} className="inline-flex items-center gap-1"><Ikon className={cn('size-3', warna)} aria-hidden />{teks}</span>
        ))}
        <span className="inline-flex items-center gap-1"><i className="size-3 rounded-sm" style={{ background: `${ARSIR}, ${WARNA_KAT.utama}` }} />Lembur</span>
        <span aria-hidden className="h-3 w-px bg-border" />
        {Object.entries(GAYA_LIBUR).map(([jenis, g]) => (
          <span key={jenis} className="inline-flex items-center gap-1.5"><i className={cn('size-2.5 rounded-full border', g.pil)} />{jenis === 'lain' ? 'Cuti / sakit pribadi' : jenis}</span>
        ))}
      </div>

      <PanelKegiatan target={target} saya={saya} tutup={() => setTarget(null)} />

      <Popup open={!!drafBuka} onClose={() => setDrafBuka(undefined)} anchor={drafBuka} lebar={340} label="Daftar draf">
        <div className="flex flex-col gap-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base">Draf</h2>
            <Checkbox label="Pilih semua" checked={!lewati.size} onCheckedChange={(v) => setLewati(v ? new Set() : new Set(drafs.map((x) => x.id)))} />
          </div>
          {drafs.map((x) => (
            <div key={x.id} className="flex gap-3 border-t border-foreground/[0.06] pt-3">
              <Checkbox aria-label={'Kirim ' + x.judul} checked={!lewati.has(x.id)} onCheckedChange={(v) => {
                const s = new Set(lewati);
                if (v) s.delete(x.id);
                else s.add(x.id);
                setLewati(s);
              }} />
              <button type="button" className="min-w-0 flex-1 cursor-pointer text-left" onClick={() => { setDrafBuka(undefined); bukaBlok(x); }}>
                <b className="block text-sm font-medium">{x.judul}</b>
                <small className="block text-xs text-muted-foreground">{dlabel(x.tanggal)}, {m2d(x.s)}–{m2d(x.e)}</small>
                {kurang(x) && <small className="block text-xs text-amber-700 dark:text-amber-400">{kurang(x)}</small>}
              </button>
            </div>
          ))}
          <TombolKirim kirim={kirim} disabled={drafs.length === lewati.size} teks={drafs.length - lewati.size ? `Kirim ${drafs.length - lewati.size} ${pimpinan ? 'draf' : 'ke atasan'}` : 'Pilih draf dulu'} />
        </div>
      </Popup>
    </>
  );
}
