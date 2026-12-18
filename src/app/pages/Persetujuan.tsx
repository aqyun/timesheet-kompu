// Persetujuan atasan, dipindah dari mockup/persetujuan-atasan.html.
// Lingkup sama dengan aturan server: bawahan langsung, bawahan dari bawahan (intervensi), dan tim yang dia Plh-kan.
import { CalendarDays, Check, ChevronLeft, ChevronRight, CircleCheck, Clock, Hourglass, Link2, Paperclip, RotateCcw, Search, Timer, TriangleAlert, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { Fragment, useCallback, useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { dlabel, fmt, jam, hariIni, lemburHari, m2d, t2m } from '../hitung.ts';
import { Konteks, PanelFilter, useTanggal } from '../panelFilter.tsx';
import { CAT, fileUrl, keKg, lingkup, namaTim, pb, pesan, salahSatu, useKantor, type Kg, type St, type User } from '../pb.ts';
import { Avatar, kabarUbah, toast, urutPeran, warnaTim } from '../ui.tsx';

const TAB: Partial<Record<St, string>> = { diajukan: 'Menunggu keputusan', revisi: 'Menunggu perbaikan', disetujui: 'Sudah disetujui' };

// Kartu didefinisikan di dalam render; tanpa pembungkus stabil ia ikut remount tiap render dan klik yang jatuh di antaranya hilang
const KartuSlot: { f: (p: any) => any } = { f: () => null };
const KartuStabil = (p: any) => KartuSlot.f(p);

export default function Persetujuan() {
  const k = useKantor(), me = k.me, cakup = lingkup(k), awalBulan = hariIni().slice(0, 8) + '01';
  const [l, setL] = useState<Kg[] | null>(null);
  const [pres, setPres] = useState<Record<string, number>>({});
  const [tab, setTab] = useState<St>('diajukan');
  const [yakin, setYakin] = useState('');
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
  const [cari, setCari] = useState('');
  const [jalur, setJalur] = useState<string[]>([]);
  const tt = useTanggal();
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
  const cr = cari.trim().toLowerCase();
  const baseKg = l.filter((x) => x.status === tab && (!lemSaja || x.lembur) && (!cr || (k.byId.get(x.pegawai)?.name || '').toLowerCase().includes(cr)));
  const f = l.filter((x) => x.status === tab && (!lemSaja || x.lembur) && (!cr || (k.byId.get(x.pegawai)?.name || '').toLowerCase().includes(cr)) && tt.cocok(x.tanggal));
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

  // setujui sekaligus: ajuan lembur dilewati karena foto timestamp perlu dilihat satu per satu
  async function setujuiBanyak(xs: Kg[]) {
    setYakin('');
    try {
      let n2 = 0;
      for (const x of xs) {
        const kini = await pb.collection('kegiatan').getOne(x.id);
        if (kini.status !== 'diajukan') continue;
        await ubah(x, 'disetujui', ''); n2++;
      }
      toast(n2 + ' ajuan disetujui');
    } catch (e) { toast(pesan(e)); }
    await muat(); kabarUbah();
  }
  const baris = (x: Kg) => {
    const pemutus = x.oleh && x.oleh !== me.id ? nama(x.oleh) : '';
    const bukti = (x.url ? [<a key="u" href={x.url} target="_blank" rel="noopener noreferrer"><Link2 size={13} />{x.url.replace(/^https?:\/\//, '').slice(0, 42)}</a>] : []).concat(x.bukti.map((b) => <a key={b} href={fileUrl(x, b)} target="_blank" rel="noopener noreferrer"><Paperclip size={13} />{b}</a>));
    return (
      <article className={'pj-req k-' + x.kategori} key={x.id}>
        <div className="pj-req-atas">
          <span className={'pill p-' + x.kategori}>{CAT[x.kategori]}</span>
          {x.lembur && <span className="pill p-lembur">Lembur</span>}
          {ulang(x) && <span className="pill p-revisi">Diajukan ulang</span>}
          <span className="pj-waktu"><span><Clock size={13} />{m2d(x.s)} - {m2d(x.e)}</span><b>{fmt(x.e - x.s)}</b></span>
        </div>
        <h4>{x.judul}</h4>
        {x.uraian && <p className="pj-uraian">{x.uraian}</p>}
        {x.kendala && <p className="pj-kendala"><TriangleAlert size={14} /><span><b>Kendala</b> {x.kendala}</span></p>}
        <div className="pj-bukti">{bukti.length ? bukti : <span className="kosong"><Paperclip size={13} />Bukti tidak dilampirkan</span>}</div>
        {ulang(x) && <p className="pj-catatan lama"><b>Catatan sebelumnya</b>{x.catatan}</p>}
        {x.lembur && <div className="pj-lembur">
          <div><b>Lembur hari itu {lemburJam(x)} jam</b><small>{pres[x.pegawai + x.tanggal] != null ? 'Presensi masuk ' + m2d(pres[x.pegawai + x.tanggal]) : x.lanjut ? 'Sambungan dari hari sebelumnya' : 'Tanpa data presensi'}</small></div>
          {x.foto_lembur.length ? <div className="pj-foto">{x.foto_lembur.map((b) => <a key={b} href={fileUrl(x, b)} target="_blank" rel="noopener noreferrer"><img src={fileUrl(x, b)} alt={'Timestamp ' + x.judul} /></a>)}</div> : <span className="pj-tanpa-foto"><TriangleAlert size={13} />Belum ada foto timestamp</span>}
        </div>}
        <div className="pj-aksi">
          {x.status === 'diajukan' ? (catat.has(x.id) ? <div className="pj-revisi">
            <textarea rows={2} autoFocus aria-label={'Catatan untuk ' + nama(x.pegawai)} placeholder="Tulis apa yang perlu diperbaiki" value={tulis[x.id] || ''} onChange={(e) => setTulis({ ...tulis, [x.id]: e.target.value })} />
            <div className="err" role="alert">{err[x.id]}</div>
            <div className="pj-btn"><button className="btn-ghost" onClick={() => { const n2 = new Set(catat); n2.delete(x.id); setCatat(n2); }}>Batal</button><button className="btn-primary pj-rev" onClick={() => putus(x, 'revisi')}><RotateCcw size={15} />Kirim revisi</button></div>
          </div> : <div className="pj-btn">
            <button className="btn-ghost pj-minta" onClick={() => setCatat(new Set(catat).add(x.id))}><RotateCcw size={15} />Minta revisi</button>
            <button className="btn-primary pj-setuju" onClick={() => putus(x, 'disetujui')}><Check size={16} />Setujui</button>
          </div>) : <div className="pj-putus">
            <div>{x.catatan && <p className="pj-catatan"><b>{pemutus ? 'Catatan ' + pemutus : 'Catatanmu'}</b>{x.catatan}</p>}
              {pemutus && !x.catatan && <small>{x.status === 'disetujui' ? 'Disetujui' : 'Dikembalikan'} oleh {pemutus}</small>}</div>
            <button className="btn-ghost" onClick={() => batal(x)}>{x.status === 'revisi' ? 'Tarik permintaan revisi' : 'Batalkan persetujuan'}</button>
          </div>}
        </div>
      </article>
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
  const TS: Record<string, { ik: ReactNode; ket: string }> = {
    diajukan: { ik: <Hourglass size={20} />, ket: 'Perlu kamu putuskan' },
    revisi: { ik: <RotateCcw size={20} />, ket: 'Sedang diperbaiki pegawai' },
    disetujui: { ik: <CircleCheck size={20} />, ket: 'Bulan ini' },
  };
  return (
    <>
      <div className="head"><div><p className="eyebrow">Ajuan yang bisa kamu putuskan. Di luar bawahan langsung berarti intervensi.</p><h1>Persetujuan</h1></div></div>
      <div className="pj-stat" role="group" aria-label="Status ajuan">
        {(Object.keys(TAB) as St[]).map((s) => <button key={s} className={'pj-s t-' + s + (tab === s ? ' on' : '')} aria-pressed={tab === s} onClick={() => { setTab(s); setJalur([]); tt.reset(); }}>
          <span className="pj-s-ik">{TS[s].ik}</span><span className="pj-s-n">{n(s)}</span><span className="pj-s-l">{TAB[s]}</span><small>{TS[s].ket}</small>
        </button>)}
      </div>
      <div className="rel-wrap"><div className="rel-main">
      {orang.length ? (() => {
        const bertingkat = me.peran === 'pimpinan';
        const timDari = (id: string) => namaTim(k, k.byId.get(id)) || 'Pimpinan';
        const warnaT = (g: string) => (bertingkat ? warnaTim([...new Set(orang.map(kunci))], g) : warnaTim(k.tim.map((t) => t.nama), g === 'Pimpinan' ? '' : g));
        const kunciAtas = bertingkat ? kunci : timDari;
        // telusur jalur, mundur kalau simpulnya sudah kosong
        let jl = jalur.slice(), kgN = f; const st = { tingkat: 'atas' as 'atas' | 'tim' | 'orang' };
        const pilih = (): boolean => {
          let cur = f, t: 'atas' | 'tim' | 'orang' = 'atas';
          const out: string[] = [];
          if (jl[0]) { cur = cur.filter((x) => kunciAtas(x.pegawai) === jl[0]); out.push(jl[0]); t = bertingkat && jl[0] !== 'Pimpinan' ? 'tim' : 'orang'; }
          if (t === 'tim' && jl[1]) { cur = cur.filter((x) => timDari(x.pegawai) === jl[1]); out.push(jl[1]); t = 'orang'; }
          if (jl.length && !cur.length) return false;
          kgN = cur; st.tingkat = bertingkat ? t : (jl[0] ? 'orang' : 'tim'); jl = out; return true;
        };
        { const ks = [...new Set(f.map((x) => kunciAtas(x.pegawai)))]; if (!jl.length && ks.length === 1) jl = [ks[0]]; }
        while (!pilih()) jl = jl.slice(0, -1);
        const krum: { label: string; ke: number }[] = [{ label: 'Semua ajuan', ke: 0 }, ...jl.map((j, i) => ({ label: j, ke: i + 1 }))];
        const ringk = (kg: Kg[]) => ({ orang: new Set(kg.map((x) => x.pegawai)).size, lem: kg.filter((x) => x.lembur).length, ul: kg.filter(ulang).length, total: kg.reduce((a, x) => a + x.e - x.s, 0), tua: kg.map((x) => x.tanggal).sort()[0] });
        const rg = ringk(kgN), inisial = (g: string) => { const w = g.replace(/^Bagian /, '').split(' ').filter(Boolean); return (w.length === 1 ? (w[0].length <= 4 ? w[0] : w[0].slice(0, 2)) : w.slice(0, 2).map((x) => x[0]).join('')).toUpperCase(); };
        const judulAtas = (g: string) => (g === 'Pimpinan' && jl[0] && jl[0] !== 'Pimpinan' ? 'Kepala bagian' : g.includes(' · ') ? g.split(' · ')[0] : g);
        const Kartu = KartuStabil; KartuSlot.f = ({ judul, sub, warna, isi, onKlik }: { judul: string; sub?: string; warna: string; isi: Kg[]; onKlik: () => void }) => {
          const r2 = ringk(isi);
          return (
            <button className="tim-kartu" style={{ '--gc': warna } as CSSProperties} onClick={onKlik}>
              <span className="tk-atas"><span className="tim-lencana" aria-hidden="true">{inisial(judul)}</span><span className="tk-go" aria-hidden="true"><ChevronRight size={18} /></span></span>
              <span className="tim-n" title={judul}>{judul.replace(/^Bagian /, "")}</span>
              <span className="tk-angka"><span><b>{isi.length}</b><small>ajuan</small></span><span><b>{r2.orang}</b><small>orang</small></span><span><b>{r2.lem}</b><small>lembur</small></span><span><b>{jam(r2.total)}</b><small>jam</small></span></span>
              <span className="tk-nama" title={[...new Set(isi.map((x) => nama(x.pegawai)))].join(', ')}>{(() => { const nn = [...new Set(isi.map((x) => nama(x.pegawai)))]; return nn.slice(0, 3).join(', ') + (nn.length > 3 ? ' +' + (nn.length - 3) + ' lainnya' : ''); })()}</span>
            </button>
          );
        };
        const daftarKunci = (kg: Kg[], fn: (id: string) => string) => [...new Set(kg.map((x) => fn(x.pegawai)))].sort((x, y) => (x === 'Pimpinan' ? -1 : y === 'Pimpinan' ? 1 : x.localeCompare(y, 'id')));
        const orangDi = [...new Set(kgN.map((x) => x.pegawai))].sort((x, y) => urutPeran(U(x), U(y)));
        return (
          <div className="tim-nav pj-nav2" style={{ '--gc': jl.length ? warnaT(jl[0]) : '#4f46e5' } as CSSProperties}>
            <Konteks krum={krum.map((c) => judulAtas(c.label))} ke={(i) => setJalur(jl.slice(0, i))} stat={[{ n: kgN.length, l: 'ajuan' }, { n: new Set(kgN.map((x) => x.pegawai)).size, l: 'orang' }, { n: kgN.filter((x) => x.lembur).length, l: 'lembur' }, { n: jam(kgN.reduce((a2, x) => a2 + x.e - x.s, 0)), l: 'jam' }]} />
            {st.tingkat === 'atas' && <div className="tim-grid" key={'a'}>{daftarKunci(kgN, kunciAtas).map((g) => <Kartu key={g} judul={judulAtas(g)} sub={g.includes(' · ') ? g.split(' · ')[1] : undefined} warna={warnaT(g)} isi={kgN.filter((x) => kunciAtas(x.pegawai) === g)} onKlik={() => setJalur([g])} />)}</div>}
            {st.tingkat === 'tim' && <div className="tim-grid" key={'t' + jl[0]}>{daftarKunci(kgN, timDari).map((g) => <Kartu key={g} judul={judulAtas(g)} warna={warnaT(bertingkat ? jl[0] : g)} isi={kgN.filter((x) => timDari(x.pegawai) === g)} onKlik={() => setJalur(bertingkat ? [jl[0], g] : [g])} />)}</div>}
            {st.tingkat === 'orang' && <div className="pj-orang" key={'o' + jl.join('/')}>{orangDi.map((pg) => {
              const kg = kgN.filter((x) => x.pegawai === pg), r2 = ringk(kg), u = k.byId.get(pg);
              const gc = warnaT(jl[0] || kunciAtas(pg));
              const hariN = new Set(kg.map((x) => x.tanggal)).size;
              return (
                <button className="pj-o" key={pg} style={{ '--gc': gc } as CSSProperties} onClick={() => setDibuka(pg)}>
                  <span className="pj-o-atas"><Avatar nama={nama(pg)} ukuran={46} /><span className="pj-o-nama"><b>{nama(pg)}</b><small>{u?.jabatan || namaTim(k, u)}</small></span>{r2.ul > 0 ? <span className="pj-o-flag ulang">Diajukan ulang</span> : null}</span>
                  <span className="pj-o-stat"><span><b>{kg.length}</b><small>ajuan</small></span><span><b>{hariN}</b><small>tanggal</small></span><span><b>{jam(r2.total)}</b><small>jam</small></span><span className={r2.lem ? 'ada' : ''}><b>{r2.lem}</b><small>lembur</small></span></span>
                  <span className="pj-o-bawah"><small>Lihat rincian per tanggal</small><span className="pj-tinjau">{tab === 'diajukan' ? 'Tinjau' : 'Buka'}<ChevronRight size={16} /></span></span>
                </button>
              );
            })}</div>}
          </div>
        );
      })() : <div className="pj-kosong"><CircleCheck size={34} /><b>{tab === 'diajukan' ? 'Semua ajuan sudah kamu putuskan' : 'Tidak ada ajuan di sini'}</b><small>{tab === 'diajukan' ? 'Tidak ada yang menunggu keputusanmu.' : 'Coba pilih status lain.'}</small></div>}
      </div>
      <PanelFilter t={tt} hitung={(d) => baseKg.filter((x) => x.tanggal === d).length} cari={cari} setCari={setCari}
        ekstra={<button className={'pj-chip' + (lemSaja ? ' on' : '')} aria-pressed={lemSaja} onClick={() => setLemSaja(!lemSaja)}><Timer size={15} />Hanya lembur</button>} />
      </div>
      {dibuka && (() => {
        const kg = f.filter((x) => x.pegawai === dibuka), u = k.byId.get(dibuka);
        const gc = warnaTim(k.tim.map((t) => t.nama), namaTim(k, u) || '');
        if (!kg.length) { queueMicrotask(() => setDibuka(null)); return null; }
        const urutan = grupTim.flatMap((g) => g[1]), i = urutan.indexOf(dibuka);
        return createPortal(
          <div className="modal-latar" onPointerDown={(e) => { if (e.target === e.currentTarget) setDibuka(null); }}>
            <div className="pj-modal" role="dialog" aria-modal="true" aria-label={'Ajuan ' + nama(dibuka)} style={{ '--gc': gc } as CSSProperties}>
              <header className="pj-m-h">
                <Avatar nama={nama(dibuka)} ukuran={48} />
                <div><h2>{nama(dibuka)}</h2><p>{u?.jabatan} <span>{kg.length} kegiatan, {jam(kg.reduce((a, x) => a + x.e - x.s, 0))} jam</span></p></div>
                <div className="pj-m-nav">
                  <button aria-label="Pegawai sebelumnya" disabled={i <= 0} onClick={() => setDibuka(urutan[i - 1])}><ChevronLeft size={18} /></button>
                  <small>{i + 1} / {urutan.length}</small>
                  <button aria-label="Pegawai berikutnya" disabled={i >= urutan.length - 1} onClick={() => setDibuka(urutan[i + 1])}><ChevronRight size={18} /></button>
                </div>
                <button className="tutup" aria-label="Tutup" autoFocus onClick={() => setDibuka(null)}><X size={20} /></button>
              </header>
              <div className="pj-m-isi">{[...new Set(kg.map((x) => x.tanggal))].map((d) => { const hk = kg.filter((x) => x.tanggal === d); return (
                <section className="pj-hari" key={d}>
                  <h3><CalendarDays size={15} />{dlabel(d)}<small>{hk.length} kegiatan, {jam(hk.reduce((a, x) => a + x.e - x.s, 0))} jam</small>
                    {(() => { const bs = hk.filter((x) => x.status === 'diajukan' && !x.lembur); return bs.length > 1 ? (yakin === d
                      ? <span className="pj-yakin"><button className="btn-ghost" onClick={() => setYakin('')}>Batal</button><button className="btn-primary pj-setuju" onClick={() => setujuiBanyak(bs)}><Check size={14} />Ya, setujui {bs.length}</button></span>
                      : <button className="pj-semua" onClick={() => setYakin(d)}><Check size={14} />Setujui {bs.length} sekaligus</button>) : null; })()}
                  </h3>
                  {hk.map(baris)}
                </section>
              ); })}</div>
            </div>
          </div>,
          document.body
        );
      })()}
    </>
  );
}
