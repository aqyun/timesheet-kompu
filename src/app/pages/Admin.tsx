// Kelola pegawai untuk Admin TU, dipindah dari mockup/admin-tu.html.
// Akun tidak pernah dihapus (riwayat kegiatan tetap ada), hanya dinonaktifkan. Setiap perubahan dicatat.
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { m2t, t2m, tglPanjang } from '../hitung.ts';
import { pb, pesan, useKantor, type Peran, type Tim, type User } from '../pb.ts';
import { toast } from '../ui.tsx';
import { Pilih, Tanggal } from '../kontrol.tsx';
import { gantiKetua } from '../struktur.ts';

const BAGIAN: Record<Tim['bagian'], string> = { PPP: 'Pelayanan Publik dan Publikasi', PDHM: 'Pengelolaan Dokumentasi dan Hubungan Media', TU: 'Tata Usaha' };
const PERAN: Record<Peran, string> = { pegawai: 'Pegawai', ketua: 'Ketua Tim', kasubbag: 'Kepala Subbagian', kabag: 'Kepala Bagian', pimpinan: 'Kepala Biro' };
const TAB = { pegawai: 'Pegawai', tim: 'Tim', libur: 'Libur kantor', aturan: 'Aturan jam', log: 'Catatan perubahan' };
type Dlg = { jenis: 'ubah'; u?: User } | { jenis: 'sandi'; nama: string; sandi: string } | { jenis: 'reset'; u: User } | { jenis: 'atasan'; u: User; b: User[] } | { jenis: 'hapusTim'; t: Tim } | null;

// sandi sementara: tampil sekali, tidak disimpan di mana pun selain sebagai hash di PocketBase
const sandiAcak = () => { const h = 'abcdefghjkmnpqrstuvwxyz23456789'; return [...crypto.getRandomValues(new Uint8Array(10))].map((x) => h[x % h.length]).join(''); };

