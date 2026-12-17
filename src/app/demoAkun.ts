// Akun database demo (pb/pb_demo). Semua nama dan NIP karangan, bukan milik siapa pun.
// Dipakai scripts/seed-demo.ts dan tombol "masuk sebagai" yang hanya muncul di mode demo.
export const DEMO_SANDI = 'demo-logkerja';
export const DEMO_AKUN: { nama: string; label: string; nip: string }[] = [
  { nama: 'Pegawai Contoh', label: 'pegawai', nip: '000000000000000011' },
  { nama: 'Ketua Tim Contoh', label: 'ketua tim', nip: '000000000000000005' },
  { nama: 'Kasubbag TU Contoh', label: 'kasubbag', nip: '000000000000000004' },
  { nama: 'Kabag PPP Contoh', label: 'kabag', nip: '000000000000000002' },
  { nama: 'Kepala Biro Contoh', label: 'pimpinan', nip: '000000000000000001' },
  { nama: 'Admin TU Contoh', label: 'admin TU', nip: '000000000000000012' }
];
