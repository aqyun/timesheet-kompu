export type DivisionId = 'bagian-1' | 'bagian-2' | 'subbag-tu';

export type TeamId =
  | 'tim-media-sosial'
  | 'tim-peliputan-publikasi'
  | 'tim-ppid'
  | 'tim-pelayanan-publik'
  | 'tim-hubungan-media'
  | 'tim-strategi-monitoring'
  | 'tim-hubungan-antar-lembaga'
  | 'tim-dokumentasi-jafung'
  | 'subbag-tata-usaha';

export type LogStatus = 'draf' | 'diajukan' | 'disetujui' | 'revisi';

export interface DivisionInfo {
  id: DivisionId;
  code: string;
  name: string;
  shortName: string;
  type: 'bagian' | 'subbagian';
  headTitle: string;
  headEmployeeId: number;
  description: string;
}

export interface TeamInfo {
  id: TeamId;
  code: string;
  divisionId: DivisionId;
  name: string;
  shortName: string;
  coordinatorTitle: string;
  leadEmployeeId: number;
  mandate: string;
  defaultOutputCategory: string;
}

export const BUREAU_INFO = {
  name: 'Biro Komunikasi Publik',
  ministry: 'Kementerian Perumahan dan Kawasan Permukiman',
  headTitle: 'Kepala Biro Komunikasi Publik',
  headEmployeeId: 0,
  orgChartImageUrl: '/assets/aistudio/Morning_Call_7_Desember_2026__1__1fe3e1f9.png'
} as const;

export const DIVISIONS: DivisionInfo[] = [
  {
    id: 'bagian-1',
    code: 'BAG-PPP',
    name: 'Bagian Pelayanan Publik dan Publikasi',
    shortName: 'Bagian PPP',
    type: 'bagian',
    headTitle: 'Kepala Bagian Pelayanan Publik dan Publikasi',
    headEmployeeId: 2,
    description:
      'Menyelenggarakan pengelolaan media sosial resmi, peliputan dan publikasi kegiatan kementerian, layanan informasi publik (PPID), serta pelayanan publik.'
  },
  {
    id: 'bagian-2',
    code: 'BAG-PDHM',
    name: 'Bagian Pengelolaan Dokumentasi dan Hubungan Media',
    shortName: 'Bagian PDHM',
    type: 'bagian',
    headTitle: 'Kepala Bagian Pengelolaan Dokumentasi dan Hubungan Media',
    headEmployeeId: 1,
    description:
      'Menyelenggarakan hubungan media massa, strategi komunikasi dan monitoring isu, hubungan antar lembaga, serta pengelolaan dokumentasi dan jabatan fungsional.'
  },
  {
    id: 'subbag-tu',
    code: 'SUBBAG-TU',
    name: 'Subbagian Tata Usaha',
    shortName: 'Subbagian Tata Usaha',
    type: 'subbagian',
    headTitle: 'Kepala Subbagian Tata Usaha',
    headEmployeeId: 5,
    description:
      'Menyelenggarakan dukungan urusan persuratan, kearsipan, kepegawaian, pengelolaan keuangan APBN, perlengkapan, dan operasional Biro Komunikasi Publik.'
  }
];

