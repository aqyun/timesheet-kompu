import test from 'node:test';
import assert from 'node:assert/strict';
import { ATURAN_AWAL as A, lemburHari, harian, targetRentang, statusRekap, hariAntara, monday, t2m } from './hitung.ts';

// 2026-12-17 Kamis, 2026-12-18 Jumat, 2026-12-19 Sabtu
test('hari kerja tanpa presensi tidak dihitung lembur', () => {
  assert.equal(lemburHari('2026-12-17', [{ id: 'a', s: t2m('16:00'), e: t2m('19:00') }], null, A).jam, 0);
});

test('lembur sesudah jam pulang, dibulatkan ke bawah', () => {
  const d = lemburHari('2026-12-17', [{ id: 'a', s: t2m('16:00'), e: t2m('18:40') }], t2m('07:30'), A);
  assert.equal(d.jam, 2);
  assert.deepEqual(d.part.a, { start: t2m('16:00'), end: t2m('18:40'), jam: 2 });
});

test('telat diganti dulu, Jumat pulang 16.30', () => {
  const d = lemburHari('2026-12-18', [{ id: 'a', s: t2m('16:00'), e: t2m('19:00') }], t2m('08:00'), A);
  assert.equal(d.part.a.start, t2m('17:00'));
  assert.equal(d.jam, 2);
});

test('hari kerja maksimal 4 jam, akhir pekan tanpa batas', () => {
  const kerja = lemburHari('2026-12-17', [{ id: 'a', s: t2m('16:00'), e: t2m('23:00') }], t2m('07:30'), A);
  assert.equal(kerja.jam, 4);
  assert.equal(kerja.over, true);
  assert.equal(lemburHari('2026-12-19', [{ id: 'a', s: t2m('08:00'), e: t2m('15:00') }], null, A).jam, 7);
});

test('lembur dua blok dijumlah sehari', () => {
  const d = lemburHari('2026-12-19', [{ id: 'b', s: t2m('13:00'), e: t2m('13:40') }, { id: 'a', s: t2m('08:00'), e: t2m('08:30') }], null, A);
  assert.equal(d.min, 70);
  assert.equal(d.jam, 1);
});

test('sambungan lewat tengah malam dihitung dari 00.00 tanpa presensi', () => {
  assert.equal(lemburHari('2026-12-17', [{ id: 'a', s: 0, e: 90, lanjut: true }], null, A).jam, 1);
});

test('ringkasan harian dan target rentang', () => {
  const blok = [
    { id: 'a', tanggal: '2026-12-17', s: t2m('08:00'), e: t2m('12:00'), lembur: false },
    { id: 'b', tanggal: '2026-12-17', s: t2m('13:00'), e: t2m('19:00'), lembur: true }
  ];
  assert.deepEqual(harian('2026-12-17', blok, t2m('07:30'), A), { t: '2026-12-17', total: 600, lembur: 180, off: undefined });
  const hari = hariAntara(monday('2026-12-17'), '2026-12-20');
  assert.equal(hari.length, 7);
  assert.equal(targetRentang(hari, { '2026-12-15': 'Cuti' }, A), 4 * 450);
});

test('status rekap', () => {
  assert.equal(statusRekap(500, 0, 450, 300), 'ok');
  assert.equal(statusRekap(500, 120, 450, 300), 'karena');
  assert.equal(statusRekap(400, 300, 450, 300), 'banyak');
  assert.equal(statusRekap(400, 60, 450, 300), 'kurang');
});
