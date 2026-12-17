// Kerangka LogKerja PKP: login, ganti sandi wajib, sidebar sesuai peran, lalu halaman.
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactElement } from 'react';
import { DEMO, KantorCtx, bawahan, lingkup, muatKantor, namaTim, pb, pesan, salahSatu, timDipimpin, useKantor, type Kantor, type User } from './pb.ts';
import { DEMO_AKUN, DEMO_SANDI } from './demoAkun.ts';
import { Ico, Toast, useSorot } from './ui.tsx';
import Pegawai from './pages/Pegawai.tsx';
import LogOutput from './pages/LogOutput.tsx';
import Persetujuan from './pages/Persetujuan.tsx';
import RekapTim from './pages/RekapTim.tsx';
import Biro from './pages/Biro.tsx';
import Laporan from './pages/Laporan.tsx';
import Admin from './pages/Admin.tsx';

const useHal = () => {
  const baca = () => location.hash.replace(/^#\/?/, '') || 'beranda';
  const [h, setH] = useState(baca);
  useEffect(() => { const f = () => setH(baca()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return h;
};
export const ke = (h: string) => { location.hash = '#/' + h; };

export default function App() {
  const [user, setUser] = useState<User | null>(pb.authStore.isValid ? (pb.authStore.record as User) : null);
  const [k, setK] = useState<Omit<Kantor, 'muat'> | null>(null);
  const [galat, setGalat] = useState('');
  const giliran = useRef(0); // hanya hasil muatan terakhir yang dipakai, misalnya saat berganti akun

  useEffect(() => pb.authStore.onChange((_t, r) => setUser(r as User | null)), []);
  useEffect(() => { // token lama dicek ulang ke server; kalau sudah tidak berlaku, kembali ke login
    if (pb.authStore.isValid) pb.collection('users').authRefresh().catch(() => pb.authStore.clear());
  }, []);
  const muat = useCallback(async () => {
    if (!user) return;
    const n = ++giliran.current;
    try { const x = await muatKantor(user.id); if (n === giliran.current) { setK(x); setGalat(''); } }
    catch (e) { if (n === giliran.current) setGalat(pesan(e)); }
  }, [user?.id]);
  useEffect(() => { setK(null); setGalat(''); if (user && !user.wajib_ganti) muat(); }, [user?.id, user?.wajib_ganti, muat]);

  if (!user) return <><Masuk /><Toast /></>;
  if (user.wajib_ganti) return <><GantiSandi user={user} /><Toast /></>;
  if (!k || k.me.id !== user.id) return <div className="layar-masuk"><p className="sub">{galat || 'Memuat data kantor…'}</p>{galat && <><button className="btn-ghost" onClick={muat}>Coba lagi</button><button className="link" onClick={() => pb.authStore.clear()}>Keluar</button></>}</div>;
  return (
    <KantorCtx.Provider value={{ ...k, muat }}>
      <Tata />
      <Toast />
    </KantorCtx.Provider>
  );
}

const HALAMAN: Record<string, [string, () => ReactElement]> = {
  log: ['log', () => <LogOutput />],
  persetujuan: ['persetujuan', () => <Persetujuan />],
  rekap: ['rekap', () => <RekapTim />],
  biro: ['biro', () => <Biro />],
  laporan: ['laporan', () => <Laporan />],
  admin: ['admin', () => <Admin />]
};

function Tata() {
  const hal = useHal();
  useSorot();
  const pegawai = hal === 'beranda' || hal === 'kalender' || hal === 'catat';
  const [kelas, isi] = HALAMAN[hal] || ['', () => <Pegawai view="beranda" />];
  return (
    <div className={'app' + (kelas ? ' pg-' + kelas : '')}>
      <Sidebar hal={hal} />
      <main>{pegawai ? <Pegawai view={hal as 'beranda' | 'kalender' | 'catat'} /> : isi()}</main>
    </div>
  );
}

/* ---------- sidebar ---------- */
const IKON = {
  beranda: 'M2.5 7 8 2.5 13.5 7v6.5h-4v-4h-3v4h-4z', kalender: 'M2 4h12v10H2zM2 7h12M5.5 2v3M10.5 2v3',
  log: 'M5.5 4h8M5.5 8h8M5.5 12h8M2.5 4h.01M2.5 8h.01M2.5 12h.01', persetujuan: 'M3 8.5 6.5 12 13 4.5',
  rekap: 'M2.5 13.5h11M4 11V7M8 11V3M12 11V9', biro: 'M2.5 2.5h4v4h-4zM9.5 2.5h4v4h-4zM2.5 9.5h4v4h-4zM9.5 9.5h4v4h-4z',
  laporan: 'M4 1.5h6l3 3v10H4zM10 1.5v3h3M6 8h5M6 11h5',
  admin: 'M6 7.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M1.5 13.5c0-2.5 2-4 4.5-4s4.5 1.5 4.5 4M11 5h3.5M11 8h3.5'
};
const GRUP = { ketua: 'Tim saya', kasubbag: 'Subbagian', kabag: 'Bagian', pimpinan: 'Biro', pegawai: 'Tim saya' };

function Sidebar({ hal }: { hal: string }) {
  const k = useKantor();
  const me = k.me, cakup = lingkup(k), atasan = k.byId.get(me.atasan);
  const [badge, setBadge] = useState(0);
  const bisaPutus = cakup.semua.length > 0;
  useEffect(() => {
    if (!bisaPutus) return;
    const hitung = () => pb.collection('kegiatan').getList(1, 1, { filter: 'status = "diajukan" && ' + salahSatu('pegawai', cakup.semua.map((u) => u.id)) })
      .then((r) => setBadge(r.totalItems)).catch(() => {});
    hitung();
    addEventListener('lk:ubah', hitung);
    return () => removeEventListener('lk:ubah', hitung);
  }, [hal, bisaPutus]);
  const item = (h: string, label: string, ekstra?: ReactElement) => (
    <button key={h} className={hal === h || (h === 'kalender' && hal === 'catat') ? 'on' : ''} onClick={() => ke(h)} aria-current={hal === h ? 'page' : undefined}>
      <Ico d={IKON[h as keyof typeof IKON]} /> {label}{ekstra}
    </button>
  );
  const pemimpin = me.peran !== 'pegawai' || !!timDipimpin(k);
  const keluar = () => { pb.authStore.clear(); location.hash = ''; };
  return (
    <aside>
      <div className="logo"><i></i> LogKerja PKP</div>
      <button className="btn-primary" onClick={() => ke('catat')}>+ Catat kegiatan</button>
      <nav aria-label="Menu utama">
        {item('beranda', 'Beranda')}
        {item('kalender', 'Kalender')}
        {item('log', 'Log & Output')}
        {(bisaPutus || pemimpin) && <span className="grp">{GRUP[me.peran]}</span>}
        {bisaPutus && item('persetujuan', 'Persetujuan', <span className="n">{badge}</span>)}
        {(me.peran === 'ketua' || me.peran === 'kasubbag') && bawahan(k).length > 0 && item('rekap', 'Rekap tim')}
        {me.peran === 'pimpinan' && item('biro', 'Ringkasan biro')}
        {me.peran !== 'pegawai' && item('laporan', 'Laporan')}
        {me.admin_tu && <span className="grp">Tata Usaha</span>}
        {me.admin_tu && item('admin', 'Kelola pegawai')}
      </nav>
      <div className="me">
        <b>{me.name}</b><span className="me-rinci">{me.jabatan}{namaTim(k, me) ? ', ' + namaTim(k, me) : ''}
        {atasan && <><br />Atasan langsung: {atasan.name}</>}</span>
        <span className="peran"><button className="link" onClick={keluar}>Keluar</button></span>
        {DEMO && <span className="peran">Demo: lihat sebagai {DEMO_AKUN.map((a) => (
          <button key={a.nip} className="link" aria-pressed={a.nip === me.nip} onClick={() => gantiAkun(a.nip)}>{a.label}</button>
        ))}</span>}
      </div>
    </aside>
  );
}
async function gantiAkun(nip: string) {
  try { await pb.collection('users').authWithPassword(nip, DEMO_SANDI); location.hash = '#/beranda'; }
  catch (e) { alert(pesan(e)); }
}

/* ---------- login ---------- */
function Masuk() {
  const [nip, setNip] = useState(''), [sandi, setSandi] = useState(''), [err, setErr] = useState(''), [sibuk, setSibuk] = useState(false);
  const kirim = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^\d{18}$/.test(nip.trim())) return setErr('NIP harus 18 angka.');
    if (!sandi) return setErr('Isi kata sandi.');
    setSibuk(true); setErr('');
    try { await pb.collection('users').authWithPassword(nip.trim(), sandi); }
    catch (x) { // 403: sandi benar tetapi akun dinonaktifkan Admin TU (authRule aktif = true)
      const st = (x as { status?: number }).status;
      setErr(st === 400 ? 'NIP atau kata sandi salah.' : st === 403 ? 'Akun ini sudah dinonaktifkan. Hubungi Admin TU.' : pesan(x));
    }
    setSibuk(false);
  };
  return (
    <div className="layar-masuk">
      <form className="card" onSubmit={kirim} noValidate>
        <div className="logo"><i></i> LogKerja PKP</div>
        <h1>Masuk</h1>
        <p className="sub">Timesheet Biro Komunikasi Publik, Kementerian PKP.</p>
        <label>NIP<input inputMode="numeric" autoComplete="username" maxLength={18} value={nip} onChange={(e) => setNip(e.target.value.replace(/\D/g, ''))} autoFocus /></label>
        <label>Kata sandi<input type="password" autoComplete="current-password" value={sandi} onChange={(e) => setSandi(e.target.value)} /></label>
        <div className="err on" role="alert">{err}</div>
        <button className="btn-primary" disabled={sibuk}>{sibuk ? 'Memeriksa…' : 'Masuk'}</button>
        <p className="sub kecil">Lupa kata sandi? Minta Admin Tata Usaha meresetnya.</p>
        {DEMO && <div className="demo-akun"><p className="sub">Mode demo, semua nama karangan. Masuk sebagai:</p>
          {DEMO_AKUN.map((a) => <button type="button" key={a.nip} className="btn-ghost" onClick={() => gantiAkun(a.nip)}>{a.nama}</button>)}</div>}
      </form>
    </div>
  );
}

function GantiSandi({ user }: { user: User }) {
  const [lama, setLama] = useState(''), [baru, setBaru] = useState(''), [ulang, setUlang] = useState(''), [err, setErr] = useState(''), [sibuk, setSibuk] = useState(false);
  const kirim = async (e: FormEvent) => {
    e.preventDefault();
    if (baru.length < 8) return setErr('Kata sandi baru minimal 8 karakter.');
    if (baru !== ulang) return setErr('Ulangi kata sandi baru dengan sama persis.');
    if (baru === lama) return setErr('Kata sandi baru harus beda dari yang lama.');
    setSibuk(true); setErr('');
    try {
      // lewat send, bukan update: update menyimpan akun baru bersama token lama yang langsung tidak berlaku
      await pb.send(`/api/collections/users/records/${user.id}`, { method: 'PATCH', body: { oldPassword: lama, password: baru, passwordConfirm: ulang, wajib_ganti: false } });
      await pb.collection('users').authWithPassword(user.nip, baru);
    } catch (x) { setErr((x as { status?: number }).status === 400 ? 'Kata sandi lama salah.' : pesan(x)); }
    setSibuk(false);
  };
  return (
    <div className="layar-masuk">
      <form className="card" onSubmit={kirim} noValidate>
        <div className="logo"><i></i> LogKerja PKP</div>
        <h1>Ganti kata sandi</h1>
        <p className="sub">Halo {user.name}. Sandimu masih sandi awal dari Admin TU, ganti dulu sebelum lanjut.</p>
        <label>Kata sandi sekarang<input type="password" autoComplete="current-password" value={lama} onChange={(e) => setLama(e.target.value)} autoFocus /></label>
        <label>Kata sandi baru<input type="password" autoComplete="new-password" value={baru} onChange={(e) => setBaru(e.target.value)} /></label>
        <label>Ulangi kata sandi baru<input type="password" autoComplete="new-password" value={ulang} onChange={(e) => setUlang(e.target.value)} /></label>
        <div className="err on" role="alert">{err}</div>
        <button className="btn-primary" disabled={sibuk}>{sibuk ? 'Menyimpan…' : 'Simpan dan lanjut'}</button>
        <button type="button" className="link" onClick={() => pb.authStore.clear()}>Keluar</button>
      </form>
    </div>
  );
}
