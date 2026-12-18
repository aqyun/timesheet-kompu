// Log & Output: siapa mengerjakan apa. Pola halaman sama dengan Persetujuan:
// kartu bagian/tim, kartu orang, rincian di dialog, panel filter di samping.
import { Fragment, useEffect, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { CalendarDays, ChevronLeft, ChevronRight, ExternalLink, Layers, Timer, Users, X, FileText } from 'lucide-react';
import { addD, hariIni, jam, tglPanjang, tglPendek } from '../hitung.ts';
import { BAGIAN, CAT, fileUrl, keKg, lingkup, namaTim, pb, pesan, salahSatu, useKantor, type Kg } from '../pb.ts';
import { Konteks, PanelFilter, useTanggal } from '../panelFilter.tsx';
import { Avatar, urutPeran } from '../ui.tsx';

const WARNA_GRUP = ['#3b6ea5', '#2f8f83', '#b9763a', '#6a5fa6', '#4d8f4f', '#a8493f', '#3d8aa3', '#8a7a2f', '#6b7a8f', '#8c5a7a'];
const WB: Record<string, string> = { 'Bagian PPP': '#4f46e5', 'Bagian PDHM': '#0e7490', 'Tata Usaha': '#b45309', Pimpinan: '#64748b' };
const JENIS: [RegExp, string][] = [[/\.(jpe?g|png|webp|gif)$/i, 'Gambar'], [/\.pdf$/i, 'PDF'], [/\.docx?$/i, 'Dokumen'], [/\.xlsx?$/i, 'Tabel'], [/\.pptx?$/i, 'Presentasi']];
export const hasil = (x: Kg) => [
  ...(x.url ? [{ href: x.url, jenis: 'Tautan' }] : []),
  ...x.bukti.map((f) => ({ href: fileUrl(x, f), jenis: JENIS.find(([r]) => r.test(f))?.[1] || 'File' }))
];
export function LinkHasil({ x }: { x: Kg }) {
  const h = hasil(x);
  return <>{h.map((o, i) => <a key={o.href} className="open" style={{ display: 'block' }} href={o.href} target="_blank" rel="noopener noreferrer">{h.length > 1 ? `Hasil ${i + 1}` : 'Lihat hasil'}</a>)}</>;
}

type Tampil = 'tim' | 'orang' | 'hasil';

// Kartu didefinisikan di dalam render; tanpa pembungkus stabil ia ikut remount tiap render dan klik yang jatuh di antaranya hilang
const KartuSlot: { f: (p: any) => any } = { f: () => null };
const KartuStabil = (p: any) => KartuSlot.f(p);

export default function LogOutput() {
  const k = useKantor(), me = k.me, hi = hariIni(), atasan = me.peran !== 'pegawai';
  const bertingkat = me.peran === 'pimpinan';
  const [view, setView] = useState<Tampil>(me.peran === 'kabag' || bertingkat ? 'tim' : 'orang');
  const [scope, setScope] = useState<'tim' | 'biro'>(bertingkat ? 'biro' : 'tim');
  const [cari, setCari] = useState('');
  const [hanyaHasil, setHanyaHasil] = useState(false);
  const [jalur, setJalur] = useState<string[]>([]);
  const [dibuka, setDibuka] = useState<string | null>(null);
  const [l, setL] = useState<Kg[] | null>(null);

  useEffect(() => {
    // dua bulan terakhir dimuat sekaligus; pemilih pekan menyaring di sisi klien
    const dari = addD(hi, -62);
    const ids = me.tim ? k.users.filter((u) => u.tim === me.tim).map((u) => u.id) : [me.id, ...lingkup(k).semua.map((u) => u.id)];
    let f = pb.filter('status != "draf" && tanggal >= {:a} && tanggal <= {:b}', { a: dari, b: hi });
    if (scope === 'tim') f += ' && ' + salahSatu('pegawai', ids);
    setL(null);
    pb.collection('kegiatan').getFullList({ filter: f, sort: '-tanggal,mulai' }).then((r) => setL(r.map(keKg))).catch((e) => { setL([]); alert(pesan(e)); });
  }, [scope]);

  useEffect(() => {
    if (!dibuka) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setDibuka(null);
    document.addEventListener('keydown', esc);
    const o = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = o; };
  }, [dibuka]);

  const nama = (id: string) => k.byId.get(id)?.name || '';
  const cr = cari.trim().toLowerCase();
  const dasar = (l || []).filter((x) => (!hanyaHasil || hasil(x).length > 0) && (!cr || (nama(x.pegawai) + ' ' + x.judul + ' ' + x.uraian).toLowerCase().includes(cr)));
  const t = useTanggal(undefined, 'pekan');
  const f = dasar.filter((x) => t.cocok(x.tanggal));

  const timDari = (id: string) => namaTim(k, k.byId.get(id)) || 'Pimpinan';
  const bagianDari = (id: string) => { const tm = k.timById.get(k.byId.get(id)?.tim || ''); return tm ? BAGIAN[tm.bagian] : 'Pimpinan'; };
  const namaUrut = [...k.tim].map((x) => x.nama).sort((a, b) => a.localeCompare(b, 'id'));
  const warnaT = (g: string) => (g === 'Pimpinan' ? '#64748b' : WARNA_GRUP[Math.max(0, namaUrut.indexOf(g)) % WARNA_GRUP.length]);
  const urut = (a: string, b: string) => (a === 'Pimpinan' ? -1 : b === 'Pimpinan' ? 1 : a.localeCompare(b, 'id'));
  const inisial = (g: string) => { const w = g.replace(/^Bagian /, '').split(' ').filter(Boolean); return (w.length === 1 ? (w[0].length <= 4 ? w[0] : w[0].slice(0, 2)) : w.slice(0, 2).map((x) => x[0]).join('')).toUpperCase(); };
  const ringk = (kg: Kg[]) => ({ orang: new Set(kg.map((x) => x.pegawai)).size, nHasil: kg.filter((x) => hasil(x).length).length, total: kg.reduce((a, x) => a + x.e - x.s, 0) });
  const namaRingkas = (kg: Kg[]) => { const nn = [...new Set(kg.map((x) => nama(x.pegawai)))]; return nn.slice(0, 3).join(', ') + (nn.length > 3 ? ' +' + (nn.length - 3) + ' lainnya' : ''); };

  const Kartu = KartuStabil; KartuSlot.f = ({ judul, warna, isi, onKlik }: { judul: string; warna: string; isi: Kg[]; onKlik: () => void }) => {
    const r = ringk(isi);
    return (
      <button className="tim-kartu" style={{ '--gc': warna } as CSSProperties} onClick={onKlik}>
        <span className="tk-atas"><span className="tim-lencana" aria-hidden="true">{inisial(judul)}</span><span className="tk-go" aria-hidden="true"><ChevronRight size={18} /></span></span>
        <span className="tim-n" title={judul}>{judul.replace(/^Bagian /, '')}</span>
        <span className="tk-nama" title={[...new Set(isi.map((x) => nama(x.pegawai)))].join(', ')}>{namaRingkas(isi)}</span>
        <span className="tk-angka"><span><b>{isi.length}</b><small>kegiatan</small></span><span><b>{r.orang}</b><small>orang</small></span><span><b>{r.nHasil}</b><small>hasil</small></span>{atasan && <span><b>{jam(r.total)}</b><small>jam</small></span>}</span>
      </button>
    );
  };

  const kartuOrang = (kg: Kg[]) => [...new Set(kg.map((x) => x.pegawai))].sort((a, b) => urutPeran(k.byId.get(a)!, k.byId.get(b)!)).map((pg) => {
    const mine = kg.filter((x) => x.pegawai === pg), r = ringk(mine), u = k.byId.get(pg);
    const gc = warnaT(timDari(pg));
    return (
      <button className="pj-o" key={pg} style={{ '--gc': gc } as CSSProperties} onClick={() => setDibuka(pg)}>
        <span className="pj-o-atas"><Avatar nama={nama(pg)} ukuran={46} /><span className="pj-o-nama"><b>{nama(pg)}</b><small>{u?.jabatan || namaTim(k, u)}</small></span>{mine.some((x) => x.lembur) ? <span className="pj-o-flag">Lembur</span> : null}</span>
        <span className="pj-o-stat"><span><b>{mine.length}</b><small>kegiatan</small></span><span><b>{new Set(mine.map((x) => x.tanggal)).size}</b><small>tanggal</small></span>{atasan && <span><b>{jam(r.total)}</b><small>jam</small></span>}<span className={r.nHasil ? 'ada' : ''}><b>{r.nHasil}</b><small>hasil</small></span></span>
      </button>
    );
  });

  // ---- isi utama sesuai tampilan
  let isi: React.ReactNode;
  let krum: { label: string; ke: number }[] = [];
  let kgNow = f, judulNow = view === 'orang' ? 'Semua orang' : 'Hasil dilampirkan';
  if (!l) isi = <p className="sub">Memuat...</p>;
  else if (!f.length) isi = <div className="pj-kosong"><Layers size={34} /><b>Tidak ada kegiatan</b><small>Coba pilih tanggal atau kata kunci lain.</small></div>;
  else if (view === 'hasil') {
    const g = f.filter((x) => hasil(x).length);
    isi = g.length ? <div className="lg-hasil">{g.map((x) => (
      <article className="lg-h" key={x.id}>
        <Avatar nama={nama(x.pegawai)} ukuran={40} />
        <div className="lg-h-isi"><b>{x.judul}</b><small><span>{nama(x.pegawai)}</span>{tglPendek(x.tanggal)}{atasan ? ' · ' + jam(x.e - x.s) + ' jam' : ''}</small></div>
        <span className="lg-h-aksi"><span className="lg-h-jenis">{hasil(x)[0].jenis}</span><LinkHasil x={x} /></span>
      </article>
    ))}</div> : <div className="pj-kosong"><FileText size={34} /><b>Belum ada hasil dilampirkan</b><small>Tidak ada hasil di tanggal yang dipilih.</small></div>;
  } else if (view === 'orang') isi = <div className="pj-orang">{kartuOrang(f)}</div>;
  else {
    let jl = jalur.slice(), kg = f;
    const st = { tingkat: (bertingkat ? 'atas' : 'tim') as 'atas' | 'tim' | 'orang' };
    const pilih = (): boolean => {
      let cur = f, tt: 'atas' | 'tim' | 'orang' = bertingkat ? 'atas' : 'tim';
      const out: string[] = [];
      if (bertingkat && jl[0]) { cur = cur.filter((x) => bagianDari(x.pegawai) === jl[0]); out.push(jl[0]); tt = jl[0] === 'Pimpinan' ? 'orang' : 'tim'; }
      if (tt === 'tim' && jl[bertingkat ? 1 : 0]) { const j = jl[bertingkat ? 1 : 0]; cur = cur.filter((x) => timDari(x.pegawai) === j); out.push(j); tt = 'orang'; }
      if (jl.length && !cur.length) return false;
      kg = cur; st.tingkat = tt; jl = out; return true;
    };
    if (!bertingkat && !jl.length) { const ks = [...new Set(f.map((x) => timDari(x.pegawai)))]; if (ks.length === 1) jl = [ks[0]]; }
    while (!pilih()) jl = jl.slice(0, -1);
    krum = [{ label: bertingkat ? 'Seluruh biro' : scope === 'biro' ? 'Seluruh biro' : me.tim ? 'Tim saya' : 'Bagian saya', ke: 0 }, ...jl.map((j, i) => ({ label: j, ke: i + 1 }))];
    kgNow = kg;
    const wrn = jl[0] ? (bertingkat ? WB[jl[0]] || '#64748b' : warnaT(jl[0])) : '#4f46e5';
    const awal = bertingkat ? 0 : 0;
    void awal;
    isi = (
      <div className="tim-nav pj-nav2" style={{ '--gc': wrn } as CSSProperties}>
        {st.tingkat === 'atas' && <div className="tim-grid" key="a">{[...new Set(kg.map((x) => bagianDari(x.pegawai)))].sort(urut).map((bg) => <Kartu key={bg} judul={bg} warna={WB[bg] || '#64748b'} isi={kg.filter((x) => bagianDari(x.pegawai) === bg)} onKlik={() => setJalur([bg])} />)}</div>}
        {st.tingkat === 'tim' && <div className="tim-grid" key={'t' + jl.join('/')}>{[...new Set(kg.map((x) => timDari(x.pegawai)))].sort(urut).map((g) => <Kartu key={g} judul={g === 'Pimpinan' ? 'Kepala bagian' : g} warna={bertingkat ? WB[jl[0]] || '#64748b' : warnaT(g)} isi={kg.filter((x) => timDari(x.pegawai) === g)} onKlik={() => setJalur([...jl, g])} />)}</div>}
        {st.tingkat === 'orang' && <div className="pj-orang" key={'o' + jl.join('/')}>{kartuOrang(kg)}</div>}
      </div>
    );
  }

  const rf = ringk(f);
  const krumTampil = krum.length ? krum.map((c) => c.label) : [judulNow];
  const rn = ringk(kgNow);
  const statTampil = [{ n: kgNow.length, l: 'kegiatan' }, { n: rn.orang, l: 'orang' }, { n: rn.nHasil, l: 'hasil' }, ...(atasan ? [{ n: jam(rn.total), l: 'jam' }] : [])];
  const TAB: [Tampil, string, React.ReactNode][] = [['tim', 'Per tim', <Layers size={16} key="a" />], ['orang', 'Per orang', <Users size={16} key="b" />], ['hasil', 'Per hasil', <FileText size={16} key="c" />]];
  return (
    <>
      <div className="head"><div><p className="eyebrow">Siapa mengerjakan apa di Biro Komunikasi Publik{atasan ? '' : '. Jam kerja orang lain hanya terlihat oleh atasan.'}</p><h1>Log &amp; Output</h1></div></div>
      <div className="lg-tab" role="group" aria-label="Tampilan">
        {TAB.map(([v, lb, ik]) => <button key={v} className={view === v ? 'on' : ''} aria-pressed={view === v} onClick={() => { setView(v); setJalur([]); }}>{ik}{lb}</button>)}
      </div>
      <div className="rel-wrap">
        <div className="rel-main"><Konteks krum={krumTampil} ke={(i) => setJalur(jalur.slice(0, i))} stat={statTampil} />{isi}</div>
        <PanelFilter t={t} hitung={(d) => dasar.filter((x) => x.tanggal === d).length} cari={cari} setCari={setCari} placeholder="Cari nama atau pekerjaan"
          ekstra={<>
            {!bertingkat && <div className="rel-seg" role="group" aria-label="Lingkup"><button className={scope === 'tim' ? 'on' : ''} aria-pressed={scope === 'tim'} onClick={() => { setScope('tim'); setJalur([]); }}>{me.tim ? 'Tim saya' : 'Bagian saya'}</button><button className={scope === 'biro' ? 'on' : ''} aria-pressed={scope === 'biro'} onClick={() => { setScope('biro'); setJalur([]); }}>Seluruh biro</button></div>}
            <button className={'pj-chip' + (hanyaHasil ? ' on' : '')} aria-pressed={hanyaHasil} onClick={() => setHanyaHasil(!hanyaHasil)}><FileText size={15} />Hanya yang ada hasil</button>
          </>} />
      </div>
      {dibuka && (() => {
        const kg = f.filter((x) => x.pegawai === dibuka), u = k.byId.get(dibuka);
        if (!kg.length) { queueMicrotask(() => setDibuka(null)); return null; }
        const urutan = [...new Set(f.map((x) => x.pegawai))].sort((a, b) => urutPeran(k.byId.get(a)!, k.byId.get(b)!)), i = urutan.indexOf(dibuka);
        const r = ringk(kg);
        return createPortal(
          <div className="modal-latar" onPointerDown={(e) => { if (e.target === e.currentTarget) setDibuka(null); }}>
            <div className="pj-modal" role="dialog" aria-modal="true" aria-label={'Kegiatan ' + nama(dibuka)} style={{ '--gc': warnaT(timDari(dibuka)) } as CSSProperties}>
              <header className="pj-m-h">
                <Avatar nama={nama(dibuka)} ukuran={48} />
                <div><h2>{nama(dibuka)}</h2><p>{u?.jabatan} <span>{kg.length} kegiatan{atasan ? ', ' + jam(r.total) + ' jam' : ''}</span></p></div>
                <div className="pj-m-nav">
                  <button aria-label="Pegawai sebelumnya" disabled={i <= 0} onClick={() => setDibuka(urutan[i - 1])}><ChevronLeft size={18} /></button>
                  <small>{i + 1} / {urutan.length}</small>
                  <button aria-label="Pegawai berikutnya" disabled={i >= urutan.length - 1} onClick={() => setDibuka(urutan[i + 1])}><ChevronRight size={18} /></button>
                </div>
                <button className="tutup" aria-label="Tutup" autoFocus onClick={() => setDibuka(null)}><X size={20} /></button>
              </header>
              <div className="pj-m-isi">{[...new Set(kg.map((x) => x.tanggal))].map((d) => { const hk = kg.filter((x) => x.tanggal === d).sort((a, b) => a.s - b.s); return (
                <section className="pj-hari" key={d}>
                  <h3><CalendarDays size={15} />{d === hi ? 'Hari ini, ' : ''}{tglPanjang(d)}<small>{hk.length} kegiatan{atasan ? ', ' + jam(hk.reduce((a, x) => a + x.e - x.s, 0)) + ' jam' : ''}</small></h3>
                  {hk.map((x) => (
                    <article className={'lg-it k-' + x.kategori} key={x.id}>
                      <div className="lg-it-atas"><span className={'pill p-' + x.kategori}>{CAT[x.kategori]}</span>{x.lembur && <span className="pill p-lembur"><Timer size={12} />Lembur</span>}{atasan && <b className="lg-jam">{jam(x.e - x.s)} jam</b>}</div>
                      <h4>{x.judul}</h4>
                      {x.uraian && <p>{x.uraian}</p>}
                      {hasil(x).length > 0 && <div className="pj-bukti">{hasil(x).map((o, j) => <a key={o.href} href={o.href} target="_blank" rel="noopener noreferrer"><ExternalLink size={13} />{o.jenis}{hasil(x).length > 1 ? ' ' + (j + 1) : ''}</a>)}</div>}
                    </article>
                  ))}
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
