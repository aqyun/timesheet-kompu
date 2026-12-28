// Hitungan jam kerja dan lembur LogKerja PKP, dipindah dari mockup/dashboard-pegawai.html.
// Jam dalam menit sejak 00.00. Dipakai layar pegawai, atasan, pimpinan, dan seed demo.

export type Aturan = {
  masuk: number; // jam masuk resmi
  pulang: number; // Senin sampai Kamis
  pulangJumat: number;
  toleransi: number; // menit terlambat yang masih wajar
  maksLembur: number; // jam lembur maksimal per hari kerja
  targetHarian: number; // menit per hari kerja
  ramadan?: Ramadan[];
};
// jam kerja khusus, hanya berlaku pada tanggal di rentangnya
export type Ramadan = { dari: string; sampai: string; masuk: number; pulang: number; pulangJumat: number; targetHarian: number };
export const aturanPada = (A: Aturan, d: string): Aturan => ({ ...A, ...A.ramadan?.find((r) => d >= r.dari && d <= r.sampai) });
export const ATURAN_AWAL: Aturan = { masuk: 450, pulang: 960, pulangJumat: 990, toleransi: 60, maksLembur: 4, targetHarian: 450 };

const pad = (n: number) => String(n).padStart(2, '0');
export const t2m = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const m2t = (m: number) => pad(Math.floor(m / 60)) + ':' + pad(m % 60);
export const m2d = (m: number) => pad(Math.floor(m / 60)) + '.' + pad(m % 60);
export const fmt = (m: number) => Math.floor(m / 60) + ' j ' + (m % 60) + ' m';
export const jam = (m: number) => (m / 60).toLocaleString('id-ID', { maximumFractionDigits: 1 });
export const jam1 = (m: number) => (m / 60).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const pd = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const iso = (d: Date) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export const addD = (s: string, n: number) => { const d = pd(s); d.setDate(d.getDate() + n); return iso(d); };
export const monday = (s: string) => addD(s, -((pd(s).getDay() + 6) % 7));
export const hariIni = () => iso(new Date());
export const kerja = (s: string) => pd(s).getDay() % 6 !== 0;
export const addM = (ym: string, n: number) => iso(new Date(+ym.slice(0, 4), +ym.slice(5) - 1 + n, 1)).slice(0, 7);
export const hariBulan = (ym: string) =>
  Array.from({ length: new Date(+ym.slice(0, 4), +ym.slice(5), 0).getDate() }, (_, i) => ym + '-' + pad(i + 1));
export function hariAntara(a: string, b: string) {
  const l: string[] = [];
  for (let d = a; d <= b && l.length < 800; d = addD(d, 1)) l.push(d);
  return l;
}

export const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const BULANL = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
export const HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
export const HARIL = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const dlabel = (s: string) => { const d = pd(s); return HARIL[d.getDay()] + ', ' + d.getDate() + ' ' + BULAN[d.getMonth()]; };
export const tglPanjang = (s: string) => { const d = pd(s); return HARIL[d.getDay()] + ', ' + d.getDate() + ' ' + BULANL[d.getMonth()] + ' ' + d.getFullYear(); };
export const tglPendek = (s: string) => { const d = pd(s); return d.getDate() + ' ' + BULAN[d.getMonth()]; };
export const mlabel = (ym: string) => BULANL[+ym.slice(5) - 1] + ' ' + ym.slice(0, 4);

/* Aturan lembur hari kerja: telat masuk diganti di jam pulang, lembur baru dihitung sesudahnya.
   Akhir pekan semua jam lembur. Potongan sesudah tengah malam (lanjut) dihitung dari 00.00. */
export function lemburCalc(d: string, s: number, pres: number | null | undefined, lanjut: boolean, umum: Aturan) {
  const A = aturanPada(umum, d);
  if (!kerja(d) || (lanjut && s === 0)) return { start: s, late: 0, end: s };
  if (pres == null) return null;
  const late = Math.max(0, pres - A.masuk);
  const end = (pd(d).getDay() === 5 ? A.pulangJumat : A.pulang) + late;
  return { start: Math.max(s, end), late, end };
}

export type Blok = { id: string; s: number; e: number; lanjut?: boolean };
/* Lembur dijumlah per hari, lalu dibulatkan ke bawah ke jam penuh. Hari kerja paling banyak maksLembur jam.
   part[id] = bagian tiap blok yang jatuh di jam lembur. */
export function lemburHari(d: string, blok: Blok[], pres: number | null | undefined, A: Aturan) {
  const out = { min: 0, jam: 0, over: false, part: {} as Record<string, { start: number; end: number; jam: number }> };
  const max = kerja(d) ? A.maksLembur * 60 : Infinity;
  [...blok].sort((a, b) => a.s - b.s).forEach((x) => {
    const c = lemburCalc(d, x.s, pres, !!x.lanjut, A);
    if (!c) return;
    const a = out.min, want = a + Math.max(0, x.e - c.start), b = Math.min(max, want);
    if (want > max) out.over = true;
    out.min = b;
    out.part[x.id] = { start: c.start, end: c.start + b - a, jam: Math.floor(b / 60) - Math.floor(a / 60) };
  });
  out.jam = Math.floor(out.min / 60);
  return out;
}

/* Ringkasan satu orang satu hari: total menit, menit lembur terhitung (jam penuh), keterangan libur/cuti. */
export type BlokKg = Blok & { tanggal: string; lembur: boolean };
export type Harian = { t: string; total: number; lembur: number; off?: string };
export function harian(t: string, blok: BlokKg[], pres: number | null | undefined, A: Aturan, off?: string): Harian {
  const hari = blok.filter((x) => x.tanggal === t);
  const total = hari.reduce((a, x) => a + x.e - x.s, 0);
  const lembur = lemburHari(t, hari.filter((x) => x.lembur), pres, A).jam * 60;
  return { t, total, lembur, off };
}

/* Target rentang: hari Senin sampai Jumat dikurangi libur/cuti, dikali target harian. */
export const targetRentang = (hari: string[], off: Record<string, unknown>, A: Aturan) =>
  hari.reduce((a, t) => a + (kerja(t) && !off[t] ? aturanPada(A, t).targetHarian : 0), 0);

/* Lembur banyak: kira-kira 10 jam per 21 hari kerja, paling sedikit 5 jam. Belum dikonfirmasi. */
export const batasLemburBanyak = (hari: string[]) => Math.max(5, Math.round((hari.filter(kerja).length / 21) * 10)) * 60;

export type StatusRekap = 'banyak' | 'kurang' | 'karena' | 'ok';
export function statusRekap(total: number, lembur: number, target: number, banyak: number): StatusRekap {
  const biasa = total - lembur;
  return biasa >= target ? 'ok' : total >= target ? 'karena' : lembur >= banyak ? 'banyak' : 'kurang';
}
