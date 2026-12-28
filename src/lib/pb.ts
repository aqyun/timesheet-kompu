import PocketBase, { type RecordModel } from 'pocketbase';

export const pb = new PocketBase(import.meta.env.VITE_PB_URL);

export type Peran = 'pegawai' | 'ketua' | 'kasubbag' | 'kabag' | 'pimpinan';
export type User = RecordModel & { nip: string; name: string; peran: Peran; admin_tu: boolean };

export const NAMA_PERAN: Record<Peran, string> = {
  pegawai: 'Pegawai',
  ketua: 'Ketua Tim',
  kasubbag: 'Kepala Subbagian',
  kabag: 'Kepala Bagian',
  pimpinan: 'Kepala Biro',
};

export function pesanGagalMasuk(e: unknown) {
  const status = (e as { status?: number }).status;
  if (status === 400) return 'NIP atau kata sandi salah.';
  if (status === 403) return 'Akun ini tidak aktif. Hubungi Admin Tata Usaha.';
  if (status === 404) return 'Data akun belum disiapkan di server.';
  if (status === 429) return 'Terlalu banyak percobaan. Coba lagi sebentar.';
  if (status === 0) return 'Server tidak terjangkau. Coba lagi sebentar.';
  return 'Gagal masuk. Coba lagi.';
}
