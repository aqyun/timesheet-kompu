# LogKerja PKP (Timesheet Biro Komunikasi Publik)

**Tujuan:** Timesheet internal Biro Komunikasi Publik, Kementerian PKP: mengukur beban kerja dan membuat pegawai saling tahu pekerjaannya, kelak terhubung ke e-office dan SKP.
**Kategori:** kantor (basis kode dari teman: repo `aqyun/timesheet-kompu`)     **Status:** aktif (aplikasi baru React + PocketBase di branch `fitur/pocketbase`, demo jalan di laptop, belum di-commit)
**Terakhir diperbarui:** 2026-12-17

## Letak & cara jalan
- Host & folder: laptop Rifky, `C:\USER DATA\Documents\Timesheet Kantor` (clone dari GitHub, commit `ecfa72d`) [terverifikasi]
- Demo terpisah: container `logkerja-demo` di host `kantor`, port 8091, belum terjangkau dari jaringan (belum ada portproxy Windows) [dari handoff, tidak dicek sesi ini]
- Pasang: `npm install --legacy-peer-deps` (pocketbase SDK 0.29 meminta peer lama)
- Demo (data karangan, aman dipamerkan): `npm run pb:demo` (PocketBase 127.0.0.1:8091, folder `pb/pb_demo`) lalu `npm run dev:demo` (Vite 127.0.0.1:3000, mode demo: tombol masuk cepat per peran dan tautan "lihat sebagai"). Sandi akun demo ada di `src/app/demoAkun.ts`. Server `pocketbase-demo` dan `logkerja-demo` di `.claude/launch.json` [terverifikasi 2026-12-17]
- Isi ulang demo: hentikan `pb:demo` dulu, lalu `npm run pb:seed-demo` (menghapus `pb/pb_demo`, membuat 35 orang dan 9 tim karangan, kegiatan sejak awal bulan lalu), lalu jalankan `pb:demo` lagi [terverifikasi 2026-12-17: 2523 kegiatan]
- Data asli lokal: `npm run pb` (8090) lalu `npm run dev` (Vite 127.0.0.1:3000) atau server `logkerja-asli` (3002). Aplikasi dengan data asli belum dibuka di browser (masuk berarti memakai akun pegawai sungguhan)
- Ke server kantor (rencana): `npm run build` menghasilkan `dist/`, lalu `pocketbase serve --http=<alamat:port> --publicDir=dist`; satu proses menyajikan aplikasi dan API [terverifikasi 2026-12-17 di port sementara 8098 dengan database kosong: halaman, berkas JS, dan `/api/health` membalas 200]
- Port di laptop: 3000 aplikasi (demo), 3001 versi GitHub, 3002 aplikasi (data asli), 8090 PocketBase data asli, 8091 PocketBase demo, 8099 PocketBase sementara saat `npm run pb:test`, 8790 mockup. Semua hanya 127.0.0.1. Tanpa GPU dan tanpa tugas terjadwal
- Penyimpanan lama: in-memory di `server.ts`, data hilang saat restart; tidak dipakai aplikasi baru (masih bisa dijalankan dengan `npm run dev:lama`) [terverifikasi]
- Penyimpanan baru (branch `fitur/pocketbase`, 2026-12-17): PocketBase 0.40.6 di `pb/`, port 8090 hanya 127.0.0.1. Jalankan `npm run pb` (atau server `pocketbase` di `.claude/launch.json`); panel admin `http://127.0.0.1:8090/_/` pakai akun superuser di `.env`. Isi data: `npm run pb:seed`. Tes hak akses: `npm run pb:test` (database sementara, data karangan) [terverifikasi 2026-12-17: 40/40 lulus; seed asli 55 pegawai, 9 tim]. Migrasi kedua (`lanjut`, `foto_lembur`, jenis libur) sudah terpasang di 8090 dan 8091 [terverifikasi 2026-12-17]
- Program `pb/pocketbase.exe` dan database `pb/pb_data/` tidak ikut git (database berisi NIP asli). Di server kantor pakai build Linux dari rilis resmi PocketBase.
- Mockup: server `mockup` di `.claude/launch.json` (`.claude/serve_mockup.py`, port 8790, hanya 127.0.0.1, tanpa cache), lalu buka `http://localhost:8790/dashboard-pegawai.html`. Lewat `file://` di pratinjau app, data bersama tidak terbaca.
- Versi GitHub (pembanding): folder `..\Timesheet Kantor Referensi` (commit ecfa72d, ditambah sandi pendek development dan hanya 127.0.0.1), server `referensi-github` di port 3001, tanpa muat ulang otomatis. Port 3000 = aplikasi baru (mode demo).

