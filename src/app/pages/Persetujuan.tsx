// Persetujuan atasan, dipindah dari mockup/persetujuan-atasan.html.
// Lingkup sama dengan aturan server: bawahan langsung, bawahan dari bawahan (intervensi), dan tim yang dia Plh-kan.
import { useCallback, useEffect, useState } from 'react';
import { dlabel, fmt, hariIni, lemburHari, m2d, t2m } from '../hitung.ts';
import { CAT, fileUrl, keKg, lingkup, pb, pesan, salahSatu, useKantor, type Kg, type St } from '../pb.ts';
import { kabarUbah, toast } from '../ui.tsx';

const TAB: Partial<Record<St, string>> = { diajukan: 'Menunggu keputusan', revisi: 'Menunggu perbaikan', disetujui: 'Sudah disetujui' };

export default function Persetujuan() {
  const k = useKantor(), me = k.me, cakup = lingkup(k), awalBulan = hariIni().slice(0, 8) + '01';
  const [l, setL] = useState<Kg[] | null>(null);
  const [pres, setPres] = useState<Record<string, number>>({});
  const [tab, setTab] = useState<St>('diajukan');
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
  // lembur dan ajuan ulang tetap diperiksa satu per satu
  async function setujuiSemua(p: string) {
    const daftar = l!.filter((x) => x.pegawai === p && x.status === 'diajukan' && !x.lembur && !ulang(x));
    try { await Promise.all(daftar.map((x) => ubah(x, 'disetujui', (tulis[x.id] || '').trim()))); toast(daftar.length + ' kegiatan disetujui'); }
    catch (e) { toast(pesan(e)); }
    await muat(); kabarUbah();
  }
  async function batal(x: Kg) {
    try { await ubah(x, 'diajukan', ''); toast('Kembali ke antrean'); } catch (e) { toast(pesan(e)); }
    await muat(); kabarUbah();
  }

  const baris = (x: Kg) => {
    const pemutus = x.oleh && x.oleh !== me.id ? nama(x.oleh) : '';
    return (
      <div className="req" key={x.id}>
        <div>
          <b className="t">{x.judul}</b>
          <p>{dlabel(x.tanggal)}, {m2d(x.s)} – {m2d(x.e)} ({fmt(x.e - x.s)})</p>
          <div className="tags"><span className={'pill p-' + x.kategori}>{CAT[x.kategori]}</span>{x.lembur && <span className="pill p-lembur">Lembur</span>}{ulang(x) && <span className="pill p-revisi">Diajukan ulang</span>}</div>
          {x.uraian && <p>{x.uraian}</p>}
          {x.kendala && <p><b>Kendala:</b> {x.kendala}</p>}
          <p>Bukti: {x.url || x.bukti.length ? <>
            {x.url && <a href={x.url} target="_blank" rel="noopener noreferrer">{x.url}</a>}
            {x.bukti.map((b, i) => <span key={b}>{x.url || i ? ', ' : ''}<a href={fileUrl(x, b)} target="_blank" rel="noopener noreferrer">{b}</a></span>)}
          </> : 'tidak dilampirkan'}</p>
          {ulang(x) && <p>Catatan sebelumnya: {x.catatan}</p>}
          {x.lembur && <>
            <p>Lembur hari itu {lemburJam(x)} jam{pres[x.pegawai + x.tanggal] != null ? ', presensi masuk ' + m2d(pres[x.pegawai + x.tanggal]) : x.lanjut ? ', sambungan dari hari sebelumnya' : ''}</p>
            {x.foto_lembur.length ? x.foto_lembur.map((b) => <a key={b} href={fileUrl(x, b)} target="_blank" rel="noopener noreferrer"><img src={fileUrl(x, b)} alt={'Timestamp ' + x.judul} /></a>) : <p><b>Belum ada foto timestamp.</b></p>}
          </>}
        </div>
        <div>
          {x.status === 'diajukan' ? <>
            <textarea rows={2} aria-label={'Catatan untuk ' + nama(x.pegawai)} placeholder="Catatan (wajib kalau minta revisi)" value={tulis[x.id] || ''} onChange={(e) => setTulis({ ...tulis, [x.id]: e.target.value })} />
            <div className="err" role="alert">{err[x.id]}</div>
            <div className="act"><button className="btn-ghost" onClick={() => putus(x, 'revisi')}>Minta revisi</button><button className="btn-primary" onClick={() => putus(x, 'disetujui')}>Setujui</button></div>
          </> : <>
            {x.catatan && <p><b>{pemutus ? 'Catatan ' + pemutus : 'Catatanmu'}:</b> {x.catatan}</p>}
            {pemutus && !x.catatan && <p>{x.status === 'disetujui' ? 'Disetujui' : 'Dikembalikan'} oleh {pemutus}</p>}
            <div className="act"><button className="btn-ghost" onClick={() => batal(x)}>{x.status === 'revisi' ? 'Tarik permintaan revisi' : 'Batalkan persetujuan'}</button></div>
          </>}
        </div>
      </div>
    );
  };

  return (
    <>
      <p className="sub">Ajuan yang bisa kamu putuskan. Di luar bawahan langsung berarti intervensi.</p>
      <h1>Persetujuan</h1>
      <div className="tools">
        <div className="tabs" role="group" aria-label="Status ajuan">
          {(Object.keys(TAB) as St[]).map((s) => <button key={s} className={tab === s ? 'on' : ''} aria-pressed={tab === s} onClick={() => setTab(s)}>{TAB[s]} ({n(s)})</button>)}
        </div>
        <label className="ck"><input type="checkbox" checked={lemSaja} onChange={(e) => setLemSaja(e.target.checked)} />Hanya lembur</label>
      </div>
      {orang.length ? orang.map((p) => {
        const kg = f.filter((x) => x.pegawai === p), biasa = kg.filter((x) => !x.lembur && !ulang(x));
        return (
          <div className="card who" key={p}>
            <div className="cardhead">
              <h2>{nama(p)}, {kg.length} kegiatan{!cakup.langsung.some((u) => u.id === p) && <> <span className="pill p-draf">bukan bawahan langsung</span></>}</h2>
              {tab === 'diajukan' && biasa.length > 1 && <button className="btn-ghost" onClick={() => setujuiSemua(p)}>Setujui {biasa.length} kegiatan biasa</button>}
            </div>
            {kg.map(baris)}
          </div>
        );
      }) : <p className="sub">Tidak ada ajuan di sini.</p>}
    </>
  );
}
