// Bentuk laporan tim, dipakai penulis dan penerimanya.
import { PencilLine, RotateCcw, Send, CheckCheck, Undo2 } from 'lucide-react';
import type { St } from '@/lib/data';
import { BULAN, m2d } from '@/lib/hitung';

export type Hasil = { t: string; judul: string; href: string };
// baris tim (laporan Kabag) memakai nama tim, ditambah jumlah orang dan yang masuk target
export type Baris = { nama: string; jam: number; lem: number; cuti: number; target: number; hasil: Hasil[]; kendala: string; orang?: number; capai?: number };
export type Aksi = 'draf' | 'kirim' | 'tarik' | 'kembali' | 'terima';
export type Jejak = { aksi: Aksi; oleh: string; waktu: string; catatan?: string };
export type Lap = { id: string; status: St; baris: Baris[]; umum: string; balasan: string; riwayat: Jejak[] };
export const ST: Record<St, string> = { draf: 'Draf', diajukan: 'Terkirim', disetujui: 'Diterima', revisi: 'Dikembalikan' };
export const JEJAK: Record<Aksi, [string, typeof Send]> = { draf: ['Draf disimpan', PencilLine], kirim: ['Dikirim', Send], tarik: ['Ditarik kembali', Undo2], kembali: ['Dikembalikan', RotateCcw], terima: ['Diterima', CheckCheck] };
export const kapan = (t: string) => {
  const d = new Date(t.replace(' ', 'T'));
  return isNaN(+d) ? '' : `${d.getDate()} ${BULAN[d.getMonth()]}, ${m2d(d.getHours() * 60 + d.getMinutes())}`;
};
export const keLap = (x: Record<string, unknown>, pengirim = '', penerima = ''): Lap => {
  const r = x as unknown as Lap & { updated?: string; created?: string };
  return {
    id: r.id, status: r.status, baris: r.baris || [], umum: r.umum || '', balasan: r.balasan || '',
    // laporan lama belum punya riwayat: cukup tampilkan keadaan terakhirnya
    riwayat: r.riwayat?.length ? r.riwayat : [{ aksi: ({ draf: 'draf', diajukan: 'kirim', disetujui: 'terima', revisi: 'kembali' } as const)[r.status], oleh: r.status === 'draf' || r.status === 'diajukan' ? pengirim : penerima, waktu: r.updated || r.created || '' }],
  };
};
