// Buat ulang database demo (pb/pb_demo) berisi organisasi dan kegiatan karangan. Tanpa nama dan NIP asli.
// PocketBase demo (port 8091) harus mati dulu. Jalankan: npm run pb:seed-demo
import { spawn, execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import PocketBase from 'pocketbase';
import { DEMO_AKUN, DEMO_SANDI } from '../src/app/demoAkun.ts';
import { addD, addM, hariAntara, hariIni, kerja, monday, pd } from '../src/app/hitung.ts';

const BIN = join('pb', process.platform === 'win32' ? 'pocketbase.exe' : 'pocketbase');
const DIR = join('pb', 'pb_demo'), URL = 'http://127.0.0.1:8091';
const SU = [process.env.PB_SUPERUSER_EMAIL, process.env.PB_SUPERUSER_PASSWORD];
if (!SU[0] || !SU[1]) throw new Error('PB_SUPERUSER_EMAIL dan PB_SUPERUSER_PASSWORD belum ada di .env');
try { await fetch(URL + '/api/health'); throw new Error('PocketBase demo masih jalan di 8091. Matikan dulu.'); }
catch (e) { if ((e as Error).message.startsWith('PocketBase demo')) throw e; }

rmSync(DIR, { recursive: true, force: true });
execFileSync(BIN, ['migrate', 'up', `--dir=${DIR}`, '--migrationsDir=pb/pb_migrations']);
execFileSync(BIN, ['superuser', 'upsert', SU[0]!, SU[1]!, `--dir=${DIR}`]);
const srv = spawn(BIN, ['serve', '--http=127.0.0.1:8091', `--dir=${DIR}`, '--migrationsDir=pb/pb_migrations'], { stdio: 'ignore' });

// acak tetap: hasil sama setiap dijalankan untuk nama dan tanggal yang sama
const acak = (s: string) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; // aduk supaya nama mirip tidak berpola
  return (h >>> 0) / 4294967296;
};
const LEMBUR: Record<string, number> = { 'Pegawai Contoh': 0.2, 'Rekan A': 0.25, 'Rekan B': 0.35, 'Rekan T': 0.2 }; // peluang lembur per hari kerja
const pilih = <T,>(l: T[], s: string) => l[Math.floor(acak(s) * l.length)];

