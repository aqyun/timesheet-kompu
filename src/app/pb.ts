// Koneksi PocketBase dan data kantor yang dipakai semua layar.
import PocketBase, { type RecordModel } from 'pocketbase';
import { createContext, useContext } from 'react';
import { ATURAN_AWAL, t2m, type Aturan } from './hitung.ts';

// Di development, Vite meneruskan /api ke PocketBase; di server kantor PocketBase menyajikan app ini sendiri.
export const pb = new PocketBase(location.origin);
pb.autoCancellation(false);
export const DEMO = import.meta.env.MODE === 'demo';

export type Peran = 'pegawai' | 'ketua' | 'kasubbag' | 'kabag' | 'pimpinan';
export type User = RecordModel & {
  nip: string; name: string; jabatan: string; peran: Peran; atasan: string; tim: string;
  admin_tu: boolean; aktif: boolean; wajib_ganti: boolean;
};
export type Tim = RecordModel & { nama: string; bagian: 'PPP' | 'PDHM' | 'TU'; ketua: string; plh: string };
export type Libur = RecordModel & { pegawai: string; tanggal: string; jenis: string; ket: string };
export type KerjaJarak = RecordModel & { pegawai: string; tanggal: string; jenis: 'WFH' | 'WFA'; ket: string };
export type St = 'draf' | 'diajukan' | 'disetujui' | 'revisi';
export type Kat = 'utama' | 'tambahan' | 'manajerial';
export type Kg = {
  id: string; pegawai: string; tanggal: string; s: number; e: number; kategori: Kat; judul: string; uraian: string;
  lembur: boolean; lanjut: boolean; url: string; bukti: string[]; foto_lembur: string[]; kendala: string;
  status: St; catatan: string; oleh: string; rec: RecordModel;
};

export const ST: Record<St, string> = { draf: 'Draf', diajukan: 'Diajukan', disetujui: 'Disetujui', revisi: 'Revisi' };
export const CAT: Record<Kat, string> = { utama: 'Utama', tambahan: 'Tambahan', manajerial: 'Manajerial' };
export const BAGIAN: Record<Tim['bagian'], string> = { PPP: 'Bagian PPP', PDHM: 'Bagian PDHM', TU: 'Tata Usaha' };

export const keKg = (r: RecordModel): Kg => ({
  id: r.id, pegawai: r.pegawai, tanggal: r.tanggal, s: t2m(r.mulai), e: t2m(r.selesai), kategori: (r.kategori || 'utama') as Kat,
  judul: r.judul, uraian: r.uraian || '', lembur: !!r.lembur, lanjut: !!r.lanjut, url: r.url || '', bukti: r.bukti || [],
  foto_lembur: r.foto_lembur || [], kendala: r.kendala || '', status: r.status, catatan: r.catatan || '', oleh: r.oleh || '', rec: r
});
export const fileUrl = (k: Kg, f: string, thumb?: string) => pb.files.getURL(k.rec, f, thumb ? { thumb } : {});
export const pesan = (e: unknown) => {
  const r = e as { status?: number; response?: { message?: string } };
  if (r?.status === 0) return 'Server tidak terjangkau. Coba lagi sebentar.';
  if (r?.status === 403 || r?.status === 404) return 'Kamu tidak punya akses untuk ini, atau datanya sudah berubah.';
  return r?.response?.message || 'Gagal menyimpan. Coba lagi.';
};
// filter PocketBase untuk daftar id (pegawai = "a" || pegawai = "b")
export const salahSatu = (kolom: string, ids: string[]) =>
  ids.length ? '(' + ids.map((id, i) => pb.filter(`${kolom} = {:p${i}}`, { ['p' + i]: id })).join(' || ') + ')' : 'id = ""';

export function bacaAturan(rows: RecordModel[]): Aturan {
  const a = { ...ATURAN_AWAL }, v = (k: string) => rows.find((r) => r.kunci === k)?.nilai;
  if (v('jam_masuk')) a.masuk = t2m(v('jam_masuk'));
  if (v('pulang')) a.pulang = t2m(v('pulang'));
  if (v('pulang_jumat')) a.pulangJumat = t2m(v('pulang_jumat'));
  if (v('toleransi_menit') != null) a.toleransi = +v('toleransi_menit');
  if (v('maks_lembur_hari_kerja') != null) a.maksLembur = +v('maks_lembur_hari_kerja');
  if (v('target_harian_jam') != null) a.targetHarian = Math.round(+v('target_harian_jam') * 60);
  return a;
}

export type Kantor = {
  me: User; users: User[]; tim: Tim[]; aturan: Aturan; aturanRows: RecordModel[]; liburKantor: Libur[]; kerjaJarak: KerjaJarak[];
  byId: Map<string, User>; timById: Map<string, Tim>; muat: () => Promise<void>;
};
export async function muatKantor(meId: string) {
  const [users, tim, aturanRows, liburKantor, kerjaJarak] = await Promise.all([
    pb.collection('users').getFullList<User>({ sort: 'name' }),
    pb.collection('tim').getFullList<Tim>({ sort: 'nama' }),
    pb.collection('aturan').getFullList(),
    pb.collection('libur').getFullList<Libur>({ filter: 'pegawai = ""', sort: 'tanggal' }),
    pb.collection('kerja_jarak').getFullList<KerjaJarak>({ sort: '-tanggal' }).catch(() => [] as KerjaJarak[]) // kosong bila migrasi belum terpasang
  ]);
  const byId = new Map(users.map((u) => [u.id, u])), timById = new Map(tim.map((t) => [t.id, t]));
  // token yang sudah tidak berlaku dibalas daftar kosong oleh PocketBase, bukan galat
  if (!byId.has(meId)) throw { status: 401, response: { message: 'Sesi berakhir. Silakan masuk lagi.' } };
  return { me: byId.get(meId)!, users, tim, aturan: bacaAturan(aturanRows), aturanRows, liburKantor, kerjaJarak, byId, timById };
}
export const KantorCtx = createContext<Kantor>(null!);
export const useKantor = () => useContext(KantorCtx);

/* Sama dengan aturan akses di server: atasan langsung, atasan dari atasan, dan Plh tim. */
export function lingkup(k: Kantor, uid = k.me.id) {
  const ok = (u: User) => u.id !== uid && (u.atasan === uid || k.byId.get(u.atasan)?.atasan === uid || k.timById.get(u.tim)?.plh === uid);
  const semua = k.users.filter(ok);
  return { semua, langsung: semua.filter((u) => u.atasan === uid) };
}
export const bawahan = (k: Kantor, uid = k.me.id) => k.users.filter((u) => u.aktif && u.atasan === uid);
export const namaTim = (k: Kantor, u?: User) => (u && k.timById.get(u.tim)?.nama) || '';
export const timDipimpin = (k: Kantor, uid = k.me.id) => k.tim.find((t) => t.ketua === uid);

/* libur kantor ditambah libur/cuti pribadi: { tanggal: "Cuti: keterangan" } */
export function petaLibur(kantor: Libur[], pribadi: Libur[]) {
  const o: Record<string, string> = {};
  for (const l of [...kantor, ...pribadi]) o[l.tanggal] = l.jenis + (l.ket ? ': ' + l.ket : '');
  return o;
}
