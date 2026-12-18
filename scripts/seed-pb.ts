// Isi PocketBase dari src/data (pegawai, tim, atasan) dan aturan jam awal.
// Aman dijalankan ulang: data yang sudah ada diperbarui, sandi pegawai lama tidak disentuh.
// Jalankan: npx tsx --env-file=.env scripts/seed-pb.ts
import PocketBase from 'pocketbase';
import { EMPLOYEES } from '../src/data/employees.ts';
import { DIVISIONS, TEAMS } from '../src/data/organization.ts';

const env = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`${k} belum diisi di .env`);
  return v;
};
const pb = new PocketBase(env('PB_URL'));
pb.autoCancellation(false);
await pb.collection('_superusers').authWithPassword(env('PB_SUPERUSER_EMAIL'), env('PB_SUPERUSER_PASSWORD'));
const sandiAwal = env('PB_DEFAULT_PASSWORD');
if (sandiAwal.length < 8) throw new Error('PB_DEFAULT_PASSWORD minimal 8 karakter');

const BAGIAN = { 'bagian-1': 'PPP', 'bagian-2': 'PDHM', 'subbag-tu': 'TU' } as const;
const PERAN = { 'kepala-biro': 'pimpinan', kabag: 'kabag', kasubbag: 'kasubbag', 'ketua-tim': 'ketua', anggota: 'pegawai' } as const;
const esc = (s: string) => s.replace(/"/g, '\\"');
const cari = (col: string, filter: string) => pb.collection(col).getFirstListItem(filter).catch(() => null);

async function upsert(col: string, filter: string, data: Record<string, unknown>, baru: Record<string, unknown> = {}) {
  const ada = await cari(col, filter);
  return ada ? pb.collection(col).update(ada.id, data) : pb.collection(col).create({ ...data, ...baru });
}

// pegawai biasa yang memegang kendali Admin TU: Zahra (55) dan Aisyah (18). Kasubbag TU (Jayadi, 5) lewat peran kasubbag.
const ADMIN_TU_ID = [18, 55];
// 1. pegawai tanpa relasi dulu
const idPb = new Map<number, string>();
for (const e of EMPLOYEES) {
  const r = await upsert('users', `nip = "${esc(e.nip)}"`, {
    nip: e.nip,
    name: e.nama,
    jabatan: e.jabatan,
    peran: e.structuralRole === 'anggota' && TEAMS.some((t) => t.leadEmployeeId === e.id) ? 'ketua' : PERAN[e.structuralRole],
    aktif: true,
    admin_tu: ADMIN_TU_ID.includes(e.id) // Admin TU = pegawai biasa yang punya kendali kelola
  }, { password: sandiAwal, passwordConfirm: sandiAwal, wajib_ganti: true });
  idPb.set(e.id, r.id);
}

// 2. tim
const idTim = new Map<string, string>();
for (const t of TEAMS) {
  const r = await upsert('tim', `nama = "${esc(t.name)}"`, { nama: t.name, bagian: BAGIAN[t.divisionId], ketua: idPb.get(t.leadEmployeeId) });
  idTim.set(t.id, r.id);
}

// 3. atasan langsung: staf > ketua tim/kasubbag > kabag > kepala biro. Kasubbag TU di bawah Kabag PPP.
const kepala = EMPLOYEES.find((e) => e.structuralRole === 'kepala-biro')!;
const kabagDari = (div: string) => DIVISIONS.find((d) => d.id === (div === 'subbag-tu' ? 'bagian-1' : div))!.headEmployeeId;
for (const e of EMPLOYEES) {
  const team = TEAMS.find((t) => t.id === e.teamId)!;
  let atasan: number | null = null;
  if (e.structuralRole === 'kabag') atasan = kepala.id;
  else if (e.structuralRole === 'kasubbag' || e.structuralRole === 'ketua-tim') atasan = kabagDari(team.divisionId);
  else if (e.structuralRole === 'anggota') atasan = team.leadEmployeeId === e.id ? kabagDari(team.divisionId) : team.leadEmployeeId;
  const masukTim = e.inTeamRoster || e.structuralRole === 'ketua-tim';
  await pb.collection('users').update(idPb.get(e.id)!, {
    atasan: atasan === null ? '' : idPb.get(atasan),
    tim: masukTim ? idTim.get(e.teamId) : ''
  });
}

// 4. aturan jam (keputusan 2026-12: masuk 07.30, target 7,5 jam, lembur maks 4 jam hari kerja)
const ATURAN: Record<string, unknown> = {
  jam_masuk: '07:30',
  toleransi_menit: 60,
  pulang: '16:00',
  pulang_jumat: '16:30',
  target_harian_jam: 7.5,
  maks_lembur_hari_kerja: 4,
  info_lembur_bulanan: 90
};
for (const [kunci, nilai] of Object.entries(ATURAN)) await upsert('aturan', `kunci = "${kunci}"`, { kunci, nilai });

console.log(`pegawai ${idPb.size}, tim ${idTim.size}, aturan ${Object.keys(ATURAN).length}`);
