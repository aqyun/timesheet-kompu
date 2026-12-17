/// <reference path="../pb_data/types.d.ts" />
// Kolom yang dipakai layar mockup: foto timestamp lembur, sambungan lewat tengah malam, jenis libur.
// Atasan juga boleh menarik permintaan revisi (revisi > diajukan).

migrate((app) => {
  const k = app.findCollectionByNameOrId('kegiatan');
  k.fields.add(new BoolField({ name: 'lanjut' })); // potongan sesudah 00.00 dari blok yang lewat tengah malam
  k.fields.add(new FileField({ name: 'foto_lembur', maxSelect: 4, maxSize: 10 * 1024 * 1024, mimeTypes: ['image/jpeg', 'image/png', 'image/webp'] }));
  k.updateRule = k.updateRule
    .replace(
      '&& (status = "diajukan" || status = "disetujui") &&',
      '&& (status = "diajukan" || status = "disetujui" || (status = "revisi" && @request.body.status = "diajukan")) &&'
    );
  if (!k.updateRule.includes('status = "revisi" && @request.body.status = "diajukan"')) throw new Error('aturan pemutus tidak ditemukan');
  for (const f of ['lanjut', 'foto_lembur']) k.updateRule = k.updateRule.replace('@request.body.bukti:changed = false', `@request.body.bukti:changed = false && @request.body.${f}:changed = false`);
  app.save(k);

  const l = app.findCollectionByNameOrId('libur');
  l.fields.add(new TextField({ name: 'jenis', required: true, max: 40 })); // Cuti, Sakit, Libur nasional, Cuti bersama, Lainnya
  l.fields.getByName('ket').required = false;
  app.save(l);
}, (app) => {
  const k = app.findCollectionByNameOrId('kegiatan');
  k.fields.removeByName('lanjut');
  k.fields.removeByName('foto_lembur');
  k.updateRule = k.updateRule
    .replace(' || (status = "revisi" && @request.body.status = "diajukan")', '')
    .replaceAll(' && @request.body.lanjut:changed = false', '')
    .replaceAll(' && @request.body.foto_lembur:changed = false', '');
  app.save(k);
  const l = app.findCollectionByNameOrId('libur');
  l.fields.removeByName('jenis');
  l.fields.getByName('ket').required = true;
  app.save(l);
});
