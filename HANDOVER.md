# Handover LogKerja PKP (Timesheet Biro Komunikasi Publik)

Dibuat 2026-12-21 dari seluruh percakapan pengembangan Rifky dengan Claude. Untuk cara menjalankan, port, dan changelog rinci, baca juga `PROJECT.md`. Berkas ini menjelaskan **kenapa** dan **apa yang belum**.

## 1. Apa ini

Aplikasi timesheet internal Biro Komunikasi Publik, Kementerian PKP. Tujuannya mengukur beban kerja dan membuat pegawai saling tahu pekerjaannya. Pemilik kerja: Rifky (Pranata Humas). Basis kode awal dari teman: repo publik `aqyun/timesheet-kompu`. Rifky kolaborator (`rifkycc`).

Brief awal ada di `Handoff-Timesheet-LogKerja-PKP.md` (Downloads Rifky, tidak ikut repo).

## 2. Keadaan sekarang (2026-12-21)

- Branch `fitur/pocketbase`, commit `0c13ad3`, **sudah di-push** ke `aqyun/timesheet-kompu`. Belum ada PR, belum digabung ke `main`. Aqyun belum dikabari.
- Aplikasi baru (React + PocketBase) lengkap untuk 6 peran dan **jalan di laptop Rifky** dengan data demo karangan.
- Tes terakhir: `npm test` 12/12, `npm run pb:test` 40/40, `npm run lint` bersih, `npm run build` sukses.
- Belum ada: demo online, deploy ke server kantor, uji dengan data asli di browser, peran Developer.

## 3. MASALAH KEAMANAN, tangani lebih dulu

**Pages repo Aqyun membocorkan data pegawai asli.** Workflow `.github/workflows/static.yml` mengunggah **seluruh repo** ke GitHub Pages tiap push ke `main`. Per 2026-12-17, `https://aqyun.github.io/timesheet-kompu/src/data/employees.ts` bisa diunduh siapa saja dan berisi nama dan NIP asli sekitar 55 pegawai. `seedLogs.ts` juga di `main`.

Ini sudah ada sebelum kerja kita dan **belum dikabarkan ke Aqyun** sampai berkas ini ditulis. Yang perlu: matikan atau batasi Pages, keluarkan kedua berkas dari repo **dan riwayat git** (ganti workflow saja tidak cukup), anggap NIP itu sudah terbuka.

Aturan tetap: NIP asli tidak boleh masuk repo mana pun, mockup, atau data demo. Semua nama dan NIP demo karangan.

## 4. Arsitektur

- Frontend: React 19, Vite 8, TypeScript (tidak strict), kode di `src/app/`. Rute hash (`#/beranda`, `#/kalender`, `#/log`, `#/persetujuan`, `#/rekap`, `#/biro`, `#/laporan`, `#/admin`).
- Backend dan database: **PocketBase 0.40.6** (`pb/`), SDK `pocketbase@0.29`. Pasang paket dengan `npm install --legacy-peer-deps`.
- Hak akses ada di **aturan koleksi PocketBase** (`pb/pb_migrations/`), bukan di UI. UI hanya mencerminkannya.
- Login: NIP 18 digit + sandi; akun baru atau yang di-reset wajib ganti sandi saat masuk pertama. Akun tidak pernah dihapus, hanya dinonaktifkan.
- Server `server.ts` (Express, data di memori) dan `src/components/` adalah **kode lama, tidak dipakai lagi**. Belum dihapus karena menunggu kesepakatan dengan Aqyun.
- Rencana produksi: `npm run build`, lalu `pocketbase serve --publicDir=dist` di server kantor (satu proses). Sudah dicoba di port sementara dengan database kosong; belum ada deploy sungguhan.

