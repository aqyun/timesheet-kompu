// Kelola pegawai untuk Admin TU. Admin TU adalah pegawai biasa yang diberi kendali kelola (tidak menyetujui kegiatan).
// Akun tidak pernah dihapus (riwayat kegiatan tetap ada), hanya dinonaktifkan. Setiap perubahan dicatat.
import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { ArrowRight, Building2, CalendarDays, Check, CalendarPlus, Clock, Ellipsis, History, House, KeyRound, Laptop, MapPin, Pencil, Plus, Search, ShieldCheck, Trash2, TriangleAlert, UserCheck, UserCog, UserX, Users, X } from 'lucide-react';
import { HARI, HARIL, addD, hariAntara, hariIni, kerja, m2t, monday, pd, t2m, tglPanjang, tglPendek } from '../hitung.ts';
import { pb, pesan, useKantor, type Peran, type Tim, type User } from '../pb.ts';
import { Avatar, toast, urutPeran, useLuar, warnaTim } from '../ui.tsx';
import { Pilih, Tanggal } from '../kontrol.tsx';
import { gantiKetua } from '../struktur.ts';

const BAGIAN: Record<Tim['bagian'], string> = { PPP: 'Pelayanan Publik dan Publikasi', PDHM: 'Pengelolaan Dokumentasi dan Hubungan Media', TU: 'Tata Usaha' };
const BAGIAN_PENDEK: Record<Tim['bagian'], string> = { PPP: 'Bagian PPP', PDHM: 'Bagian PDHM', TU: 'Tata Usaha' };
const PERAN: Record<Peran, string> = { pegawai: 'Pegawai', ketua: 'Ketua Tim', kasubbag: 'Kepala Subbagian', kabag: 'Kepala Bagian', pimpinan: 'Kepala Biro' };
const TAB_IKON: Record<string, ReactNode> = { pegawai: <Users size={16} />, tim: <Building2 size={16} />, libur: <CalendarDays size={16} />, jarak: <Laptop size={16} />, aturan: <Clock size={16} />, log: <History size={16} /> };
const TAB = { pegawai: 'Pegawai', tim: 'Tim', libur: 'Libur kantor', jarak: 'WFH / WFA', aturan: 'Aturan jam', log: 'Catatan perubahan' };
type Dlg = { jenis: 'ubah'; u?: User } | { jenis: 'sandi'; nama: string; sandi: string } | { jenis: 'reset'; u: User } | { jenis: 'atasan'; u: User; b: User[] } | { jenis: 'hapusTim'; t: Tim } | { jenis: 'impor'; tahun: number } | null;

// sandi sementara: tampil sekali, tidak disimpan di mana pun selain sebagai hash di PocketBase
const sandiAcak = () => { const h = 'abcdefghjkmnpqrstuvwxyz23456789'; return [...crypto.getRandomValues(new Uint8Array(10))].map((x) => h[x % h.length]).join(''); };
const BULAN_P = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function Kosong({ ikon, judul, teks }: { ikon: ReactNode; judul: string; teks?: string }) {
  return <div className="adm-kosong"><span className="adm-kosong-ik">{ikon}</span><b>{judul}</b>{teks && <small>{teks}</small>}</div>;
}