## Bagian-bagian
- `server.ts`: server Express, login NIP + password, API `/api/logs`, `/api/history`, lampiran
- `src/utils/timesheetLogic.ts`: model `TimeLogEntry` (jam mulai/selesai, kategori output, bukti, lampiran, status)
- `src/utils/rbacLogic.ts`: peran dan izin (pegawai, ketua-tim, kasubbag, kabag, kepala-biro, admin)
- `src/data/organization.ts`: struktur Biro
- `src/data/employees.ts`: **berisi NIP asli, jangan di-commit ke repo sinkron** (lihat Keputusan)
- `src/components/`: layar React (tabel log, kalender, form, laporan, riwayat)
- `firestore.rules`, `src/firebase.ts`: sisa Firebase, belum jelas masih dipakai
- `pb/pb_migrations/`: skema dan aturan akses PocketBase (tabel users, tim, kegiatan, libur, presensi, aturan, laporan, catatan_perubahan)
- `scripts/seed-pb.ts`: isi pegawai, tim, atasan, aturan jam dari `src/data`; `scripts/test-aturan-pb.ts`: tes hak akses; `scripts/seed-demo.ts`: database demo dengan nama karangan
- `src/app/` (aplikasi baru, dirakit dari mockup): `App.tsx` login NIP, ganti sandi wajib, sidebar per peran, rute `#/...`; `pages/` Beranda dan Kalender (`Pegawai.tsx`), Log & Output, Persetujuan, Rekap tim, Ringkasan biro, Laporan, Kelola pegawai (`Admin.tsx`); `pb.ts` klien PocketBase, tipe, cakupan atasan; `hitung.ts` jam, lembur, target (murni, diuji); `struktur.ts` perubahan atasan saat ketua tim diganti (diuji); `rekap.ts` pemuat rekap; `ui.tsx` komponen bersama; `app.css` gaya dari mockup
- `src/main.tsx` sekarang memuat `src/app/App.tsx`. `src/components/` dan `server.ts` lama tidak dipakai lagi; menghapusnya menunggu keputusan Rifky dan Aqyun
- Tes: `npm test` (logika jam dan ganti ketua), `npm run pb:test` (hak akses), `npm run lint` (cek tipe)

## Struktur Biro (terjawab dari `organization.ts`)
- Bagian PPP (`bagian-1`): Tim Media Sosial, Peliputan & Publikasi, PPID, Pelayanan Publik
- Bagian PDHM (`bagian-2`): Tim Hubungan Media, Strategi & Monitoring, Hubungan Antar Lembaga, Dokumentasi & Jafung
- Subbag TU (`subbag-tu`): Subbag Tata Usaha

## Bergantung pada / dipakai oleh
- Bergantung pada: belum ada integrasi; presensi dan e-office ditunda
- Dipakai oleh: rencananya seluruh pegawai Biro

## Konfigurasi & rahasia
- Variabel (tanpa nilai): `SESSION_SECRET`, `DEFAULT_USER_PASSWORD`, `PORT`, `GEMINI_API_KEY`, `APP_URL`, `PB_URL`, `PB_SUPERUSER_EMAIL`, `PB_SUPERUSER_PASSWORD` (acak), `PB_DEFAULT_PASSWORD` (sandi awal pegawai, wajib diganti saat masuk pertama)
- Nilai asli ada di `.env` (tidak ikut git); demo kantor punya `.env` sendiri di `/opt/logkerja-demo`

