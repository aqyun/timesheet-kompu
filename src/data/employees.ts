import type { DivisionId, TeamId } from './organization.ts';

export type StructuralRole =
  | 'kepala-biro'
  | 'kabag'
  | 'kasubbag'
  | 'ketua-tim'
  | 'anggota';

export interface EmployeeDirectoryRecord {
  id: number;
  nama: string;
  nip: string;
  pangkat: string;
  gol: string;
  jabatan: string;
  divisionId: DivisionId;
  teamId: TeamId;
  structuralRole: StructuralRole;
  /** True when the employee is listed under a specific working team or Subbagian TU */
  inTeamRoster: boolean;
}

export const EMPLOYEES: EmployeeDirectoryRecord[] = [
  // Pimpinan Biro Komunikasi Publik
  {
    id: 0,
    nama: 'Yenita Sari, S.H., M.H.',
    nip: '197905172002122002',
    pangkat: 'Pembina Tingkat 1',
    gol: 'IV/b',
    jabatan: 'Kepala Biro Komunikasi Publik',
    divisionId: 'subbag-tu',
    teamId: 'subbag-tata-usaha',
    structuralRole: 'kepala-biro',
    inTeamRoster: false
  },

  // Kepala Bagian
  {
    id: 1,
    nama: 'Arif Fajar Alfalaqy, S.Sos., M.Sc.',
    nip: '198305152008011009',
    pangkat: 'Pembina',
    gol: 'IV/a',
    jabatan: 'Kabag. Pengelolaan Dokumentasi dan Hubungan Media',
    divisionId: 'bagian-2',
    teamId: 'tim-hubungan-media',
    structuralRole: 'kabag',
    inTeamRoster: false
  },
  {
    id: 2,
    nama: 'Rendhi Mirad, S.Sos., M.S.E.',
    nip: '198205212006041002',
    pangkat: 'Pembina Tingkat 1',
    gol: 'IV/b',
    jabatan: 'Kabag. Pelayanan Publik dan Publikasi',
    divisionId: 'bagian-1',
    teamId: 'tim-media-sosial',
    structuralRole: 'kabag',
    inTeamRoster: false
  },

  // Ketua Tim & Kasubbag
  {
    id: 4,
    nama: 'Ristyan Mega Putra, S.Sos, M.Si.',
    nip: '198310142010121001',
    pangkat: 'Penata Tingkat I',
    gol: 'III/d',
    jabatan: 'Pranata Humas Ahli Muda',
    divisionId: 'bagian-2',
    teamId: 'tim-hubungan-media',
    structuralRole: 'ketua-tim',
    inTeamRoster: true
  },
  {
    id: 5,
    nama: 'Ahmad Jayadi, S.Hum, M.T.',
    nip: '198702182010121003',
    pangkat: 'Penata Tingkat I',
    gol: 'III/d',
    jabatan: 'Kepala Subbagian Tata Usaha',
    divisionId: 'subbag-tu',
    teamId: 'subbag-tata-usaha',
    structuralRole: 'kasubbag',
    inTeamRoster: true
  },
  {
    id: 6,
    nama: 'Erwin Alimudin, S.Ds.',
    nip: '199305222019031006',
    pangkat: 'Penata Muda Tingkat I',
    gol: 'III/b',
    jabatan: 'Pranata Humas Ahli Pertama',
    divisionId: 'bagian-1',
    teamId: 'tim-peliputan-publikasi',
    structuralRole: 'ketua-tim',
    inTeamRoster: true
  },
  {
    id: 7,
    nama: 'Bio Bhirawan, S.T., M.Si.',
    nip: '199209052019031004',
    pangkat: 'Penata Muda Tingkat I',
    gol: 'III/b',
    jabatan: 'Analis Perumahan',
    divisionId: 'bagian-2',
    teamId: 'tim-strategi-monitoring',
    structuralRole: 'ketua-tim',
    inTeamRoster: true
  },
  {
    id: 8,
    nama: 'Ishaq Abdullah, S.Ars.',
    nip: '199505122020121002',
    pangkat: 'Penata Muda Tingkat I',
    gol: 'III/b',
    jabatan: 'Penata Kelola Perumahan Ahli Pertama',
    divisionId: 'bagian-1',
    teamId: 'tim-ppid',
    structuralRole: 'ketua-tim',
    inTeamRoster: true
  },
  {
    id: 9,
    nama: 'Annisa Zetta Afiatni, S.I.Kom.',
    nip: '199401312023212027',
    pangkat: '-',
    gol: 'IX',
    jabatan: 'Pranata Humas Ahli Pertama',
    divisionId: 'subbag-tu',
    teamId: 'subbag-tata-usaha',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 10,
    nama: 'Gita Nawangsari Estika Putri, S.Kom.I.',
    nip: '199401042023212032',
    pangkat: '-',
    gol: 'IX',
    jabatan: 'Pranata Humas Ahli Pertama',
    divisionId: 'bagian-2',
    teamId: 'tim-hubungan-antar-lembaga',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 11,
    nama: 'Nur Rahma Aziza, S.I.Kom.',
    nip: '199901012023212005',
    pangkat: '-',
    gol: 'IX',
    jabatan: 'Pranata Humas Ahli Pertama',
    divisionId: 'bagian-2',
    teamId: 'tim-hubungan-antar-lembaga',
    structuralRole: 'ketua-tim',
    inTeamRoster: true
  },
  {
    id: 12,
    nama: 'Bambang Ismanto, A.Md.',
    nip: '199505252024211005',
    pangkat: '-',
    gol: 'VII',
    jabatan: 'Pranata Komputer Terampil',
    divisionId: 'subbag-tu',
    teamId: 'subbag-tata-usaha',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 13,
    nama: 'Lisa Rahmawati Dewi Syam, S.H., M.H.',
    nip: '199009162025212062',
    pangkat: '-',
    gol: 'IX',
    jabatan: 'Arsiparis Ahli Pertama',
    divisionId: 'bagian-2',
    teamId: 'tim-hubungan-antar-lembaga',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 14,
    nama: 'Refly Saprilaturyandi, S.Kom.',
    nip: '198504232025211049',
    pangkat: '-',
    gol: 'IX',
    jabatan: 'Pranata Komputer Ahli Pertama',
    divisionId: 'bagian-1',
    teamId: 'tim-media-sosial',
    structuralRole: 'ketua-tim',
    inTeamRoster: true
  },
  {
    id: 15,
    nama: 'Rudiyana Harris, S.E.',
    nip: '198912202025211044',
    pangkat: '-',
    gol: 'IX',
    jabatan: 'Analis Kebijakan Ahli Pertama',
    divisionId: 'bagian-2',
    teamId: 'tim-hubungan-media',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 16,
    nama: 'Fitrah Faizal, S.T.',
    nip: '198802242025211047',
    pangkat: '-',
    gol: 'IX',
    jabatan: 'Penata Layanan Operasional',
    divisionId: 'bagian-1',
    teamId: 'tim-peliputan-publikasi',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 17,
    nama: 'Wahyu Ady Sulistyo, S.T.',
    nip: '198407022025211043',
    pangkat: '-',
    gol: 'IX',
    jabatan: 'Penata Layanan Operasional',
    divisionId: 'bagian-1',
    teamId: 'tim-peliputan-publikasi',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 18,
    nama: 'Aisyah Putri Robbani, S.Ars',
    nip: '199706262025062015',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Penata Kelola Bangunan Gedung dan Kawasan Permukiman Ahli Pertama',
    divisionId: 'subbag-tu',
    teamId: 'subbag-tata-usaha',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 19,
    nama: 'Akhdiyat Dewa Galenica, S.I.Kom.',
    nip: '200212262025061003',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Pranata Hubungan Masyarakat Ahli Pertama',
    divisionId: 'bagian-2',
    teamId: 'tim-hubungan-media',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 20,
    nama: 'Ameta Dian Fachirah Tarigan, S.I.Kom',
    nip: '199906202025062017',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Pranata Hubungan Masyarakat Ahli Pertama',
    divisionId: 'bagian-1',
    teamId: 'tim-pelayanan-publik',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 21,
    nama: 'Aqyun Rista Maulidin, S.Tr.Kom.',
    nip: '200205302025062010',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Pranata Komputer Ahli Pertama',
    divisionId: 'subbag-tu',
    teamId: 'subbag-tata-usaha',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 22,
    nama: 'Ardilamita Febrimasya, S.K.Pm.',
    nip: '200203122025062008',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Pranata Hubungan Masyarakat Ahli Pertama',
    divisionId: 'bagian-1',
    teamId: 'tim-media-sosial',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 23,
    nama: 'Atini Rahmatika Fauzi Murod, S.K.Pm.',
    nip: '199903172025062014',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Pranata Hubungan Masyarakat Ahli Pertama',
    divisionId: 'bagian-1',
    teamId: 'tim-pelayanan-publik',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 24,
    nama: 'Avifah Setiyani, S.I.Kom.',
    nip: '199909222025062015',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Pranata Hubungan Masyarakat Ahli Pertama',
    divisionId: 'bagian-1',
    teamId: 'tim-peliputan-publikasi',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 25,
    nama: 'Deshinta Firstiana Sari, S.I.Kom.',
    nip: '198912152025062003',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Pranata Hubungan Masyarakat Ahli Pertama',
    divisionId: 'bagian-2',
    teamId: 'tim-dokumentasi-jafung',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 26,
    nama: 'Digna Margareth Rismauli, S.I.Kom.',
    nip: '199310142025062008',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Pranata Hubungan Masyarakat Ahli Pertama',
    divisionId: 'bagian-1',
    teamId: 'tim-media-sosial',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 27,
    nama: 'Dimas Novel Calvindoro Damarjati, S.I.Kom.',
    nip: '199906182025061012',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Pranata Hubungan Masyarakat Ahli Pertama',
    divisionId: 'bagian-1',
    teamId: 'tim-media-sosial',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 28,
    nama: 'Emanuel Van Fernando Sibarani, S.I.Kom',
    nip: '199611092025061011',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Pranata Hubungan Masyarakat Ahli Pertama',
    divisionId: 'bagian-1',
    teamId: 'tim-media-sosial',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 29,
    nama: 'Fatmawati, S.T.',
    nip: '200002182025062015',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Penata Kelola Perumahan Ahli Pertama',
    divisionId: 'bagian-1',
    teamId: 'tim-pelayanan-publik',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 30,
    nama: 'Gayatri Puspita Sari, S.I.Kom',
    nip: '200001172025062013',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Pranata Hubungan Masyarakat Ahli Pertama',
    divisionId: 'bagian-2',
    teamId: 'tim-hubungan-media',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 31,
    nama: 'Indar Amila Azizah, S.I.Kom',
    nip: '200006052025062023',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Pranata Hubungan Masyarakat Ahli Pertama',
    divisionId: 'bagian-1',
    teamId: 'tim-peliputan-publikasi',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 32,
    nama: 'Kinanti Juli Astuti, S.I.Kom.',
    nip: '200107292025062013',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Pranata Hubungan Masyarakat Ahli Pertama',
    divisionId: 'bagian-1',
    teamId: 'tim-peliputan-publikasi',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 33,
    nama: 'Leonardo Abet Zebe, S.Ars',
    nip: '200206092025061006',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Penata Kelola Perumahan Ahli Pertama',
    divisionId: 'bagian-1',
    teamId: 'tim-media-sosial',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 34,
    nama: 'Madya Puspa Faradina, B.A.',
    nip: '199711182025062011',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Pranata Hubungan Masyarakat Ahli Pertama',
    divisionId: 'bagian-2',
    teamId: 'tim-dokumentasi-jafung',
    structuralRole: 'ketua-tim',
    inTeamRoster: true
  },
  {
    id: 35,
    nama: 'Maharani Bilqist Caroline, S.T.',
    nip: '200009262025062013',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Penata Kelola Bangunan Gedung dan Kawasan Permukiman Ahli Pertama',
    divisionId: 'bagian-1',
    teamId: 'tim-ppid',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 36,
    nama: 'Melly Nur Fatimah, S.T.',
    nip: '199805282025062014',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Penata Kelola Perumahan Ahli Pertama',
    divisionId: 'bagian-1',
    teamId: 'tim-ppid',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 37,
    nama: 'Michael Prilas Simanjuntak, S.T.',
    nip: '200204112025061006',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Penata Kelola Perumahan Ahli Pertama',
    divisionId: 'bagian-1',
    teamId: 'tim-peliputan-publikasi',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 38,
    nama: 'Muhammad Ihsan Yudanto, S.T.',
    nip: '199802252025061010',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Penata Kelola Perumahan Ahli Pertama',
    divisionId: 'subbag-tu',
    teamId: 'subbag-tata-usaha',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 39,
    nama: 'Muhammad Ilham Bintang, S.K.Pm.',
    nip: '200010192025061007',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Pranata Hubungan Masyarakat Ahli Pertama',
    divisionId: 'bagian-2',
    teamId: 'tim-hubungan-media',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 40,
    nama: 'Nabela Aristya Fajrin, S.Akt.',
    nip: '200003022025062014',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Analis Pengelolaan Keuangan APBN Ahli Pertama',
    divisionId: 'subbag-tu',
    teamId: 'subbag-tata-usaha',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 41,
    nama: 'Novia Dwi Purwanti, S.K.Pm.',
    nip: '200111112025062016',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Pranata Hubungan Masyarakat Ahli Pertama',
    divisionId: 'bagian-2',
    teamId: 'tim-strategi-monitoring',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 42,
    nama: 'Raden Bintang Agna Fadhila, S.I.Kom.',
    nip: '200111022025061007',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Pranata Hubungan Masyarakat Ahli Pertama',
    divisionId: 'bagian-1',
    teamId: 'tim-peliputan-publikasi',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 43,
    nama: 'Ratu Budhi Sejati, S.I.Kom.',
    nip: '199610232025062013',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Pranata Hubungan Masyarakat Ahli Pertama',
    divisionId: 'bagian-2',
    teamId: 'tim-strategi-monitoring',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 44,
    nama: 'Ridho Halasan Sinaga, S.I.Kom.',
    nip: '200108122025061008',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Pranata Hubungan Masyarakat Ahli Pertama',
    divisionId: 'bagian-1',
    teamId: 'tim-media-sosial',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 45,
    nama: 'Rifky Aji Rahmandita, S.I.Kom',
    nip: '199902242025061006',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Pranata Hubungan Masyarakat Ahli Pertama',
    divisionId: 'bagian-1',
    teamId: 'tim-media-sosial',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 46,
    nama: 'Risyanti Ananti Putri, S.IP',
    nip: '199906192025062020',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Arsiparis Ahli Pertama',
    divisionId: 'subbag-tu',
    teamId: 'subbag-tata-usaha',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 47,
    nama: 'Sahrul Hari Nugroho, S.T',
    nip: '199906032025061009',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Penata Kelola Bangunan Gedung dan Kawasan Permukiman',
    divisionId: 'bagian-1',
    teamId: 'tim-peliputan-publikasi',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 48,
    nama: 'Shafa Kamila, S.I.Kom.',
    nip: '200111162025062019',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Pranata Hubungan Masyarakat Ahli Pertama',
    divisionId: 'bagian-2',
    teamId: 'tim-hubungan-media',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 49,
    nama: 'Utari Liani Narulita, S.I.Kom.',
    nip: '200104142025062021',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Pranata Hubungan Masyarakat Ahli Pertama',
    divisionId: 'bagian-2',
    teamId: 'tim-hubungan-media',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 50,
    nama: 'Vania Adita Siagian, S.T.',
    nip: '199910242025062017',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Penata Kelola Perumahan Ahli Pertama',
    divisionId: 'subbag-tu',
    teamId: 'subbag-tata-usaha',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 51,
    nama: 'Vera Siringo Ringo, S.Ikom.',
    nip: '199602052025062013',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Pranata Hubungan Masyarakat Ahli Pertama',
    divisionId: 'bagian-1',
    teamId: 'tim-pelayanan-publik',
    structuralRole: 'ketua-tim',
    inTeamRoster: true
  },
  {
    id: 52,
    nama: 'Widya Cantika Sisnawar, S.I.Kom.',
    nip: '200101192025062013',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Pranata Hubungan Masyarakat Ahli Pertama',
    divisionId: 'bagian-2',
    teamId: 'tim-hubungan-media',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 54,
    nama: 'Yovita Rimbawati, S.I.Kom.',
    nip: '199107312025062006',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Pranata Hubungan Masyarakat Ahli Pertama',
    divisionId: 'bagian-1',
    teamId: 'tim-ppid',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 55,
    nama: 'Zahra Puspa Noviandini, S.Ars.',
    nip: '199711012025062009',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Penata Kelola Perumahan Ahli Pertama',
    divisionId: 'subbag-tu',
    teamId: 'subbag-tata-usaha',
    structuralRole: 'anggota',
    inTeamRoster: true
  },
  {
    id: 56,
    nama: 'Zhafira Alya Miftach, S.I.Kom',
    nip: '199910012025062019',
    pangkat: 'Penata Muda',
    gol: 'III/a',
    jabatan: 'Pranata Hubungan Masyarakat Ahli Pertama',
    divisionId: 'bagian-1',
    teamId: 'tim-media-sosial',
    structuralRole: 'anggota',
    inTeamRoster: true
  }
];

