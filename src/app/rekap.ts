// Angka rekap per orang untuk Rekap tim, Ringkasan biro, dan Laporan.
import { hariAntara, harian, kerja, t2m, targetRentang } from './hitung.ts';
import { keKg, pb, petaLibur, salahSatu, type Kantor, type Kg, type Libur, type User } from './pb.ts';

export type Hari = { t: string; b: number; l: number; off?: string }; // menit biasa dan menit lembur terhitung
export type Orang = { u: User; hari: Hari[]; b: number; l: number; tot: number; target: number; nOff: number; kg: Kg[]; kendala: string };

/* Kegiatan selain draf (draf memang tidak terlihat oleh atasan), presensi, serta libur/cuti pada rentang a..b. */
export async function muatRekap(k: Kantor, orang: User[], a: string, b: string, seluruhBiro = false): Promise<Orang[]> {
  if (!orang.length) return [];
  // seluruh biro: tanpa daftar id supaya filter tidak terlalu panjang
  const siapa = seluruhBiro ? 'pegawai != ""' : salahSatu('pegawai', orang.map((u) => u.id)), rentang = pb.filter('tanggal >= {:a} && tanggal <= {:b}', { a, b });
  const [kg, ps, lb] = await Promise.all([
    pb.collection('kegiatan').getFullList({ filter: `${siapa} && ${rentang} && status != "draf"`, sort: 'tanggal,mulai' }),
    pb.collection('presensi').getFullList({ filter: `${siapa} && ${rentang}` }),
    pb.collection('libur').getFullList<Libur>({ filter: `${siapa} && ${rentang}` })
  ]);
  const semua = kg.map(keKg), hari = hariAntara(a, b);
  return orang.map((u) => {
    const milik = semua.filter((x) => x.pegawai === u.id);
    const off = petaLibur(k.liburKantor, lb.filter((l) => l.pegawai === u.id));
    const pres = (t: string) => { const p = ps.find((x) => x.pegawai === u.id && x.tanggal === t); return p?.masuk ? t2m(p.masuk) : null; };
    const h = hari.map((t) => { const x = harian(t, milik, pres(t), k.aturan, off[t]); return { t, b: x.total - x.lembur, l: x.lembur, off: x.off }; });
    const b0 = h.reduce((s, x) => s + x.b, 0), l0 = h.reduce((s, x) => s + x.l, 0);
    const kendala = [...new Set(milik.filter((x) => x.kendala).map((x) => x.kendala))].join(' ');
    return { u, hari: h, b: b0, l: l0, tot: b0 + l0, target: targetRentang(hari, off, k.aturan), nOff: hari.filter((t) => kerja(t) && off[t]).length, kg: milik, kendala };
  });
}