## Git & backup
- Remote asal: `origin` = https://github.com/aqyun/timesheet-kompu.git (publik)
- Repo homeserver: belum dibuat
- Hook push otomatis: belum     Syncthing: belum diketahui
- Akses tulis ke repo Aqyun: belum diverifikasi
- Backup restic: belum     Salinan luar rumah: belum

## Keputusan penting
- 2026-12: tanpa pencocokan presensi dan tanpa batas 7 j 30 m untuk sementara (presensi belum bisa disambung)
- 2026-12: input per blok jam; kirim fleksibel (harian atau gabungan)
- 2026-12: pengesah = atasan langsung, diatur admin per pegawai; admin tidak menyetujui (diperbarui 2026-12-17: Kabag boleh intervensi sampai staf, Karo sampai Ketua Tim)
- 2026-12-11: data NIP di `employees.ts` tidak boleh masuk repo homeserver atau repo apa pun yang kita kelola
- 2026-12-16: aplikasi akan ditaruh di server kantor (perlu `NODE_ENV=production` saat dipasang).
- 2026-12-17: mockup dirakit jadi aplikasi utuh dengan React (app lama) + PocketBase sebagai server dan database, menggantikan Express `server.ts`. Dikerjakan bertahap di branch `fitur/pocketbase`; perlu dikabarkan ke Aqyun sebelum digabung.
- 2026-12-17: aturan akses di PocketBase: atasan langsung, atasan dari atasan, dan Plh tim boleh memutuskan kegiatan. Kegiatan disetujui terbaca semua pegawai (jam ikut terbaca lewat API, UI pegawai menyembunyikannya).
- 2026-12-17: demo memakai database PocketBase terpisah (`pb/pb_demo`, nama dan NIP karangan) supaya data asli tidak tersentuh saat dipamerkan.
- 2026-12-17 (usulan Claude, bisa diubah): saat ketua tim diganti di Kelola pegawai, anggota yang melapor ke ketua lama pindah ke ketua baru; ketua baru melapor ke atasan ketua lama (biasanya Kabag); ketua lama yang tetap di tim itu jadi anggota di bawah ketua baru. Akun tidak pernah dihapus, hanya dinonaktifkan.

