/// <reference path="../pb_data/types.d.ts" />
// Skema LogKerja PKP. Aturan akses:
// - atasan langsung, atasan dari atasan, dan Plh tim boleh memutuskan kegiatan bawahan.
//   Rantainya Karo > Kabag > Ketua Tim/Kasubbag > staf, jadi Kabag sampai staf dan Karo sampai Ketua Tim.
// - kegiatan yang sudah disetujui terbaca semua pegawai (Log & Output).
//   shortcut: jam kerja ikut terbaca lewat API walau UI pegawai menyembunyikannya; batasi lewat view/hook kalau dianggap sensitif.

const AUTH = '@request.auth.id != ""';
const ADMIN = '@request.auth.admin_tu = true';
const PIMPINAN = '@request.auth.peran = "pimpinan"';
const atasan = (p) =>
  `(${p}.atasan = @request.auth.id || ${p}.atasan.atasan = @request.auth.id || ${p}.tim.plh = @request.auth.id)`;
const tetap = (fields) => fields.map((f) => `@request.body.${f}:changed = false`).join(' && ');
const ISI = ['pegawai', 'tanggal', 'mulai', 'selesai', 'kategori', 'judul', 'uraian', 'lembur', 'url', 'kendala', 'bukti'];

migrate((app) => {
  const users = app.findCollectionByNameOrId('users');

  const tim = new Collection({
    type: 'base',
    name: 'tim',
    listRule: AUTH,
    viewRule: AUTH,
    createRule: ADMIN,
    updateRule: ADMIN,
    deleteRule: ADMIN,
    fields: [
      { name: 'nama', type: 'text', required: true, max: 120 },
      { name: 'bagian', type: 'select', required: true, maxSelect: 1, values: ['PPP', 'PDHM', 'TU'] },
      { name: 'ketua', type: 'relation', collectionId: users.id, maxSelect: 1 },
      { name: 'plh', type: 'relation', collectionId: users.id, maxSelect: 1 }
    ],
    indexes: ['CREATE UNIQUE INDEX idx_tim_nama ON tim (nama)']
  });
  app.save(tim);

  users.fields.add(new TextField({ name: 'nip', required: true, pattern: '^[0-9]{18}$' }));
  users.fields.add(new TextField({ name: 'jabatan', max: 200 }));
  users.fields.add(new SelectField({ name: 'peran', required: true, maxSelect: 1, values: ['pegawai', 'ketua', 'kasubbag', 'kabag', 'pimpinan'] }));
  users.fields.add(new RelationField({ name: 'atasan', collectionId: users.id, maxSelect: 1 }));
  users.fields.add(new RelationField({ name: 'tim', collectionId: tim.id, maxSelect: 1 }));
  users.fields.add(new BoolField({ name: 'admin_tu' }));
  users.fields.add(new BoolField({ name: 'aktif' }));
  users.fields.add(new BoolField({ name: 'wajib_ganti' }));
  users.fields.getByName('email').required = false;
  users.indexes.push('CREATE UNIQUE INDEX idx_users_nip ON users (nip)');
  users.passwordAuth.identityFields = ['nip'];
  users.authRule = 'aktif = true';
  users.listRule = AUTH;
  users.viewRule = AUTH;
  users.createRule = ADMIN;
  users.deleteRule = null; // pegawai dinonaktifkan, tidak dihapus
  users.manageRule = ADMIN; // admin TU boleh reset sandi
  users.updateRule = `${ADMIN} || (id = @request.auth.id && ${tetap(['nip', 'name', 'jabatan', 'peran', 'atasan', 'tim', 'admin_tu', 'aktif'])})`;
  app.save(users);

  // kegiatan
  const PEMILIK = `pegawai = @request.auth.id && (status = "draf" || status = "revisi" || status = "diajukan") && ${tetap(['pegawai', 'oleh', 'catatan'])} && (@request.body.status:isset = false || @request.body.status = "draf" || @request.body.status = "diajukan")`;
  const PEMUTUS = `pegawai != @request.auth.id && ${atasan('pegawai')} && (status = "diajukan" || status = "disetujui") && ${tetap(ISI)} && @request.body.oleh = @request.auth.id && (@request.body.status = "disetujui" || @request.body.status = "diajukan" || (@request.body.status = "revisi" && @request.body.catatan != ""))`;
  const LIHAT = `pegawai = @request.auth.id || status = "disetujui" || (status != "draf" && (${atasan('pegawai')} || ${PIMPINAN}))`;
  app.save(new Collection({
    type: 'base',
    name: 'kegiatan',
    listRule: LIHAT,
    viewRule: LIHAT,
    createRule: `@request.body.pegawai = @request.auth.id && (@request.body.status = "draf" || @request.body.status = "diajukan") && @request.body.oleh:isset = false && @request.body.catatan:isset = false`,
    updateRule: `(${PEMILIK}) || (${PEMUTUS})`,
    deleteRule: 'pegawai = @request.auth.id && status = "draf"',
    fields: [
      { name: 'pegawai', type: 'relation', collectionId: users.id, maxSelect: 1, required: true, cascadeDelete: false },
      { name: 'tanggal', type: 'text', required: true, pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
      { name: 'mulai', type: 'text', required: true, pattern: '^([01]\\d|2[0-4]):[0-5]\\d$' },
      { name: 'selesai', type: 'text', required: true, pattern: '^([01]\\d|2[0-4]):[0-5]\\d$' },
      { name: 'kategori', type: 'text', max: 60 },
      { name: 'judul', type: 'text', required: true, max: 200 },
      { name: 'uraian', type: 'text', max: 4000 },
      { name: 'lembur', type: 'bool' },
      { name: 'url', type: 'url' },
      { name: 'bukti', type: 'file', maxSelect: 6, maxSize: 10 * 1024 * 1024 },
      { name: 'kendala', type: 'text', max: 2000 },
      { name: 'status', type: 'select', required: true, maxSelect: 1, values: ['draf', 'diajukan', 'disetujui', 'revisi'] },
      { name: 'catatan', type: 'text', max: 2000 },
      { name: 'oleh', type: 'relation', collectionId: users.id, maxSelect: 1 },
      { name: 'created', type: 'autodate', onCreate: true },
      { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true }
    ],
    indexes: ['CREATE INDEX idx_kegiatan_pegawai_tanggal ON kegiatan (pegawai, tanggal)']
  }));

  // libur dan cuti: hanya catatan. pegawai kosong = libur kantor (diisi Admin TU)
  const LIBUR_TULIS = `(@request.body.pegawai = @request.auth.id) || (${ADMIN} && @request.body.pegawai = "")`;
  app.save(new Collection({
    type: 'base',
    name: 'libur',
    listRule: AUTH,
    viewRule: AUTH,
    createRule: LIBUR_TULIS,
    updateRule: `(pegawai = @request.auth.id || (${ADMIN} && pegawai = "")) && @request.body.pegawai:changed = false`,
    deleteRule: `pegawai = @request.auth.id || (${ADMIN} && pegawai = "")`,
    fields: [
      { name: 'pegawai', type: 'relation', collectionId: users.id, maxSelect: 1 },
      { name: 'tanggal', type: 'text', required: true, pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
      { name: 'ket', type: 'text', required: true, max: 120 }
    ],
    indexes: ['CREATE UNIQUE INDEX idx_libur ON libur (pegawai, tanggal)']
  }));

  // jam presensi dari MyPKP, dipakai hitung lembur hari kerja
  const PRES_LIHAT = `pegawai = @request.auth.id || ${atasan('pegawai')} || ${PIMPINAN} || ${ADMIN}`;
  app.save(new Collection({
    type: 'base',
    name: 'presensi',
    listRule: PRES_LIHAT,
    viewRule: PRES_LIHAT,
    createRule: `@request.body.pegawai = @request.auth.id || ${ADMIN}`,
    updateRule: `(pegawai = @request.auth.id || ${ADMIN}) && @request.body.pegawai:changed = false`,
    deleteRule: `pegawai = @request.auth.id || ${ADMIN}`,
    fields: [
      { name: 'pegawai', type: 'relation', collectionId: users.id, maxSelect: 1, required: true },
      { name: 'tanggal', type: 'text', required: true, pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
      { name: 'masuk', type: 'text', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$' },
      { name: 'pulang', type: 'text', pattern: '^([01]\\d|2[0-4]):[0-5]\\d$' }
    ],
    indexes: ['CREATE UNIQUE INDEX idx_presensi ON presensi (pegawai, tanggal)']
  }));

  // aturan jam kerja (kunci: jam_masuk, toleransi, pulang, pulang_jumat, maks_lembur_harian, ...)
  app.save(new Collection({
    type: 'base',
    name: 'aturan',
    listRule: AUTH,
    viewRule: AUTH,
    createRule: ADMIN,
    updateRule: ADMIN,
    deleteRule: ADMIN,
    fields: [
      { name: 'kunci', type: 'text', required: true, max: 60 },
      { name: 'nilai', type: 'json', required: true, maxSize: 20000 }
    ],
    indexes: ['CREATE UNIQUE INDEX idx_aturan ON aturan (kunci)']
  }));

  // laporan berjenjang: Ketua Tim/Kasubbag ke Kabag (per orang), Kabag ke Karo (per tim)
  const KIRIM = `(@request.body.status = "draf" || @request.body.status = "diajukan")`;
  app.save(new Collection({
    type: 'base',
    name: 'laporan',
    listRule: `dari = @request.auth.id || (ke = @request.auth.id && status != "draf")`,
    viewRule: `dari = @request.auth.id || (ke = @request.auth.id && status != "draf")`,
    createRule: `@request.body.dari = @request.auth.id && ${KIRIM} && @request.body.balasan:isset = false`,
    updateRule: `(dari = @request.auth.id && status != "disetujui" && ${tetap(['dari', 'ke', 'unit', 'dari_tgl', 'sampai_tgl', 'balasan'])} && (@request.body.status:isset = false || ${KIRIM})) || ` +
      `(ke = @request.auth.id && status = "diajukan" && ${tetap(['dari', 'ke', 'unit', 'dari_tgl', 'sampai_tgl', 'baris', 'umum'])} && (@request.body.status = "disetujui" || (@request.body.status = "revisi" && @request.body.balasan != "")))`,
    deleteRule: 'dari = @request.auth.id && status = "draf"',
    fields: [
      { name: 'unit', type: 'text', required: true, max: 120 },
      { name: 'dari', type: 'relation', collectionId: users.id, maxSelect: 1, required: true },
      { name: 'ke', type: 'relation', collectionId: users.id, maxSelect: 1, required: true },
      { name: 'dari_tgl', type: 'text', required: true, pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
      { name: 'sampai_tgl', type: 'text', required: true, pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
      { name: 'status', type: 'select', required: true, maxSelect: 1, values: ['draf', 'diajukan', 'disetujui', 'revisi'] },
      { name: 'baris', type: 'json', maxSize: 500000 },
      { name: 'umum', type: 'text', max: 4000 },
      { name: 'balasan', type: 'text', max: 2000 },
      { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true }
    ],
    indexes: ['CREATE UNIQUE INDEX idx_laporan ON laporan (unit, dari_tgl, sampai_tgl)']
  }));

  // catatan perubahan oleh Admin TU
  app.save(new Collection({
    type: 'base',
    name: 'catatan_perubahan',
    listRule: `${ADMIN} || ${PIMPINAN}`,
    viewRule: `${ADMIN} || ${PIMPINAN}`,
    createRule: `${ADMIN} && @request.body.oleh = @request.auth.id`,
    updateRule: null,
    deleteRule: null,
    fields: [
      { name: 'oleh', type: 'relation', collectionId: users.id, maxSelect: 1, required: true },
      { name: 'aksi', type: 'text', required: true, max: 200 },
      { name: 'detail', type: 'text', max: 2000 },
      { name: 'created', type: 'autodate', onCreate: true }
    ]
  }));
}, (app) => {
  for (const n of ['catatan_perubahan', 'laporan', 'aturan', 'presensi', 'libur', 'kegiatan']) {
    app.delete(app.findCollectionByNameOrId(n));
  }
  const users = app.findCollectionByNameOrId('users');
  for (const f of ['nip', 'jabatan', 'peran', 'atasan', 'tim', 'admin_tu', 'aktif', 'wajib_ganti']) users.fields.removeByName(f);
  users.indexes = users.indexes.filter((i) => !i.includes('idx_users_nip'));
  users.passwordAuth.identityFields = ['email'];
  users.fields.getByName('email').required = true;
  app.save(users);
  app.delete(app.findCollectionByNameOrId('tim'));
});
