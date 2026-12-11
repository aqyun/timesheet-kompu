import type { TimeLogEntry } from '../utils/timesheetLogic.ts';

export function getTodayIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function offsetDateIso(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function createSeedTimeLogs(ownerId = 'demo-user'): TimeLogEntry[] {
  const today = offsetDateIso(0);
  const yesterday = offsetDateIso(1);
  const twoDaysAgo = offsetDateIso(2);
  const threeDaysAgo = offsetDateIso(3);

  return [
    {
      id: 'seed-01',
      ownerId,
      employeeName: 'Ardilamita Febrimasya, S.K.Pm.',
      employeeNip: '200203122025062008',
      divisionId: 'bagian-1',
      teamId: 'tim-media-sosial',
      workDate: today,
      startTime: '08:00',
      endTime: '11:30',
      durationHours: 3.5,
      activityDescription:
        'Merancang seri infografis dan jadwal publikasi konten edukasi Program 3 Juta Rumah pada kanal Instagram dan X resmi Kementerian PKP.',
      outputCategory: 'Konten Media Sosial',
      outputTitle: 'Seri Infografis & Kalender Konten Program 3 Juta Rumah',
      outputQuantity: 6,
      outputUnit: 'Konten',
      evidenceUrl: 'https://instagram.com/kementerianpkp',
      notes: 'Menunggu ACC Ketua Tim Pengelolaan Media Sosial.',
      status: 'diajukan',
      createdAtIso: `${today}T01:35:00.000Z`,
      updatedAtIso: `${today}T02:10:00.000Z`
    },
    {
      id: 'seed-02',
      ownerId,
      employeeName: 'Avifah Setiyani, S.I.Kom.',
      employeeNip: '199909222025062015',
      divisionId: 'bagian-1',
      teamId: 'tim-peliputan-publikasi',
      workDate: today,
      startTime: '09:00',
      endTime: '13:00',
      durationHours: 4,
      activityDescription:
        'Peliputan foto dan video peninjauan proyek rumah susun pekerja serta penyuntingan materi publikasi portal resmi Kementerian PKP.',
      outputCategory: 'Peliputan & Publikasi',
      outputTitle: 'Liputan Foto & Video Peninjauan Rusun Pekerja',
      outputQuantity: 3,
      outputUnit: 'Video',
      evidenceUrl: 'https://pkp.go.id/berita/liputan-rusun-pekerja',
      notes: 'Format 16:9 untuk situs dan 9:16 untuk Reels.',
      status: 'disetujui',
      createdAtIso: `${today}T02:15:00.000Z`,
      updatedAtIso: `${today}T04:00:00.000Z`
    },
    {
      id: 'seed-03',
      ownerId,
      employeeName: 'Melly Nur Fatimah, S.T.',
      employeeNip: '199805282025062014',
      divisionId: 'bagian-1',
      teamId: 'tim-ppid',
      workDate: today,
      startTime: '08:30',
      endTime: '11:30',
      durationHours: 3,
      activityDescription:
        'Verifikasi dan penyelesaian permohonan informasi publik terkait daftar sebaran program BSPS dan rusun melalui portal e-PPID Kementerian PKP.',
      outputCategory: 'Layanan Informasi PPID',
      outputTitle: 'Tanggapan Permohonan Informasi Publik e-PPID',
      outputQuantity: 4,
      outputUnit: 'Layanan',
      evidenceUrl: 'https://eppid.pkp.go.id',
      notes: 'Seluruh permohonan diselesaikan sesuai SLA 3 hari kerja.',
      status: 'disetujui',
      createdAtIso: `${today}T01:45:00.000Z`,
      updatedAtIso: `${today}T02:30:00.000Z`
    },
    {
      id: 'seed-04',
      ownerId,
      employeeName: 'Atini Rahmatika Fauzi Murod, S.K.Pm.',
      employeeNip: '199903172025062014',
      divisionId: 'bagian-1',
      teamId: 'tim-pelayanan-publik',
      workDate: yesterday,
      startTime: '08:30',
      endTime: '13:00',
      durationHours: 4.5,
      activityDescription:
        'Verifikasi awal, disposisi ke direktorat teknis, dan pemantauan tindak lanjut pengaduan masyarakat pada kanal SP4N-LAPOR! dan loket layanan.',
      outputCategory: 'Pelayanan Publik & Pengaduan',
      outputTitle: 'Disposisi & Penyelesaian Tiket SP4N-LAPOR!',
      outputQuantity: 11,
      outputUnit: 'Tiket',
      evidenceUrl: 'https://lapor.go.id',
      notes: 'Menunggu ACC Ketua Tim Pelayanan Publik.',
      status: 'diajukan',
      createdAtIso: `${yesterday}T06:10:00.000Z`,
      updatedAtIso: `${yesterday}T06:10:00.000Z`
    },
    {
      id: 'seed-05',
      ownerId,
      employeeName: 'Gayatri Puspita Sari, S.I.Kom',
      employeeNip: '200001172025062013',
      divisionId: 'bagian-2',
      teamId: 'tim-hubungan-media',
      workDate: today,
      startTime: '08:00',
      endTime: '11:30',
      durationHours: 3.5,
      activityDescription:
        'Penyusunan dan distribusi siaran pers hasil penandatanganan nota kesepahaman pembiayaan KPR FLPP bersama perbankan penyalur serta fasilitasi wawancara media.',
      outputCategory: 'Siaran Pers & Hubungan Media',
      outputTitle: 'Siaran Pers Penyaluran Kuota KPR FLPP',
      outputQuantity: 2,
      outputUnit: 'Rilis',
      evidenceUrl: 'https://pkp.go.id/siaran-pers/flpp-kuota',
      notes: 'Menunggu ACC Ketua Tim Hubungan Media.',
      status: 'diajukan',
      createdAtIso: `${today}T01:30:00.000Z`,
      updatedAtIso: `${today}T03:00:00.000Z`
    },
    {
      id: 'seed-06',
      ownerId,
      employeeName: 'Ratu Budhi Sejati, S.I.Kom.',
      employeeNip: '199610232025062013',
      divisionId: 'bagian-2',
      teamId: 'tim-strategi-monitoring',
      workDate: today,
      startTime: '07:30',
      endTime: '10:30',
      durationHours: 3,
      activityDescription:
        'Penyusunan laporan monitoring isu strategis pagi, pemetaan sentimen pemberitaan sektor perumahan, dan poin narasi tunggal bagi pimpinan.',
      outputCategory: 'Strategi & Monitoring Media',
      outputTitle: 'Laporan Monitoring Isu & Sentimen Media Harian',
      outputQuantity: 1,
      outputUnit: 'Laporan',
      evidenceUrl: '',
      notes: 'Telah disampaikan ke pimpinan sebelum Morning Call.',
      status: 'disetujui',
      createdAtIso: `${today}T00:50:00.000Z`,
      updatedAtIso: `${today}T02:45:00.000Z`
    },
    {
      id: 'seed-07',
      ownerId,
      employeeName: 'Gita Nawangsari Estika Putri, S.Kom.I.',
      employeeNip: '199401042023212032',
      divisionId: 'bagian-2',
      teamId: 'tim-hubungan-antar-lembaga',
      workDate: twoDaysAgo,
      startTime: '09:00',
      endTime: '14:30',
      durationHours: 5.5,
      activityDescription:
        'Koordinasi kehumasan dan sinkronisasi agenda kunjungan kerja bersama Sekretariat Komisi V DPR RI serta Pemerintah Provinsi.',
      outputCategory: 'Hubungan Antar Lembaga',
      outputTitle: 'Notula & Susunan Acara Koordinasi Kunker DPR RI',
      outputQuantity: 2,
      outputUnit: 'Dokumen',
      evidenceUrl: '',
      notes: 'Perlu melampirkan daftar hadir instansi peserta.',
      status: 'revisi',
      createdAtIso: `${twoDaysAgo}T07:30:00.000Z`,
      updatedAtIso: `${twoDaysAgo}T08:00:00.000Z`
    },
    {
      id: 'seed-08',
      ownerId,
      employeeName: 'Deshinta Firstiana Sari, S.I.Kom.',
      employeeNip: '198912152025062003',
      divisionId: 'bagian-2',
      teamId: 'tim-dokumentasi-jafung',
      workDate: yesterday,
      startTime: '09:00',
      endTime: '13:00',
      durationHours: 4,
      activityDescription:
        'Katalogisasi arsip dokumentasi pemberitaan biro serta kompilasi berkas angka kredit dan pembinaan Jabatan Fungsional Pranata Humas.',
      outputCategory: 'Dokumentasi & Jabatan Fungsional',
      outputTitle: 'Repositori Arsip Dokumentasi & Rekap Jafung Humas',
      outputQuantity: 3,
      outputUnit: 'Berkas',
      evidenceUrl: '',
      notes: 'Menunggu ACC Ketua Tim Pengelolaan Dokumentasi & Jafung.',
      status: 'diajukan',
      createdAtIso: `${yesterday}T05:00:00.000Z`,
      updatedAtIso: `${yesterday}T05:00:00.000Z`
    },
    {
      id: 'seed-09',
      ownerId,
      employeeName: 'Aqyun Rista Maulidin, S.Tr.Kom.',
      employeeNip: '200205302025062010',
      divisionId: 'subbag-tu',
      teamId: 'subbag-tata-usaha',
      workDate: today,
      startTime: '08:00',
      endTime: '12:00',
      durationHours: 4,
      activityDescription:
        'Pemutakhiran sistem logbook kinerja digital Biro Komunikasi Publik, verifikasi penomoran surat dinas SRIKANDI, serta dukungan layanan operasional TI biro.',
      outputCategory: 'Administrasi & Tata Usaha',
      outputTitle: 'Pemeliharaan Sistem Logbook & Administrasi Persuratan Biro',
      outputQuantity: 5,
      outputUnit: 'Berkas',
      evidenceUrl: '',
      notes: 'Menunggu ACC Kasubbag Tata Usaha / Kepala Biro.',
      status: 'diajukan',
      createdAtIso: `${today}T01:20:00.000Z`,
      updatedAtIso: `${today}T03:15:00.000Z`
    },
    {
      id: 'seed-10',
      ownerId,
      employeeName: 'Nabela Aristya Fajrin, S.Akt.',
      employeeNip: '200003022025062014',
      divisionId: 'subbag-tu',
      teamId: 'subbag-tata-usaha',
      workDate: threeDaysAgo,
      startTime: '13:00',
      endTime: '16:30',
      durationHours: 3.5,
      activityDescription:
        'Rekonsiliasi realisasi anggaran APBN Biro Komunikasi Publik bulan berjalan dan verifikasi kelengkapan pertanggungjawaban perjalanan dinas tim peliputan.',
      outputCategory: 'Administrasi & Tata Usaha',
      outputTitle: 'Rekap Realisasi Anggaran APBN & SPJ Liputan Biro',
      outputQuantity: 4,
      outputUnit: 'Berkas',
      evidenceUrl: '',
      notes: 'Draf menunggu paraf Kepala Subbagian Tata Usaha.',
      status: 'draf',
      createdAtIso: `${threeDaysAgo}T09:30:00.000Z`,
      updatedAtIso: `${threeDaysAgo}T09:30:00.000Z`
    }
  ];
}
