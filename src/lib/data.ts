// Data kegiatan dan data kantor. Bentuk dan aturannya mengikuti aplikasi lama (src/app/pb.ts).
import type { RecordModel } from 'pocketbase';
import { createContext, useContext, useEffect, useState } from 'react';
import { ATURAN_AWAL, t2m, type Aturan } from './hitung';
import { pb, type User as Akun } from './pb';

export type User = Akun & { jabatan: string; atasan: string; tim: string; aktif: boolean };
// atasan Kepala Biro tidak punya akun di aplikasi; ganti di sini kalau pejabatnya berganti
export const ATASAN_BIRO = import.meta.env.VITE_DUMMY ? 'Atasan Contoh (Sekretaris Jenderal)' : import.meta.env.VITE_ATASAN_BIRO || 'Sekretaris Jenderal';
export type Bagian = 'PPP' | 'PDHM' | 'TU';
// urutan bawaan bagian di seluruh aplikasi
export const URUT_BAGIAN: Bagian[] = ['PPP', 'PDHM', 'TU'];
export type Tim = RecordModel & { nama: string; bagian: Bagian; ketua: string; plh: string };
export type Libur = RecordModel & { pegawai: string; tanggal: string; jenis: string; ket: string };
export type St = 'draf' | 'diajukan' | 'disetujui' | 'revisi';
export type Kat = 'utama' | 'tambahan' | 'manajerial';
export type Kg = {
  id: string; pegawai: string; tanggal: string; s: number; e: number; kategori: Kat; judul: string; uraian: string;
  lembur: boolean; lanjut: boolean; url: string; bukti: string[]; foto_lembur: string[]; kendala: string;
  status: St; catatan: string; oleh: string; rec: RecordModel;
};

export const ST: Record<St, string> = { draf: 'Draf', diajukan: 'Diajukan', disetujui: 'Disetujui', revisi: 'Revisi' };
export const CAT: Record<Kat, string> = { utama: 'Utama', tambahan: 'Tambahan', manajerial: 'Manajerial' };

export const keKg = (r: RecordModel): Kg => ({
  id: r.id, pegawai: r.pegawai, tanggal: r.tanggal, s: t2m(r.mulai), e: t2m(r.selesai), kategori: (r.kategori || 'utama') as Kat,
  judul: r.judul, uraian: r.uraian || '', lembur: !!r.lembur, lanjut: !!r.lanjut, url: r.url || '', bukti: r.bukti || [],
  foto_lembur: r.foto_lembur || [], kendala: r.kendala || '', status: r.status, catatan: r.catatan || '', oleh: r.oleh || '', rec: r,
});
export const fileUrl = (k: Kg, f: string, thumb?: string) => pb.files.getURL(k.rec, f, thumb ? { thumb } : {});
// token file hanya berlaku sebentar, jadi alamat yang disimpan atau sudah tampil ditempeli token saat dipakai
let tokenFile = '';
export const segarkanToken = () => pb.files.getToken({ requestKey: null }).then((t) => { tokenFile = t; }).catch(() => {});
export const bertoken = (alamat: string) => {
  const u = new URL(alamat);
  u.searchParams.set('token', tokenFile);
  return u.toString();
};
export const adalahFile = (alamat: string) => alamat.includes('/api/files/');

export function pesan(e: unknown) {
  const r = e as { status?: number; response?: { message?: string } };
  if (r?.status === 0) return 'Server tidak terjangkau. Coba lagi sebentar.';
  if (r?.status === 403 || r?.status === 404) return 'Data ini belum disiapkan di server, atau kamu tidak punya akses.';
  return r?.response?.message || 'Gagal menyimpan. Coba lagi.';
}

export function petaLibur(kantor: Libur[], pribadi: Libur[]) {
  const o: Record<string, string> = {};
  for (const l of [...kantor, ...pribadi]) o[l.tanggal] = l.jenis + (l.ket ? ': ' + l.ket : '');
  return o;
}

function bacaAturan(rows: RecordModel[]): Aturan {
  const a = { ...ATURAN_AWAL }, v = (k: string) => rows.find((r) => r.kunci === k)?.nilai;
  if (v('jam_masuk')) a.masuk = t2m(v('jam_masuk'));
  if (v('pulang')) a.pulang = t2m(v('pulang'));
  if (v('pulang_jumat')) a.pulangJumat = t2m(v('pulang_jumat'));
  if (v('toleransi_menit') != null) a.toleransi = +v('toleransi_menit');
  if (v('maks_lembur_hari_kerja') != null) a.maksLembur = +v('maks_lembur_hari_kerja');
  if (v('target_harian_jam') != null) a.targetHarian = Math.round(+v('target_harian_jam') * 60);
  // disimpan sebagai teks jam supaya sama bentuknya dengan aturan lain
  a.ramadan = ((v('ramadan') as RamadanSimpan[] | undefined) || []).map((r) => ({ dari: r.dari, sampai: r.sampai, masuk: t2m(r.masuk), pulang: t2m(r.pulang), pulangJumat: t2m(r.pulang_jumat), targetHarian: Math.round(+r.target_jam * 60) }));
  return a;
}
export type RamadanSimpan = { dari: string; sampai: string; masuk: string; pulang: string; pulang_jumat: string; target_jam: number };