const TIM: [string, 'PPP' | 'PDHM' | 'TU', string, [string, string][], string[]][] = [
  ['Media Sosial', 'PPP', 'Ketua Tim Contoh', [['Pegawai Contoh', 'Staf media sosial'], ['Rekan A', 'Desainer grafis'], ['Rekan F', 'Admin media sosial'], ['Rekan G', 'Editor video']],
    ['Produksi konten Reels program rumah', 'Desain carousel Instagram', 'Balasan komentar dan unggahan', 'Edit video testimoni penerima rumah subsidi', 'Infografik kuota KPR FLPP']],
  ['Peliputan dan Publikasi', 'PPP', 'Ketua Tim 2', [['Rekan B', 'Videografer'], ['Rekan D', 'Fotografer'], ['Rekan H', 'Reporter']],
    ['Liputan kegiatan pimpinan', 'Penyuntingan video liputan', 'Foto kegiatan peresmian rusun', 'Naskah berita kegiatan']],
  ['PPID', 'PPP', 'Ketua Tim 3', [['Rekan C', 'Penulis naskah'], ['Rekan N', 'Pengelola informasi publik']],
    ['Balasan permohonan informasi publik', 'Pemutakhiran daftar informasi publik', 'Naskah jawaban keberatan informasi']],
  ['Pelayanan Publik', 'PPP', 'Ketua Tim 4', [['Rekan O', 'Petugas layanan'], ['Rekan P', 'Petugas layanan']],
    ['Layanan pengaduan masyarakat', 'Rekap aduan mingguan', 'Tindak lanjut aduan ke unit teknis']],
  ['Hubungan Media', 'PDHM', 'Ketua Tim 5', [['Rekan I', 'Pranata humas'], ['Rekan J', 'Pranata humas']],
    ['Siaran pers program perumahan', 'Koordinasi wawancara media', 'Daftar undangan jurnalis']],
  ['Strategi Komunikasi dan Monitoring', 'PDHM', 'Ketua Tim 6', [['Rekan E', 'Pemantau media'], ['Rekan K', 'Analis media']],
    ['Pemantauan isu media harian', 'Laporan sentimen mingguan', 'Rangkuman isu untuk pimpinan']],
  ['Hubungan Antar Lembaga', 'PDHM', 'Ketua Tim 7', [['Rekan Q', 'Pranata humas'], ['Rekan R', 'Pranata humas']],
    ['Koordinasi kehumasan antar kementerian', 'Surat undangan antar lembaga', 'Notulen rapat koordinasi']],
  ['Dokumentasi dan Jabatan Fungsional', 'PDHM', 'Ketua Tim 8', [['Rekan L', 'Arsiparis'], ['Rekan M', 'Fotografer']],
    ['Arsip foto kegiatan pimpinan', 'Kurasi dokumentasi bulanan', 'Pembinaan jabatan fungsional']],
  ['Subbag Tata Usaha', 'TU', 'Kasubbag TU Contoh', [['Rekan S', 'Pengadministrasi umum'], ['Rekan T', 'Bendahara'], ['Rekan U', 'Pengelola BMN'], ['Admin TU Contoh', 'Staf tata usaha']],
    ['Rekap surat masuk', 'Verifikasi administrasi keuangan', 'Pengelolaan persediaan', 'Pemutakhiran data kepegawaian']]
];
const TAMBAHAN = ['Bantu dokumentasi acara', 'Rekap pemberitaan harian', 'Piket layanan informasi'];
const MANAJERIAL = ['Rapat koordinasi mingguan', 'Rapat evaluasi tim', 'Penyusunan rencana kerja'];

