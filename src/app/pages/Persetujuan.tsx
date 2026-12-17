// Persetujuan atasan, dipindah dari mockup/persetujuan-atasan.html.
// Lingkup sama dengan aturan server: bawahan langsung, bawahan dari bawahan (intervensi), dan tim yang dia Plh-kan.
import { CalendarDays, Check, ChevronRight, Clock, Paperclip, RotateCcw, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { dlabel, fmt, hariIni, jam, lemburHari, m2d, t2m } from '../hitung.ts';
import { CAT, fileUrl, keKg, lingkup, namaTim, pb, pesan, salahSatu, useKantor, type Kg, type St, type User } from '../pb.ts';
import { Avatar, kabarUbah, toast, urutPeran, warnaTim } from '../ui.tsx';

const TAB: Partial<Record<St, string>> = { diajukan: 'Menunggu keputusan', revisi: 'Menunggu perbaikan', disetujui: 'Sudah disetujui' };

export default function Persetujuan() {
  const k = useKantor(), me = k.me, cakup = lingkup(k), awalBulan = hariIni().slice(0, 8) + '01';
  const [l, setL] = useState<Kg[] | null>(null);
  const [pres, setPres] = useState<Record<string, number>>({});
  const [tab, setTab] = useState<St>('diajukan');
  const [catat, setCatat] = useState<Set<string>>(new Set());
  const [dibuka, setDibuka] = useState<string | null>(null);
  useEffect(() => {
    if (!dibuka) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setDibuka(null);
    document.addEventListener('keydown', k);
    const o = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = o; };
  }, [dibuka]);
  const [lemSaja, setLemSaja] = useState(false);
  const [tulis, setTulis] = useState<Record<string, string>>({});
  const [err, setErr] = useState<Record<string, string>>({});

  const muat = useCallback(async () => {
    const ids = cakup.semua.map((u) => u.id);
    if (!ids.length) return setL([]);
    try {
      const f = salahSatu('pegawai', ids);
      // shortcut: yang sudah disetujui hanya bulan berjalan, seperti di mockup; lembur hari yang sama dari bulan lalu tidak ikut dihitung
      const kg = await pb.collection('kegiatan').getFullList({ filter: `${f} && (status = "diajukan" || status = "revisi" || (status = "disetujui" && tanggal >= "${awalBulan}"))`, sort: '-tanggal,mulai' });
      const lem = kg.filter((x) => x.lembur);
      const ps = lem.length ? await pb.collection('presensi').getFullList({ filter: `${salahSatu('pegawai', [...new Set(lem.map((x) => x.pegawai))])} && tanggal >= "${lem.map((x) => x.tanggal).sort()[0]}"` }) : [];
      setPres(Object.fromEntries(ps.filter((p) => p.masuk).map((p) => [p.pegawai + p.tanggal, t2m(p.masuk)])));
      setL(kg.map(keKg));
    } catch (e) { toast(pesan(e)); setL([]); }
  }, [me.id]);
  useEffect(() => { muat(); }, [muat]);

  if (!cakup.semua.length) return <><h1>Persetujuan</h1><p className="sub">Tidak ada pegawai di bawahmu.</p></>;
  if (!l) return <p className="sub">Memuat ajuan…</p>;

  const n = (s: St) => l.filter((x) => x.status === s).length;
  const f = l.filter((x) => x.status === tab && (!lemSaja || x.lembur));
  const nama = (id: string) => k.byId.get(id)?.name || '';
  const orang = [...new Set(f.map((x) => x.pegawai))].sort((a, b) => nama(a).localeCompare(nama(b)));
  const ulang = (x: Kg) => x.status === 'diajukan' && !!x.catatan; // dikirim lagi setelah diminta revisi
  const lemburJam = (x: Kg) => {
    const p = pres[x.pegawai + x.tanggal];
    return lemburHari(x.tanggal, l.filter((y) => y.pegawai === x.pegawai && y.tanggal === x.tanggal && y.lembur).map((y) => ({ id: y.id, s: y.s, e: y.e, lanjut: y.lanjut })), p, k.aturan).jam;
  };

  async function ubah(x: Kg, status: St, catatan: string) {
    await pb.collection('kegiatan').update(x.id, { status, catatan, oleh: me.id });
  }
  async function putus(x: Kg, status: St) {
    const c = (tulis[x.id] || '').trim();
    if (status === 'revisi' && !c) return setErr({ ...err, [x.id]: 'Tulis dulu apa yang perlu diperbaiki.' });
    try {
      const kini = await pb.collection('kegiatan').getOne(x.id);
      if (kini.status !== 'diajukan') { toast('Ajuan ini sudah berubah'); return muat(); }
      await ubah(x, status, c);
      setTulis(({ [x.id]: _, ...r }) => r); setErr({});
      toast(status === 'revisi' ? 'Dikembalikan untuk direvisi' : 'Disetujui');
    } catch (e) { toast(pesan(e)); }
    await muat(); kabarUbah();
  }
  async function batal(x: Kg) {
    try { await ubah(x, 'diajukan', ''); toast('Kembali ke antrean'); } catch (e) { toast(pesan(e)); }
    await muat(); kabarUbah();
  }

  const baris = (x: Kg) => {
    const pemutus = x.oleh && x.oleh !== me.id ? nama(x.oleh) : '';
    return (
      <div className={'req k-' + x.kategori + (x.lembur ? ' lembur' : '') + (ulang(x) ? ' ulang' : '')} key={x.id}>
        <div>
          <b className="t">{x.judul}</b>
          <div className="meta"><span><CalendarDays size={13} />{dlabel(x.tanggal)}</span><span><Clock size={13} />{m2d(x.s)} – {m2d(x.e)}</span><span className="dur">{fmt(x.e - x.s)}</span></div>
          <div className="tags"><span className={'pill p-' + x.kategori}>{CAT[x.kategori]}</span>{x.lembur && <span className="pill p-lembur">Lembur</span>}{ulang(x) && <span className="pill p-revisi">Diajukan ulang</span>}</div>
          {x.uraian && <p>{x.uraian}</p>}
          {x.kendala && <p><b>Kendala:</b> {x.kendala}</p>}
          <p className="bukti"><Paperclip size={13} />{x.url || x.bukti.length ? <>
            {x.url && <a href={x.url} target="_blank" rel="noopener noreferrer">{x.url}</a>}
            {x.bukti.map((b, i) => <span key={b}>{x.url || i ? ', ' : ''}<a href={fileUrl(x, b)} target="_blank" rel="noopener noreferrer">{b}</a></span>)}
          </> : <span className="kosong">Bukti tidak dilampirkan</span>}</p>
          {ulang(x) && <p>Catatan sebelumnya: {x.catatan}</p>}
          {x.lembur && <>
            <p>Lembur hari itu {lemburJam(x)} jam{pres[x.pegawai + x.tanggal] != null ? ', presensi masuk ' + m2d(pres[x.pegawai + x.tanggal]) : x.lanjut ? ', sambungan dari hari sebelumnya' : ''}</p>
            {x.foto_lembur.length ? x.foto_lembur.map((b) => <a key={b} href={fileUrl(x, b)} target="_blank" rel="noopener noreferrer"><img src={fileUrl(x, b)} alt={'Timestamp ' + x.judul} /></a>) : <p><b>Belum ada foto timestamp.</b></p>}
          </>}
        </div>
        <div>
          {x.status === 'diajukan' ? (catat.has(x.id) ? <>
            <textarea rows={2} autoFocus aria-label={'Catatan untuk ' + nama(x.pegawai)} placeholder="Tulis alasan revisi" value={tulis[x.id] || ''} onChange={(e) => setTulis({ ...tulis, [x.id]: e.target.value })} />
            <div className="err" role="alert">{err[x.id]}</div>
            <div className="act"><button className="btn-ghost" onClick={() => { const n = new Set(catat); n.delete(x.id); setCatat(n); }}>Batal</button><button className="btn-ghost tolak" onClick={() => putus(x, 'revisi')}><RotateCcw size={15} />Kirim revisi</button></div>
          </> : <>
            <div className="act"><button className="btn-ghost tolak" onClick={() => setCatat(new Set(catat).add(x.id))}><RotateCcw size={15} />Minta revisi</button><button className="btn-primary aksi-setuju" onClick={() => putus(x, 'disetujui')}><Check size={16} strokeWidth={2.6} />Setujui</button></div>
          </>) : <>
            {x.catatan && <p><b>{pemutus ? 'Catatan ' + pemutus : 'Catatanmu'}:</b> {x.catatan}</p>}
            {pemutus && !x.catatan && <p>{x.status === 'disetujui' ? 'Disetujui' : 'Dikembalikan'} oleh {pemutus}</p>}
            <div className="act"><button className="btn-ghost" onClick={() => batal(x)}>{x.status === 'revisi' ? 'Tarik permintaan revisi' : 'Batalkan persetujuan'}</button></div>
          </>}
        </div>
      </div>
    );
  };

  const U = (id: string) => k.byId.get(id)!;
  const kabagDari = (id: string) => { let u: User | undefined = k.byId.get(id), n = 0; while (u && u.peran !== 'kabag' && u.atasan && n++ < 6) u = k.byId.get(u.atasan); return u && u.peran === 'kabag' ? u : undefined; };
  // Kepala Biro: dikelompokkan per bagian (Kabag lebih dulu, lalu ketua tim / kasubbag). Lainnya: per tim.
  const kunci = (p: string) => me.peran === 'pimpinan'
    ? (() => { const kb = kabagDari(p); return kb ? kb.jabatan.replace(/^Kepala /, '') + ' · ' + kb.name : 'Pimpinan'; })()
    : namaTim(k, k.byId.get(p)) || 'Pimpinan';
  const grupTim: [string, string[]][] = [...new Set(orang.map(kunci))]
    .sort((a, b) => (a === 'Pimpinan' ? -1 : b === 'Pimpinan' ? 1 : a.localeCompare(b, 'id')))
    .map((g) => [g, orang.filter((p) => kunci(p) === g).sort((x, y) => urutPeran(U(x), U(y)))]);
  return (
    <>
      <p className="sub">Ajuan yang bisa kamu putuskan. Di luar bawahan langsung berarti intervensi.</p>
      <h1>Persetujuan</h1>
      <div className="tools">
        <div className="tabs tabcards" role="group" aria-label="Status ajuan">
          {(Object.keys(TAB) as St[]).map((s) => <button key={s} className={'tabc t-' + s + (tab === s ? ' on' : '')} aria-pressed={tab === s} onClick={() => setTab(s)}><span className="tabc-n">{n(s)}</span><span className="tabc-l">{TAB[s]}</span></button>)}
        </div>
        <label className="ck"><input type="checkbox" checked={lemSaja} onChange={(e) => setLemSaja(e.target.checked)} />Hanya lembur</label>
      </div>
      {orang.length ? grupTim.map(([tn, ps]) => {
        const nKg = ps.reduce((a, p) => a + f.filter((x) => x.pegawai === p).length, 0);
        const warna = me.peran === 'pimpinan' ? warnaTim([...new Set(grupTim.map((g) => g[0]))], tn) : warnaTim(k.tim.map((t) => t.nama), tn === 'Pimpinan' ? '' : tn);
        const isi = <div className="who-grid">{ps.map((p) => {
        const kg = f.filter((x) => x.pegawai === p);
        const totalMenit = kg.reduce((a, x) => a + x.e - x.s, 0), nLembur = kg.filter((x) => x.lembur).length, nUlang = kg.filter(ulang).length;
        const gc = me.peran === 'pimpinan' ? warna : warnaTim(k.tim.map((t) => t.nama), namaTim(k, k.byId.get(p)) || '');
        const u = k.byId.get(p);
        return (
          <div className="card who ringkas" key={p} role="button" tabIndex={0} style={{ '--gc': gc } as CSSProperties} onClick={() => setDibuka(p)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setDibuka(p); } }}>
            <div className="cardhead">
              <Avatar nama={nama(p)} ukuran={42} />
              <h2>{nama(p)}<small className="jml">{u?.jabatan || namaTim(k, u)}</small></h2>
              <span className="jumlah">{kg.length}</span>
              <ChevronRight className="chev" size={20} aria-hidden="true" />
            </div>
            <div className="rs">
              <div className="rs-chips">
                <span>{jam(totalMenit)} jam</span>
                {nLembur > 0 && <span className="c-lembur">{nLembur} lembur</span>}
                {nUlang > 0 && <span className="c-ulang">{nUlang} diajukan ulang</span>}
              </div>
            </div>
          </div>
        );
      })}</div>;
        return grupTim.length > 1 ? (
          <section className="tim-card" key={tn} style={{ '--gc': warna } as CSSProperties}>
            <div className="tim-h"><span className="titik"></span><h3>{tn}</h3><small>{ps.length} orang · {nKg} kegiatan</small></div>
            {isi}
          </section>
        ) : <div key={tn}>{isi}</div>;
      }) : <p className="sub">Tidak ada ajuan di sini.</p>}
      {dibuka && (() => {
        const kg = f.filter((x) => x.pegawai === dibuka), u = k.byId.get(dibuka);
        const gc = warnaTim(k.tim.map((t) => t.nama), namaTim(k, u) || '');
        if (!kg.length) { queueMicrotask(() => setDibuka(null)); return null; }
        return createPortal(
          <div className="modal-latar" onPointerDown={(e) => { if (e.target === e.currentTarget) setDibuka(null); }}>
            <div className="modal-kartu who" role="dialog" aria-modal="true" aria-label={'Ajuan ' + nama(dibuka)} style={{ '--gc': gc } as CSSProperties}>
              <div className="cardhead">
                <Avatar nama={nama(dibuka)} ukuran={42} />
                <h2>{nama(dibuka)}<small className="jml">{kg.length} kegiatan · {jam(kg.reduce((a, x) => a + x.e - x.s, 0))} jam</small></h2>
                <button className="tutup" aria-label="Tutup" autoFocus onClick={() => setDibuka(null)}><X size={20} /></button>
              </div>
              <div className="req-list">{kg.map(baris)}</div>
            </div>
          </div>,
          document.body
        );
      })()}
    </>
  );
}
