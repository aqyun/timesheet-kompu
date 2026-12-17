// Log & Output: siapa mengerjakan apa. Dipindah dari mockup/log-output.html.
import { useEffect, useState, type CSSProperties, type ReactElement } from 'react';
const WARNA_GRUP = ['#3b6ea5', '#2f8f83', '#b9763a', '#6a5fa6', '#4d8f4f', '#a8493f', '#3d8aa3', '#8a7a2f', '#6b7a8f', '#8c5a7a'];
import { addD, hariIni, jam, tglPanjang, tglPendek } from '../hitung.ts';
import { fileUrl, keKg, lingkup, namaTim, pb, pesan, salahSatu, useKantor, type Kg } from '../pb.ts';
import { Avatar, urutPeran } from '../ui.tsx';

const JENIS: [RegExp, string][] = [[/\.(jpe?g|png|webp|gif)$/i, 'Gambar'], [/\.pdf$/i, 'PDF'], [/\.docx?$/i, 'Dokumen'], [/\.xlsx?$/i, 'Tabel'], [/\.pptx?$/i, 'Presentasi']];
export const hasil = (x: Kg) => [
  ...(x.url ? [{ href: x.url, jenis: 'Tautan' }] : []),
  ...x.bukti.map((f) => ({ href: fileUrl(x, f), jenis: JENIS.find(([r]) => r.test(f))?.[1] || 'File' }))
];
export function LinkHasil({ x }: { x: Kg }) {
  const h = hasil(x);
  return <>{h.map((o, i) => <a key={o.href} className="open" style={{ display: 'block' }} href={o.href} target="_blank" rel="noopener noreferrer">{h.length > 1 ? `Hasil ${i + 1}` : 'Lihat hasil'}</a>)}</>;
}