Peta berkas: `src/app/App.tsx` (login, sidebar), `pages/` (satu berkas per layar), `pb.ts` (klien, tipe, cakupan atasan), `hitung.ts` (jam, lembur, target; murni dan diuji), `struktur.ts` (atasan saat ketua tim diganti; diuji), `rekap.ts`, `ui.tsx`, `app.css`, `demoAkun.ts`. Skrip: `scripts/seed-pb.ts` (data asli lokal), `scripts/seed-demo.ts` (data karangan), `scripts/test-aturan-pb.ts` (tes hak akses). `mockup/` berisi mockup HTML asal desain.

## 5. Menjalankan

```
npm install --legacy-peer-deps
npm run pb:demo        # PocketBase demo, 127.0.0.1:8091
npm run dev:demo       # aplikasi, 127.0.0.1:3000, ada tombol masuk per peran
```
Isi ulang demo: hentikan `pb:demo`, `npm run pb:seed-demo`, jalankan lagi. Kebutuhan `.env` (tidak ikut git): `PB_URL`, `PB_SUPERUSER_EMAIL`, `PB_SUPERUSER_PASSWORD`, `PB_DEFAULT_PASSWORD`. Sandi akun demo ada di `src/app/demoAkun.ts`. Data asli lokal: `npm run pb` (8090) + `npm run pb:seed`; database `pb/pb_data` berisi NIP asli dan **tidak boleh di-commit** (sudah di-gitignore, begitu juga `pb/pb_demo`).

## 6. Aturan bisnis yang sudah diputuskan

Peran: pegawai, ketua tim, kasubbag, kabag, pimpinan (Kepala Biro), ditambah flag Admin TU.

- **Kegiatan** dicatat per blok jam. Status: draf, diajukan, disetujui, revisi. Draf tidak pernah terlihat atasan.
- **Persetujuan**: atasan langsung, atasan dari atasan, atau Plh tim. Hasilnya: Kabag boleh menyetujui dan intervensi sampai staf di bagiannya; Kepala Biro hanya sampai level ketua tim. Revisi wajib diberi catatan. Setelah revisi, pegawai bisa kirim ulang.
- **Jam kerja orang lain hanya tampil ke atasan**; pegawai biasa tidak melihat jam rekan.
- **Jam resmi** 07.30; pulang 16.00 (Jumat 16.30). Target 7,5 jam per hari kerja, dikurangi libur dan cuti.
- **Lembur**: akhir pekan semua jam dihitung lembur. Hari kerja butuh presensi; keterlambatan (toleransi 60 menit) diganti di jam pulang. Dijumlah per hari, dibulatkan ke bawah per jam penuh, maksimum 4 jam per hari kerja. Batas 90 jam per bulan baru informasi, belum dihitung. Blok yang melewati tengah malam dipecah dua, masing-masing dihitung di harinya.
- **Libur dan cuti** hanya catatan, tanpa persetujuan (SOP cuti di luar aplikasi). Libur kantor diisi Admin TU dan berlaku untuk semua.
- **Kendala** diketik pegawai di form kegiatan dan otomatis masuk laporan.
- **Laporan berjenjang**: Ketua Tim dan Kasubbag lapor ke Kabag per orang (jam, lembur, cuti, hasil, kendala); Kabag lapor ke Kepala Biro per tim plus sorotan. Penerima menerima atau mengembalikan dengan catatan; atasan bisa melihat output yang dilampirkan.
- **Admin TU** mengelola pegawai, tim, atasan, Plh, libur kantor, aturan jam; semua perubahan tercatat. Admin tidak menyetujui kegiatan.
- **Sandi sementara** hanya tampil sekali di layar Admin.
- Usulan Claude (belum dikonfirmasi Rifky): saat ketua tim diganti, anggota yang melapor ke ketua lama pindah ke ketua baru, ketua baru melapor ke atasan ketua lama, ketua lama yang tetap di tim jadi anggota biasa.

## 6b. Cara kerja yang diminta Rifky

