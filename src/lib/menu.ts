import { BarChart3, CalendarDays, CalendarOff, Clock, History, Laptop, Network, CheckCheck, FileText, House, ListChecks, NotebookPen, Briefcase, Users, UsersRound, type LucideIcon } from 'lucide-react';
import type { Peran, User } from './pb';

export type Menu = { id: string; label: string; ikon: LucideIcon };
// grup berlabel tampil sebagai menu induk yang bisa dibuka
export type Grup = { label?: string; ikon?: LucideIcon; menu: Menu[] };

const UTAMA: Menu[] = [
  { id: 'beranda', label: 'Beranda', ikon: House },
  { id: 'kalender', label: 'Kalender', ikon: CalendarDays },
  { id: 'log', label: 'Log & Output', ikon: ListChecks },
  { id: 'laporan-saya', label: 'Laporan Saya', ikon: NotebookPen },
];

const PIMPINAN: Menu[] = [
  { id: 'persetujuan', label: 'Persetujuan', ikon: CheckCheck },
  { id: 'rekap', label: 'Rekap Tim', ikon: BarChart3 },
  { id: 'laporan', label: 'Laporan', ikon: FileText },
];

// sama dengan bagian-bagian halaman Kelola pegawai di aplikasi lama
const TATA_USAHA: Menu[] = [
  { id: 'kelola-pegawai', label: 'Pegawai', ikon: Users },
  { id: 'kelola-tim', label: 'Tim', ikon: Network },
  { id: 'libur-kantor', label: 'Libur Kantor', ikon: CalendarOff },
  { id: 'wfh-wfa', label: 'WFH / WFA', ikon: Laptop },
  { id: 'aturan-jam', label: 'Aturan Jam', ikon: Clock },
  { id: 'catatan-perubahan', label: 'Catatan Perubahan', ikon: History },
];

const NAMA_GRUP: Record<Peran, string | null> = {
  pegawai: null,
  ketua: 'Tim Saya',
  kasubbag: 'Subbagian',
  kabag: 'Bagian',
  pimpinan: 'Biro',
};

// Admin TU bukan peran: grupnya ditambahkan ke menu peran apa pun
export function menuUntuk(user: User, plh = false): Grup[] {
  const grup: Grup[] = [{ menu: UTAMA }];
  const nama = NAMA_GRUP[user.peran];
  // Kepala Biro melihat ringkasan semua tim, bukan rekap tim
  const menu = user.peran === 'pimpinan' ? PIMPINAN.map((m) => (m.id === 'rekap' ? { ...m, label: 'Ringkasan Biro' } : m)) : PIMPINAN;
  if (nama) grup.push({ label: nama, ikon: UsersRound, menu });
  // staf yang dipilih sebagai pengganti (Plh) hanya mendapat Persetujuan
  if (!nama && plh) grup.push({ label: 'Plh Ketua Tim', ikon: UsersRound, menu: [PIMPINAN[0]] });
  if (user.admin_tu) grup.push({ label: 'Tata Usaha', ikon: Briefcase, menu: TATA_USAHA });
  return grup;
}