export const TEAMS: TeamInfo[] = [
  // Bagian I — Bagian Pelayanan Publik dan Publikasi (4 Tim Kerja)
  {
    id: 'tim-media-sosial',
    code: 'TIM-01',
    divisionId: 'bagian-1',
    name: 'Tim Pengelolaan Media Sosial',
    shortName: 'Pengelolaan Media Sosial',
    coordinatorTitle: 'Ketua Tim Pengelolaan Media Sosial',
    leadEmployeeId: 14,
    mandate:
      'Pengelolaan kanal media sosial resmi kementerian, produksi konten grafis/video pendek, kampanye digital, dan interaksi publik.',
    defaultOutputCategory: 'Konten Media Sosial'
  },
  {
    id: 'tim-peliputan-publikasi',
    code: 'TIM-02',
    divisionId: 'bagian-1',
    name: 'Tim Peliputan dan Publikasi',
    shortName: 'Peliputan & Publikasi',
    coordinatorTitle: 'Ketua Tim Peliputan dan Publikasi',
    leadEmployeeId: 6,
    mandate:
      'Peliputan agenda pimpinan, foto/video lapangan, penulisan berita resmi situs kementerian, serta publikasi capaian program PKP.',
    defaultOutputCategory: 'Peliputan & Publikasi'
  },
  {
    id: 'tim-ppid',
    code: 'TIM-03',
    divisionId: 'bagian-1',
    name: 'Tim Pejabat Pengelola Informasi dan Dokumentasi (PPID)',
    shortName: 'Tim PPID',
    coordinatorTitle: 'Ketua Tim PPID',
    leadEmployeeId: 8,
    mandate:
      'Pelayanan permohonan informasi publik, pemutakhiran Daftar Informasi Publik (DIP), dan keterbukaan informasi sesuai UU KIP.',
    defaultOutputCategory: 'Layanan Informasi PPID'
  },
  {
    id: 'tim-pelayanan-publik',
    code: 'TIM-04',
    divisionId: 'bagian-1',
    name: 'Tim Pelayanan Publik',
    shortName: 'Pelayanan Publik',
    coordinatorTitle: 'Ketua Tim Pelayanan Publik',
    leadEmployeeId: 51,
    mandate:
      'Penyelenggaraan layanan pengaduan dan aspirasi masyarakat (SP4N-LAPOR!), konsultasi layanan publik, dan pemantauan survei kepuasan.',
    defaultOutputCategory: 'Pelayanan Publik & Pengaduan'
  },

  // Bagian II — Bagian Pengelolaan Dokumentasi dan Hubungan Media (4 Tim Kerja)
  {
    id: 'tim-hubungan-media',
    code: 'TIM-05',
    divisionId: 'bagian-2',
    name: 'Tim Hubungan Media',
    shortName: 'Hubungan Media',
    coordinatorTitle: 'Ketua Tim Hubungan Media',
    leadEmployeeId: 4,
    mandate:
      'Penyusunan siaran pers, fasilitasi wawancara dan konferensi pers, serta pembinaan relasi redaksi media nasional dan daerah.',
    defaultOutputCategory: 'Siaran Pers & Hubungan Media'
  },
  {
    id: 'tim-strategi-monitoring',
    code: 'TIM-06',
    divisionId: 'bagian-2',
    name: 'Tim Strategi Komunikasi dan Monitoring',
    shortName: 'Strategi Komunikasi & Monitoring',
    coordinatorTitle: 'Ketua Tim Strategi Komunikasi dan Monitoring',
    leadEmployeeId: 7,
    mandate:
      'Perumusan strategi narasi kebijakan PKP, pemantauan sentimen pemberitaan harian, kliping media, dan rekomendasi mitigasi isu.',
    defaultOutputCategory: 'Strategi & Monitoring Media'
  },
  {
    id: 'tim-hubungan-antar-lembaga',
    code: 'TIM-07',
    divisionId: 'bagian-2',
    name: 'Tim Hubungan Antar Lembaga',
    shortName: 'Hubungan Antar Lembaga',
    coordinatorTitle: 'Ketua Tim Hubungan Antar Lembaga',
    leadEmployeeId: 11,
    mandate:
      'Koordinasi kehumasan lintas kementerian/lembaga, DPR RI, pemerintah daerah, asosiasi perumahan, dan pemangku kepentingan.',
    defaultOutputCategory: 'Hubungan Antar Lembaga'
  },
  {
    id: 'tim-dokumentasi-jafung',
    code: 'TIM-08',
    divisionId: 'bagian-2',
    name: 'Tim Pengelolaan Dokumentasi dan Jabatan Fungsional',
    shortName: 'Dokumentasi & Jafung',
    coordinatorTitle: 'Ketua Tim Pengelolaan Dokumentasi dan Jabatan Fungsional',
    leadEmployeeId: 34,
    mandate:
      'Pengelolaan repositori dokumentasi komunikasi publik, arsip pemberitaan, serta pembinaan dan administrasi jabatan fungsional Pranata Humas.',
    defaultOutputCategory: 'Dokumentasi & Jabatan Fungsional'
  },

  // Subbagian Tata Usaha — 1 Unit
  {
    id: 'subbag-tata-usaha',
    code: 'TU-01',
    divisionId: 'subbag-tu',
    name: 'Subbagian Tata Usaha Biro',
    shortName: 'Tata Usaha Biro',
    coordinatorTitle: 'Kepala Subbagian Tata Usaha',
    leadEmployeeId: 5,
    mandate:
      'Administrasi persuratan dinas, kearsipan, kepegawaian, pengelolaan anggaran APBN, perlengkapan, dan layanan operasional biro.',
    defaultOutputCategory: 'Administrasi & Tata Usaha'
  }
];

export const OUTPUT_CATEGORIES: string[] = [
  'Konten Media Sosial',
  'Peliputan & Publikasi',
  'Layanan Informasi PPID',
  'Pelayanan Publik & Pengaduan',
  'Siaran Pers & Hubungan Media',
  'Strategi & Monitoring Media',
  'Hubungan Antar Lembaga',
  'Dokumentasi & Jabatan Fungsional',
  'Administrasi & Tata Usaha',
  'Laporan & Bahan Pimpinan'
];

export const OUTPUT_UNITS: string[] = [
  'Dokumen',
  'Rilis',
  'Konten',
  'Video',
  'Foto/Album',
  'Layanan',
  'Tiket',
  'Laporan',
  'Berkas',
  'Kegiatan'
];

export const STATUS_META: Record<
  LogStatus,
  { label: string; textClass: string; dotSymbol: string; description: string }
> = {
  draf: {
    label: 'Draf',
    textClass: 'text-slate-600 dark:text-slate-400',
    dotSymbol: '○',
    description: 'Belum diajukan untuk verifikasi'
  },
  diajukan: {
    label: 'Diajukan',
    textClass: 'text-amber-700 dark:text-amber-400',
    dotSymbol: '◐',
    description: 'Menunggu persetujuan ketua tim/pimpinan'
  },
  disetujui: {
    label: 'Disetujui',
    textClass: 'text-emerald-700 dark:text-emerald-400',
    dotSymbol: '●',
    description: 'Log dan output telah diverifikasi'
  },
  revisi: {
    label: 'Perlu Intervensi',
    textClass: 'text-red-700 dark:text-red-400',
    dotSymbol: '△',
    description: 'Perlu perbaikan uraian atau bukti dukung'
  }
};

export function getDivisionById(divisionId: DivisionId): DivisionInfo {
  return DIVISIONS.find((d) => d.id === divisionId) ?? DIVISIONS[0];
}

export function getTeamById(teamId: TeamId): TeamInfo {
  return TEAMS.find((t) => t.id === teamId) ?? TEAMS[0];
}

export function getTeamsByDivision(divisionId: DivisionId): TeamInfo[] {
  return TEAMS.filter((t) => t.divisionId === divisionId);
}
