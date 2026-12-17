// Perubahan data pegawai saat ketua tim diganti. Dipisah dari halaman Admin supaya bisa diuji tanpa PocketBase.
import type { Tim, User } from './pb.ts';

type Ubah = { id: string; data: Partial<Pick<User, 'atasan' | 'peran'>> };

export function gantiKetua(t: Tim, users: User[], semuaTim: Tim[], baru: string): Ubah[] {
  const lama = users.find((u) => u.id === t.ketua), o = users.find((u) => u.id === baru);
  if (!o || o.id === t.ketua) return [];
  // anggota yang melapor ke ketua lama (atau belum punya atasan) pindah ke ketua baru
  const out: Ubah[] = users.filter((u) => u.tim === t.id && u.id !== o.id && u.id !== t.ketua && (!u.atasan || u.atasan === t.ketua))
    .map((u) => ({ id: u.id, data: { atasan: o.id } }));
  // ketua baru yang naik dari anggota melapor ke atasan ketua lama (biasanya Kabag), bukan lagi ke ketua lama
  const naik: Ubah['data'] = {};
  if (lama?.atasan && lama.atasan !== o.id && o.atasan !== lama.atasan && (o.peran === 'pegawai' || !o.atasan || o.atasan === lama.id)) naik.atasan = lama.atasan;
  if (o.peran === 'pegawai') naik.peran = 'ketua';
  if (naik.atasan || naik.peran) out.push({ id: o.id, data: naik });
  // ketua lama yang tetap di tim ini jadi anggota biasa di bawah ketua baru
  if (lama && lama.tim === t.id) {
    const masihKetua = semuaTim.some((x) => x.id !== t.id && x.ketua === lama.id);
    out.push({ id: lama.id, data: { atasan: o.id, ...(lama.peran === 'ketua' && !masihKetua ? { peran: 'pegawai' as const } : {}) } });
  }
  return out;
}
