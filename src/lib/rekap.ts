// Angka rekap per orang untuk Rekap Tim dan Laporan. Sama dengan aplikasi lama (src/app/rekap.ts).
import { keKg, petaLibur, salahSatu, type Kantor, type Kg, type Libur, type User } from './data';
import { hariAntara, harian, kerja, t2m, targetRentang } from './hitung';
import { pb } from './pb';

export type Hari = { t: string; b: number; l: number; off?: string }; // menit biasa dan menit lembur terhitung
export type Orang = { u: User; hari: Hari[]; b: number; l: number; tot: number; target: number; nOff: number; kg: Kg[]; kendala: string };

export const bawahan = (k: Kantor) => k.users.filter((u) => u.aktif && u.atasan === k.me.id);

/* Kegiatan selain draf (draf tidak terlihat atasan), presensi, serta libur/cuti pada rentang a..b. */
export async function muatRekap(k: Kantor, orang: User[], a: string, b: string): Promise<Orang[]> {
  if (!orang.length) return [];
  const siapa = salahSatu('pegawai', orang.map((u) => u.id)), rentang = pb.filter('tanggal >= {:a} && tanggal <= {:b}', { a, b });
  const [kg, ps, lb] = await Promise.all([
    pb.collection('kegiatan').getFullList({ filter: `${siapa} && ${rentang} && status != "draf"`, sort: 'tanggal,mulai', requestKey: null }),
    pb.collection('presensi').getFullList({ filter: `${siapa} && ${rentang}`, requestKey: null }),
    pb.collection('libur').getFullList<Libur>({ filter: `${siapa} && ${rentang}`, requestKey: null }),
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