- **Mockup dulu**: perubahan desain dibuat di `mockup/` dan disetujui, baru dimasukkan ke kode.
- Bahasa Indonesia, aku-kamu, lembut dan jujur. Perbarui `PROJECT.md` saat perilaku, port, atau sumber daya berubah; jangan tulis rahasia di sana.
- Jangan sentuh data produksi tanpa konfirmasi. Commit memakai identitas noreply GitHub (`30744244+rifkycc@users.noreply.github.com`), bukan email pribadi.

## 7. Yang belum selesai atau belum diketahui

Perlu keputusan:
- Siapa Admin TU di data asli (flag `admin_tu` belum diisi di seed asli).
- Ambang "lembur banyak" (sementara maks(5, bulat(10 × hari kerja ÷ 21)) jam per rentang).
- Blok jam bertumpuk: ditolak atau boleh (rekomendasi: ditolak).
- Sumber RHK: ditunda. Apakah Kepala Biro butuh angka jam atau cukup output.
- Demo online: GitHub Pages hanya statis, padahal aplikasi butuh PocketBase. Pilihan yang sudah diajukan ke Rifky: (1) publikasikan mockup HTML saja di repo milik Rifky sendiri, (2) aplikasi asli dengan backend tiruan di browser, (3) aplikasi asli dengan PocketBase di server. Belum dijawab.
- Sinkron ke homeserver `kantor/timesheet`: belum.

Pekerjaan lanjutan:
- Kabari Aqyun (kebocoran NIP; branch ini; kode lama yang bisa dihapus).
- Peran Developer (baca semua untuk audit), informasi batas lembur 90 jam, tampilan HP (kartu angka di Beranda sempit; baris menu di lebar 800 sampai 1100 px bisa turun ke baris kedua; ubah di mockup dulu).
- Halaman di luar menu peran masih bisa dibuka lewat alamat `#/...`; datanya tetap dijaga aturan server.
- Belum diuji: aplikasi dengan data asli (port 3002) di browser; deploy ke server kantor (perlu build Linux PocketBase dan `NODE_ENV=production`).
- `package.json` memuat perubahan sandi pendek khusus development di `server.ts` dan `src/utils/passwordAuthLogic.ts`; jangan terbawa ke produksi (minimal 8 karakter).
- Berkas `PROJECT.md` dan `.claude/` ikut ter-push di branch publik (tanpa rahasia).

## 8. Jejak singkat pengerjaan

1. Rifky meminta melanjutkan proyek dari brief handoff; repo di-clone, `PROJECT.md` dibuat.
2. Desain dikerjakan sebagai **mockup HTML** (data contoh): beranda pegawai dan kalender gaya Google Calendar, form kegiatan, lembur, draf, rekap atasan, Log & Output, Persetujuan, dashboard pimpinan, Admin TU, laporan berjenjang. Mockup disetor ke branch `mockup/usulan-ui`.
3. Rifky memutuskan merakit mockup jadi aplikasi utuh: pindah ke React dan PocketBase.
4. Tahap 1: skema, aturan akses, seed data, tes hak akses. Tahap 2: semua layar di `src/app/`, data demo karangan, uji di browser untuk 6 peran dan lebar HP, perbaikan bug (crash setelah ganti sandi, ganti ketua tim, blok akun di HP, pesan akun nonaktif), `PROJECT.md` diperbarui.
5. Commit `0c13ad3` di-push ke `fitur/pocketbase`. Terakhir ditemukan kebocoran NIP lewat Pages (bagian 3) dan pembahasan opsi demo online.

## 9. Batas yang harus dijaga

- Jangan commit: `.env`, `pb/pb_data`, `pb/pb_demo`, `pb/pocketbase.exe`, `dist/`, apa pun berisi NIP asli.
- Jangan menulis NIP asli atau nama asli di mockup, data demo, pesan commit, atau dokumen.
- Repo `aqyun/timesheet-kompu` publik; anggap semua yang di-push dapat dibaca siapa saja.