try {
  for (let i = 0; i < 50; i++) { try { await fetch(URL + '/api/health'); break; } catch { await new Promise((r) => setTimeout(r, 200)); } }
  const pb = new PocketBase(URL); pb.autoCancellation(false);
  await pb.collection('_superusers').authWithPassword(SU[0]!, SU[1]!);

  let n = 100;
  const nipDari = (nama: string) => DEMO_AKUN.find((a) => a.nama === nama)?.nip ?? String(++n).padStart(18, '0');
  const id: Record<string, string> = {};
  const orang = async (nama: string, jabatan: string, peran: string, atasan = '', ekstra = {}) => {
    const r = await pb.collection('users').create({ nip: nipDari(nama), name: nama, jabatan, peran, atasan: id[atasan] || '', aktif: true, password: DEMO_SANDI, passwordConfirm: DEMO_SANDI, ...ekstra });
    id[nama] = r.id;
  };
  await orang('Kepala Biro Contoh', 'Kepala Biro Komunikasi Publik', 'pimpinan');
  await orang('Kabag PPP Contoh', 'Kepala Bagian Pelayanan Publik dan Publikasi', 'kabag', 'Kepala Biro Contoh');
  await orang('Kabag PDHM Contoh', 'Kepala Bagian Pengelolaan Dokumentasi dan Hubungan Media', 'kabag', 'Kepala Biro Contoh');
  const anggota: Record<string, { tim: string; tugas: string[]; atasan: string }> = {};
  for (const [nama, bagian, ketua, staf, tugas] of TIM) {
    const kabag = bagian === 'PDHM' ? 'Kabag PDHM Contoh' : 'Kabag PPP Contoh';
    await orang(ketua, ketua.startsWith('Kasubbag') ? 'Kepala Subbagian Tata Usaha' : 'Ketua Tim ' + nama, ketua.startsWith('Kasubbag') ? 'kasubbag' : 'ketua', kabag);
    const t = await pb.collection('tim').create({ nama, bagian, ketua: id[ketua] });
    await pb.collection('users').update(id[ketua], { tim: t.id });
    anggota[ketua] = { tim: nama, tugas: [MANAJERIAL[0], 'Review hasil kerja tim', ...tugas.slice(0, 2)], atasan: kabag };
    for (const [s, jab] of staf) {
      await orang(s, jab, 'pegawai', ketua, { tim: t.id, admin_tu: s === 'Admin TU Contoh' });
      anggota[s] = { tim: nama, tugas, atasan: ketua };
    }
  }
  anggota['Kabag PPP Contoh'] = { tim: '', tugas: ['Koordinasi liputan akhir tahun', 'Rapat pimpinan', 'Review laporan bagian'], atasan: 'Kepala Biro Contoh' };
  anggota['Kepala Biro Contoh'] = { tim: '', tugas: ['Rapat koordinasi pimpinan', 'Arahan strategi komunikasi publik', 'Review capaian biro'], atasan: '' };
  anggota['Kabag PDHM Contoh'] = { tim: '', tugas: ['Rencana hubungan media', 'Rapat pimpinan', 'Review laporan bagian'], atasan: 'Kepala Biro Contoh' };

  // aturan jam dan libur kantor
  for (const [kunci, nilai] of Object.entries({ jam_masuk: '07:30', toleransi_menit: 60, pulang: '16:00', pulang_jumat: '16:30', target_harian_jam: 7.5, maks_lembur_hari_kerja: 4, info_lembur_bulanan: 90 }))
    await pb.collection('aturan').create({ kunci, nilai });
  await pb.collection('libur').create({ tanggal: '2026-12-24', jenis: 'Cuti bersama', ket: 'Natal' });
  await pb.collection('libur').create({ tanggal: '2026-12-25', jenis: 'Libur nasional', ket: 'Hari Raya Natal' });

  // kegiatan sejak awal bulan lalu sampai hari ini
  const hi = hariIni(), senin = monday(hi), awal = addM(hi.slice(0, 7), -1) + '-01';
  const cuti: Record<string, Record<string, string>> = {
    'Rekan G': { [addD(senin, -5)]: 'Cuti' }, 'Rekan H': { [addD(senin, -7)]: 'Sakit' },
    'Rekan J': { [addD(senin, -4)]: 'Cuti', [addD(senin, -3)]: 'Cuti' }, 'Rekan M': { [addD(senin, -20)]: 'Cuti' }
  };
  for (const [nama, c] of Object.entries(cuti)) for (const [tanggal, jenis] of Object.entries(c))
    if (tanggal >= awal) await pb.collection('libur').create({ pegawai: id[nama], tanggal, jenis, ket: jenis === 'Sakit' ? 'Izin sakit' : 'Urusan keluarga' });

  const antre: Record<string, unknown>[] = [], presensi: Record<string, unknown>[] = [];
  const kosongPegawaiContoh = addD(senin, -6); // Selasa pekan lalu sengaja kosong
  // semua akun demo (termasuk atasan dan pimpinan) punya satu hari kosong dan draf hari ini, supaya "Perlu ditindaklanjuti" terlihat di tiap peran
  const AKUN_DEMO = ['Pegawai Contoh', 'Ketua Tim Contoh', 'Kasubbag TU Contoh', 'Kabag PPP Contoh', 'Kepala Biro Contoh', 'Admin TU Contoh'];
  for (const [nama, a] of Object.entries(anggota)) {
    for (const t of hariAntara(awal, hi)) {
      if (cuti[nama]?.[t] || (AKUN_DEMO.includes(nama) && t === (nama === 'Pegawai Contoh' ? kosongPegawaiContoh : addD(senin, -5)))) continue;
      const r = acak(nama + t), pimpinan = nama.startsWith('Kabag') || nama.startsWith('Kepala Biro');
      const blok: [string, string, string, string, boolean][] = []; // mulai, selesai, kategori, judul, lembur
      // jam resmi 07.30 sampai 16.00 (Jumat 16.30), istirahat 12.00 sampai 13.00; sebagian orang sering mulai 08.00
      const rajin = acak(nama + 'rajin'), jum = pd(t).getDay() === 5;
      if (kerja(t)) {
        blok.push([acak(nama + t + 'm') < 0.55 + 0.45 * rajin ? '07:30' : '08:00', '12:00', pimpinan ? 'manajerial' : 'utama', pilih(a.tugas, nama + t + 'a'), false]);
        if (t < hi && r > 0.05) {
          const pulang = r < 0.12 ? '15:00' : jum ? '16:30' : '16:00', tugas = r > 0.85 ? pilih(TAMBAHAN, t + nama) : pilih(a.tugas, nama + t + 'b');
          if (pd(t).getDay() === 1 && !pimpinan) blok.push(['13:00', '14:30', 'utama', tugas, false], ['14:30', pulang, 'manajerial', pilih(MANAJERIAL, t), false]);
          else blok.push(['13:00', pulang, pimpinan ? 'manajerial' : r > 0.85 ? 'tambahan' : 'utama', tugas, false]);
          if (!pimpinan && acak(nama + 'l' + t) < (LEMBUR[nama] ?? 0.08)) {
            blok.push([jum ? '17:00' : '16:30', jum ? '19:30' : '19:00', 'utama', 'Lanjut ' + pilih(a.tugas, nama + t + 'c').toLowerCase(), true]);
            presensi.push({ pegawai: id[nama], tanggal: t, masuk: acak(t + nama + 'p') < 0.7 ? '07:30' : '07:50' });
          }
        }
      } else if (t < hi && acak(nama + 'w' + t) < 0.05 && !pimpinan) blok.push(['08:00', '12:00', 'utama', 'Liputan akhir pekan', true]);

      for (const [i, [s, e, kategori, judul, lembur]] of blok.entries()) {
        const lalu = t < senin, revisi = nama === 'Pegawai Contoh' ? t >= addD(senin, -7) && lalu && i === 1 && acak(t + 'r') < 0.5 : !AKUN_DEMO.includes(nama) && lalu && t >= addD(senin, -7) && acak(nama + t + i) < 0.03;
        let status = lalu ? 'disetujui' : t === hi ? (AKUN_DEMO.includes(nama) ? 'draf' : 'diajukan') : 'diajukan';
        if (nama === 'Pegawai Contoh' && t === addD(hi, -1) && i === 1) status = 'draf';
        if (nama.startsWith('Kepala Biro')) status = 'disetujui'; // tanpa atasan yang menyetujui
        else if (revisi || (['Ketua Tim Contoh', 'Kasubbag TU Contoh', 'Kabag PPP Contoh', 'Admin TU Contoh'].includes(nama) && t === addD(senin, -3) && i === 0)) status = 'revisi'; // diminta revisi oleh atasannya
        const output = kategori === 'utama' && acak(nama + t + i + 'o') < 0.45;
        antre.push({
          pegawai: id[nama], tanggal: t, mulai: s, selesai: e, kategori, judul, lembur, status,
          uraian: acak(nama + t + i + 'u') < 0.6 ? 'Untuk kanal resmi Kementerian PKP' : '',
          url: output ? `https://contoh.example/${a.tim.toLowerCase().replace(/\W+/g, '-') || 'pimpinan'}/${t}-${i}` : '',
          kendala: acak(nama + t + i + 'k') < 0.04 ? pilih(['Bahan dari unit teknis terlambat masuk.', 'Narasumber belum bisa dihubungi.', 'Data angka program masih menunggu konfirmasi.'], t + nama) : '',
          catatan: status === 'revisi' ? pilih(['Uraian kurang spesifik. Sebutkan konten apa yang dikerjakan.', 'Mohon lampirkan tautan bukti.'], nama + t) : '',
          oleh: status === 'disetujui' || status === 'revisi' ? id[a.atasan] : ''
        });
      }
    }
  }
  for (let i = 0; i < antre.length; i += 25) await Promise.all(antre.slice(i, i + 25).map((d) => pb.collection('kegiatan').create(d)));
  for (const p of presensi) await pb.collection('presensi').create(p);
  console.log(`demo: ${Object.keys(id).length} orang, ${TIM.length} tim, ${antre.length} kegiatan sejak ${awal}. Sandi semua akun demo ada di src/app/demoAkun.ts`);
} finally {
  srv.kill();
}
