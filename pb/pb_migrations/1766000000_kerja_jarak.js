/// <reference path="../pb_data/types.d.ts" />
// WFH dan WFA per pegawai per tanggal. Hanya penanda lokasi kerja: tidak mengurangi target jam dan tidak mengubah hitungan lembur.
// Diisi Admin TU, biasanya untuk banyak orang sekaligus (sesudah libur besar seperti Nataru dan Idul Fitri, atau WFH dadakan).
// Pegawai membaca miliknya sendiri; atasan membaca bawahannya; Karo dan Admin membaca semua.

const ADMIN = '@request.auth.admin_tu = true';
const PIMPINAN = '@request.auth.peran = "pimpinan"';
const atasan = (p) =>
  `(${p}.atasan = @request.auth.id || ${p}.atasan.atasan = @request.auth.id || ${p}.tim.plh = @request.auth.id)`;
const LIHAT = `pegawai = @request.auth.id || ${atasan('pegawai')} || ${PIMPINAN} || ${ADMIN}`;

migrate((app) => {
  const users = app.findCollectionByNameOrId('users');
  app.save(new Collection({
    type: 'base',
    name: 'kerja_jarak',
    listRule: LIHAT,
    viewRule: LIHAT,
    createRule: ADMIN,
    updateRule: `${ADMIN} && @request.body.pegawai:changed = false`,
    deleteRule: ADMIN,
    fields: [
      { name: 'pegawai', type: 'relation', collectionId: users.id, maxSelect: 1, required: true, cascadeDelete: true },
      { name: 'tanggal', type: 'text', required: true, pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
      { name: 'jenis', type: 'select', required: true, maxSelect: 1, values: ['WFH', 'WFA'] },
      { name: 'ket', type: 'text', max: 120 }
    ],
    indexes: ['CREATE UNIQUE INDEX idx_kerja_jarak ON kerja_jarak (pegawai, tanggal)']
  }));
}, (app) => {
  app.delete(app.findCollectionByNameOrId('kerja_jarak'));
});