## Changelog
- 2026-12-11: clone repo ke folder ini, tulis PROJECT.md (belum ada perubahan kode)
- 2026-12-11: cabang lokal `fitur/blok-jam-atasan-langsung` dibuat; kerja lewat PR ke repo Aqyun (keputusan Rifky), belum ada push
- 2026-12-11: mockup `mockup/dashboard-pegawai.html` (data contoh, belum masuk kode aplikasi). Beranda: tugas di kiri, kalender ringkas di kanan. Input hanya di Kalender; Simpan jadi draf, semua draf dikirim lewat satu tombol. Ditambah: pemilih bulan di Beranda, tampilan Hari/Minggu/Bulan di Kalender.
- 2026-12-11: Beranda mockup dikunci (`mockup/dashboard-pegawai.v1-terkunci.html`, hanya-baca). Form kegiatan di Kalender: judul, uraian, jam, lembur (muncul lewat 16.00, Jumat lewat 16.30, Sabtu dan Minggu) dengan foto timestamp, kategori, bukti URL atau file. Kalender sampai 24.00.
- 2026-12-11 (mockup): daftar draf (tinjau, pilih, kirim) dan hitungan lembur hari kerja. Aturan Rifky: telat masuk (toleransi 1 jam) diganti di jam pulang, lembur dihitung sesudahnya. Jam masuk resmi 07.30 (dikonfirmasi Rifky 2026-12-16).
- 2026-12-11 (mockup): bagian jam lembur di kotak kegiatan diarsir kuning, sisanya tetap warna kategori.
- 2026-12-11 (mockup): lembur dihitung per jam penuh, dibulatkan ke bawah; kurang dari 1 jam tidak dihitung (peraturan kantor, dari Rifky).
- 2026-12-11 (mockup): lembur dijumlah per hari (bukan per kegiatan), hari kerja maksimal 4 jam per hari. Kalender dibuka di tampilan Minggu, jam 00.00 sampai 24.00, posisi awal 08.00, garis merah ikut jam perangkat. Untuk fitur berikutnya: batas lembur 90 jam per bulan (belum dihitung).
- 2026-12-16 (mockup): kegiatan lewat tengah malam dipecah dua blok, masing-masing dihitung di harinya. Beranda menampilkan target jam (7,5 jam per hari kerja Senin sampai Jumat) harian, mingguan, bulanan, plus kalkulator jam kerja bulanan (libur dan cuti diisi manual).
- 2026-12-16: jam lembur masuk hitungan target dan ditandai terpisah di Beranda mockup. Kode asli (development saja): sandi default boleh pendek, server hanya mendengar di 127.0.0.1; production tetap minimal 8 karakter. Belum di-commit.
- 2026-12-16: mockup rekap atasan (`mockup/rekap-atasan.html`, data contoh). Ambang "lembur banyak" sementara 10 jam per bulan, 5 jam per minggu (PERLU DIKONFIRMASI).
- 2026-12-16: demo halaman Log & Output (`mockup/log-output.html`, data contoh): tanpa NIP, jam tersembunyi secara default.
- 2026-12-11: Beranda pegawai sempat dibuat langsung di aplikasi lalu dibatalkan (Rifky: mockup dulu). Salinan perubahan: `mockup/beranda-pegawai.patch`.
- 2026-12-16 (mockup): menu Persetujuan untuk atasan (`mockup/persetujuan-atasan.html`): setujui, minta revisi dengan catatan (wajib), batalkan. Tersambung ke dashboard pegawai lewat `mockup/demo-data.js` (localStorage). Jam kerja orang lain hanya tampil di sisi atasan.
- 2026-12-16 (mockup): libur/cuti dicatat pegawai per tanggal sebagai keterangan (tanpa persetujuan; SOP cuti di luar aplikasi), tampil di Rekap tim. Semua halaman memakai satu sidebar (`mockup/sidebar.js`); atasan mendapat tambahan kelompok "Tim saya".
- 2026-12-16 (mockup): dashboard pimpinan `mockup/pimpinan-biro.html` (ringkasan per tim, persetujuan bawahan langsung).
- Direncanakan: role Admin Tata Usaha (kelola akun, tim, jabatan) dan Developer (baca semua untuk audit, tersembunyi).
- 2026-12-16 (mockup): layar Admin Tata Usaha `mockup/admin-tu.html` (akun, reset sandi, atasan langsung, tim dan Plh, libur kantor, aturan jam, catatan perubahan). Libur kantor dan aturan jam dipakai dashboard. Struktur tim belum tersambung ke antrean Persetujuan.
- 2026-12-16: folder mockup disetor ke GitHub (repo publik), branch `mockup/usulan-ui`, commit a7486b9. Perubahan mockup berikutnya perlu disetor lagi.
- 2026-12-17 (mockup): NIP (karangan) di Kelola pegawai; hapus tim dengan pemindahan anggota; struktur mengikuti bagan Biro (Kasubbag TU di bawah Kabag PPP; 4 tim per bagian); rentang tanggal di Rekap tim (dengan tampilan Per hari) dan Ringkasan biro; kotak Log & Output di Beranda. Belum disetor ke GitHub.
- 2026-12-17 (mockup): `mockup/laporan.html`, laporan Ketua Tim dan Kasubbag TU ke Kabag (per orang), Kabag ke Kepala Biro (per tim); terima atau kembalikan dengan catatan, cetak. Isian "Kendala" di form kegiatan otomatis masuk laporan. Peran demo tambah kasubbag dan kabag. Belum disetor ke GitHub.
- 2026-12-17 (keputusan Rifky): Kabag boleh menyetujui/intervensi sampai staf di bagiannya; Kepala Biro hanya sampai level Ketua Tim. Di mockup Persetujuan berlaku per peran; laporan menampilkan daftar output.