export default function Admin() {
  const k = useKantor(), me = k.me;
  const [tab, setTab] = useState<keyof typeof TAB>('pegawai');
  const [dlg, setDlg] = useState<Dlg>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const tutupMenu = useCallback(() => setMenu(null), []);
  useLuar(menu !== null, '.adm-menu, .adm-more', tutupMenu);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (!d) return; if (dlg && !d.open) d.showModal(); if (!dlg && d.open) d.close(); }, [dlg]);

  const catat = (aksi: string, detail = '') => pb.collection('catatan_perubahan').create({ oleh: me.id, aksi, detail }).catch(() => {});
  async function jalan(aksi: string, f: () => Promise<unknown>) {
    try { await f(); await catat(aksi); await k.muat(); toast(aksi); return true; } catch (e) { toast(pesan(e)); return false; }
  }
  const nama = (id: string) => k.byId.get(id)?.name || '';
  const aktif = k.users.filter((u) => u.aktif);
  const bawahan = (id: string) => aktif.filter((u) => u.atasan === id);
  const semuaTim = k.tim.map((t) => t.nama);
  const OpsiOrang = ({ kecuali }: { kecuali?: string }) => <><option value="">Belum ditentukan</option>{aktif.filter((u) => u.id !== kecuali).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</>;
  const OpsiTim = ({ kosong = 'Tanpa tim' }) => <><option value="">{kosong}</option>{k.tim.map((t) => <option key={t.id} value={t.id}>{t.nama}</option>)}</>;

  /* ---------- pegawai ---------- */
  const [cari, setCari] = useState(''), [fTim, setFTim] = useState(''), [fPeran, setFPeran] = useState(''), [fStatus, setFStatus] = useState('aktif'), [fAtasan, setFAtasan] = useState(false);
  const tanpaAtasan = (u: User) => u.aktif && !u.atasan && u.peran !== 'pimpinan';
  function Pegawai() {
    const q = cari.toLowerCase();
    const l = k.users
      .filter((u) => (fStatus === 'semua' || u.aktif === (fStatus === 'aktif')) && (!fTim || u.tim === fTim) && (!fPeran || u.peran === fPeran) && (!fAtasan || tanpaAtasan(u)) && (!q || (u.name + ' ' + u.jabatan + ' ' + u.nip).toLowerCase().includes(q)))
      .sort(urutPeran);
    const nTanpa = k.users.filter(tanpaAtasan).length, nNon = k.users.filter((u) => !u.aktif).length, nAdmin = aktif.filter((u) => u.admin_tu).length;
    const ada = cari || fTim || fPeran || fAtasan || fStatus !== 'aktif';
    return (
      <>
        <div className="adm-stat">
          <button className={'adm-tile' + (!fAtasan && fStatus === 'aktif' && !fTim && !fPeran ? ' on' : '')} onClick={() => { setFAtasan(false); setFStatus('aktif'); setFTim(''); setFPeran(''); setCari(''); }}><span className="adm-tile-ik"><Users size={18} /></span><span><b>{aktif.length}</b><small>Pegawai aktif</small></span></button>
          <div className="adm-tile static"><span className="adm-tile-ik t-v"><ShieldCheck size={18} /></span><span><b>{nAdmin}</b><small>Memegang kendali Admin TU</small></span></div>
          <button className={'adm-tile' + (nTanpa ? ' warn' : '') + (fAtasan ? ' on' : '')} onClick={() => { setFAtasan(!fAtasan); setFStatus('aktif'); }}><span className="adm-tile-ik t-w"><TriangleAlert size={18} /></span><span><b>{nTanpa}</b><small>Belum punya atasan</small></span></button>
          <button className={'adm-tile' + (fStatus === 'nonaktif' ? ' on' : '')} onClick={() => { setFStatus(fStatus === 'nonaktif' ? 'aktif' : 'nonaktif'); setFAtasan(false); }}><span className="adm-tile-ik t-n"><UserX size={18} /></span><span><b>{nNon}</b><small>Nonaktif</small></span></button>
        </div>
        <div className="adm-card">
          <div className="adm-bar">
            <label className="adm-cari"><Search size={16} aria-hidden="true" /><input type="search" aria-label="Cari nama, jabatan, atau NIP" placeholder="Cari nama, jabatan, atau NIP" value={cari} onChange={(e) => setCari(e.target.value)} /></label>
            <Pilih aria-label="Saring tim" value={fTim} onChange={(e) => setFTim(e.target.value)}><OpsiTim kosong="Semua tim" /></Pilih>
            <Pilih aria-label="Saring peran" value={fPeran} onChange={(e) => setFPeran(e.target.value)}><option value="">Semua peran</option>{(Object.keys(PERAN) as Peran[]).map((p) => <option key={p} value={p}>{PERAN[p]}</option>)}</Pilih>
            <div className="adm-seg" role="group" aria-label="Status">{([['aktif', 'Aktif'], ['nonaktif', 'Nonaktif'], ['semua', 'Semua']] as const).map(([v, t]) => <button key={v} aria-pressed={fStatus === v} onClick={() => setFStatus(v)}>{t}</button>)}</div>
            <button className="btn-primary adm-tambah" onClick={() => setDlg({ jenis: 'ubah' })}><Plus size={16} aria-hidden="true" />Tambah pegawai</button>
          </div>
          <div className="adm-meta"><span>Menampilkan <b>{l.length}</b> dari {k.users.length} orang</span>{ada && <button className="link" onClick={() => { setCari(''); setFTim(''); setFPeran(''); setFAtasan(false); setFStatus('aktif'); }}>Atur ulang saringan</button>}</div>
          <div className="adm-head" aria-hidden="true"><span>Pegawai</span><span>Peran</span><span>Tim</span><span>Atasan langsung</span><span></span></div>
          <ul className="adm-list">
            {l.map((u) => { const a = k.byId.get(u.atasan), tim = k.timById.get(u.tim), w = warnaTim(semuaTim, tim?.nama || ''); return (
              <li key={u.id} className={'adm-row' + (u.aktif ? '' : ' nonaktif')}>
                <button className="adm-orang" onClick={() => u.aktif && setDlg({ jenis: 'ubah', u })} aria-label={'Ubah data ' + u.name} disabled={!u.aktif}>
                  <Avatar nama={u.name} ukuran={40} />
                  <span><b>{u.name}</b><small>{u.jabatan}</small><small className="mono">{u.nip}</small></span>
                </button>
                <span className="adm-peran"><span className={'adm-badge r-' + u.peran}>{PERAN[u.peran]}</span>{u.admin_tu && <span className="adm-badge r-admin"><ShieldCheck size={12} aria-hidden="true" />Admin TU</span>}{!u.aktif && <span className="adm-badge r-non">Nonaktif</span>}</span>
                <span className="adm-tim">{tim ? <><i style={{ background: w }}></i>{tim.nama}</> : <em>Tanpa tim</em>}</span>
                <span className="adm-atasan">{a ? <><Avatar nama={a.name} ukuran={22} />{a.name}{a.aktif ? '' : ' (nonaktif)'}</> : u.peran === 'pimpinan' ? <em>Di luar aplikasi</em> : <span className="adm-badge r-warn"><TriangleAlert size={12} aria-hidden="true" />Belum ada</span>}</span>
                <span className="adm-aksi">
                  {u.aktif && <button className="adm-ik" title="Ubah" aria-label={'Ubah ' + u.name} onClick={() => setDlg({ jenis: 'ubah', u })}><Pencil size={16} /></button>}
                  <button className="adm-ik adm-more" title="Aksi lain" aria-label={'Aksi lain untuk ' + u.name} aria-haspopup="menu" aria-expanded={menu === u.id} onClick={() => setMenu(menu === u.id ? null : u.id)}><Ellipsis size={18} /></button>
                  {menu === u.id && (
                    <div className="adm-menu" role="menu">
                      {u.aktif && <button role="menuitem" onClick={() => { setMenu(null); setDlg({ jenis: 'ubah', u }); }}><Pencil size={15} />Ubah data</button>}
                      {u.aktif && <button role="menuitem" onClick={() => { setMenu(null); setDlg({ jenis: 'reset', u }); }}><KeyRound size={15} />Reset sandi</button>}
                      <button role="menuitem" className={u.aktif ? 'bahaya' : ''} onClick={() => { setMenu(null); status(u); }}>{u.aktif ? <><UserX size={15} />Nonaktifkan</> : <><UserCheck size={15} />Aktifkan lagi</>}</button>
                    </div>
                  )}
                </span>
              </li>
            ); })}
          </ul>
          {!l.length && <Kosong ikon={<Search size={22} />} judul="Tidak ada yang cocok" teks="Coba ubah kata kunci atau atur ulang saringan." />}
        </div>
      </>
    );
  }
  function status(u: User) {
    if (u.aktif && u.id === me.id) return toast('Akunmu sendiri tidak bisa dinonaktifkan');
    const b = bawahan(u.id);
    if (u.aktif && b.length) return setDlg({ jenis: 'atasan', u, b });
    jalan((u.aktif ? 'Menonaktifkan ' : 'Mengaktifkan ') + u.name, () => pb.collection('users').update(u.id, { aktif: !u.aktif }));
  }

  function FormPegawai({ u }: { u?: User }) {
    const [f, setF] = useState({ name: u?.name || '', jabatan: u?.jabatan || '', peran: u?.peran || 'pegawai', tim: u?.tim || '', atasan: u?.atasan || '', nip: u?.nip || '', admin_tu: !!u?.admin_tu });
    const [err, setErr] = useState('');
    const kirim = async (e: FormEvent) => {
      e.preventDefault();
      const v = { ...f, name: f.name.trim(), jabatan: f.jabatan.trim(), nip: f.nip.trim() };
      if (!v.name || !v.jabatan) return setErr('Nama dan jabatan wajib diisi.');
      if (!v.atasan && v.peran !== 'pimpinan') return setErr('Pilih atasan langsung, supaya kegiatannya ada yang menyetujui.');
      for (let a = k.byId.get(v.atasan), n = 0; a && n < 20; a = k.byId.get(a.atasan), n++) if (u && a.id === u.id) return setErr('Atasan ini berada di bawah pegawai tersebut, jadi urutannya berputar.');
      if (!/^\d{18}$/.test(v.nip)) return setErr('NIP harus 18 angka.');
      const kembar = k.users.find((x) => x.nip === v.nip && x.id !== u?.id);
      if (kembar) return setErr('NIP itu sudah dipakai ' + kembar.name + '.');
      if (u?.id === me.id && !v.admin_tu) return setErr('Kamu tidak bisa mencabut hak Admin TU dari akunmu sendiri.');
      try {
        if (u) {
          const beda = (Object.keys(v) as (keyof typeof v)[]).filter((x) => v[x] !== (x === 'admin_tu' ? !!u.admin_tu : u[x]));
          if (beda.length) { await pb.collection('users').update(u.id, v); await catat('Mengubah ' + beda.map((x) => ({ name: 'nama', nip: 'NIP', admin_tu: 'hak Admin TU' }[x as string] || x)).join(', ') + ' ' + v.name); await k.muat(); toast('Data ' + v.name + ' disimpan'); }
          setDlg(null);
        } else {
          const sandi = sandiAcak();
          await pb.collection('users').create({ ...v, aktif: true, wajib_ganti: true, password: sandi, passwordConfirm: sandi });
          await catat('Menambah pegawai ' + v.name); await k.muat();
          setDlg({ jenis: 'sandi', nama: v.name, sandi });
        }
      } catch (x) { setErr(pesan(x)); }
    };
    const set = (p: Partial<typeof f>) => { setF({ ...f, ...p }); setErr(''); };
    return (
      <form onSubmit={kirim} noValidate>
        <div className="adm-dh">{u ? <Avatar nama={u.name} ukuran={44} /> : <span className="adm-dh-ik"><Plus size={20} /></span>}<div><h2>{u ? 'Ubah data pegawai' : 'Tambah pegawai'}</h2><p>{u ? u.name : 'Sandi sementara dibuat otomatis setelah disimpan.'}</p></div></div>
        <fieldset className="adm-fs"><legend>Identitas</legend>
          <div className="isian">
            <label>Nama lengkap<input value={f.name} onChange={(e) => set({ name: e.target.value })} autoFocus /></label>
            <label>NIP (dipakai sebagai username)<input inputMode="numeric" maxLength={18} placeholder="18 angka" value={f.nip} onChange={(e) => set({ nip: e.target.value.replace(/\D/g, '') })} /></label>
            <label className="lebar">Jabatan<input value={f.jabatan} onChange={(e) => set({ jabatan: e.target.value })} /></label>
          </div>
        </fieldset>
        <fieldset className="adm-fs"><legend>Posisi di struktur</legend>
          <div className="isian">
            <label>Peran di aplikasi<Pilih value={f.peran} onChange={(e) => set({ peran: e.target.value as Peran })}>{(Object.keys(PERAN) as Peran[]).map((p) => <option key={p} value={p}>{PERAN[p]}</option>)}</Pilih></label>
            <label>Tim<Pilih value={f.tim} onChange={(e) => set({ tim: e.target.value })}><OpsiTim /></Pilih></label>
            <label className="lebar">Atasan langsung<Pilih value={f.atasan} onChange={(e) => set({ atasan: e.target.value })}><OpsiOrang kecuali={u?.id} /></Pilih></label>
          </div>
        </fieldset>
        <label className="adm-sakelar"><input type="checkbox" checked={f.admin_tu} onChange={(e) => set({ admin_tu: e.target.checked })} /><span><b>Beri kendali Admin TU</b><small>Boleh mengelola pegawai, tim, libur kantor, dan aturan jam. Tetap pegawai biasa, tidak menyetujui kegiatan.</small></span></label>
        <div className="err" role="alert">{err}</div>
        <div className="kaki"><button type="button" className="btn-ghost" onClick={() => setDlg(null)}>Batal</button><button className="btn-primary">Simpan</button></div>
      </form>
    );
  }
  async function reset(u: User) {
    const sandi = sandiAcak();
    try {
      await pb.collection('users').update(u.id, { password: sandi, passwordConfirm: sandi, wajib_ganti: true });
      await catat('Reset sandi ' + u.name);
      setDlg({ jenis: 'sandi', nama: u.name, sandi });
    } catch (e) { toast(pesan(e)); setDlg(null); }
  }

  /* ---------- tim ---------- */
  const anggota = (t: Tim) => k.users.filter((u) => u.tim === t.id);
  async function setTim(t: Tim, kol: 'bagian' | 'ketua' | 'plh', v: string) {
    if (kol === 'bagian') return jalan(`${t.nama} dipindah ke ${BAGIAN[v as Tim['bagian']]}`, () => pb.collection('tim').update(t.id, { bagian: v }));
    const o = k.byId.get(v);
    await jalan(`${kol === 'ketua' ? 'Ketua tim' : 'Pengganti (Plh)'} ${t.nama}: ${o ? o.name : 'dikosongkan'}`, async () => {
      await pb.collection('tim').update(t.id, { [kol]: v, ...(kol === 'ketua' && t.plh === v ? { plh: '' } : {}) });
      if (kol === 'ketua') await Promise.all(gantiKetua(t, k.users, k.tim, v).map((x) => pb.collection('users').update(x.id, x.data)));
    });
  }
  const [timBaru, setTimBaru] = useState(''), [bagianBaru, setBagianBaru] = useState<Tim['bagian']>('PPP');
  function tambahTim() {
    const n = timBaru.trim();
    if (!n) return toast('Isi nama timnya dulu');
    if (k.tim.some((t) => t.nama.toLowerCase() === n.toLowerCase())) return toast('Tim itu sudah ada');
    jalan('Menambah tim ' + n, () => pb.collection('tim').create({ nama: n, bagian: bagianBaru })).then((ok) => ok && setTimBaru(''));
  }
  function HapusTim({ t }: { t: Tim }) {
    const a = anggota(t), [tujuan, setTujuan] = useState(''), [err, setErr] = useState('');
    const ok = async () => {
      const ke = k.tim.find((x) => x.id === tujuan);
      if (a.length && !ke) return setErr('Pilih tim tujuan.');
      const berhasil = await jalan('Menghapus tim ' + t.nama + (ke ? ', ' + a.length + ' orang pindah ke ' + ke.nama : ''), async () => {
        if (ke) await Promise.all(a.map((u) => pb.collection('users').update(u.id, { tim: ke.id, ...((u.atasan === t.ketua || u.id === t.ketua) && ke.ketua && ke.ketua !== u.id ? { atasan: ke.ketua } : {}) })));
        await pb.collection('tim').delete(t.id);
      });
      if (berhasil) { setDlg(null); if (fTim === t.id) setFTim(''); }
    };
    return <>
      <div className="adm-dh"><span className="adm-dh-ik bahaya"><Trash2 size={20} /></span><div><h2>Hapus tim {t.nama}?</h2><p>Tindakan ini tidak bisa dibatalkan.</p></div></div>
      {a.length ? <><p>{a.length} orang di tim ini harus dipindahkan dulu. Atasan langsung mereka ikut ketua tim tujuan.</p>
        <div className="isian"><label className="lebar">Pindahkan ke<Pilih value={tujuan} onChange={(e) => setTujuan(e.target.value)}><option value="">Pilih tim</option>{k.tim.filter((x) => x.id !== t.id).map((x) => <option key={x.id} value={x.id}>{x.nama}</option>)}</Pilih></label></div></>
        : <p>Tim ini tidak punya anggota.</p>}
      <div className="err" role="alert">{err}</div>
      <div className="kaki"><button className="btn-ghost" onClick={() => setDlg(null)}>Batal</button><button className="btn-primary adm-bahaya" onClick={ok}>Hapus tim</button></div>
    </>;
  }
  const TimTab = () => (
    <>
      <p className="adm-info">Pengganti (Plh) menyetujui kegiatan selama ketua tim berhalangan. Mengganti ketua otomatis menata ulang atasan anggotanya.</p>
      {(Object.keys(BAGIAN) as Tim['bagian'][]).map((bg) => { const ts = k.tim.filter((t) => t.bagian === bg); return ts.length ? (
        <section key={bg} className="adm-grup">
          <h2><Building2 size={16} aria-hidden="true" />{BAGIAN[bg]}<span>{ts.length} tim</span></h2>
          <div className="adm-tims">
            {ts.map((t) => { const am = anggota(t).filter((u) => u.aktif), w = warnaTim(semuaTim, t.nama); return (
              <article className="adm-tim-card" key={t.id} style={{ '--w': w } as CSSProperties}>
                <header>
                  <div><h3>{t.nama}</h3><small>{am.length} orang aktif</small></div>
                  <button className="adm-ik" title="Hapus tim" aria-label={'Hapus tim ' + t.nama} onClick={() => setDlg({ jenis: 'hapusTim', t })}><Trash2 size={16} /></button>
                </header>
                <div className="adm-pile" aria-hidden="true">{am.slice(0, 6).map((u) => <Avatar key={u.id} nama={u.name} ukuran={28} />)}{am.length > 6 && <span className="adm-more-n">+{am.length - 6}</span>}</div>
                <div className="isian">
                  <label>Ketua<Pilih aria-label={'Ketua ' + t.nama} value={t.ketua} onChange={(e) => setTim(t, 'ketua', e.target.value)}><OpsiOrang /></Pilih></label>
                  <label>Pengganti (Plh)<Pilih aria-label={'Pengganti ' + t.nama} value={t.plh} onChange={(e) => setTim(t, 'plh', e.target.value)}><OpsiOrang kecuali={t.ketua} /></Pilih></label>
                  <label className="lebar">Bagian<Pilih aria-label={'Bagian ' + t.nama} value={t.bagian} onChange={(e) => setTim(t, 'bagian', e.target.value)}>{(Object.keys(BAGIAN) as Tim['bagian'][]).map((b) => <option key={b} value={b}>{BAGIAN[b]}</option>)}</Pilih></label>
                </div>
              </article>
            ); })}
          </div>
        </section>
      ) : null; })}
      <div className="adm-card adm-baru">
        <h3><Plus size={16} aria-hidden="true" />Tambah tim baru</h3>
        <div className="adm-bar">
          <input className="adm-in" aria-label="Nama tim baru" placeholder="Nama tim" value={timBaru} onChange={(e) => setTimBaru(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && tambahTim()} />
          <Pilih aria-label="Bagian tim baru" value={bagianBaru} onChange={(e) => setBagianBaru(e.target.value as Tim['bagian'])}>{(Object.keys(BAGIAN) as Tim['bagian'][]).map((b) => <option key={b} value={b}>{BAGIAN_PENDEK[b]}</option>)}</Pilih>
          <button className="btn-primary" onClick={tambahTim}>Tambah tim</button>
        </div>
      </div>
    </>
  );

  /* ---------- libur kantor dan aturan jam ---------- */
  const [lb, setLb] = useState({ tgl: '', jenis: 'Libur nasional', ket: '' });
  function tambahLibur() {
    if (!lb.tgl) return toast('Pilih tanggalnya dulu');
    if (k.liburKantor.some((l) => l.tanggal === lb.tgl)) return toast('Tanggal itu sudah tercatat');
    jalan('Menambah libur kantor ' + tglPanjang(lb.tgl), () => pb.collection('libur').create({ tanggal: lb.tgl, jenis: lb.jenis, ket: lb.ket.trim() })).then((ok) => ok && setLb({ ...lb, tgl: '', ket: '' }));
  }
  // libur nasional dibaca dari kalender nasional publik; Admin memeriksa dulu sebelum ditambahkan
  function ImporLibur({ tahun }: { tahun: number }) {
    type Item = { tanggal: string; nama: string };
    const [th, setTh] = useState(tahun), [daftar, setDaftar] = useState<Item[] | null>(null), [gagal, setGagal] = useState(''), [pilih, setPilih] = useState<Set<string>>(new Set()), [sibuk, setSibuk] = useState(false);
    useEffect(() => {
      let batal = false; setDaftar(null); setGagal('');
      fetch('https://api-harilibur.vercel.app/api?year=' + th).then((r) => { if (!r.ok) throw new Error(); return r.json(); }).then((j: { holiday_date: string; holiday_name: string; is_national_holiday: boolean }[]) => {
        if (batal) return;
        const pad = (d: string) => d.split('-').map((x, i) => (i ? x.padStart(2, '0') : x)).join('-');
        const m = new Map<string, Item>();
        for (const x of j) if (x.is_national_holiday || /cuti bersama/i.test(x.holiday_name)) { const t = pad(x.holiday_date); if (!m.has(t)) m.set(t, { tanggal: t, nama: x.holiday_name }); }
        const l = [...m.values()].sort((a, b) => a.tanggal.localeCompare(b.tanggal));
        setDaftar(l); setPilih(new Set(l.filter((x) => !k.liburKantor.some((e) => e.tanggal === x.tanggal)).map((x) => x.tanggal)));
        if (!l.length) setGagal('Kalender nasional untuk ' + th + ' belum tersedia.');
      }).catch(() => !batal && setGagal('Tidak bisa mengambil kalender nasional. Periksa koneksi internet, lalu coba lagi.'));
      return () => { batal = true; };
    }, [th]);
    const ada = (t: string) => k.liburKantor.some((e) => e.tanggal === t);
    const simpan = async () => {
      const l = (daftar || []).filter((x) => pilih.has(x.tanggal) && !ada(x.tanggal));
      if (!l.length) return toast('Tidak ada tanggal baru yang dipilih');
      setSibuk(true);
      const ok = await jalan('Menambah ' + l.length + ' libur nasional ' + th, () => Promise.all(l.map((x) => pb.collection('libur').create({ tanggal: x.tanggal, jenis: /cuti bersama/i.test(x.nama) ? 'Cuti bersama' : 'Libur nasional', ket: x.nama }))));
      setSibuk(false); if (ok) setDlg(null);
    };
    return <>
      <div className="adm-dh"><span className="adm-dh-ik"><CalendarPlus size={20} /></span><div><h2>Ambil dari kalender nasional</h2><p>Periksa daftarnya sebelum ditambahkan.</p></div></div>
      <div className="adm-seg" role="group" aria-label="Tahun">{[tahun, tahun + 1].map((y) => <button key={y} aria-pressed={th === y} onClick={() => setTh(y)}>{y}</button>)}</div>
      {gagal ? <Kosong ikon={<TriangleAlert size={22} />} judul={gagal} /> : !daftar ? <p className="sub">Memuat…</p> : (
        <ul className="adm-impor">{daftar.map((x) => <li key={x.tanggal}>
          <label><input type="checkbox" disabled={ada(x.tanggal)} checked={ada(x.tanggal) || pilih.has(x.tanggal)} onChange={(e) => setPilih((p) => { const n = new Set(p); if (e.target.checked) n.add(x.tanggal); else n.delete(x.tanggal); return n; })} />
            <span><b>{x.nama}</b><small>{tglPanjang(x.tanggal)}</small></span>{ada(x.tanggal) && <em>Sudah ada</em>}</label></li>)}</ul>
      )}
      <p className="hint">Cuti bersama sering tidak ada di sumber ini. Tambahkan sendiri lewat formulir kalau ada SKB tiga menteri.</p>
      <div className="kaki"><button className="btn-ghost" onClick={() => setDlg(null)}>Batal</button><button className="btn-primary" disabled={sibuk || !daftar || !!gagal} onClick={simpan}>Tambahkan {daftar ? [...pilih].filter((t) => !ada(t)).length : 0} tanggal</button></div>
    </>;
  }
  const LiburTab = () => {
    const urut = [...k.liburKantor].sort((a, b) => a.tanggal.localeCompare(b.tanggal));
    const thIni = new Date().getFullYear();
    return (
      <>
        <div className="adm-card adm-impor-kartu">
          <span className="adm-dh-ik"><CalendarPlus size={20} /></span>
          <div><h3>Ikuti libur nasional</h3><p className="adm-info nol">Ambil daftar libur nasional dari kalender nasional, periksa, lalu tambahkan sekaligus. Tidak perlu mengetik satu per satu.</p></div>
          <button className="btn-primary" onClick={() => setDlg({ jenis: 'impor', tahun: thIni })}>Ambil libur {thIni}</button>
        </div>
        <div className="adm-card adm-baru">
          <h3><CalendarPlus size={16} aria-hidden="true" />Tambah libur kantor</h3>
          <p className="adm-info nol">Sekali diisi, berlaku untuk semua pegawai dan mengurangi target jam.</p>
          <div className="adm-bar">
            <Tanggal aria-label="Tanggal" value={lb.tgl} onChange={(e) => setLb({ ...lb, tgl: e.target.value })} />
            <Pilih aria-label="Jenis" value={lb.jenis} onChange={(e) => setLb({ ...lb, jenis: e.target.value })}><option>Libur nasional</option><option>Cuti bersama</option></Pilih>
            <input className="adm-in" aria-label="Keterangan" placeholder="Keterangan, misalnya Hari Natal" value={lb.ket} onChange={(e) => setLb({ ...lb, ket: e.target.value })} />
            <button className="btn-primary" onClick={tambahLibur}>Tambah</button>
          </div>
        </div>
        <div className="adm-card">
          {urut.length ? <ul className="adm-list libur">{urut.map((l) => { const d = new Date(l.tanggal + 'T00:00:00'); return (
            <li className="adm-lib" key={l.id}>
              <span className="adm-tgl"><b>{d.getDate()}</b><small>{BULAN_P[d.getMonth()]} {d.getFullYear()}</small></span>
              <span className="adm-lib-t"><b>{l.ket || l.jenis}</b><small>{tglPanjang(l.tanggal)}</small></span>
              <span className={'adm-badge ' + (l.jenis === 'Cuti bersama' ? 'r-kasubbag' : 'r-pimpinan')}>{l.jenis}</span>
              <button className="adm-ik" title="Hapus" aria-label={'Hapus libur ' + tglPanjang(l.tanggal)} onClick={() => jalan('Menghapus libur kantor ' + tglPanjang(l.tanggal), () => pb.collection('libur').delete(l.id))}><Trash2 size={16} /></button>
            </li>
          ); })}</ul> : <Kosong ikon={<CalendarPlus size={22} />} judul="Belum ada libur kantor" teks="Tambahkan hari libur nasional atau cuti bersama di atas." />}
        </div>
      </>
    );
  };
  function AturanTab() {
    const A = k.aturan;
    const [f, setF] = useState({ masuk: m2t(A.masuk), pulang: m2t(A.pulang), jumat: m2t(A.pulangJumat), tol: String(A.toleransi), maks: String(A.maksLembur) });
    const simpan = () => {
      if (!f.masuk || !f.pulang || !f.jumat) return toast('Isi semua jam');
      if (t2m(f.pulang) <= t2m(f.masuk) || t2m(f.jumat) <= t2m(f.masuk)) return toast('Jam pulang harus sesudah jam masuk');
      if (!(+f.tol >= 0) || !(+f.maks >= 0)) return toast('Angka tidak boleh kurang dari nol');
      const nilai: Record<string, unknown> = { jam_masuk: f.masuk, pulang: f.pulang, pulang_jumat: f.jumat, toleransi_menit: +f.tol, maks_lembur_hari_kerja: +f.maks };
      jalan('Mengubah aturan jam kerja', () => Promise.all(Object.entries(nilai).map(([kunci, v]) => {
        const ada = k.aturanRows.find((r) => r.kunci === kunci);
        return ada ? pb.collection('aturan').update(ada.id, { nilai: v }) : pb.collection('aturan').create({ kunci, nilai: v });
      })));
    };
    const isi = (label: string, kol: keyof typeof f, type: string, sat?: string) => <label>{label}<span className="adm-sat"><input type={type} min={type === 'number' ? 0 : undefined} value={f[kol]} onChange={(e) => setF({ ...f, [kol]: e.target.value })} />{sat && <em>{sat}</em>}</span></label>;
    const durasi = (a: string, b: string) => { const m = t2m(b) - t2m(a); return m > 0 ? Math.floor(m / 60) + ' j ' + (m % 60 ? (m % 60) + ' m' : '') : '-'; };
    return (
      <div className="adm-aturan">
        <div className="adm-card">
          <h3><Clock size={16} aria-hidden="true" />Jam kerja</h3>
          <p className="adm-info nol">Dipakai untuk menghitung lembur. Saat Ramadan, ganti jamnya di sini.</p>
          <div className="isian">{isi('Jam masuk', 'masuk', 'time')}{isi('Jam pulang Senin sampai Kamis', 'pulang', 'time')}{isi('Jam pulang Jumat', 'jumat', 'time')}</div>
          <h3 className="adm-h3b">Toleransi dan batas</h3>
          <div className="isian">{isi('Toleransi terlambat', 'tol', 'number', 'menit')}{isi('Batas lembur hari kerja', 'maks', 'number', 'jam')}</div>
          <div className="kaki"><button className="btn-primary" onClick={simpan}>Simpan aturan</button></div>
        </div>
        <div className="adm-card adm-ring">
          <h3>Ringkasan</h3>
          <dl>
            <div><dt>Senin sampai Kamis</dt><dd>{f.masuk || '-'} sampai {f.pulang || '-'}<small>{durasi(f.masuk, f.pulang)} kotor</small></dd></div>
            <div><dt>Jumat</dt><dd>{f.masuk || '-'} sampai {f.jumat || '-'}<small>{durasi(f.masuk, f.jumat)} kotor</small></dd></div>
            <div><dt>Toleransi terlambat</dt><dd>{f.tol || 0} menit</dd></div>
            <div><dt>Lembur maksimal per hari kerja</dt><dd>{f.maks || 0} jam</dd></div>
          </dl>
        </div>
      </div>
    );
  }
  function LogTab() {
    const [l, setL] = useState<{ id: string; aksi: string; oleh: string; created: string }[] | null>(null);
    useEffect(() => { pb.collection('catatan_perubahan').getList(1, 200, { sort: '-created' }).then((r) => setL(r.items as never)).catch((e) => { toast(pesan(e)); setL([]); }); }, []);
    if (!l) return <p className="sub">Memuat…</p>;
    return <div className="adm-card">{l.length ? <ol className="adm-log">{l.map((x) => (
      <li key={x.id}><Avatar nama={nama(x.oleh) || '?'} ukuran={32} /><span><b>{x.aksi}</b><small>{nama(x.oleh) || 'Tidak diketahui'}</small></span><time dateTime={x.created}>{new Date(x.created).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</time></li>
    ))}</ol> : <Kosong ikon={<History size={22} />} judul="Belum ada perubahan" teks="Setiap perubahan oleh Admin TU akan tercatat di sini." />}</div>;
  }

  /* ---------- WFH / WFA per tanggal ---------- */
  function JarakTab() {
    const hi = hariIni();
    const [jenis, setJenis] = useState<'WFH' | 'WFA'>('WFH'), [dari, setDari] = useState(hi), [sampai, setSampai] = useState(''), [ket, setKet] = useState('');
    const [untuk, setUntuk] = useState<'semua' | 'tim' | 'orang'>('semua'), [timPilih, setTimPilih] = useState<Set<string>>(new Set()), [orangPilih, setOrangPilih] = useState<Set<string>>(new Set()), [q, setQ] = useState('');
    const [sibuk, setSibuk] = useState(false), [buka, setBuka] = useState<Set<string>>(new Set()), [riwayat, setRiwayat] = useState(false);
    const ubah = (s: Set<string>, id: string, on: boolean) => { const n = new Set(s); if (on) n.add(id); else n.delete(id); return n; };
    const akhir = sampai && sampai >= dari ? sampai : dari;
    const libKantor = new Set(k.liburKantor.map((l) => l.tanggal));
    const semuaHari = hariAntara(dari, akhir).slice(0, 62);
    const hari = semuaHari.filter((d) => kerja(d) && !libKantor.has(d));
    const sasaran = aktif.filter((u) => untuk === 'semua' || (untuk === 'tim' ? timPilih.has(u.tim) : orangPilih.has(u.id)));
    const ada = new Set(k.kerjaJarak.map((x) => x.pegawai + '|' + x.tanggal));
    const baru = hari.flatMap((d) => sasaran.filter((u) => !ada.has(u.id + '|' + d)).map((u) => ({ pegawai: u.id, tanggal: d })));
    const lewat = hari.length * sasaran.length - baru.length;
    const cepat = (a: string, b = '') => { setDari(a); setSampai(b); };
    async function terapkan() {
      if (!hari.length) return toast('Rentang itu tidak punya hari kerja');
      if (!sasaran.length) return toast('Pilih dulu siapa yang WFH/WFA');
      if (!baru.length) return toast('Semuanya sudah tercatat');
      setSibuk(true);
      const label = (hari.length > 1 ? tglPanjang(hari[0]) + ' sampai ' + tglPanjang(hari[hari.length - 1]) : tglPanjang(hari[0]));
      const ok = await jalan(`Menetapkan ${jenis} ${label} untuk ${new Set(baru.map((x) => x.pegawai)).size} orang`, async () => {
        for (let i = 0; i < baru.length; i += 25) await Promise.all(baru.slice(i, i + 25).map((x) => pb.collection('kerja_jarak').create({ ...x, jenis, ket: ket.trim() })));
      });
      setSibuk(false); if (ok) { setKet(''); setSampai(''); }
    }
    // kelompokkan catatan: tanggal + jenis + keterangan
    const grup = new Map<string, { tanggal: string; jenis: string; ket: string; baris: typeof k.kerjaJarak }>();
    for (const x of k.kerjaJarak) { const kunci = x.tanggal + '|' + x.jenis + '|' + x.ket; if (!grup.has(kunci)) grup.set(kunci, { tanggal: x.tanggal, jenis: x.jenis, ket: x.ket, baris: [] }); grup.get(kunci)!.baris.push(x); }
    const semuaGrup = [...grup.entries()].sort((a, b) => a[1].tanggal.localeCompare(b[1].tanggal));
    const mendatang = semuaGrup.filter(([, g]) => g.tanggal >= hi), lalu = semuaGrup.filter(([, g]) => g.tanggal < hi).reverse();
    const hapus = (rs: typeof k.kerjaJarak, label: string) => jalan('Mencabut ' + label, () => Promise.all(rs.map((r) => pb.collection('kerja_jarak').delete(r.id))));
    const Grup = ({ kunci, g }: { kunci: string; g: (typeof semuaGrup)[number][1] }) => {
      const d = pd(g.tanggal), terbuka = buka.has(kunci), nama2 = g.baris.map((r) => nama(r.pegawai)).filter(Boolean).sort((a, b) => a.localeCompare(b, 'id'));
      return (
        <li className="adm-jg">
          <span className="adm-tgl"><b>{d.getDate()}</b><small>{BULAN_P[d.getMonth()]} {d.getFullYear()}</small></span>
          <button className="adm-jg-t" onClick={() => setBuka((s) => ubah(s, kunci, !terbuka))} aria-expanded={terbuka}>
            <b>{HARIL[d.getDay()]} <span className={'adm-badge ' + (g.jenis === 'WFH' ? 'r-ketua' : 'r-kabag')}>{g.jenis}</span></b>
            <small>{g.baris.length} orang{g.ket ? ', ' + g.ket : ''}{!terbuka ? ': ' + nama2.slice(0, 3).join(', ') + (nama2.length > 3 ? ' dan ' + (nama2.length - 3) + ' lainnya' : '') : ''}</small>
          </button>
          <button className="adm-ik" title="Cabut semua" aria-label={'Cabut ' + g.jenis + ' ' + tglPanjang(g.tanggal)} onClick={() => hapus(g.baris, g.jenis + ' ' + tglPanjang(g.tanggal))}><Trash2 size={16} /></button>
          {terbuka && <ul className="adm-jg-isi">{g.baris.map((r) => <li key={r.id}><Avatar nama={nama(r.pegawai) || '?'} ukuran={22} />{nama(r.pegawai)}<button aria-label={'Cabut ' + nama(r.pegawai)} onClick={() => hapus([r], g.jenis + ' ' + nama(r.pegawai))}><X size={13} /></button></li>)}</ul>}
        </li>
      );
    };
    const daftarOrang = aktif.filter((u) => !q || (u.name + ' ' + u.jabatan).toLowerCase().includes(q.toLowerCase())).sort(urutPeran);
    return (
      <>
        <p className="adm-info">Penanda lokasi kerja per tanggal, misalnya sesudah libur Nataru atau Idul Fitri, atau WFH dadakan. WFH/WFA tidak mengurangi target jam dan tidak mengubah hitungan lembur.</p>
        <div className="adm-jf">
          <div className="adm-card adm-steps">
            <section className="adm-step">
              <h3><i>1</i>Jenis</h3>
              <div className="adm-opsi dua" role="radiogroup" aria-label="Jenis">
                {([['WFH', 'Dari rumah', <House size={20} key="h" />], ['WFA', 'Dari mana saja', <MapPin size={20} key="m" />]] as const).map(([j, sub, ik]) => (
                  <button key={j} role="radio" aria-checked={jenis === j} className={'adm-kartu' + (jenis === j ? ' on' : '') + ' j-' + j} onClick={() => setJenis(j)}>
                    <span className="adm-kartu-ik">{ik}</span><span><b>{j}</b><small>{sub}</small></span><Check size={16} className="adm-cek" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </section>
            <section className="adm-step">
              <h3><i>2</i>Tanggal</h3>
              <div className="adm-rentang">
                <label><span className="adm-lab">Dari</span><Tanggal aria-label="Dari tanggal" value={dari} onChange={(e) => setDari(e.target.value)} /></label>
                <ArrowRight size={16} className="adm-pan" aria-hidden="true" />
                <label><span className="adm-lab">Sampai <em>(boleh kosong)</em></span><Tanggal aria-label="Sampai tanggal (boleh kosong)" value={sampai} min={dari} onChange={(e) => setSampai(e.target.value)} /></label>
                {sampai && <button className="link" onClick={() => setSampai('')}>Satu hari saja</button>}
              </div>
              <div className="adm-chips2" aria-label="Pilihan cepat"><button onClick={() => cepat(hi)}>Hari ini</button><button onClick={() => cepat(addD(hi, 1))}>Besok</button><button onClick={() => { const s2 = monday(addD(hi, 7)); cepat(s2, addD(s2, 4)); }}>Pekan depan</button></div>
              <ul className="adm-hari" aria-label="Hari yang dicakup">
                {semuaHari.slice(0, 24).map((d) => { const alasan = !kerja(d) ? 'Akhir pekan' : libKantor.has(d) ? 'Libur: ' + (k.liburKantor.find((l) => l.tanggal === d)?.ket || 'libur kantor') : ''; const dd = pd(d); return (
                  <li key={d} className={alasan ? 'lewat' : 'ok'} title={alasan || 'Hari kerja'}><small>{HARI[dd.getDay()]}</small><b>{dd.getDate()}</b></li>
                ); })}
                {semuaHari.length > 24 && <li className="lebih">+{semuaHari.length - 24}</li>}
              </ul>
              <p className="adm-petunjuk">{hari.length ? <><b>{hari.length}</b> hari kerja dicakup.{semuaHari.length > hari.length ? ' Akhir pekan dan libur kantor dilewati otomatis.' : ''}</> : 'Rentang ini tidak punya hari kerja.'}</p>
            </section>
            <section className="adm-step">
              <h3><i>3</i>Siapa yang WFH/WFA</h3>
              <div className="adm-opsi tiga" role="radiogroup" aria-label="Berlaku untuk">
                {([['semua', 'Semua pegawai', aktif.length + ' orang aktif', <Users size={18} key="a" />], ['tim', 'Per tim', 'Pilih satu atau beberapa tim', <Building2 size={18} key="b" />], ['orang', 'Pilih orang', 'Tentukan satu per satu', <UserCheck size={18} key="c" />]] as const).map(([v, t, sub, ik]) => (
                  <button key={v} role="radio" aria-checked={untuk === v} className={'adm-kartu kecil' + (untuk === v ? ' on' : '')} onClick={() => setUntuk(v)}>
                    <span className="adm-kartu-ik">{ik}</span><span><b>{t}</b><small>{sub}</small></span>
                  </button>
                ))}
              </div>
              {untuk === 'tim' && <div className="adm-pilih-tim">{k.tim.map((t) => <label key={t.id} className={timPilih.has(t.id) ? 'on' : ''}><input type="checkbox" checked={timPilih.has(t.id)} onChange={(e) => setTimPilih((s2) => ubah(s2, t.id, e.target.checked))} />{t.nama}<small>{aktif.filter((u) => u.tim === t.id).length}</small></label>)}</div>}
              {untuk === 'orang' && <div className="adm-pilih-orang">
                <div className="adm-po-bar"><label className="adm-cari"><Search size={16} aria-hidden="true" /><input type="search" aria-label="Cari pegawai" placeholder="Cari nama atau jabatan" value={q} onChange={(e) => setQ(e.target.value)} /></label>
                  <button className="link" onClick={() => setOrangPilih(new Set([...orangPilih, ...daftarOrang.map((u) => u.id)]))}>Pilih yang tampil</button>{orangPilih.size > 0 && <button className="link" onClick={() => setOrangPilih(new Set())}>Kosongkan ({orangPilih.size})</button>}</div>
                <ul>{daftarOrang.map((u) => <li key={u.id}><label><input type="checkbox" checked={orangPilih.has(u.id)} onChange={(e) => setOrangPilih((s2) => ubah(s2, u.id, e.target.checked))} /><Avatar nama={u.name} ukuran={26} /><span><b>{u.name}</b><small>{u.jabatan}</small></span></label></li>)}</ul>
              </div>}
            </section>
            <section className="adm-step">
              <h3><i>4</i>Keterangan <em>(boleh kosong)</em></h3>
              <input id="kj-ket" className="adm-in kotak" aria-label="Keterangan" placeholder="Misalnya: sesudah libur Natal dan Tahun Baru" value={ket} onChange={(e) => setKet(e.target.value)} maxLength={120} />
              <div className="adm-chips2" aria-label="Contoh keterangan">{['Sesudah libur Nataru', 'Sesudah libur Idul Fitri', 'WFH dadakan'].map((t) => <button key={t} onClick={() => setKet(t)}>{t}</button>)}</div>
            </section>
          </div>
          <div className="adm-card adm-sum" role="region" aria-label="Ringkasan">
            <h3>Ringkasan</h3>
            <dl>
              <div><dt>Jenis</dt><dd><span className={'jrk ' + jenis} style={{ marginLeft: 0 }}>{jenis}</span> {jenis === 'WFH' ? 'Dari rumah' : 'Dari mana saja'}</dd></div>
              <div><dt>Tanggal</dt><dd>{hari.length ? (hari.length > 1 ? tglPendek(hari[0]) + ' sampai ' + tglPendek(hari[hari.length - 1]) : tglPanjang(hari[0])) : '-'}<small>{hari.length} hari kerja</small></dd></div>
              <div><dt>Orang</dt><dd>{sasaran.length} orang<small>{untuk === 'semua' ? 'Semua pegawai aktif' : untuk === 'tim' ? timPilih.size + ' tim dipilih' : orangPilih.size + ' dipilih manual'}</small></dd></div>
              {ket.trim() && <div><dt>Keterangan</dt><dd>{ket.trim()}</dd></div>}
            </dl>
            <div className="adm-total"><b>{baru.length}</b><span>catatan baru{lewat > 0 ? ', ' + lewat + ' sudah ada dan dilewati' : ''}</span></div>
            {!hari.length && <p className="adm-peringatan"><TriangleAlert size={14} aria-hidden="true" />Tidak ada hari kerja di rentang ini.</p>}
            {hari.length > 0 && !sasaran.length && <p className="adm-peringatan"><TriangleAlert size={14} aria-hidden="true" />Pilih dulu siapa yang WFH/WFA.</p>}
            {hari.length > 0 && sasaran.length > 0 && !baru.length && <p className="adm-peringatan"><TriangleAlert size={14} aria-hidden="true" />Semuanya sudah tercatat.</p>}
            <button className="btn-primary adm-terap" disabled={sibuk || !baru.length} onClick={terapkan}>{sibuk ? 'Menyimpan…' : 'Terapkan ' + jenis}</button>
          </div>
        </div>
        <div className="adm-card">
          <h3><CalendarDays size={16} aria-hidden="true" />Mendatang dan hari ini</h3>
          {mendatang.length ? <ul className="adm-list libur">{mendatang.map(([kk, g]) => <Grup key={kk} kunci={kk} g={g} />)}</ul> : <Kosong ikon={<Laptop size={22} />} judul="Belum ada jadwal WFH/WFA" teks="Atur lewat formulir di atas." />}
          {lalu.length > 0 && <><button className="link adm-riw" onClick={() => setRiwayat(!riwayat)}>{riwayat ? 'Sembunyikan riwayat' : 'Lihat riwayat (' + lalu.length + ')'}</button>{riwayat && <ul className="adm-list libur lalu">{lalu.map(([kk, g]) => <Grup key={kk} kunci={kk} g={g} />)}</ul>}</>}
        </div>
      </>
    );
  }

  let isiDlg: ReactNode = null;
  if (dlg?.jenis === 'ubah') isiDlg = <FormPegawai u={dlg.u} key={dlg.u?.id || 'baru'} />;
  else if (dlg?.jenis === 'sandi') isiDlg = <>
    <div className="adm-dh"><span className="adm-dh-ik"><KeyRound size={20} /></span><div><h2>Sandi sementara</h2><p>{dlg.nama}</p></div></div>
    <div className="sandi mono">{dlg.sandi}</div>
    <p className="hint">Tampil sekali saja. Sampaikan langsung ke orangnya. Saat masuk pertama kali ia wajib menggantinya.</p>
    <div className="kaki"><button className="btn-ghost" onClick={() => navigator.clipboard?.writeText(dlg.sandi).then(() => toast('Sandi disalin'))}>Salin</button><button className="btn-primary" onClick={() => setDlg(null)}>Sudah saya catat</button></div></>;
  else if (dlg?.jenis === 'reset') isiDlg = <>
    <div className="adm-dh"><span className="adm-dh-ik"><KeyRound size={20} /></span><div><h2>Reset sandi {dlg.u.name}?</h2><p>Sandi lamanya langsung tidak berlaku.</p></div></div>
    <div className="kaki"><button className="btn-ghost" onClick={() => setDlg(null)}>Batal</button><button className="btn-primary" onClick={() => reset(dlg.u)}>Reset sandi</button></div></>;
  else if (dlg?.jenis === 'atasan') isiDlg = <>
    <div className="adm-dh"><span className="adm-dh-ik bahaya"><UserCog size={20} /></span><div><h2>{dlg.u.name} masih atasan {dlg.b.length} orang</h2><p>Pindahkan dulu atasan langsung mereka.</p></div></div>
    <ul className="adm-chips">{dlg.b.map((x) => <li key={x.id}><Avatar nama={x.name} ukuran={22} />{x.name}</li>)}</ul>
    <div className="kaki"><button className="btn-primary" onClick={() => setDlg(null)}>Mengerti</button></div></>;
  else if (dlg?.jenis === 'hapusTim') isiDlg = <HapusTim t={dlg.t} />;
  else if (dlg?.jenis === 'impor') isiDlg = <ImporLibur tahun={dlg.tahun} key={dlg.tahun} />;

  const hitung: Record<keyof typeof TAB, number | null> = { pegawai: aktif.length, tim: k.tim.length, libur: k.liburKantor.length, jarak: new Set(k.kerjaJarak.filter((x) => x.tanggal >= hariIni()).map((x) => x.tanggal)).size || null, aturan: null, log: null };
  return (
    <>
      <div className="head"><div><p className="eyebrow">Akun, struktur, dan aturan kantor. Admin tidak menyetujui kegiatan.</p><h1>Kelola pegawai</h1></div></div>
      <div className="tabs adm-tabs" role="group" aria-label="Bagian">
        {(Object.keys(TAB) as (keyof typeof TAB)[]).map((t) => <button key={t} className={tab === t ? 'on' : ''} aria-pressed={tab === t} aria-current={tab === t ? 'page' : undefined} onClick={() => setTab(t)}><span className="adm-ti" aria-hidden="true">{TAB_IKON[t]}</span><span className="adm-tl">{TAB[t]}</span>{hitung[t] !== null && <span className="adm-n">{hitung[t]}</span>}</button>)}
      </div>
      <div className="adm-isi" key={tab}>
        {tab === 'pegawai' && Pegawai()}
        {tab === 'tim' && TimTab()}
        {tab === 'libur' && LiburTab()}
        {tab === 'jarak' && <JarakTab />}
      {tab === 'aturan' && <AturanTab />}
        {tab === 'log' && <LogTab />}
      </div>
      <dialog ref={ref} className="adm-dlg" onClose={() => setDlg(null)} aria-label="Dialog kelola pegawai">{isiDlg}</dialog>
    </>
  );
}
