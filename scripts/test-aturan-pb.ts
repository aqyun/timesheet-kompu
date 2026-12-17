// Tes aturan akses PocketBase pada database sementara berisi data karangan.
// Jalankan: npx tsx scripts/test-aturan-pb.ts
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import PocketBase from 'pocketbase';

const BIN = join('pb', process.platform === 'win32' ? 'pocketbase.exe' : 'pocketbase');
const DIR = mkdtempSync(join(tmpdir(), 'pbtest-'));
const URL = 'http://127.0.0.1:8099';
const SU = ['su@tes.local', 'sandi-tes-superuser-123'];
execFileSync(BIN, ['migrate', 'up', `--dir=${DIR}`, '--migrationsDir=pb/pb_migrations']);
execFileSync(BIN, ['superuser', 'upsert', SU[0], SU[1], `--dir=${DIR}`]);
const srv = spawn(BIN, ['serve', '--http=127.0.0.1:8099', `--dir=${DIR}`, '--migrationsDir=pb/pb_migrations'], { stdio: 'ignore' });

let gagal = 0;
async function cek(nama: string, f: () => Promise<unknown>) {
  try { await f(); console.log('ok  ', nama); } catch (e) { gagal++; console.log('GAGAL', nama, '-', (e as Error).message); }
}
const tolak = async (p: Promise<unknown>) => { await assert.rejects(p); };