- 2026-12-17 (tahap 1 app): PocketBase, skema, aturan akses, seed data asli lokal, 32 tes hak akses lulus. UI React belum tersambung.
- 2026-12-17 (tahap 2 app): semua mockup dirakit jadi aplikasi React di `src/app/` di atas PocketBase, termasuk laporan berjenjang (Ketua Tim dan Kasubbag ke Kabag, Kabag ke Kepala Biro) dan Kelola pegawai. Database demo dengan data karangan; jam harian demo dibuat mendekati 7,5 jam. Diuji di browser untuk 6 peran demo, layar lebar dan 375 px. Hasil: `npm test` 12/12, `npm run pb:test` 40/40, `npm run lint` bersih, `npm run build` sukses. Belum di-commit.
- 2026-12-17: beda dari mockup: (1) di layar sampai 1100 px blok akun tetap tampil satu baris (nama, Keluar, akun demo); di mockup disembunyikan sehingga di HP tidak bisa keluar akun; (2) isian "Peran di aplikasi" di form Tambah/Ubah pegawai; (3) pesan khusus saat akun nonaktif mencoba masuk.

## Backlog
- Selesai di aplikasi 2026-12-17: laporan Ketua Tim dan Kasubbag TU ke Kepala Bagian, laporan Kepala Bagian ke Kepala Biro
- Tampilan HP: kartu angka di Beranda sempit (angka terlipat); di lebar 800 sampai 1100 px baris menu bisa turun ke baris kedua. Diubah di mockup dulu
- Halaman di luar menu peran masih bisa dibuka lewat alamat `#/...` (data tetap dijaga aturan server)
- Hapus `server.ts` dan `src/components/` lama setelah sepakat dengan Aqyun
- Peran Developer (baca semua untuk audit), info batas lembur 90 jam per bulan, sumber RHK

## Hal yang belum jelas
- PERLU DIKONFIRMASI: blok jam bertumpuk ditolak atau boleh (rekomendasi: ditolak)
- PERLU DIKONFIRMASI: fork privat atau PR langsung ke repo Aqyun
- PERLU DIKONFIRMASI: sinkron ke homeserver `kantor/timesheet`?
- PERLU DIKONFIRMASI: apakah Aqyun sudah diberi tahu soal NIP publik dan password default
- PERLU DIKONFIRMASI: Bu Karo butuh angka jam atau cukup output; aturan libur/cuti (sumber RHK: menyusul, dikesampingkan dulu)
- Unit test: 9 dari 11 lulus (`node --test src/utils/*.test.ts`, dicek 2026-12-11). 2 gagal (`rbacLogic.test.ts`, `timesheetLogic.test.ts`) karena `ERR_MODULE_NOT_FOUND` untuk impor `../data/organization` tanpa ekstensi `.ts`; bukan bug logika.
- 2026-12-11 (cabang lokal, belum di-commit): impor di 2 file tes diberi `.ts` dan tipe diberi `type`; hasil `node --test src/utils/*.test.ts` jadi 25 dari 25 lulus, `tsc --noEmit` tetap bersih. (Angka "11" sebelumnya itu jumlah berkas yang gagal dimuat, bukan jumlah tes.)
- `npx tsc --noEmit` bersih dan `npx vite build` sukses (dicek 2026-12-11, Node 26.13, `npm install --legacy-peer-deps`).
- PERLU DIKONFIRMASI: siapa pegawai yang jadi Admin TU (flag `admin_tu`, belum diisi di seed)
- PERLU DIKONFIRMASI: ambang "lembur banyak" di aplikasi sementara maks(5, bulat(10 × hari kerja ÷ 21)) jam per rentang
