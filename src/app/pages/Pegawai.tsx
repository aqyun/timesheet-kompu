// Beranda dan Kalender pegawai, dipindah dari mockup/dashboard-pegawai.html.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent, type PointerEvent as RPE, type ReactElement } from 'react';
import {
  BULAN, HARI, HARIL, addD, addM, dlabel, fmt, hariBulan, hariIni, jam, jam1, kerja, lemburCalc, lemburHari, m2d, m2t,
  mlabel, monday, pd, t2m, targetRentang
} from '../hitung.ts';
import { CAT, ST, fileUrl, keKg, lingkup, namaTim, pb, pesan, petaLibur, salahSatu, useKantor, type Kat, type Kg, type Libur } from '../pb.ts';
import { BadgeCheck, CalendarDays, CalendarRange, CalendarX, CheckCheck, ClipboardCheck, Clock, FileEdit, RotateCcw } from 'lucide-react';
import { Pilih, Tanggal, Jam } from '../kontrol.tsx';
import { Hitung, Panah, diBawah, hariMinggu, kabarUbah, toast, useLuar } from '../ui.tsx';
import { ke } from '../App.tsx';

const HPX = 44, PPM = HPX / 60, SNAP = 15;
const snapF = (m: number) => Math.floor(m / SNAP) * SNAP, snapR = (m: number) => Math.round(m / SNAP) * SNAP;
const MAXF = { bukti: 6, foto: 4 }, MAXB = 10 * 1024 * 1024;
const OKF = /\.(jpe?g|png|webp|gif|pdf|docx?|xlsx?|pptx?)$/i, OKP = /\.(jpe?g|png|webp)$/i;
const JENIS = ['Cuti', 'Sakit', 'Libur nasional', 'Lainnya'];
const ukuran = (b: number) => (b < 1048576 ? Math.max(1, Math.round(b / 1024)) + ' KB' : (b / 1048576).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' MB');
const terkunci = (x: Kg) => x.status === 'diajukan' || x.status === 'disetujui';

type Form = {
  id: string; tanggal: string; lanjut: boolean; judul: string; uraian: string; mulai: string; selesai: string; lembur: boolean; pres: string;
  kategori: Kat; url: string; kendala: string; buktiLama: string[]; buktiBaru: File[]; fotoLama: string[]; fotoBaru: { f: File; url: string }[]; err: string;
};
type Pop = { kg?: Kg; baru: boolean; sel: string };
type Ghost = { date: string; s: number; e: number; bad?: boolean; label: string };