export function sanitizeNipForForm(rawNip: string): string {
  const cleaned = rawNip.replace(/[^0-9 ]/g, '').trim();
  return cleaned.slice(0, 24);
}

export function getEmployeeById(id: number): EmployeeDirectoryRecord | undefined {
  return EMPLOYEES.find((e) => e.id === id);
}

export function getBureauHead(): EmployeeDirectoryRecord {
  return EMPLOYEES.find((e) => e.structuralRole === 'kepala-biro') ?? EMPLOYEES[0];
}

export function getDivisionHead(divisionId: DivisionId): EmployeeDirectoryRecord | undefined {
  if (divisionId === 'subbag-tu') {
    return EMPLOYEES.find((e) => e.structuralRole === 'kasubbag');
  }
  return EMPLOYEES.find((e) => e.structuralRole === 'kabag' && e.divisionId === divisionId);
}

export function getTeamLead(teamId: TeamId): EmployeeDirectoryRecord | undefined {
  if (teamId === 'subbag-tata-usaha') {
    return EMPLOYEES.find((e) => e.structuralRole === 'kasubbag');
  }
  return EMPLOYEES.find((e) => e.teamId === teamId && e.structuralRole === 'ketua-tim');
}

export function getTeamMembers(teamId: TeamId): EmployeeDirectoryRecord[] {
  return EMPLOYEES.filter(
    (e) => e.teamId === teamId && e.inTeamRoster && e.structuralRole === 'anggota'
  );
}

export function getEmployeesByTeam(teamId: TeamId): EmployeeDirectoryRecord[] {
  const lead = getTeamLead(teamId);
  const members = getTeamMembers(teamId);
  return lead ? [lead, ...members] : members;
}

export function findEmployeeByName(name: string): EmployeeDirectoryRecord | undefined {
  const normalized = name.trim().toLowerCase();
  if (!normalized) return undefined;
  return EMPLOYEES.find((e) => e.nama.toLowerCase() === normalized);
}