export default function Admin() {
  const k = useKantor(), me = k.me;
  const [tab, setTab] = useState<keyof typeof TAB>('pegawai');
  const [dlg, setDlg] = useState<Dlg>(null);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (!d) return; if (dlg && !d.open) d.showModal(); if (!dlg && d.open) d.close(); }, [dlg]);

  const catat = (aksi: string, detail = '') => pb.collection('catatan_perubahan').create({ oleh: me.id, aksi, detail }).catch(() => {});
  async function jalan(aksi: string, f: () => Promise<unknown>) {
    try { await f(); await catat(aksi); await k.muat(); toast(aksi); return true; } catch (e) { toast(pesan(e)); return false; }
  }
  const nama = (id: string) => k.byId.get(id)?.name || '';
  const aktif = k.users.filter((u) => u.aktif);
  const bawahan = (id: string) => aktif.filter((u) => u.atasan === id);
  const OpsiOrang = ({ kecuali }: { kecuali?: string }) => <><option value="">Belum ditentukan</option>{aktif.filter((u) => u.id !== kecuali).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</>;
  const OpsiTim = ({ kosong = 'Tanpa tim' }) => <><option value="">{kosong}</option>{k.tim.map((t) => <option key={t.id} value={t.id}>{t.nama}</option>)}</>;

  /* ---------- pegawai ---------- */
  const [cari, setCari] = useState(''), [fTim, setFTim] = useState(''), [fStatus, setFStatus] = useState('aktif');
  function Pegawai() {
    const q = cari.toLowerCase();
    const l = k.users.filter((u) => (fStatus === 'semua' || u.aktif === (fStatus === 'aktif')) && (!fTim || u.tim === fTim) && (!q || (u.name + ' ' + u.jabatan + ' ' + u.nip).toLowerCase().includes(q)));
    return (
      <div className="card">
        <div className="alat">
          <input className="grow" type="search" aria-label="Cari nama, jabatan, atau NIP" placeholder="Cari nama, jabatan, atau NIP" value={cari} onChange={(e) => setCari(e.target.value)} />
          <Pilih aria-label="Saring tim" value={fTim} onChange={(e) => setFTim(e.target.value)}><OpsiTim kosong="Semua tim" /></Pilih>
          <Pilih aria-label="Saring status" value={fStatus} onChange={(e) => setFStatus(e.target.value)}><option value="aktif">Aktif</option><option value="nonaktif">Nonaktif</option><option value="semua">Semua</option></Pilih>
          <button className="btn-primary" onClick={() => setDlg({ jenis: 'ubah' })}>Tambah pegawai</button>
        </div>
        {l.map((u) => { const a = k.byId.get(u.atasan); return (
          <div key={u.id} className={'baris' + (u.aktif ? '' : ' nonaktif')}>
            <span><b>{u.name}</b><small>{u.jabatan}{u.admin_tu ? ', Admin TU' : ''}{u.aktif ? '' : ', nonaktif'}</small><small className="mono">{u.nip}</small></span>
            <span>{k.timById.get(u.tim)?.nama || 'Tanpa tim'}<small>{PERAN[u.peran]}</small></span>
            <span><small>Atasan langsung</small>{a ? a.name + (a.aktif ? '' : ' (nonaktif)') : u.peran === 'pimpinan' ? 'Di luar aplikasi' : <b>Belum ada</b>}</span>
            <span className="aksi">{u.aktif && <><button className="btn-ghost" onClick={() => setDlg({ jenis: 'ubah', u })}>Ubah</button><button className="btn-ghost" onClick={() => setDlg({ jenis: 'reset', u })}>Reset sandi</button></>}
              <button className="btn-ghost" onClick={() => status(u)}>{u.aktif ? 'Nonaktifkan' : 'Aktifkan lagi'}</button></span>
          </div>
        ); })}
        {!l.length && <p className="hint">Tidak ada yang cocok.</p>}
      </div>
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
        <h2>{u ? 'Ubah data pegawai' : 'Tambah pegawai'}</h2>
        <div className="isian">
          <label>Nama<input value={f.name} onChange={(e) => set({ name: e.target.value })} autoFocus /></label>
          <label>Jabatan<input value={f.jabatan} onChange={(e) => set({ jabatan: e.target.value })} /></label>
          <label>Peran di aplikasi<Pilih value={f.peran} onChange={(e) => set({ peran: e.target.value as Peran })}>{(Object.keys(PERAN) as Peran[]).map((p) => <option key={p} value={p}>{PERAN[p]}</option>)}</Pilih></label>
          <label>Tim<Pilih value={f.tim} onChange={(e) => set({ tim: e.target.value })}><OpsiTim /></Pilih></label>
          <label>Atasan langsung<Pilih value={f.atasan} onChange={(e) => set({ atasan: e.target.value })}><OpsiOrang kecuali={u?.id} /></Pilih></label>
          <label>NIP (dipakai sebagai username)<input inputMode="numeric" maxLength={18} placeholder="18 angka" value={f.nip} onChange={(e) => set({ nip: e.target.value.replace(/\D/g, '') })} /></label>
        </div>
        <label className="ck"><input type="checkbox" checked={f.admin_tu} onChange={(e) => set({ admin_tu: e.target.checked })} />Admin TU (boleh mengelola pegawai, tim, libur kantor, dan aturan jam)</label>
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
      <h2>Hapus tim {t.nama}?</h2>
      {a.length ? <><p>{a.length} orang di tim ini harus dipindahkan dulu. Atasan langsung mereka ikut ketua tim tujuan.</p>
        <div className="isian"><label>Pindahkan ke<Pilih value={tujuan} onChange={(e) => setTujuan(e.target.value)}><option value="">Pilih tim</option>{k.tim.filter((x) => x.id !== t.id).map((x) => <option key={x.id} value={x.id}>{x.nama}</option>)}</Pilih></label></div></>
        : <p>Tim ini tidak punya anggota.</p>}
      <div className="err" role="alert">{err}</div>
      <div className="kaki"><button className="btn-ghost" onClick={() => setDlg(null)}>Batal</button><button className="btn-primary" onClick={ok}>Hapus tim</button></div>
    </>;
  }
  const TimTab = () => (
    <div className="card"><p className="hint">Pengganti (Plh) menyetujui kegiatan selama ketua tim berhalangan.</p>
      {k.tim.map((t) => (
        <div className="baris tim-baris" key={t.id}>
          <span><b>{t.nama}</b><small>{anggota(t).filter((u) => u.aktif).length} orang aktif</small>
            <Pilih aria-label={'Bagian ' + t.nama} value={t.bagian} onChange={(e) => setTim(t, 'bagian', e.target.value)}>{(Object.keys(BAGIAN) as Tim['bagian'][]).map((b) => <option key={b} value={b}>{BAGIAN[b]}</option>)}</Pilih></span>
          <span><small>Ketua</small><Pilih aria-label={'Ketua ' + t.nama} value={t.ketua} onChange={(e) => setTim(t, 'ketua', e.target.value)}><OpsiOrang /></Pilih></span>
          <span><small>Pengganti (Plh)</small><Pilih aria-label={'Pengganti ' + t.nama} value={t.plh} onChange={(e) => setTim(t, 'plh', e.target.value)}><OpsiOrang kecuali={t.ketua} /></Pilih></span>
          <span className="aksi"><button className="btn-ghost" onClick={() => setDlg({ jenis: 'hapusTim', t })}>Hapus</button></span>
        </div>
      ))}
      <div className="alat" style={{ marginTop: 12 }}>
        <input className="grow" aria-label="Nama tim baru" placeholder="Nama tim baru" value={timBaru} onChange={(e) => setTimBaru(e.target.value)} />
        <Pilih aria-label="Bagian tim baru" value={bagianBaru} onChange={(e) => setBagianBaru(e.target.value as Tim['bagian'])}>{(Object.keys(BAGIAN) as Tim['bagian'][]).map((b) => <option key={b} value={b}>{BAGIAN[b]}</option>)}</Pilih>
        <button className="btn-ghost" onClick={tambahTim}>Tambah tim</button>
      </div>
    </div>
  );

  /* ---------- libur kantor dan aturan jam ---------- */
  const [lb, setLb] = useState({ tgl: '', jenis: 'Libur nasional', ket: '' });
  function tambahLibur() {
    if (!lb.tgl) return toast('Pilih tanggalnya dulu');
    if (k.liburKantor.some((l) => l.tanggal === lb.tgl)) return toast('Tanggal itu sudah tercatat');
    jalan('Menambah libur kantor ' + tglPanjang(lb.tgl), () => pb.collection('libur').create({ tanggal: lb.tgl, jenis: lb.jenis, ket: lb.ket.trim() })).then((ok) => ok && setLb({ ...lb, tgl: '', ket: '' }));
  }
  const LiburTab = () => (
    <div className="card"><p className="hint">Sekali diisi, berlaku untuk semua pegawai dan mengurangi target jam.</p>
      <div className="alat">
        <Tanggal aria-label="Tanggal" value={lb.tgl} onChange={(e) => setLb({ ...lb, tgl: e.target.value })} />
        <Pilih aria-label="Jenis" value={lb.jenis} onChange={(e) => setLb({ ...lb, jenis: e.target.value })}><option>Libur nasional</option><option>Cuti bersama</option></Pilih>
        <input className="grow" aria-label="Keterangan" placeholder="Keterangan" value={lb.ket} onChange={(e) => setLb({ ...lb, ket: e.target.value })} />
        <button className="btn-primary" onClick={tambahLibur}>Tambah</button>
      </div>
      {k.liburKantor.map((l) => (
        <div className="baris" key={l.id}><span><b>{tglPanjang(l.tanggal)}</b></span><span>{l.jenis}</span><span>{l.ket}</span>
          <span className="aksi"><button className="btn-ghost" onClick={() => jalan('Menghapus libur kantor ' + tglPanjang(l.tanggal), () => pb.collection('libur').delete(l.id))}>Hapus</button></span></div>
      ))}
    </div>
  );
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
    const isi = (label: string, kol: keyof typeof f, type: string) => <label>{label}<input type={type} min={type === 'number' ? 0 : undefined} value={f[kol]} onChange={(e) => setF({ ...f, [kol]: e.target.value })} /></label>;
    return (
      <div className="card"><p className="hint">Dipakai untuk menghitung lembur. Saat Ramadan, ganti jamnya di sini.</p>
        <div className="isian">{isi('Jam masuk', 'masuk', 'time')}{isi('Jam pulang Senin sampai Kamis', 'pulang', 'time')}{isi('Jam pulang Jumat', 'jumat', 'time')}{isi('Toleransi terlambat (menit)', 'tol', 'number')}{isi('Batas lembur hari kerja (jam)', 'maks', 'number')}</div>
        <button className="btn-primary" onClick={simpan}>Simpan aturan</button>
      </div>
    );
  }
  function LogTab() {
    const [l, setL] = useState<{ id: string; aksi: string; oleh: string; created: string }[] | null>(null);
    useEffect(() => { pb.collection('catatan_perubahan').getList(1, 200, { sort: '-created' }).then((r) => setL(r.items as never)).catch((e) => { toast(pesan(e)); setL([]); }); }, []);
    if (!l) return <p className="sub">Memuat…</p>;
    return <div className="card">{l.length ? l.map((x) => (
      <div className="baris" key={x.id}><span><b>{x.aksi}</b></span><span>{nama(x.oleh)}</span><span>{new Date(x.created).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</span><span></span></div>
    )) : <p className="hint">Belum ada perubahan.</p>}</div>;
  }

  let isiDlg: ReactNode = null;
  if (dlg?.jenis === 'ubah') isiDlg = <FormPegawai u={dlg.u} key={dlg.u?.id || 'baru'} />;
  else if (dlg?.jenis === 'sandi') isiDlg = <>
    <h2>Sandi sementara {dlg.nama}</h2><div className="sandi mono">{dlg.sandi}</div>
    <p className="hint">Tampil sekali saja. Sampaikan langsung ke orangnya. Saat masuk pertama kali ia wajib menggantinya.</p>
    <div className="kaki"><button className="btn-primary" onClick={() => setDlg(null)}>Sudah saya catat</button></div></>;
  else if (dlg?.jenis === 'reset') isiDlg = <>
    <h2>Reset sandi {dlg.u.name}?</h2><p>Sandi lamanya langsung tidak berlaku.</p>
    <div className="kaki"><button className="btn-ghost" onClick={() => setDlg(null)}>Batal</button><button className="btn-primary" onClick={() => reset(dlg.u)}>Reset sandi</button></div></>;
  else if (dlg?.jenis === 'atasan') isiDlg = <>
    <h2>{dlg.u.name} masih atasan {dlg.b.length} orang</h2><p>Pindahkan dulu atasan langsung mereka: {dlg.b.map((x) => x.name).join(', ')}.</p>
    <div className="kaki"><button className="btn-primary" onClick={() => setDlg(null)}>Mengerti</button></div></>;
  else if (dlg?.jenis === 'hapusTim') isiDlg = <HapusTim t={dlg.t} />;

  return (
    <>
      <div className="head"><div><p className="sub">Akun, struktur, dan aturan kantor. Admin tidak menyetujui kegiatan.</p><h1>Kelola pegawai</h1></div></div>
      <div className="tabs" role="group" aria-label="Bagian">
        {(Object.keys(TAB) as (keyof typeof TAB)[]).map((t) => <button key={t} className={tab === t ? 'on' : ''} aria-pressed={tab === t} onClick={() => setTab(t)}>{TAB[t]}</button>)}
      </div>
      {tab === 'pegawai' && Pegawai()}
      {tab === 'tim' && TimTab()}
      {tab === 'libur' && LiburTab()}
      {tab === 'aturan' && <AturanTab />}
      {tab === 'log' && <LogTab />}
      <dialog ref={ref} onClose={() => setDlg(null)} aria-label="Dialog kelola pegawai">{isiDlg}</dialog>
    </>
  );
}