try {
  for (let i = 0; i < 50; i++) { try { await fetch(URL + '/api/health'); break; } catch { await new Promise((r) => setTimeout(r, 200)); } }
  const su = new PocketBase(URL); su.autoCancellation(false);
  await su.collection('_superusers').authWithPassword(SU[0], SU[1]);

  let n = 0;
  const SANDI = 'sandi-tes-123';
  const orang = async (peran: string, atasan = '', ekstra: Record<string, unknown> = {}) =>
    (await su.collection('users').create({ nip: String(++n).padStart(18, '0'), name: peran + n, peran, atasan, aktif: true, password: SANDI, passwordConfirm: SANDI, ...ekstra })).id;
  const karo = await orang('pimpinan');
  const kabagA = await orang('kabag', karo), kabagB = await orang('kabag', karo);
  const ketuaA = await orang('ketua', kabagA), ketuaB = await orang('ketua', kabagB);
  const timA = (await su.collection('tim').create({ nama: 'Tim A', bagian: 'PPP', ketua: ketuaA })).id;
  const stafA = await orang('pegawai', ketuaA, { tim: timA }), stafA2 = await orang('pegawai', ketuaA, { tim: timA });
  const plh = await orang('pegawai', ketuaA, { tim: timA });
  await su.collection('tim').update(timA, { plh });
  const admin = await orang('pegawai', ketuaB, { admin_tu: true });
  const nonaktif = await orang('pegawai', ketuaA, { aktif: false });

  const sesi = new Map<string, PocketBase>();
  const as = async (id: string) => {
    if (!sesi.has(id)) {
      const c = new PocketBase(URL); c.autoCancellation(false);
      const u = await su.collection('users').getOne(id);
      await c.collection('users').authWithPassword(u.nip, SANDI);
      sesi.set(id, c);
    }
    return sesi.get(id)!.collection('kegiatan');
  };
  const kg = (pegawai: string, status = 'draf') => ({ pegawai, tanggal: '2026-12-10', mulai: '08:00', selesai: '10:00', judul: 'Tes', status });

  // pegawai
  let k1 = '';
  await cek('staf buat draf sendiri', async () => { k1 = (await (await as(stafA)).create(kg(stafA))).id; });
  await cek('staf tidak bisa buat kegiatan orang lain', () => tolak((async () => (await as(stafA)).create(kg(stafA2)))()));
  await cek('staf tidak bisa buat langsung disetujui', () => tolak((async () => (await as(stafA)).create(kg(stafA, 'disetujui')))()));
  await cek('rekan tidak melihat draf', () => tolak((async () => (await as(stafA2)).getOne(k1))()));
  await cek('atasan tidak melihat draf', () => tolak((async () => (await as(ketuaA)).getOne(k1))()));
  await cek('staf ajukan', async () => { await (await as(stafA)).update(k1, { status: 'diajukan' }); });
  await cek('staf tidak bisa setujui sendiri', () => tolak((async () => (await as(stafA)).update(k1, { status: 'disetujui', oleh: stafA }))()));

  // pemutus
  await cek('revisi tanpa catatan ditolak', () => tolak((async () => (await as(ketuaA)).update(k1, { status: 'revisi', oleh: ketuaA }))()));
  await cek('atasan tidak boleh ubah isi', () => tolak((async () => (await as(ketuaA)).update(k1, { status: 'disetujui', oleh: ketuaA, judul: 'Diubah' }))()));
  await cek('oleh harus diri sendiri', () => tolak((async () => (await as(ketuaA)).update(k1, { status: 'disetujui', oleh: kabagA }))()));
  await cek('kabag lain tidak bisa', () => tolak((async () => (await as(kabagB)).update(k1, { status: 'disetujui', oleh: kabagB }))()));
  await cek('karo tidak sampai staf', () => tolak((async () => (await as(karo)).update(k1, { status: 'disetujui', oleh: karo }))()));
  await cek('kabag boleh intervensi staf', async () => { await (await as(kabagA)).update(k1, { status: 'revisi', oleh: kabagA, catatan: 'Lengkapi bukti' }); });
  await cek('staf perbaiki lalu ajukan lagi', async () => { await (await as(stafA)).update(k1, { status: 'diajukan', uraian: 'Sudah dilengkapi' }); });
  await cek('staf tidak bisa hapus catatan atasan', () => tolak((async () => (await as(stafA)).update(k1, { catatan: '' }))()));
  await cek('plh tim boleh setujui', async () => { await (await as(plh)).update(k1, { status: 'disetujui', oleh: plh }); });
  await cek('staf tidak bisa ubah yang sudah disetujui', () => tolak((async () => (await as(stafA)).update(k1, { judul: 'X' }))()));
  await cek('rekan melihat yang disetujui', async () => { await (await as(stafA2)).getOne(k1); });
  await cek('ketua batalkan setuju', async () => { await (await as(ketuaA)).update(k1, { status: 'diajukan', oleh: ketuaA }); });
  await cek('ketua minta revisi', async () => { await (await as(ketuaA)).update(k1, { status: 'revisi', oleh: ketuaA, catatan: 'Cek lagi' }); });
  await cek('revisi tidak bisa langsung disetujui', () => tolak((async () => (await as(ketuaA)).update(k1, { status: 'disetujui', oleh: ketuaA }))()));
  await cek('ketua tarik permintaan revisi', async () => { await (await as(ketuaA)).update(k1, { status: 'diajukan', oleh: ketuaA, catatan: '' }); });
  await cek('atasan tidak boleh ubah tanda sambungan', () => tolak((async () => (await as(ketuaA)).update(k1, { status: 'disetujui', oleh: ketuaA, lanjut: true }))()));
  await cek('libur pribadi wajib jenis', () => tolak((async () => { await as(stafA); return sesi.get(stafA)!.collection('libur').create({ pegawai: stafA, tanggal: '2026-12-21', ket: 'x' }); })()));
  await cek('pegawai catat cuti sendiri', async () => { await as(stafA); await sesi.get(stafA)!.collection('libur').create({ pegawai: stafA, tanggal: '2026-12-21', jenis: 'Cuti' }); });
  await cek('pegawai tidak bisa isi libur kantor', () => tolak((async () => { await as(stafA); return sesi.get(stafA)!.collection('libur').create({ pegawai: '', tanggal: '2026-12-22', jenis: 'Libur nasional' }); })()));
  await cek('admin TU isi libur kantor', async () => { await as(admin); await sesi.get(admin)!.collection('libur').create({ tanggal: '2026-12-25', jenis: 'Libur nasional', ket: 'Natal' }); });

  let k2 = '';
  await cek('ketua ajukan kegiatannya', async () => { k2 = (await (await as(ketuaA)).create(kg(ketuaA, 'diajukan'))).id; });
  await cek('karo boleh setujui ketua tim', async () => { await (await as(karo)).update(k2, { status: 'disetujui', oleh: karo }); });

  // pengguna
  const users = async (id: string) => { await as(id); return sesi.get(id)!.collection('users'); };
  await cek('pegawai tidak bisa ubah perannya', () => tolak((async () => (await users(stafA)).update(stafA, { peran: 'kabag' }))()));
  await cek('pegawai tidak bisa jadi admin', () => tolak((async () => (await users(stafA)).update(stafA, { admin_tu: true }))()));
  await cek('admin TU ubah jabatan', async () => { await (await users(admin)).update(stafA, { jabatan: 'Pranata Humas' }); });
  await cek('admin TU reset sandi', async () => { await (await users(admin)).update(stafA2, { password: 'sandi-baru-123', passwordConfirm: 'sandi-baru-123' }); });
  await cek('pegawai nonaktif tidak bisa masuk', async () => {
    const u = await su.collection('users').getOne(nonaktif);
    await tolak(new PocketBase(URL).collection('users').authWithPassword(u.nip, SANDI));
  });

  // laporan
  const lap = async (id: string) => { await as(id); return sesi.get(id)!.collection('laporan'); };
  let l1 = '';
  const L = { unit: 'Tim A', dari: ketuaA, ke: kabagA, dari_tgl: '2026-12-01', sampai_tgl: '2026-12-11', baris: [], umum: 'Ringkas' };
  await cek('ketua kirim laporan', async () => { l1 = (await (await lap(ketuaA)).create({ ...L, status: 'diajukan' })).id; });
  await cek('pengirim tidak bisa terima sendiri', () => tolak((async () => (await lap(ketuaA)).update(l1, { status: 'disetujui' }))()));
  await cek('kabag lain tidak melihat laporan', () => tolak((async () => (await lap(kabagB)).getOne(l1))()));
  await cek('kembalikan tanpa catatan ditolak', () => tolak((async () => (await lap(kabagA)).update(l1, { status: 'revisi' }))()));
  await cek('kabag terima laporan', async () => { await (await lap(kabagA)).update(l1, { status: 'disetujui', balasan: 'Baik' }); });
  await cek('laporan diterima terkunci', () => tolak((async () => (await lap(ketuaA)).update(l1, { umum: 'Ubah' }))()));
} finally {
  srv.kill();
  await new Promise((r) => setTimeout(r, 500));
  rmSync(DIR, { recursive: true, force: true });
}
console.log(gagal ? `\n${gagal} tes gagal` : '\nsemua tes lulus');
process.exit(gagal ? 1 : 0);