export type Kantor = { me: User; users: User[]; byId: Map<string, User>; tim: Tim[]; aturan: Aturan; liburKantor: Libur[] };
export const KantorCtx = createContext<Kantor>(null!);
export const useKantor = () => useContext(KantorCtx);

export function useMuatKantor(me: Akun) {
  const [k, setK] = useState<Kantor | null>(null);
  const [galat, setGalat] = useState('');
  const [ulang, setUlang] = useState(0);
  useEffect(() => {
    setGalat('');
    Promise.all([
      pb.collection('users').getFullList<User>({ sort: 'name', requestKey: null }),
      pb.collection('tim').getFullList<Tim>({ sort: 'nama', requestKey: null }),
      pb.collection('aturan').getFullList({ requestKey: null }),
      pb.collection('libur').getFullList<Libur>({ filter: 'pegawai = ""', sort: 'tanggal', requestKey: null }),
      segarkanToken(),
    ])
      .then(([users, tim, aturan, liburKantor]) =>
        setK({ me: users.find((u) => u.id === me.id) ?? (me as User), users, byId: new Map(users.map((u) => [u.id, u])), tim: tim.sort((a, b) => URUT_BAGIAN.indexOf(a.bagian) - URUT_BAGIAN.indexOf(b.bagian)), aturan: bacaAturan(aturan), liburKantor }),
      )
      .catch((e) => setGalat(pesan(e)));
  }, [me.id, ulang]);
  return { kantor: k, galat, muatUlang: () => setUlang((n) => n + 1) };
}

/* Orang di bawah saya: atasan langsung, atasan dari atasan, dan Plh tim. */
export const lingkup = (k: Kantor) =>
  k.users.filter((u) => u.id !== k.me.id && (u.atasan === k.me.id || k.byId.get(u.atasan)?.atasan === k.me.id || k.tim.find((t) => t.id === u.tim)?.plh === k.me.id));
export const namaTim = (k: Kantor, u?: User) => (u && k.tim.find((t) => t.id === u.tim)?.nama) || '';
export const salahSatu = (kolom: string, ids: string[]) =>
  ids.length ? '(' + ids.map((id, i) => pb.filter(`${kolom} = {:p${i}}`, { ['p' + i]: id })).join(' || ') + ')' : 'id = ""';

/* Semua kegiatan, presensi, dan libur milik sendiri. */
/* Data terakhir tiap halaman, supaya halaman yang pernah dibuka langsung terisi (lalu diperbarui diam-diam),
   tidak berkedip "Memuat…" lagi. Dikosongkan saat keluar atau ganti akun. */
export const ingatan = new Map<string, any>();
pb.authStore.onChange(() => { if (!pb.authStore.isValid) ingatan.clear(); });

export function useSaya() {
  const { me } = useKantor();
  const kunci = 'saya ' + me.id, lama = ingatan.get(kunci);
  const [ev, setEv] = useState<Kg[]>(lama?.ev ?? []);
  const [pres, setPres] = useState<Record<string, { id: string; masuk: number | null }>>(lama?.pres ?? {});
  const [libur, setLibur] = useState<Libur[]>(lama?.libur ?? []);
  const [siap, setSiap] = useState(!!lama);
  const [galat, setGalat] = useState('');
  const muat = async () => {
    try {
      const filter = pb.filter('pegawai = {:me}', { me: me.id });
      // ponytail: semua kegiatan sendiri dimuat sekaligus; batasi per tahun kalau sudah ribuan
      const [kg, ps, lb] = await Promise.all([
        pb.collection('kegiatan').getFullList({ filter, sort: 'tanggal,mulai', requestKey: null }),
        pb.collection('presensi').getFullList({ filter, requestKey: null }),
        pb.collection('libur').getFullList<Libur>({ filter, requestKey: null }),
      ]);
      const baru = { ev: kg.map(keKg), pres: Object.fromEntries(ps.map((p) => [p.tanggal, { id: p.id, masuk: p.masuk ? t2m(p.masuk) : null }])), libur: lb };
      ingatan.set(kunci, baru);
      setEv(baru.ev);
      setPres(baru.pres);
      setLibur(baru.libur);
      setGalat('');
      setSiap(true);
    } catch (e) {
      setGalat(pesan(e));
    }
  };
  useEffect(() => {
    muat();
  }, [me.id]);
  return { ev, setEv, pres, libur, siap, galat, muat };
}
