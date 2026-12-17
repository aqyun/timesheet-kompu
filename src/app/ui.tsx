// Komponen kecil yang dipakai banyak layar.
import { useEffect, useState } from 'react';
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
      <label>Bulan<select value={bln} onChange={(e) => e.target.value && set(e.target.value + '-01', akhir(e.target.value))}>
        <option value="">Rentang sendiri</option>
        {bulan.map((b) => <option key={b} value={b}>{mlabel(b)}</option>)}
      </select></label>
      <label>Dari<input type="date" min={awal} max={hi} value={r.a} onChange={(e) => e.target.value && set(e.target.value, r.b)} /></label>
      <label>Sampai<input type="date" min={awal} max={hi} value={r.b} onChange={(e) => e.target.value && set(r.a, e.target.value)} /></label>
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