export default function LogOutput() {
  const k = useKantor(), me = k.me, hi = hariIni(), atasan = me.peran !== 'pegawai';
  const [view, setView] = useState<'orang' | 'hasil'>('orang');
  const [scope, setScope] = useState<'tim' | 'biro'>('biro');
  const [range, setRange] = useState<'1' | '7' | '31'>('7');
  const [q, setQ] = useState('');
  const [l, setL] = useState<Kg[] | null>(null);

  useEffect(() => {
    const dari = range === '1' ? hi : range === '7' ? addD(hi, -6) : hi.slice(0, 8) + '01';
    // tim sendiri; Kabag dan Kepala Biro tidak punya tim, jadi pakai orang di bawahnya
    const ids = me.tim ? k.users.filter((u) => u.tim === me.tim).map((u) => u.id) : [me.id, ...lingkup(k).semua.map((u) => u.id)];
    let f = pb.filter('status != "draf" && tanggal >= {:a} && tanggal <= {:b}', { a: dari, b: hi });
    if (scope === 'tim') f += ' && ' + salahSatu('pegawai', ids);
    setL(null);
    // shortcut: semua kegiatan rentang dimuat sekaligus; tambahkan halaman kalau sebulan sudah ribuan baris
    pb.collection('kegiatan').getFullList({ filter: f, sort: '-tanggal,mulai' }).then((r) => setL(r.map(keKg))).catch((e) => { setL([]); alert(pesan(e)); });
  }, [scope, range]);

  const nama = (x: Kg) => k.byId.get(x.pegawai)?.name || '';
  const sub = (id: string) => { const u = k.byId.get(id); return namaTim(k, u) || u?.jabatan || ''; };
  const cari = q.trim().toLowerCase();
  const f = (l || []).filter((x) => !cari || (nama(x) + ' ' + x.judul + ' ' + x.uraian).toLowerCase().includes(cari));
  const seg = <T extends string>(v: T, set: (v: T) => void, opsi: [T, string][]) => opsi.map(([o, label]) => <button key={o} className={v === o ? 'on' : ''} aria-pressed={v === o} onClick={() => set(o)}>{label}</button>);

  let isi: ReactElement;
  if (!l) isi = <p className="sub">Memuat…</p>;
  else if (view === 'hasil') {
    const g = f.filter((x) => hasil(x).length);
    isi = g.length ? <div className="gal">{g.map((x) => (
      <div className="card" key={x.id}><div className="kind">{hasil(x)[0].jenis}</div><b>{x.judul}</b>
        <small>{nama(x)}, {tglPendek(x.tanggal)}{atasan ? ', ' + jam(x.e - x.s) + ' jam' : ''}</small><span><LinkHasil x={x} /></span></div>
    ))}</div> : <p className="sub">Belum ada hasil yang dilampirkan di rentang ini.</p>;
  } else if (!f.length) isi = <p className="sub">Tidak ada yang cocok. Coba rentang atau kata lain.</p>;
  else isi = <>{[...new Set(f.map((x) => x.tanggal))].map((d) => {
    const hari = f.filter((x) => x.tanggal === d);
    const grup = (id: string) => namaTim(k, k.byId.get(id)) || 'Pimpinan';
    const nm = (id: string) => k.byId.get(id)?.name || '';
    const orangSemua = [...new Set(hari.map((x) => x.pegawai))];
    const daftarGrup = [...new Set(orangSemua.map(grup))].sort((a, b) => (a === 'Pimpinan' ? -1 : b === 'Pimpinan' ? 1 : a.localeCompare(b, 'id')));
    return (
      <section key={d}>
        <h2 className="dayh">{d === hi ? 'Hari ini, ' : ''}{tglPanjang(d)}</h2>
        {daftarGrup.map((g) => {
          const orang = orangSemua.filter((p) => grup(p) === g).sort((a, b) => urutPeran(k.byId.get(a)!, k.byId.get(b)!));
          return (
            <div className="grup" key={g} style={{ '--gc': (g === 'Pimpinan' ? '#64748b' : WARNA_GRUP[Math.max(0, [...k.tim].map((t) => t.nama).sort((a, b) => a.localeCompare(b, 'id')).indexOf(g)) % WARNA_GRUP.length]) } as CSSProperties}>
              <h3 className="grup-h"><span>{g}</span><small>{orang.length} orang</small></h3>
              <div className="people">{orang.map((p) => {
                const kg = hari.filter((x) => x.pegawai === p).sort((a, b) => a.s - b.s);
                return (
                  <div className="card" key={p}>
                    <div className="ph"><span className="ph-o"><Avatar nama={nm(p) || '?'} /><span><b>{nm(p)}</b><small>{k.byId.get(p)?.jabatan || ''}</small></span></span>
                      <span>{atasan && <b className="mono">{jam(kg.reduce((a, x) => a + x.e - x.s, 0))} jam </b>}{kg.some((x) => x.lembur) && <span className="lb">ada lembur</span>}</span></div>
                    {kg.map((x) => (
                      <div className="it" key={x.id}><i className={x.kategori}></i><div><b>{x.judul}</b>{x.uraian && <p>{x.uraian}</p>}</div>
                        <div className="side">{atasan && <>{jam(x.e - x.s)} jam<br /></>}<LinkHasil x={x} /></div></div>
                    ))}
                  </div>
                );
              })}</div>
            </div>
          );
        })}
      </section>
    );
  })}</>;

  return (
    <>
      <div className="head">
        <div><p className="sub">Siapa mengerjakan apa di Biro Komunikasi Publik{atasan ? '' : '. Jam kerja orang lain hanya terlihat oleh atasan.'}</p><h1>Log &amp; Output</h1></div>
      </div>
      <div className="tools kontrolbar">
        <div className="segs" role="group" aria-label="Tampilan">{seg(view, setView, [['orang', 'Per orang'], ['hasil', 'Per hasil']])}</div>
        <div className="segs" role="group" aria-label="Lingkup">{seg(scope, setScope, [['tim', me.tim ? 'Tim saya' : 'Bagian saya'], ['biro', 'Seluruh biro']])}</div>
        <div className="segs" role="group" aria-label="Rentang tanggal">{seg(range, setRange, [['1', 'Hari ini'], ['7', '7 hari'], ['31', 'Bulan ini']])}</div>
        <input type="search" aria-label="Cari nama atau pekerjaan" placeholder="Cari nama atau pekerjaan" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {isi}
    </>
  );
}