export default function Pegawai({ view }: { view: 'beranda' | 'kalender' | 'catat' }) {
  const k = useKantor(), A = k.aturan, me = k.me, hi = hariIni();
  const [ev, setEv] = useState<Kg[]>([]);
  const [pres, setPres] = useState<Record<string, { id: string; masuk: number | null }>>({});
  const [liburSaya, setLiburSaya] = useState<Libur[]>([]);
  const [siap, setSiap] = useState(false);
  const [mode, setMode] = useState<'day' | 'week' | 'month'>(() => (matchMedia('(max-width:600px)').matches ? 'day' : 'week'));
  const [focus, setFocus] = useState(hi);
  const [homeYM, setHomeYM] = useState(hi.slice(0, 7));
  const [pop, setPop] = useState<Pop | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const form0 = useRef('');
  const [ghost, setGhost] = useState<Ghost | null>(null);
  const [dimId, setDimId] = useState('');
  const sibuk = useRef(false);

  const muat = useCallback(async () => {
    try {
      const f = pb.filter('pegawai = {:me}', { me: me.id });
      // shortcut: semua kegiatan milik sendiri dimuat sekaligus; batasi per tahun kalau sudah ribuan
      const [kg, ps, lb] = await Promise.all([
        pb.collection('kegiatan').getFullList({ filter: f, sort: 'tanggal,mulai' }),
        pb.collection('presensi').getFullList({ filter: f }),
        pb.collection('libur').getFullList<Libur>({ filter: f })
      ]);
      setEv(kg.map(keKg));
      setPres(Object.fromEntries(ps.map((p) => [p.tanggal, { id: p.id, masuk: p.masuk ? t2m(p.masuk) : null }])));
      setLiburSaya(lb);
      setSiap(true);
    } catch (e) { toast(pesan(e)); }
  }, [me.id]);
  useEffect(() => { muat(); }, [muat]);

  const off = useMemo(() => petaLibur(k.liburKantor, liburSaya), [k.liburKantor, liburSaya]);
  const jarak = useMemo(() => Object.fromEntries(k.kerjaJarak.filter((x) => x.pegawai === me.id).map((x) => [x.tanggal, x.jenis])) as Record<string, string>, [k.kerjaJarak, me.id]);
  const offSaya = useMemo(() => new Set(liburSaya.map((l) => l.tanggal)), [liburSaya]);
  const byId = (id: string) => ev.find((x) => x.id === id)!;
  const dayEv = (d: string, ex?: string) => ev.filter((x) => x.tanggal === d && x.id !== ex).sort((a, b) => a.s - b.s);
  const overlap = (d: string, s: number, e: number, ex?: string) => dayEv(d, ex).find((x) => s < x.e && e > x.s);
  const bounds = (d: string, anchor: number, ex?: string) => {
    let lo = 0, hiB = 1440;
    dayEv(d, ex).forEach((x) => { if (x.e <= anchor) lo = Math.max(lo, x.e); if (x.s >= anchor) hiB = Math.min(hiB, x.s); });
    return [lo, hiB];
  };
  const presM = (d: string) => pres[d]?.masuk ?? null;
  const lemDay = (d: string, p: number | null = presM(d), ganti?: { id: string; s: number; e: number; lanjut: boolean }) => {
    const l = ev.filter((x) => x.tanggal === d && x.lembur && !(ganti && x.id === ganti.id)).map((x) => ({ id: x.id, s: x.s, e: x.e, lanjut: x.lanjut }));
    if (ganti) l.push(ganti);
    return lemburHari(d, l, p, A);
  };
  const lemburText = (x: Kg) => {
    const D = lemDay(x.tanggal), p = D.part[x.id];
    return !p ? 'lembur' : !D.jam || p.end <= p.start ? '' : p.jam ? `lembur ${p.jam} jam` : 'lembur';
  };
  const lemburInfo = (d: string, e: number, lanjut: boolean) => {
    if (lanjut) return 'Sambungan dari kemarin';
    const w = pd(d).getDay(), lim = w === 5 ? A.pulangJumat : A.pulang;
    return w % 6 === 0 ? 'Hari ' + HARIL[w] : e > lim ? 'Lewat jam ' + m2d(lim) : '';
  };
  // hari sebelum pegawai mulai memakai aplikasi tidak dihitung kosong
  const mulaiApp = [me.created.slice(0, 10), ev[0]?.tanggal || hi].sort()[0];
  const dayStatus = (d: string) => {
    const l = dayEv(d);
    if (!l.length && off[d]) return 'off';
    if (!l.length) return kerja(d) && d < hi && d >= mulaiApp ? 'miss' : '';
    if (l.some((x) => x.status === 'revisi')) return 'rev';
    if (l.some((x) => x.status === 'draf')) return 'dr';
    if (l.some((x) => x.status === 'diajukan')) return 'sub';
    return 'ok';
  };
  const sum = (l: Kg[]) => l.reduce((a, x) => a + x.e - x.s, 0);
  const days = mode === 'day' ? [focus] : hariMinggu(focus);

  /* ---------- popover isian ---------- */
  const keForm = (x: Kg | null, tanggal: string, s: number, e: number): Form => ({
    id: x?.id || '', tanggal, lanjut: !!x?.lanjut, judul: x?.judul || '', uraian: x?.uraian || '', mulai: m2t(s), selesai: m2t(e % 1440),
    lembur: x ? x.lembur : !kerja(tanggal), pres: presM(tanggal) == null ? '' : m2t(presM(tanggal)!), kategori: x?.kategori || 'utama',
    url: x?.url || '', kendala: x?.kendala || '', buktiLama: x?.bukti || [], buktiBaru: [], fotoLama: x?.foto_lembur || [], fotoBaru: [], err: ''
  });
  const isiForm = (f: Form | null) => (f ? JSON.stringify({ ...f, err: '', buktiBaru: f.buktiBaru.length, fotoBaru: f.fotoBaru.length }) : '');
  const bukaPop = (x: Kg | null, baru: boolean, sel: string, tanggal = x?.tanggal || hi, s = x?.s || 0, e = x?.e || 60) => {
    const f = x && terkunci(x) ? null : keForm(x, tanggal, s, e);
    setForm(f); form0.current = isiForm(f); setPop({ kg: x || undefined, baru, sel });
  };
  const tutupPop = () => { setPop(null); setForm(null); setGhost(null); setDimId(''); };
  const kotor = () => !!pop && !!form && isiForm(form) !== form0.current;
  const setF = (p: Partial<Form>) => setForm((f) => (f ? { ...f, ...p } : f));
  const endMin = (f: Form) => { const e = t2m(f.selesai || '0:0'), s = t2m(f.mulai || '0:0'); return e === 0 ? 1440 : e < s ? e + 1440 : e; };
  const lemburOn = (f: Form) => f.lembur && !!(f.selesai && lemburInfo(f.tanggal, endMin(f), f.lanjut && t2m(f.mulai || '0:0') === 0));
  function periksa(f: Form, perluJudul: boolean): [number, number] | string {
    if (!f.mulai || !f.selesai) return 'Isi jam mulai dan selesai.';
    const s = t2m(f.mulai), e = endMin(f);
    if (e === s) return 'Jam selesai harus beda dari jam mulai.';
    const c2 = e > 1440 && overlap(addD(f.tanggal, 1), 0, e - 1440, f.id);
    if (c2) return `Bagian besoknya bertumpuk dengan “${c2.judul}” ${m2d(c2.s)}–${m2d(c2.e)}.`;
    const c = overlap(f.tanggal, s, Math.min(e, 1440), f.id);
    if (c) return `Bertumpuk dengan “${c.judul}” ${m2d(c.s)}–${m2d(c.e)}. Ubah jamnya, atau ubah blok itu dulu.`;
    if (perluJudul && !f.judul.trim()) return 'Judul kerja wajib diisi.';
    if (f.url.trim() && !/^https?:\/\/\S+\.\S+/.test(f.url.trim().replace(/^(?!https?:\/\/)/, 'https://'))) return 'Tautan bukti tidak valid.';
    return [s, e];
  }
  async function simpan() {
    if (!form || sibuk.current) return;
    const r = periksa(form, true);
    if (typeof r === 'string') return setF({ err: r });
    sibuk.current = true;
    const [s, e] = r, lem = lemburOn(form), lewat = e > 1440;
    const url = form.url.trim() ? form.url.trim().replace(/^(?!https?:\/\/)/, 'https://') : '';
    const isi = {
      tanggal: form.tanggal, mulai: m2t(s), selesai: m2t(Math.min(e, 1440)), kategori: form.kategori, judul: form.judul.trim(), uraian: form.uraian.trim(),
      lembur: lem || lewat, lanjut: form.lanjut && s === 0, url, kendala: form.kendala.trim(), status: 'draf'
    };
    const fotoBaru = lem || lewat ? form.fotoBaru.map((x) => x.f) : [];
    try {
      const kol = pb.collection('kegiatan');
      if (form.id) {
        const lama = byId(form.id);
        const buang = lama.bukti.filter((b) => !form.buktiLama.includes(b)), buangFoto = lama.foto_lembur.filter((b) => !(lem && form.fotoLama.includes(b)));
        await kol.update(form.id, {
          ...isi, ...(form.buktiBaru.length && { 'bukti+': form.buktiBaru }), ...(buang.length && { 'bukti-': buang }),
          ...(fotoBaru.length && { 'foto_lembur+': fotoBaru }), ...(buangFoto.length && { 'foto_lembur-': buangFoto })
        });
      } else await kol.create({ ...isi, pegawai: me.id, bukti: form.buktiBaru, foto_lembur: fotoBaru });
      let msg = 'Disimpan sebagai draf';
      if (lewat) { // pecah: sisanya masuk hari selesai
        const nx = addD(form.tanggal, 1);
        await kol.create({ ...isi, pegawai: me.id, tanggal: nx, mulai: '00:00', selesai: m2t(e - 1440), lembur: true, lanjut: true, bukti: form.buktiBaru, foto_lembur: fotoBaru });
        msg = 'Dipecah jadi dua blok: ' + dlabel(form.tanggal) + ' dan ' + dlabel(nx);
      }
      if (lem && kerja(form.tanggal)) {
        const p = pres[form.tanggal], pc = pb.collection('presensi');
        if (form.pres && p) await pc.update(p.id, { masuk: form.pres });
        else if (form.pres) await pc.create({ pegawai: me.id, tanggal: form.tanggal, masuk: form.pres });
        else if (p) await pc.delete(p.id);
      }
      tutupPop(); await muat(); toast(msg);
    } catch (x) { setF({ err: pesan(x) }); }
    sibuk.current = false;
  }
  const aksi = async (f: () => Promise<unknown>, msg: string) => {
    try { await f(); tutupPop(); await muat(); kabarUbah(); toast(msg); } catch (x) { toast(pesan(x)); }
  };
  const hapus = () => form && aksi(() => pb.collection('kegiatan').delete(form.id), 'Blok dihapus');
  const tarik = (x: Kg) => aksi(() => pb.collection('kegiatan').update(x.id, { status: 'draf' }), 'Ditarik kembali jadi draf');

  function tambahFile(jenis: 'bukti' | 'foto', list: FileList | null) {
    if (!form || !list) return;
    let bad = '';
    const bukti = [...form.buktiBaru], foto = [...form.fotoBaru];
    for (const f of list) {
      const ada = jenis === 'foto' ? form.fotoLama.length + foto.length : form.buktiLama.length + bukti.length;
      if (!(jenis === 'foto' ? OKP : OKF).test(f.name)) bad = f.name + (jenis === 'foto' ? ' bukan foto JPG, PNG, atau WEBP.' : ' tidak bisa dipakai. Pakai foto, PDF, Word, Excel, atau PowerPoint.');
      else if (f.size > MAXB) bad = f.name + ' lebih dari 10 MB.';
      else if (ada >= MAXF[jenis]) bad = 'Paling banyak ' + MAXF[jenis] + (jenis === 'foto' ? ' foto.' : ' file.');
      else if (jenis === 'foto') foto.push({ f, url: URL.createObjectURL(f) });
      else bukti.push(f);
    }
    setF({ buktiBaru: bukti, fotoBaru: foto, err: bad });
  }
  const drop = (jenis: 'bukti' | 'foto') => ({
    onDragOver: (e: DragEvent) => { e.preventDefault(); (e.currentTarget as HTMLElement).classList.add('over'); },
    onDragLeave: (e: DragEvent) => (e.currentTarget as HTMLElement).classList.remove('over'),
    onDrop: (e: DragEvent) => { e.preventDefault(); (e.currentTarget as HTMLElement).classList.remove('over'); tambahFile(jenis, e.dataTransfer.files); }
  });
  useEffect(() => { // file yang jatuh di luar kotak jangan membuka halaman baru
    const f = (e: Event) => e.preventDefault();
    addEventListener('dragover', f); addEventListener('drop', f);
    return () => { removeEventListener('dragover', f); removeEventListener('drop', f); };
  }, []);

  // klik di luar popover: isian yang sudah diubah disimpan jadi draf, yang belum diubah ditutup
  const luar = useRef<(e: PointerEvent) => void>(() => {});
  luar.current = (e) => {
    const t = e.target as Element;
    if (!pop || t.closest('.pop') || t.closest('.cbody')) return;
    if (kotor()) simpan(); else tutupPop();
  };
  useEffect(() => {
    const f = (e: PointerEvent) => luar.current(e), kb = (e: KeyboardEvent) => e.key === 'Escape' && tutupPop();
    document.addEventListener('pointerdown', f); document.addEventListener('keydown', kb);
    return () => { document.removeEventListener('pointerdown', f); document.removeEventListener('keydown', kb); };
  }, []);

  const popRef = useRef<HTMLDivElement>(null), popPos = useRef({ left: 0, top: 0 });
  useLayoutEffect(() => {
    const p = popRef.current, a = pop && document.querySelector(pop.sel);
    if (!p || !a) return;
    const r = a.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight;
    let x = r.right + 10;
    if (x + w > innerWidth - 10) x = r.left - w - 10;
    if (x < 10) x = Math.max(10, (innerWidth - w) / 2);
    popPos.current = { left: x, top: Math.max(10, Math.min(r.top, innerHeight - h - 10)) };
    if (!pop.kg && !pop.baru) return;
    (p.querySelector('#p-d') as HTMLInputElement)?.focus({ preventScroll: true });
  }, [pop]);
  useLayoutEffect(() => { // isian bertambah tinggi: tetap di dalam layar
    const p = popRef.current;
    if (!p) return;
    p.style.left = popPos.current.left + 'px';
    p.style.top = Math.max(10, Math.min(popPos.current.top, innerHeight - p.offsetHeight - 10)) + 'px';
  });

  /* ---------- seret: buat, pindah, ubah durasi ---------- */
  const cbRef = useRef<HTMLDivElement>(null), tvRef = useRef<HTMLDivElement>(null);
  type Drag = { type: 'click' | 'create' | 'move' | 'resize'; id?: string; col?: HTMLElement; a?: number; date?: string; x0?: number; y0?: number; moved?: boolean; off?: number; lo?: number; hi?: number; range?: [number, number]; target?: { date: string; s: number; e: number; bad: boolean }; newE?: number };
  const drag = useRef<Drag | null>(null);
  const minAt = (col: Element, y: number) => (y - col.getBoundingClientRect().top) / PPM;
  const colAt = (x: number) => [...(cbRef.current?.querySelectorAll<HTMLElement>('.col') || [])].find((c) => { const r = c.getBoundingClientRect(); return x >= r.left && x < r.right; });
  const onDown = (e: RPE) => {
    if (e.button !== 0) return;
    const t = e.target as HTMLElement, evEl = t.closest<HTMLElement>('.ev'), col = t.closest<HTMLElement>('.col');
    if (pop && kotor()) { simpan(); return; }
    tutupPop();
    if (!col) return;
    e.preventDefault();
    if (evEl) {
      const x = byId(evEl.dataset.id!);
      drag.current = terkunci(x) ? { type: 'click', id: x.id }
        : { type: t.classList.contains('rz') ? 'resize' : 'move', id: x.id, x0: e.clientX, y0: e.clientY, moved: false, off: minAt(col, e.clientY) - x.s, col };
    } else {
      const a = snapF(minAt(col, e.clientY)), date = col.dataset.date!, [lo, hiB] = bounds(date, a);
      drag.current = { type: 'create', col, a, date, x0: e.clientX, y0: e.clientY, moved: false, lo, hi: hiB };
    }
  };
  const gerak = useRef<(e: PointerEvent) => void>(() => {}), lepas = useRef<(e: PointerEvent) => void>(() => {});
  gerak.current = (e) => {
    const d = drag.current;
    if (!d || d.type === 'click') return;
    if (!d.moved && Math.hypot(e.clientX - d.x0!, e.clientY - d.y0!) < 4) return;
    d.moved = true;
    if (d.type === 'create') {
      const c = snapF(minAt(d.col!, e.clientY));
      let s = c >= d.a! ? d.a! : c, en = (c >= d.a! ? c : d.a!) + SNAP;
      s = Math.max(s, d.lo!); en = Math.min(en, d.hi!);
      if (en <= s) en = Math.min(s + SNAP, d.hi!);
      d.range = [s, en]; setGhost({ date: d.date!, s, e: en, label: 'Kegiatan baru' });
    } else if (d.type === 'move') {
      const x = byId(d.id!), col = colAt(e.clientX) || d.col!, dur = x.e - x.s;
      let s = snapR(minAt(col, e.clientY) - d.off!);
      s = Math.max(0, Math.min(1440 - dur, s));
      const bad = !!overlap(col.dataset.date!, s, s + dur, x.id);
      d.target = { date: col.dataset.date!, s, e: s + dur, bad };
      setDimId(x.id); setGhost({ date: col.dataset.date!, s, e: s + dur, bad, label: '' });
    } else {
      const x = byId(d.id!), [, hiB] = bounds(x.tanggal, x.s + 1, x.id);
      let en = snapR(minAt(d.col!, e.clientY));
      en = Math.max(x.s + SNAP, Math.min(en, hiB, 1440));
      d.newE = en; setGhost({ date: x.tanggal, s: x.s, e: en, label: '' });
    }
  };
  lepas.current = () => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    if (d.type === 'click') return bukaPop(byId(d.id!), false, `.ev[data-id="${d.id}"]`);
    if (d.type === 'create') {
      const [s, e] = d.moved && d.range ? d.range : [d.a!, Math.min(d.a! + 60, d.hi!)];
      if (e - s < SNAP) { setGhost(null); return toast('Tidak ada ruang kosong di sini'); }
      setGhost({ date: d.date!, s, e, label: 'Kegiatan baru' });
      return bukaPop(null, true, '.ghost', d.date!, s, e);
    }
    const x = byId(d.id!);
    setGhost(null); setDimId('');
    if (!d.moved) return bukaPop(x, false, `.ev[data-id="${x.id}"]`);
    let tanggal = x.tanggal, s = x.s, e = x.e, lembur = x.lembur;
    if (d.type === 'move') {
      if (!d.target || d.target.bad) return toast('Bertumpuk dengan blok lain, dikembalikan');
      if (kerja(d.target.date) !== kerja(x.tanggal)) lembur = !kerja(d.target.date);
      ({ date: tanggal, s, e } = d.target);
    } else if (d.newE) e = d.newE;
    const lanjut = x.lanjut && s === 0;
    if (!lemburInfo(tanggal, e, lanjut)) lembur = false;
    setEv((l) => l.map((y) => (y.id === x.id ? { ...y, tanggal, s, e, lembur, lanjut } : y)));
    pb.collection('kegiatan').update(x.id, { tanggal, mulai: m2t(s), selesai: m2t(e), lembur, lanjut })
      .then(() => toast(d.type === 'move' ? 'Blok dipindah ke ' + dlabel(tanggal) + ', ' + m2d(s) : 'Durasi jadi ' + fmt(e - s)))
      .catch((er) => { toast(pesan(er)); muat(); });
  };
  useEffect(() => {
    const m = (e: PointerEvent) => gerak.current(e), u = (e: PointerEvent) => lepas.current(e);
    addEventListener('pointermove', m); addEventListener('pointerup', u);
    return () => { removeEventListener('pointermove', m); removeEventListener('pointerup', u); };
  }, []);

  /* ---------- navigasi ---------- */
  const ke8 = () => requestAnimationFrame(() => { if (tvRef.current) tvRef.current.scrollTop = 8 * HPX - 10; });
  const bukaHari = (d: string) => { setFocus(d); setMode(matchMedia('(max-width:600px)').matches ? 'day' : 'week'); ke('kalender'); ke8(); };
  const setTampil = (m: 'day' | 'week' | 'month', d?: string) => { setMode(m); if (d) setFocus(d); tutupPop(); ke8(); };
  const geser = (n: number) => {
    if (mode === 'month') { const m = addM(focus.slice(0, 7), n); setFocus(m === hi.slice(0, 7) ? hi : m + '-01'); }
    else setFocus(addD(focus, mode === 'day' ? n : n * 7));
  };
  useEffect(() => { if (view !== 'beranda') ke8(); }, [view]);
  function catatCepat() { // "+ Catat kegiatan": slot kosong berikutnya hari ini
    const now = new Date(), nowM = now.getHours() * 60 + now.getMinutes();
    let s = Math.max(8 * 60, snapF(nowM));
    while (s < 1440 && overlap(hi, s, s + SNAP)) s += SNAP;
    const [, hiB] = bounds(hi, s), e = Math.min(s + 60, hiB);
    setFocus(hi); if (mode === 'month') setMode('week');
    if (e - s < SNAP) return toast('Tidak ada ruang kosong lagi hari ini');
    setGhost({ date: hi, s, e, label: 'Kegiatan baru' });
    bukaPop(null, true, '.ghost', hi, s, e);
    requestAnimationFrame(() => document.querySelector('.ghost')?.scrollIntoView({ block: 'center', inline: 'nearest' }));
  }
  useEffect(() => { if (view === 'catat' && siap) { catatCepat(); location.hash = '#/kalender'; } }, [view, siap]);

  /* ---------- draf, pemilih bulan, libur ---------- */
  const [drafOn, setDrafOn] = useState<{ left: number; top: number } | null>(null);
  const [lewati, setLewati] = useState<Set<string>>(new Set());
  const drafs = ev.filter((x) => x.status === 'draf').sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.s - b.s);
  const [tunggu, setTunggu] = useState(0), [selesaiStaf, setSelesaiStaf] = useState(0);
  const bawahan = useMemo(() => lingkup(k).semua.map((u) => u.id), [k]);
  useEffect(() => {
    if (!bawahan.length) { setTunggu(0); setSelesaiStaf(0); return; }
    const hitung = () => pb.collection('kegiatan').getList(1, 1, { filter: 'status = "diajukan" && ' + salahSatu('pegawai', bawahan) }).then((r) => setTunggu(r.totalItems)).catch(() => {});
    const hitungSelesai = () => pb.collection('kegiatan').getList(1, 1, { filter: 'status = "disetujui" && tanggal >= "' + hi.slice(0, 7) + '-01" && ' + salahSatu('pegawai', bawahan) }).then((r) => setSelesaiStaf(r.totalItems)).catch(() => {});
    const semua = () => { hitung(); hitungSelesai(); };
    semua(); addEventListener('lk:ubah', semua); return () => removeEventListener('lk:ubah', semua);
  }, [bawahan]);
  const kurang = (x: Kg) => (!x.lembur ? '' : kerja(x.tanggal) && !x.lanjut && presM(x.tanggal) == null ? 'Presensi belum diisi' : !x.foto_lembur.length ? 'Foto timestamp belum ada' : '');
  const kirimDraf = async () => {
    const l = drafs.filter((x) => !lewati.has(x.id));
    try { await Promise.all(l.map((x) => pb.collection('kegiatan').update(x.id, { status: 'diajukan' }))); toast(l.length + ' kegiatan dikirim ke atasan langsung'); }
    catch (x) { toast(pesan(x)); }
    setDrafOn(null); tutupPop(); await muat(); kabarUbah();
  };
  const tutupDraf = useCallback(() => setDrafOn(null), []);
  useLuar(!!drafOn, '#drafts, #btn-send', tutupDraf);

  const [pick, setPick] = useState<{ who: 'home' | 'cal'; y: number; left: number; top: number } | null>(null);
  const tutupPick = useCallback(() => setPick(null), []);
  useLuar(!!pick, '#picker, .mbtn', tutupPick);
  const pilihBulan = (ym: string) => {
    if (pick?.who === 'home') setHomeYM(ym); else setFocus(ym === hi.slice(0, 7) ? hi : ym + '-01');
    setPick(null);
  };

  const [calc, setCalc] = useState<{ ym: string; left: number; top: number } | null>(null);
  const tutupCalc = useCallback(() => setCalc(null), []);
  useLuar(!!calc, '#calc, .buka-calc', tutupCalc);
  const [lb, setLb] = useState({ tgl: '', jenis: 'Cuti', note: '', err: '' });
  const tambahLibur = async () => {
    if (!calc) return;
    if (!lb.tgl || !lb.tgl.startsWith(calc.ym)) return setLb({ ...lb, err: 'Pilih tanggal di ' + mlabel(calc.ym) + '.' });
    if (off[lb.tgl]) return setLb({ ...lb, err: 'Tanggal itu sudah tercatat.' });
    try { await pb.collection('libur').create({ pegawai: me.id, tanggal: lb.tgl, jenis: lb.jenis, ket: lb.note.trim() }); setLb({ tgl: '', jenis: lb.jenis, note: '', err: '' }); await muat(); }
    catch (x) { setLb({ ...lb, err: pesan(x) }); }
  };
  const hapusLibur = async (t: string) => {
    const l = liburSaya.find((x) => x.tanggal === t);
    if (l) try { await pb.collection('libur').delete(l.id); await muat(); } catch (x) { toast(pesan(x)); }
  };

  if (!siap) return <p className="sub">Memuat kegiatanmu…</p>;

  /* ---------- turunan untuk beranda ---------- */
  const bulanIni = hariBulan(hi.slice(0, 7)), minggu = hariMinggu(hi);
  const td = dayEv(hi), wev = minggu.flatMap((d) => dayEv(d)), mev = bulanIni.flatMap((d) => dayEv(d));
  const offKerja = (ds: string[]) => ds.filter((d) => off[d] && kerja(d)).length;
  const lbr = (ds: string[]) => ds.reduce((a, d) => a + lemDay(d).jam * 60, 0);
  const tHari = kerja(hi) && !off[hi] ? A.targetHarian : 0, tMg = (5 - offKerja(minggu)) * A.targetHarian, tBl = targetRentang(bulanIni, off, A);
  const sisa = (m: number, l: number, t: number) => (!t ? 'Hari libur' : m < t ? 'kurang ' + jam(t - m) + ' jam' : l && m - l < t ? 'Tercapai karena lembur' : 'Target tercapai');
  const Bar = ({ p, pl, label }: { p: number; pl: number; label: string }) => (
    <div className="tbar" role="img" aria-label={label}><i style={{ width: p + '%' }}></i><i className="l" style={{ width: pl + '%' }}></i></div>
  );
  const kpi = (label: string, m: number, l: number, t: number, extra: ReactElement | null = null, c = '', ik: ReactElement | null = null) => {
    const p = t ? Math.min(100, ((m - l) / t) * 100) : 0, pl = t ? Math.min(100 - p, (l / t) * 100) : 0;
    return (
      <div className={'card kpi ' + c}>
        <div className="kh">{ik && <span className="kico" aria-hidden="true">{ik}</span>}<div className="lbl">{label}</div>{t > 0 && <span className="kpct">{Math.round(p + pl)}%</span>}</div>
        <div className="val"><Hitung nilai={m} format={jam1} /> <small>{t ? '/ ' + jam(t) + ' jam' : 'jam'}</small></div>
        {t > 0 ? <Bar p={p} pl={pl} label={`${jam(m - l)} jam biasa, ${jam(l)} jam lembur, target ${jam(t)} jam`} /> : <div className="tbar off"></div>}
        <div className="foot"><span>{sisa(m, l, t)}</span>{extra}{l > 0 && <span className="otag">Lembur {jam(l)} jam</span>}</div>
      </div>
    );
  };
  const rev = ev.filter((x) => x.status === 'revisi'), miss = bulanIni.filter((d) => dayStatus(d) === 'miss');
  const tanggalan = (l: string[]) => [...new Set(l)].map((d) => pd(d).getDate()).join(', ') + ' ' + BULAN[pd(l[0]).getMonth()];
  const SN: Record<string, string> = { ok: 'disetujui', sub: 'diajukan', dr: 'ada draf', rev: 'perlu revisi', miss: 'kosong', off: 'libur/cuti' };
  const pc = (m: number) => ((m - 7 * 60) / (12 * 60)) * 100, nowM = new Date().getHours() * 60 + new Date().getMinutes();
  const rows: [string, number, string][] = [['Tugas utama', sum(mev.filter((x) => x.kategori === 'utama')), 'var(--brand-500)'], ['Tugas tambahan', sum(mev.filter((x) => x.kategori === 'tambahan')), 'var(--c-06b6d4)'], ['Tugas manajerial', sum(mev.filter((x) => x.kategori === 'manajerial')), 'var(--c-c026d3)']];
  const mx = Math.max(1, ...rows.map((r) => r[1]));

  const bukaHasil = (x: Kg) => { const u = x.url || (x.bukti[0] && fileUrl(x, x.bukti[0])); if (u) window.open(u, '_blank', 'noopener'); };
  const TI_IKON = { r: <RotateCcw size={20} />, d: <FileEdit size={20} />, e: <CalendarX size={20} />, p: <ClipboardCheck size={20} />, s: <CheckCheck size={20} /> } as Record<string, ReactElement>;
  const TI_AKSI: Record<string, string> = { r: 'Perbaiki', d: 'Kirim', e: 'Isi', p: 'Putuskan', s: 'Lihat' };
  const ti = (c: string, n: number, title: string, det: string, d: string) => (
    <button className={'ti ti-' + c} onClick={() => (c === 'p' || c === 's' ? ke('persetujuan') : bukaHari(d))}>
      <span className="ic" aria-hidden="true">{TI_IKON[c]}<em>{n}</em></span>
      <span className="tx"><b>{title}</b><small>{det}</small></span>
      {<span className="aksi-t">{TI_AKSI[c]}<Panah /></span>}
    </button>
  );

  /* ---------- turunan untuk kalender ---------- */
  const n = days.length, cols = `56px repeat(${n},minmax(0,1fr))`;
  const f0 = pd(days[0]), f1 = pd(days[n - 1]);
  const judul = mode === 'month' ? mlabel(focus.slice(0, 7)) : n === 1 ? dlabel(days[0]) + ' ' + f0.getFullYear()
    : f0.getDate() + (f0.getMonth() !== f1.getMonth() ? ' ' + BULAN[f0.getMonth()] : '') + ' – ' + f1.getDate() + ' ' + BULAN[f1.getMonth()] + ' ' + f1.getFullYear();
  const ym = focus.slice(0, 7), mDays = hariBulan(ym), mLast = addD(monday(mDays[mDays.length - 1]), 6);
  const mGrid: string[] = [];
  for (let d = monday(mDays[0]); d <= mLast; d = addD(d, 1)) mGrid.push(d);

  const kunci = pop?.kg && terkunci(pop.kg) ? pop.kg : null;
  let hit: ReactElement | null = null;
  if (form && form.selesai && form.mulai) {
    const ss = t2m(form.mulai), en = Math.min(endMin(form), 1440), pv = form.pres ? t2m(form.pres) : null;
    const c = lemburCalc(form.tanggal, ss, pv, form.lanjut && ss === 0, A);
    const bagian: (string | ReactElement)[] = [];
    if (!c) bagian.push('Isi jam presensi supaya lembur bisa dihitung.');
    else {
      const D = lemDay(form.tanggal, pv, { id: form.id || 'baru', s: ss, e: en, lanjut: form.lanjut }), lain = Object.keys(D.part).length > 1, mine = en > c.start;
      bagian.push(D.jam ? <span key="a"><b>Lembur hari ini {D.jam} jam</b>{lain ? ', gabungan semua kegiatan' : mine ? ', mulai ' + m2d(c.start) : ''}.</span>
        : mine ? <span key="a"><b>Belum terhitung lembur.</b> Mulai {m2d(c.start)}, belum genap 1 jam.</span> : <span key="a"><b>Belum terhitung lembur.</b> Jam kerjamu sampai {m2d(c.end)}.</span>);
      if (D.over) bagian.push(<em key="b"> Batas hari kerja {A.maksLembur} jam.</em>);
      if (c.late) bagian.push(<span key="c"> Telat {fmt(c.late)}, diganti sampai {m2d(c.end)}.{c.late > A.toleransi && <em> Lewat toleransi {A.toleransi} menit.</em>}</span>);
    }
    if (endMin(form) > 1440) {
      const nx = addD(form.tanggal, 1), nd = lemDay(nx, presM(nx), { id: 'besok', s: 0, e: endMin(form) - 1440, lanjut: true });
      bagian.push(<span key="d"><br />Lewat tengah malam: disimpan jadi dua blok. {dlabel(nx)}: {nd.jam ? 'lembur ' + nd.jam + ' jam' : 'belum genap 1 jam'}.</span>);
    }
    hit = <>{bagian}</>;
  }
  const kenaLembur = form && form.selesai ? lemburInfo(form.tanggal, endMin(form), form.lanjut && t2m(form.mulai || '0:0') === 0) : '';

  return (
    <>
      {view === 'beranda' && (
        <section className="view on">
          {(() => {
            const jh = new Date().getHours(), sapa = jh < 11 ? 'pagi' : jh < 15 ? 'siang' : jh < 18 ? 'sore' : 'malam';
            return (
              <div className="head tt-head">
                <div><p className="eyebrow">{dlabel(hi)} {pd(hi).getFullYear()}</p><h1>Selamat {sapa}, <span className="nm">{me.name}</span></h1></div>
              </div>
            );
          })()}
          <div className="grid g4">
            {kpi('Hari ini', sum(td), lbr([hi]), tHari, null, 'hero-card t-navy', <Clock size={16} />)}
            {kpi('Minggu ini', sum(wev), lbr(minggu), tMg, null, 't-indigo', <CalendarRange size={16} />)}
            {kpi('Bulan ini', sum(mev), lbr(bulanIni), tBl, <> <button className="link buka-calc" aria-haspopup="dialog" onClick={(e) => setCalc({ ym: hi.slice(0, 7), ...diBawah(e.currentTarget, 320) })}>Libur, cuti, dan jam kerja</button></>, 't-gold', <CalendarDays size={16} />)}
            <div className="card kpi t-green"><div className="kh"><span className="kico" aria-hidden="true"><BadgeCheck size={16} /></span><div className="lbl">Disetujui atasan</div>{mev.length > 0 && <span className="kpct">{Math.round((mev.filter((x) => x.status === 'disetujui').length / mev.length) * 100)}%</span>}</div><div className="val">{mev.filter((x) => x.status === 'disetujui').length} <small>dari {mev.length}</small></div><Bar p={mev.length ? (mev.filter((x) => x.status === 'disetujui').length / mev.length) * 100 : 0} pl={0} label={`${mev.filter((x) => x.status === 'disetujui').length} dari ${mev.length} kegiatan disetujui`} /><div className="foot"><span>kegiatan bulan ini</span></div></div>
          </div>
          <div className="dash dash2">
            <div className="dash-col">
            <div className="card todo-c">
              <h2>Perlu ditindaklanjuti</h2>
              <div id="todo">
                {tunggu > 0 && ti('p', tunggu, 'Menunggu persetujuanmu', 'Kegiatan diajukan anggota ' + (me.peran === 'pimpinan' ? 'biro' : 'timmu'), hi)}
                {rev.length > 0 && ti('r', rev.length, 'Diminta revisi', '“' + (rev[0].catatan || 'lihat catatan atasan') + '”', rev[0].tanggal)}
                {me.peran === 'pimpinan' ? (selesaiStaf > 0 && ti('s', selesaiStaf, 'Telah ditindaklanjuti', 'Kegiatan seluruh staf bulan ini sudah disetujui atasan masing-masing', hi)) : drafs.length > 0 && ti('d', drafs.length, 'Draf belum dikirim', tanggalan(drafs.map((x) => x.tanggal)) + ', total ' + fmt(sum(drafs)), drafs[0].tanggal)}
                {miss.length > 0 && ti('e', miss.length, 'Hari kerja kosong', tanggalan(miss), miss[0])}
                {!tunggu && !rev.length && !drafs.length && !miss.length && <p className="sub">Semua sudah ditindaklanjuti. Tidak ada yang tertunda.</p>}
              </div>
            </div>
            <div className="card">
              <div className="cardhead">
                <h2><button className="mbtn" aria-haspopup="dialog" aria-label="Pilih bulan kalender" onClick={(e) => setPick(pick ? null : { who: 'home', y: +homeYM.slice(0, 4), ...diBawah(e.currentTarget, 248) })}><span>{mlabel(homeYM)}</span><svg width="12" height="12" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 5l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></button></h2>
                <div className="navs"><button className="iconbtn" aria-label="Bulan sebelumnya" onClick={() => setHomeYM(addM(homeYM, -1))}><Panah kiri /></button><button className="iconbtn" aria-label="Bulan berikutnya" onClick={() => setHomeYM(addM(homeYM, 1))}><Panah /></button></div>
              </div>
              <div className="cal">
                {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((x) => <div className="h" key={x}>{x}</div>)}
                {Array.from({ length: 42 }, (_, i) => addD(monday(homeYM + '-01'), i)).map((d) => {
                  const st = dayStatus(d), m = sum(dayEv(d)), tip = dlabel(d) + (m ? ', ' + fmt(m) : '') + (st ? ', ' + SN[st] : '') + (off[d] ? ', ' + off[d] : '') + (jarak[d] ? ', ' + jarak[d] : '');
                  return <button key={d} className={['c', st, !kerja(d) && !st ? 'wk' : '', d.slice(0, 7) !== homeYM ? 'out' : '', d === hi ? 'today' : ''].join(' ')} title={tip} aria-label={tip} onClick={() => bukaHari(d)}>{pd(d).getDate()}</button>;
                })}
              </div>
              <div className="legend" id="m-leg"><span style={{ '--c': 'var(--c-10b981)' } as CSSProperties}>Disetujui</span><span style={{ '--c': 'var(--c-3b82f6)' } as CSSProperties}>Diajukan</span><span style={{ '--c': 'var(--c-9ca3af)' } as CSSProperties}>Draf</span><span style={{ '--c': 'var(--c-f43f5e)' } as CSSProperties}>Revisi</span><span style={{ '--c': 'var(--c-f59e0b)' } as CSSProperties}>Kosong</span><span style={{ '--c': 'var(--brand-500)' } as CSSProperties}>Libur/cuti</span></div>
            </div>
            </div>
            <div className="dash-col">
            <div className="card">
              <div className="cardhead"><h2>Hari ini{jarak[hi] && <span className={'jrk ' + jarak[hi]} title={jarak[hi] === 'WFH' ? 'Bekerja dari rumah' : 'Bekerja dari mana saja'}>{jarak[hi]}</span>}</h2><span className="sub">{td.length} kegiatan, {jam1(sum(td))} jam</span></div>
              <div className="strip">{td.map((x) => <i key={x.id} className={x.kategori + (x.status === 'draf' ? ' dr' : '')} title={x.judul} style={{ left: pc(x.s) + '%', width: pc(x.e) - pc(x.s) + '%' }}></i>)}<u style={{ left: pc(nowM) + '%' }}></u></div>
              <div className="ticks"><span>07.00</span><span>10.00</span><span>13.00</span><span>16.00</span><span>19.00</span></div>
              <div id="today-tl" className={td.length > 3 ? 'bisa-gulir' : undefined}>
                {td.map((x) => <div className={'line ' + x.kategori} key={x.id}><div className="m"><span className="mono">{m2d(x.s)} – {m2d(x.e)}</span><span className={'pill p-' + x.status}>{ST[x.status]}</span></div><b>{x.judul}</b><small>{CAT[x.kategori]}, {fmt(x.e - x.s)}</small></div>)}
                {!td.length && <div className="kosong-hari"><span>Belum ada kegiatan hari ini.</span><button className="btn-ghost" onClick={catatCepat}>+ Catat sekarang</button></div>}
              </div>
            </div>
            <div className="card grow">
              <h2>Jam kamu bulan ini</h2>
              <div id="spread">{rows.map((r) => <div className="bar-row" key={r[0]}><span>{r[0]}</span><div className="bar"><i style={{ width: (r[1] / mx) * 100 + '%', background: r[2] }}></i></div><b className="mono">{jam1(r[1])} j</b></div>)}</div>
            </div>
            </div>
          </div>
        </section>
      )}

      {view !== 'beranda' && (
        <section className="view on">
          <div className="toolbar">
            <button className="btn-ghost" onClick={() => { setFocus(hi); ke8(); }}>Hari ini</button>
            <button className="iconbtn" onClick={() => geser(-1)} aria-label="Sebelumnya"><Panah kiri /></button>
            <button className="iconbtn" onClick={() => geser(1)} aria-label="Berikutnya"><Panah /></button>
            <h2><button className="mbtn" aria-haspopup="dialog" aria-label="Pilih bulan" onClick={(e) => setPick(pick ? null : { who: 'cal', y: +focus.slice(0, 4), ...diBawah(e.currentTarget, 248) })}><span>{judul}</span><svg width="12" height="12" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 5l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></button></h2>
            <span className="spacer"></span>
            <div className="seg" role="group" aria-label="Tampilan kalender">
              {(['day', 'week', 'month'] as const).map((m) => <button key={m} aria-pressed={mode === m} onClick={() => setTampil(m)}>{{ day: 'Hari', week: 'Minggu', month: 'Bulan' }[m]}</button>)}
            </div>
            <button className="btn-primary" id="btn-send" aria-haspopup="dialog" disabled={!drafs.length} onClick={(e) => { if (drafOn) return setDrafOn(null); if (kotor()) { simpan(); return; } tutupPop(); setLewati(new Set()); setDrafOn(diBawah(e.currentTarget, 340, true)); }}>{drafs.length ? `${drafs.length} draf` : 'Tidak ada draf'}</button>
          </div>

          {mode === 'month' ? (
            <div className="gridbox" id="mview">
              <div className="mgrid mheads">{['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((x) => <div key={x}>{x}</div>)}</div>
              <div className="mgrid">
                {mGrid.map((d) => {
                  const l = dayEv(d), show = l.length > 3 ? l.slice(0, 2) : l, m = sum(l), st = dayStatus(d);
                  return (
                    <div key={d} className={['mcell', d.slice(0, 7) !== ym ? 'out' : '', st === 'miss' ? 'miss' : '', d === hi ? 'today' : ''].join(' ')} onClick={() => setTampil('day', d)}>
                      <div className="mtop"><button className="mnum" aria-label={'Buka ' + dlabel(d)}>{pd(d).getDate()}</button><small>{jarak[d] && <span className={'jrk ' + jarak[d]}>{jarak[d]}</span>}{m ? jam1(m) + ' j' : st === 'miss' ? 'kosong' : off[d] ? off[d].split(':')[0] : ''}</small></div>
                      {show.map((x) => <button key={x.id} data-id={x.id} className={`mc ${x.kategori} st-${x.status}`} title={`${m2d(x.s)} ${x.judul}, ${ST[x.status]}`} onClick={(e) => { e.stopPropagation(); bukaPop(x, false, `.mc[data-id="${x.id}"]`); }}><span>{m2d(x.s)} {x.judul}</span></button>)}
                      {l.length > 3 && <small className="more">{l.length - 2} lagi</small>}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="gridbox" id="tview" ref={tvRef} style={{ '--minw': n > 1 ? '700px' : '0' } as CSSProperties}>
              <div className="dheads" style={{ gridTemplateColumns: cols }}>
                <div className="dh"></div>
                {days.map((d) => {
                  const t = sum(dayEv(d)), dd = pd(d), lj = lemDay(d).jam, wajib = d <= hi && d >= mulaiApp && kerja(d);
                  return (
                    <div key={d} className={'dh' + (d === hi ? ' today' : '') + (d === focus && d !== hi ? ' picked' : '')} title="Buka tampilan hari" onClick={() => setTampil('day', d)}>
                      <span>{HARI[dd.getDay()]}</span><b>{dd.getDate()}</b>
                      <small className={!t && wajib && !off[d] ? 'zero' : ''}>{t ? fmt(t) : off[d] ? off[d].split(':')[0] : wajib ? 'belum terisi' : '—'}</small>
                      {jarak[d] && <small className={'jrk ' + jarak[d]} title={jarak[d] === 'WFH' ? 'Bekerja dari rumah' : 'Bekerja dari mana saja'}>{jarak[d]}</small>}
                      {lj > 0 && <small className="otd">Lembur {lj} jam</small>}
                    </div>
                  );
                })}
              </div>
              <div className="cbody" ref={cbRef} style={{ gridTemplateColumns: cols }} onPointerDown={onDown}>
                <div className="axis">{Array.from({ length: 25 }, (_, i) => <div key={i} style={{ top: i * HPX }}>{i ? m2d(i * 60) : ''}</div>)}</div>
                {days.map((d) => {
                  const D = lemDay(d);
                  return (
                    <div key={d} className={'col' + (kerja(d) ? '' : ' weekend')} data-date={d}>
                      {dayEv(d).map((x) => {
                        const locked = terkunci(x), ht = (x.e - x.s) * PPM;
                        // arsir hanya bagian yang sudah masuk jam lembur
                        const lc = x.lembur && D.jam ? D.part[x.id] : null, oy = lc && lc.end > lc.start ? (lc.start - x.s) * PPM : -1, oh = lc ? (lc.end - lc.start) * PPM : 0, olab = oy >= 0 && oh >= 20 && oy + oh >= 43;
                        const ico = x.status === 'disetujui' ? '✓' : x.status === 'revisi' ? '!' : x.status === 'diajukan' ? '↗' : '', lt = x.lembur && !olab ? lemburText(x) : '';
                        return (
                          <div key={x.id} data-id={x.id} className={`ev ${x.kategori} st-${x.status}${locked ? ' locked' : ''}${oy >= 0 && oy < 34 ? ' ot-top' : ''}${dimId === x.id ? ' dim' : ''}`} style={{ top: x.s * PPM, height: ht - 1 }}>
                            <b style={ht < 26 ? { fontSize: 10.5 } : undefined}>{x.judul}</b>
                            {ht >= 40 && <span>{m2d(x.s)}–{m2d(x.e)}, {fmt(x.e - x.s)}{lt ? ', ' + lt : ''}</span>}
                            {oy >= 0 && <div className="ot" style={{ top: oy, height: Math.min(oh, ht - 1 - oy), paddingTop: Math.max(2, 27 - oy) }}>{olab ? (lc!.jam ? `Lembur ${lc!.jam} jam` : 'Lembur') : ''}</div>}
                            <i className="ico">{ico}</i>{!locked && <div className="rz"></div>}
                          </div>
                        );
                      })}
                      {ghost && ghost.date === d && <div className={'ghost' + (ghost.bad ? ' bad' : '')} style={{ top: ghost.s * PPM, height: (ghost.e - ghost.s) * PPM - 1 }}>{ghost.label} {m2d(ghost.s)}–{m2d(ghost.e)}</div>}
                      {d === hi && <div className="nowline" style={{ top: nowM * PPM }}></div>}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          <div className="calfoot">
            <div className="legend"><span style={{ '--c': 'var(--brand-500)' } as CSSProperties}>Utama</span><span style={{ '--c': 'var(--c-06b6d4)' } as CSSProperties}>Tambahan</span><span style={{ '--c': 'var(--c-c026d3)' } as CSSProperties}>Manajerial</span></div>
            <div className="legend keys"><span className="k-dr">Draf</span><span className="k-sub">Diajukan</span><span className="k-ok">Disetujui</span><span className="k-rev">Revisi</span><span className="k-ot">Lembur</span></div>
            <span>{mode === 'month' ? 'Klik tanggal untuk membuka harinya.' : 'Klik atau seret slot kosong untuk mencatat.'}</span>
          </div>
        </section>
      )}

      {/* popover entri */}
      {pop && (
        <div className="pop on" ref={popRef} role="dialog" aria-label={kunci ? kunci.judul : 'Isian kegiatan'}>
          {kunci ? (
            <>
              <div className="head"><span>{dlabel(kunci.tanggal)}</span><button className="x" aria-label="Tutup" onClick={tutupPop}>×</button></div>
              <div style={{ fontSize: 16, fontWeight: 700 }}>{kunci.judul}</div>
              <div style={{ marginTop: 6, display: 'flex', gap: 6, flexWrap: 'wrap' }}><span className={'pill p-' + kunci.status}>{ST[kunci.status]}</span><span className={'pill p-' + kunci.kategori}>{CAT[kunci.kategori]}</span></div>
              <div className="row"><b className="mono">{m2d(kunci.s)}–{m2d(kunci.e)}</b><span className="dur">{fmt(kunci.e - kunci.s)}</span>{kunci.lembur && lemburText(kunci) && <span className="pill p-lembur">{lemburText(kunci)}</span>}</div>
              {kunci.uraian && <p className="u">{kunci.uraian}</p>}
              {kunci.kendala && <p className="u"><b>Kendala:</b> {kunci.kendala}</p>}
              {kunci.url && <p className="u"><a href={kunci.url} target="_blank" rel="noopener noreferrer">{kunci.url}</a></p>}
              <div className="files">{kunci.bukti.map((b) => <div className="file" key={b}><span><a href={fileUrl(kunci, b)} target="_blank" rel="noopener noreferrer">{b}</a></span></div>)}</div>
              {kunci.foto_lembur.length > 0 && <><span className="lab">Timestamp lembur</span><div className="shots">{kunci.foto_lembur.map((b) => <div className="shot" key={b}><img src={fileUrl(kunci, b, '100x100')} alt={'Timestamp ' + kunci.judul} /></div>)}</div></>}
              {kunci.catatan && <div className="note"><b>Catatan {k.byId.get(kunci.oleh)?.name || 'atasan'}</b>{kunci.catatan}</div>}
              <div className="info">{kunci.status === 'disetujui' ? 'Sudah disetujui atasan, tidak bisa diubah.' : 'Sudah dikirim ke atasan langsung. Tarik kembali jadi draf kalau perlu mengubah.'}</div>
              <div className="actions">{kunci.status === 'diajukan' && <button className="btn-ghost" onClick={() => tarik(kunci)}>Tarik kembali jadi draf</button>}</div>
            </>
          ) : form && (
            <>
              <div className="head"><span>{dlabel(form.tanggal)}{pop.baru ? ', blok baru' : ''}</span><button className="x" aria-label="Tutup" onClick={tutupPop}>×</button></div>
              <input className="title" type="text" id="p-d" aria-label="Judul kerja" placeholder="Judul kerja" value={form.judul} onChange={(e) => setF({ judul: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && simpan()} />
              {pop.kg?.catatan && <div className="note"><b>Catatan {k.byId.get(pop.kg.oleh)?.name || 'atasan'}</b>{pop.kg.catatan}</div>}
              <textarea rows={2} aria-label="Uraian singkat" placeholder="Uraian singkat" value={form.uraian} onChange={(e) => setF({ uraian: e.target.value })} />
              <div className="row">
                <div style={{ flex: 1 }}><label className="lab" htmlFor="p-s">Mulai</label><Jam id="p-s" value={form.mulai} onChange={(e) => setF({ mulai: e.target.value, err: '' })} /></div>
                <div style={{ flex: 1 }}><label className="lab" htmlFor="p-e">Selesai</label><Jam id="p-e" value={form.selesai} onChange={(e) => setF({ selesai: e.target.value, err: '' })} /></div>
                <div><span className="lab">Durasi</span><div className="dur">{form.mulai && form.selesai && endMin(form) !== t2m(form.mulai) ? fmt(endMin(form) - t2m(form.mulai)) : '—'}</div></div>
              </div>
              {kenaLembur && (
                <div className="lembur">
                  <label className="ck"><input type="checkbox" checked={form.lembur} onChange={(e) => setF({ lembur: e.target.checked })} />Lembur <small className="sub">({kenaLembur})</small></label>
                  {form.lembur && (
                    <div id="p-ts-box">
                      {kerja(form.tanggal) && !form.lanjut && <div className="pres"><label htmlFor="p-pres">Presensi masuk MyPKP</label><Jam langkah={5} id="p-pres" value={form.pres} onChange={(e) => setF({ pres: e.target.value })} /></div>}
                      <p className="hit" aria-live="polite">{hit}</p>
                      <span className="lab">Timestamp lembur</span>
                      <div className="shots">
                        {form.fotoLama.map((b) => <div className="shot" key={b}><img src={fileUrl(pop.kg!, b, '100x100')} alt={b} /><button aria-label={'Hapus ' + b} onClick={() => setF({ fotoLama: form.fotoLama.filter((x) => x !== b) })}>×</button></div>)}
                        {form.fotoBaru.map((x, i) => <div className="shot" key={x.url}><img src={x.url} alt={x.f.name} /><button aria-label={'Hapus ' + x.f.name} onClick={() => setF({ fotoBaru: form.fotoBaru.filter((_, j) => j !== i) })}>×</button></div>)}
                      </div>
                      <label className="drop" {...drop('foto')}><input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(e) => { tambahFile('foto', e.target.files); e.target.value = ''; }} /><span>Tarik foto timestamp ke sini, atau <u>pilih foto</u></span></label>
                    </div>
                  )}
                </div>
              )}
              <div className="row" style={{ display: 'block' }}><span className="lab">Kategori</span>
                <div className="chips">{(Object.keys(CAT) as Kat[]).map((c) => <label key={c} className={c + (form.kategori === c ? ' sel' : '')}><input type="radio" name="cat" value={c} checked={form.kategori === c} onChange={() => setF({ kategori: c })} />{CAT[c]}</label>)}</div>
              </div>
              <div className="row" style={{ display: 'block' }}><label className="lab" htmlFor="p-url">Bukti atau output</label>
                <input type="url" id="p-url" placeholder="Tempel tautan" value={form.url} onChange={(e) => setF({ url: e.target.value })} />
                <div className="files">
                  {form.buktiLama.map((b) => <div className="file" key={b}><span>{b}</span><button aria-label={'Hapus ' + b} onClick={() => setF({ buktiLama: form.buktiLama.filter((x) => x !== b) })}>×</button></div>)}
                  {form.buktiBaru.map((f, i) => <div className="file" key={f.name + i}><span>{f.name}</span><small>{ukuran(f.size)}</small><button aria-label={'Hapus ' + f.name} onClick={() => setF({ buktiBaru: form.buktiBaru.filter((_, j) => j !== i) })}>×</button></div>)}
                </div>
                <label className="drop" {...drop('bukti')}><input type="file" accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx" multiple onChange={(e) => { tambahFile('bukti', e.target.files); e.target.value = ''; }} /><span>Tarik file ke sini, atau <u>pilih file</u></span></label>
              </div>
              <div className="row" style={{ display: 'block' }}><label className="lab" htmlFor="p-k">Kendala (boleh kosong)</label><textarea id="p-k" rows={2} placeholder="Apa yang menghambat? Ikut masuk ke laporan tim" value={form.kendala} onChange={(e) => setF({ kendala: e.target.value })} /></div>
              <div className={'err' + (form.err ? ' on' : '')} role="alert">{form.err}</div>
              <div className="actions">{!pop.baru && <button className="btn-danger l" onClick={hapus}>Hapus</button>}<button className="btn-primary" onClick={simpan}>Simpan</button></div>
            </>
          )}
        </div>
      )}

      {pick && (
        <div className="picker on" id="picker" role="dialog" aria-label="Pilih bulan" style={{ left: pick.left, top: pick.top }}>
          <div className="cardhead"><button className="iconbtn" aria-label="Tahun sebelumnya" onClick={() => setPick({ ...pick, y: pick.y - 1 })}><Panah kiri /></button><b>{pick.y}</b><button className="iconbtn" aria-label="Tahun berikutnya" onClick={() => setPick({ ...pick, y: pick.y + 1 })}><Panah /></button></div>
          <div className="mlist">{BULAN.map((m, i) => { const v = pick.y + '-' + String(i + 1).padStart(2, '0'), sel = pick.who === 'home' ? homeYM : focus.slice(0, 7); return <button key={m} className={v === hi.slice(0, 7) ? 'now' : ''} aria-pressed={v === sel} onClick={() => pilihBulan(v)}>{m}</button>; })}</div>
          <button className="tonow" onClick={() => pilihBulan(hi.slice(0, 7))}>Bulan ini</button>
        </div>
      )}

      {drafOn && (
        <div className="picker on" id="drafts" role="dialog" aria-label="Daftar draf" style={{ left: drafOn.left, top: drafOn.top + 2 }}>
          <div className="cardhead"><b>Draf</b><label className="ck"><input type="checkbox" checked={!lewati.size} onChange={(e) => setLewati(e.target.checked ? new Set() : new Set(drafs.map((x) => x.id)))} />Pilih semua</label></div>
          <div className="dlist">{drafs.map((x) => (
            <div className="drow" key={x.id}>
              <input type="checkbox" aria-label={'Kirim ' + x.judul} checked={!lewati.has(x.id)} onChange={(e) => { const s = new Set(lewati); e.target.checked ? s.delete(x.id) : s.add(x.id); setLewati(s); }} />
              <button onClick={() => { setDrafOn(null); setFocus(x.tanggal); if (mode === 'month') setMode('week'); requestAnimationFrame(() => { const el = document.querySelector(`.ev[data-id="${x.id}"]`); el?.scrollIntoView({ block: 'center' }); bukaPop(x, false, `.ev[data-id="${x.id}"]`); }); }}>
                <b>{x.judul}</b><small>{dlabel(x.tanggal)}, {m2d(x.s)}–{m2d(x.e)}</small>{kurang(x) && <small className="warn">{kurang(x)}</small>}
              </button>
            </div>
          ))}</div>
          <button className="btn-primary wide" disabled={drafs.length === lewati.size} onClick={kirimDraf}>{drafs.length - lewati.size ? `Kirim ${drafs.length - lewati.size} ke atasan` : 'Pilih draf dulu'}</button>
        </div>
      )}

      {calc && (() => {
        const ymC = calc.ym, hk = hariBulan(ymC).filter(kerja).length, l = offKerja(hariBulan(ymC)), daftar = Object.keys(off).filter((d) => d.startsWith(ymC)).sort();
        return (
          <div className="picker on" id="calc" role="dialog" aria-label="Libur, cuti, dan jam kerja" style={{ left: calc.left, top: calc.top + 2 }}>
            <div className="cardhead"><b>Jam kerja {mlabel(ymC)}</b><span><button className="iconbtn" aria-label="Bulan sebelumnya" onClick={() => setCalc({ ...calc, ym: addM(ymC, -1) })}>‹</button> <button className="iconbtn" aria-label="Bulan berikutnya" onClick={() => setCalc({ ...calc, ym: addM(ymC, 1) })}>›</button></span></div>
            <p className="sub">Libur dan cuti hanya keterangan, tidak perlu persetujuan di sini.</p>
            {daftar.map((d) => <div className="offrow" key={d}><span><b>{dlabel(d)}</b><small>{off[d]}</small></span>{offSaya.has(d) ? <button className="iconbtn" aria-label={'Hapus ' + dlabel(d)} onClick={() => hapusLibur(d)}>×</button> : <small>dari TU</small>}</div>)}
            <div className="offform">
              <Tanggal aria-label="Tanggal" min={ymC + '-01'} max={hariBulan(ymC).pop()} value={lb.tgl} onChange={(e) => setLb({ ...lb, tgl: e.target.value, err: '' })} />
              <Pilih aria-label="Jenis" value={lb.jenis} onChange={(e) => setLb({ ...lb, jenis: e.target.value })}>{JENIS.map((j) => <option key={j}>{j}</option>)}</Pilih>
              <input type="text" aria-label="Catatan" placeholder="Catatan (boleh kosong)" value={lb.note} onChange={(e) => setLb({ ...lb, note: e.target.value })} />
              <button className="btn-ghost" onClick={tambahLibur}>Tambah</button>
            </div>
            <div className="sub" role="alert">{lb.err}</div>
            <p className="cout" aria-live="polite"><b>{jam(targetRentang(hariBulan(ymC), off, A))} jam</b><span>{Math.max(0, hk - l)} hari × {jam(A.targetHarian)} jam ({hk} hari Senin–Jumat{l ? `, dikurangi ${l} libur/cuti` : ''})</span></p>
          </div>
        );
      })()}
    </>
  );
}
