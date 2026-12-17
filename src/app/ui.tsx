// Komponen kecil yang dipakai banyak layar.
import { useEffect, useState } from 'react';
import { Pilih, Tanggal } from './kontrol.tsx';
import type { User } from './pb.ts';
import { addD, addM, hariBulan, hariIni, mlabel, monday } from './hitung.ts';

export const toast = (m: string) => window.dispatchEvent(new CustomEvent('lk:toast', { detail: m }));
export const kabarUbah = () => window.dispatchEvent(new Event('lk:ubah')); // badge persetujuan dihitung ulang

export function Toast() {
  const [m, setM] = useState(''), [on, setOn] = useState(false);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const f = (e: Event) => { setM((e as CustomEvent).detail); setOn(true); clearTimeout(t); t = setTimeout(() => setOn(false), 2600); };
    window.addEventListener('lk:toast', f);
    return () => window.removeEventListener('lk:toast', f);
  }, []);
  return <div className={'toast' + (on ? ' on' : '')} role="status" aria-live="polite">{m}</div>;
}

export const Ico = ({ d, s = 16 }: { d: string; s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
export const Panah = ({ kiri }: { kiri?: boolean }) => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d={kiri ? 'M9 2 4 7l5 5' : 'M5 2l5 5-5 5'} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

/* pilihan bulan dan rentang tanggal, dari mockup demo.rentang */
export type Rentang = { a: string; b: string };
export const rentangAwal = (): Rentang => ({ a: hariIni().slice(0, 8) + '01', b: hariIni() });
export function PilihRentang({ r, ubah }: { r: Rentang; ubah: (r: Rentang) => void }) {
  const hi = hariIni(), awal = addM(hi.slice(0, 7), -11) + '-01';
  const bulan = Array.from({ length: 12 }, (_, i) => addM(hi.slice(0, 7), -i));
  const akhir = (m: string) => (m === hi.slice(0, 7) ? hi : hariBulan(m).pop()!);
  const set = (a: string, b: string) => {
    if (a < awal) a = awal;
    if (b > hi) b = hi;
    if (a > b) [a, b] = [b, a];
    ubah({ a, b });
  };
  const m = r.a.slice(0, 7), bln = r.a === m + '-01' && r.b === akhir(m) ? m : '';
  return (
    <div className="rentang">
      <label>Bulan<Pilih value={bln} onChange={(e) => e.target.value && set(e.target.value + '-01', akhir(e.target.value))}>
        <option value="">Rentang sendiri</option>
        {bulan.map((b) => <option key={b} value={b}>{mlabel(b)}</option>)}
      </Pilih></label>
      <label>Dari<Tanggal min={awal} max={hi} value={r.a} onChange={(e) => e.target.value && set(e.target.value, r.b)} /></label>
      <label>Sampai<Tanggal min={awal} max={hi} value={r.b} onChange={(e) => e.target.value && set(r.a, e.target.value)} /></label>
      <button type="button" className="btn-ghost" onClick={() => set(hi, hi)}>Hari ini</button>
      <button type="button" className="btn-ghost" onClick={() => set(monday(hi), hi)}>Minggu ini</button>
    </div>
  );
}

/* menutup popover saat klik di luar atau Escape */
export function useLuar(on: boolean, sel: string, tutup: () => void) {
  useEffect(() => {
    if (!on) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && tutup();
    const p = (e: PointerEvent) => !(e.target as Element).closest(sel) && tutup();
    document.addEventListener('keydown', k);
    document.addEventListener('pointerdown', p);
    return () => { document.removeEventListener('keydown', k); document.removeEventListener('pointerdown', p); };
  }, [on, sel, tutup]);
}

/* posisi popover di samping elemen jangkar, tetap di dalam layar */
export function posisi(anchor: Element, w: number, h: number) {
  const r = anchor.getBoundingClientRect();
  let x = r.right + 10;
  if (x + w > innerWidth - 10) x = r.left - w - 10;
  if (x < 10) x = Math.max(10, (innerWidth - w) / 2);
  let y = r.top;
  if (y + h > innerHeight - 10) y = innerHeight - h - 10;
  return { left: x, top: Math.max(10, y) };
}
export const diBawah = (anchor: Element, w: number, kanan = false) => {
  const r = anchor.getBoundingClientRect();
  return { left: Math.max(10, Math.min(kanan ? r.right - w : r.left, innerWidth - w - 10)), top: r.bottom + 6 };
};
export const hariMinggu = (t: string) => [0, 1, 2, 3, 4, 5, 6].map((i) => addD(monday(t), i));

/* lingkaran inisial untuk orang */
const WARNA = ['#3a43b0', '#1f7a6d', '#8a5a9e', '#a8651c', '#2b6cb0', '#9b3d5a'];
export function Avatar({ nama, ukuran = 38 }: { nama: string; ukuran?: number }) {
  const ini = nama.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  let h = 0; for (const c of nama) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const w = WARNA[h % WARNA.length];
  return <span className="avatar" aria-hidden="true" style={{ width: ukuran, height: ukuran, fontSize: ukuran * 0.38, background: `linear-gradient(145deg, ${w}, color-mix(in srgb, ${w} 55%, #0e1230))` }}>{ini}</span>;
}

/* angka yang menghitung naik dari 0 */
export function Hitung({ nilai, format }: { nilai: number; format: (n: number) => string }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) { setV(nilai); return; }
    let raf = 0; const t0 = performance.now(), dari = 0, dur = 900;
    const f = (t: number) => { const x = Math.min(1, (t - t0) / dur); setV(dari + (nilai - dari) * (1 - Math.pow(1 - x, 3))); if (x < 1) raf = requestAnimationFrame(f); };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, [nilai]);
  return <>{format(v)}</>;
}

/* cahaya yang mengikuti kursor di atas kartu */
export function useSorot() {
  useEffect(() => {
    const f = (e: PointerEvent) => {
      const c = (e.target as Element).closest?.('.card') as HTMLElement | null;
      if (!c) return;
      const r = c.getBoundingClientRect();
      c.style.setProperty('--mx', e.clientX - r.left + 'px'); c.style.setProperty('--my', e.clientY - r.top + 'px');
    };
    document.addEventListener('pointermove', f, { passive: true });
    return () => document.removeEventListener('pointermove', f);
  }, []);
}

/* warna tetap per tim (permata tua), dipakai Log dan Persetujuan */
export const WARNA_TIM = ['#3b6ea5', '#2f8f83', '#b9763a', '#6a5fa6', '#4d8f4f', '#a8493f', '#3d8aa3', '#8a7a2f', '#6b7a8f', '#8c5a7a'];
export const warnaTim = (namaSemua: string[], nama: string) =>
  nama ? WARNA_TIM[Math.max(0, [...namaSemua].sort((a, b) => a.localeCompare(b, 'id')).indexOf(nama)) % WARNA_TIM.length] : '#64748b';

/* urutan orang: pimpinan, kabag, ketua tim / kasubbag, lalu staf; di tiap tingkat urut abjad nama */
const RANK_PERAN: Record<string, number> = { pimpinan: 0, kabag: 1, ketua: 2, kasubbag: 2, pegawai: 3 };
export const urutPeran = (a: User, b: User) => (RANK_PERAN[a.peran] ?? 9) - (RANK_PERAN[b.peran] ?? 9) || a.name.localeCompare(b.name, 'id', { numeric: true });
