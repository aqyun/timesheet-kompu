// Server tiruan di dalam browser, hanya dipakai oleh build dummy (VITE_DUMMY). Semua data karangan.
// Perubahan disimpan di browser masing-masing, tidak dikirim ke mana pun.
import awal from './data.json';

type Baris = Record<string, any>;
const SIMPAN = 'timesheet-dummy';
const DB: Record<string, Baris[]> = (() => {
  try { const s = localStorage.getItem(SIMPAN); if (s) return JSON.parse(s); } catch { /* pakai data awal */ }
  return structuredClone(awal) as Record<string, Baris[]>;
})();
const simpan = () => { try { localStorage.setItem(SIMPAN, JSON.stringify(DB)); } catch { /* penuh: cukup di memori */ } };

// saringan PocketBase ("a = 'x' && (b != \"y\" || c >= 1)") diubah jadi fungsi
const POTONGAN = /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(&&|\|\||!=|>=|<=|=|>|<|\(|\))|(true|false|null)\b|([A-Za-z_]\w*)|(-?\d+(?:\.\d+)?)/g;
function saringan(f: string | null): (r: Baris) => boolean {
  if (!f) return () => true;
  const kode = [...f.matchAll(POTONGAN)].map(([, teks, tanda, tetap, kolom, angka]) =>
    teks ?? (tanda ? (tanda === '=' ? '===' : tanda === '!=' ? '!==' : tanda) : tetap ?? (kolom ? `(r[${JSON.stringify(kolom)}] ?? '')` : angka))).join(' ');
  return new Function('r', `return ${kode};`) as (r: Baris) => boolean;
}

const waktu = () => new Date().toISOString().replace('T', ' ');
// sandi karangan tidak ikut dikirim balik; akun yang belum menggantinya dianggap masih memakai bawaan
const akun = ({ sandi, ...r }: Baris) => ({ ...r, wajib_ganti: !sandi });
const jawab = (isi: unknown, status = 200) => new Response(status === 204 ? null : JSON.stringify(isi), { status, headers: { 'Content-Type': 'application/json' } });
const token = (id: string) => `x.${btoa(JSON.stringify({ exp: 4102444800, type: 'auth' }))}.${id}`;

function bacaIsi(body: BodyInit | null | undefined): Baris {
  if (body instanceof FormData) {
    const r: Baris = {};
    body.forEach((v, k) => {
      if (k === '@jsonPayload') Object.assign(r, JSON.parse(v as string));
      else if (v instanceof Blob) (r[k] ??= []).push((v as File).name);
      else r[k] = v;
    });
    return r;
  }
  return typeof body === 'string' && body ? JSON.parse(body) : {};
}

// "bukti+" menambah, "bukti-" membuang
function gabung(r: Baris, isi: Baris) {
  for (const [k, v] of Object.entries(isi)) {
    const nama = k.replace(/[+-]$/, '');
    if (k.endsWith('+')) r[nama] = [...(r[nama] || []), ...[v].flat()];
    else if (k.endsWith('-')) r[nama] = (r[nama] || []).filter((x: unknown) => ![v].flat().includes(x));
    else r[k] = v;
  }
  return r;
}

function layani(url: URL, cara: string, body: BodyInit | null | undefined, sandiToken: string): Response {
  const p = url.pathname.split('/'), koleksi = p[3], id = p[5];
  if (url.pathname.endsWith('/files/token')) return jawab({ token: 'x' });
  if (url.pathname.startsWith('/api/files/')) return jawab({}, 404);
  if (url.pathname.endsWith('/auth-with-password')) {
    const me = DB.users.find((u) => u.nip === bacaIsi(body).identity && u.aktif !== false);
    const cocok = me && (!me.sandi || me.sandi === bacaIsi(body).password);
    return me && cocok ? jawab({ token: token(me.id), record: akun(me) }) : jawab({ message: 'Failed to authenticate.' }, 400);
  }
  if (url.pathname.endsWith('/auth-refresh')) {
    const me = DB.users.find((u) => u.id === sandiToken.split('.').pop());
    return me ? jawab({ token: sandiToken, record: akun(me) }) : jawab({}, 401);
  }
  const tabel = (DB[koleksi] ??= []);
  if (cara === 'GET' && id) {
    const r = tabel.find((x) => x.id === id);
    return r ? jawab(r) : jawab({}, 404);
  }
  if (cara === 'GET') {
    const q = url.searchParams, baris = tabel.filter(saringan(q.get('filter')));
    for (const kunci of (q.get('sort') || '').split(',').filter(Boolean).reverse()) {
      const turun = kunci.startsWith('-'), k = kunci.replace(/^-/, '');
      baris.sort((a, b) => String(a[k] ?? '').localeCompare(String(b[k] ?? '')) * (turun ? -1 : 1));
    }
    const hal = +(q.get('page') || 1), per = +(q.get('perPage') || 30);
    return jawab({ page: hal, perPage: per, totalItems: baris.length, totalPages: Math.ceil(baris.length / per), items: baris.slice((hal - 1) * per, hal * per) });
  }
  if (cara === 'DELETE') {
    DB[koleksi] = tabel.filter((x) => x.id !== id);
    simpan();
    return jawab(null, 204);
  }
  if (cara === 'PATCH') {
    const r = tabel.find((x) => x.id === id);
    if (!r) return jawab({}, 404);
    const { password, passwordConfirm, oldPassword, ...isi } = bacaIsi(body);
    gabung(r, password ? { ...isi, sandi: password } : isi);
    r.updated = waktu();
    simpan();
    return jawab(r);
  }
  const r = gabung({ id: 'd' + Date.now().toString(36) + tabel.length, collectionName: koleksi, created: waktu(), updated: waktu() }, bacaIsi(body));
  tabel.push(r);
  simpan();
  return jawab(r);
}

const asli = window.fetch.bind(window);
window.fetch = async (masuk, opsi) => {
  const url = new URL(masuk instanceof Request ? masuk.url : String(masuk), location.href);
  if (url.hostname !== 'dummy.invalid') return asli(masuk, opsi);
  const kepala = new Headers(opsi?.headers);
  return layani(url, (opsi?.method || 'GET').toUpperCase(), opsi?.body, kepala.get('Authorization') || '');
};
