import test from 'node:test';
import assert from 'node:assert/strict';
import { gantiKetua } from './struktur.ts';
import type { Tim, User } from './pb.ts';

const u = (id: string, atasan: string, tim: string, peran: User['peran'] = 'pegawai') => ({ id, atasan, tim, peran, aktif: true }) as User;
const T = { id: 't', nama: 'T', bagian: 'PPP', ketua: 'k', plh: '' } as Tim;
// b = Kabag, k = ketua tim t, a dan c = anggota, x = orang tim lain
const orang = [u('b', 'karo', '', 'kabag'), u('k', 'b', 't', 'ketua'), u('a', 'k', 't'), u('c', 'k', 't'), u('x', 'y', 'lain')];

test('anggota jadi ketua: anggota lain ikut, ketua baru melapor ke Kabag, ketua lama jadi anggota', () => {
  assert.deepEqual(gantiKetua(T, orang, [T], 'a'), [
    { id: 'c', data: { atasan: 'a' } },
    { id: 'a', data: { atasan: 'b', peran: 'ketua' } },
    { id: 'k', data: { atasan: 'a', peran: 'pegawai' } }
  ]);
});

test('Kabag jadi ketua: tidak menjadi atasan dirinya sendiri', () => {
  const r = gantiKetua(T, orang, [T], 'b');
  assert.equal(r.find((x) => x.id === 'b'), undefined);
  assert.deepEqual(r.find((x) => x.id === 'k'), { id: 'k', data: { atasan: 'b', peran: 'pegawai' } });
});

test('ketua lama yang masih memimpin tim lain tetap berperan ketua', () => {
  const T2 = { ...T, id: 't2' } as Tim;
  assert.deepEqual(gantiKetua(T, orang, [T, T2], 'a').find((x) => x.id === 'k'), { id: 'k', data: { atasan: 'a' } });
});

test('mengosongkan ketua atau memilih ketua yang sama tidak mengubah pegawai', () => {
  assert.deepEqual(gantiKetua(T, orang, [T], ''), []);
  assert.deepEqual(gantiKetua(T, orang, [T], 'k'), []);
});
