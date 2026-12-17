// Laporan berjenjang, dipindah dari mockup/laporan.html.
// Ketua Tim dan Kasubbag melapor per orang ke Kabag; Kabag melapor per tim ke Kepala Biro.
// Angka dibekukan di kolom baris saat dikirim, supaya laporan yang sudah diterima tidak berubah.
import { useEffect, useState, type ReactElement } from 'react';
import { jam, tglPendek } from '../hitung.ts';
import { BAGIAN, bawahan, fileUrl, pb, pesan, timDipimpin, useKantor, type Kg, type User } from '../pb.ts';
import { muatRekap, type Orang } from '../rekap.ts';
import { Avatar, PilihRentang, rentangAwal, toast } from '../ui.tsx';

type Hasil = { t: string; judul: string; href: string };
type BarisOrang = { nama: string; jam: number; lem: number; cuti: number; target: number; hasil: Hasil[]; kendala: string };
type BarisTim = { unit: string; orang: number; capai: number; jam: number; target: number; lem: number; cuti: number; hasil: Hasil[] };
type Lap = { id: string; unit: string; dari: string; ke: string; status: 'draf' | 'diajukan' | 'disetujui' | 'revisi'; baris: (BarisOrang | BarisTim)[]; umum: string; balasan: string };
const ST = { draf: 'Draf', diajukan: 'Terkirim', disetujui: 'Diterima', revisi: 'Dikembalikan' };

const hasilDari = (kg: Kg[], awalan = '') => kg.filter((x) => x.url || x.bukti.length).map((x) => ({ t: x.tanggal, judul: awalan + x.judul, href: x.url || fileUrl(x, x.bukti[0]) }));
const keOrang = (o: Orang): BarisOrang => ({ nama: o.u.name, jam: o.tot, lem: o.l, cuti: o.nOff, target: o.target, hasil: hasilDari(o.kg), kendala: o.kendala });
const keTim = (unit: string, a: Orang[]): BarisTim => ({
  unit, orang: a.length, capai: a.filter((o) => o.tot >= o.target).length, jam: a.reduce((s, o) => s + o.tot, 0), target: a.reduce((s, o) => s + o.target, 0),
  lem: a.reduce((s, o) => s + o.l, 0), cuti: a.reduce((s, o) => s + o.nOff, 0), hasil: a.flatMap((o) => hasilDari(o.kg, o.u.name + ': '))
});

function Output({ l }: { l: Hasil[] }) {
  if (!l.length) return <>0</>;
  return <details><summary>{l.length} output</summary><ul>{l.map((o, i) => <li key={i}>{tglPendek(o.t)}, {o.judul} <a href={o.href} target="_blank" rel="noopener noreferrer">Lihat</a></li>)}</ul></details>;
}
const TabelOrang = ({ baris, kendala }: { baris: BarisOrang[]; kendala?: (i: number) => ReactElement }) => (
  <div className="gulir"><table><thead><tr><th>Nama</th><th>Jam / target</th><th>Lembur</th><th>Libur, cuti</th><th>Hasil</th><th>Kendala</th></tr></thead>
    <tbody>{baris.map((x, i) => (
      <tr key={x.nama}><td><span className="nm-c"><Avatar nama={x.nama} ukuran={34} /><b>{x.nama}</b></span></td><td><div className="jt"><b className={x.jam < x.target ? 'krg' : 'ok'}>{jam(x.jam)} / {jam(x.target)} jam</b><span className="mini"><i className={x.jam < x.target ? 'krg' : 'ok'} style={{ width: Math.min(100, x.target ? (x.jam / x.target) * 100 : 0) + '%' }}></i></span></div></td><td><span className={'chip' + (x.lem ? ' on-l' : '')}>{jam(x.lem)} jam</span></td><td><span className={'chip' + (x.cuti ? ' on-c' : '')}>{x.cuti} hari</span></td><td><Output l={x.hasil} /></td>
        <td>{kendala ? kendala(i) : x.kendala}</td></tr>
    ))}</tbody></table></div>
);
const TabelTim = ({ baris }: { baris: BarisTim[] }) => (
  <div className="gulir"><table><thead><tr><th>Tim</th><th>Masuk target</th><th>Jam / target</th><th>Lembur</th><th>Libur, cuti</th><th>Hasil</th></tr></thead>
    <tbody>{baris.map((x) => (
      <tr key={x.unit}><td>{x.unit}</td><td>{x.capai} dari {x.orang}</td><td className={x.jam < x.target ? 'krg' : ''}>{jam(x.jam)} / {jam(x.target)}</td><td>{jam(x.lem)} jam</td><td>{x.cuti} hari</td><td><Output l={x.hasil} /></td></tr>
    ))}</tbody></table></div>
);
const Pil = ({ st }: { st: Lap['status'] }) => <span className={'pill p-' + st}>{ST[st]}</span>;
const perTim = (b: Lap['baris']) => !!b[0] && 'unit' in b[0];

export default function Laporan() {
  const k = useKantor(), me = k.me;
  const [r, setR] = useState(rentangAwal);
  const [lap, setLap] = useState<Lap[] | null>(null);
  const [angka, setAngka] = useState<(BarisOrang | BarisTim)[] | null>(null);
  const [kendala, setKendala] = useState<Record<number, string>>({});
  const [umum, setUmum] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [buka, setBuka] = useState('');
  const [balas, setBalas] = useState(''), [err2, setErr2] = useState('');

  // unit yang kutulis: tim yang kupimpin, atau bagian untuk Kabag
  const timku = timDipimpin(k);
  const timBagian = me.peran === 'kabag' ? k.tim.filter((t) => k.byId.get(t.ketua)?.atasan === me.id) : [];
  const unit = timku ? timku.nama : timBagian.length ? BAGIAN[(timBagian.find((t) => t.bagian !== 'TU') || timBagian[0]).bagian] : '';
  const atasan = k.byId.get(me.atasan);
  const pengirim: User[] = k.users.filter((u) => u.aktif && u.atasan === me.id && (me.peran === 'pimpinan' ? u.peran === 'kabag' : u.peran === 'ketua' || u.peran === 'kasubbag'));

  const muat = async () => {
    const l = await pb.collection('laporan').getFullList({ filter: pb.filter('dari_tgl = {:a} && sampai_tgl = {:b}', { a: r.a, b: r.b }) });
    setLap(l.map((x) => ({ id: x.id, unit: x.unit, dari: x.dari, ke: x.ke, status: x.status, baris: x.baris || [], umum: x.umum || '', balasan: x.balasan || '' })));
  };
  useEffect(() => {
    setLap(null); setAngka(null); setKendala({}); setUmum(null); setErr(''); setBuka('');
    muat().catch((e) => { toast(pesan(e)); setLap([]); });
    if (!unit) return;
    const orang = timku ? bawahan(k) : k.users.filter((u) => u.aktif && timBagian.some((t) => t.id === u.tim));
    muatRekap(k, orang, r.a, r.b).then((o) => setAngka(timku ? o.map(keOrang) : timBagian.map((t) => keTim(t.nama, o.filter((x) => x.u.tim === t.id)))))
      .catch((e) => { toast(pesan(e)); setAngka([]); });
  }, [r.a, r.b]);
  useEffect(() => { // cetak: buka semua daftar output
    const f = () => document.querySelectorAll('details').forEach((d) => (d.open = true));
    addEventListener('beforeprint', f);
    return () => removeEventListener('beforeprint', f);
  }, []);

  const milikku = lap?.find((x) => x.dari === me.id && x.unit === unit);
  const masuk = (u: User) => lap?.find((x) => x.dari === u.id && x.ke === me.id);

  async function kirim(st: 'draf' | 'diajukan') {
    if (!angka || !atasan) return;
    const teks = (umum ?? milikku?.umum ?? saran()).trim();
    if (st === 'diajukan' && !teks) return setErr('Isi ringkasan dulu, walau singkat.');
    const baris = timku ? (angka as BarisOrang[]).map((x, i) => ({ ...x, kendala: (kendala[i] ?? x.kendala).trim() })) : angka;
    try {
      if (milikku) await pb.collection('laporan').update(milikku.id, { status: st, baris, umum: teks });
      else await pb.collection('laporan').create({ unit, dari: me.id, ke: atasan.id, dari_tgl: r.a, sampai_tgl: r.b, status: st, baris, umum: teks });
      setKendala({}); setUmum(null); setErr('');
      toast(st === 'draf' ? 'Draf disimpan' : 'Terkirim ke ' + atasan.name);
      await muat();
    } catch (e) { setErr(pesan(e)); }
  }
  async function tarik() {
    if (!milikku) return;
    try { await pb.collection('laporan').update(milikku.id, { status: 'draf' }); toast('Ditarik jadi draf'); } catch (e) { toast(pesan(e)); }
    await muat();
  }
  async function nilai(d: Lap, st: 'disetujui' | 'revisi') {
    const c = balas.trim();
    if (st === 'revisi' && !c) return setErr2('Tulis dulu apa yang perlu diperbaiki.');
    try { await pb.collection('laporan').update(d.id, { status: st, balasan: c }); setBalas(''); setErr2(''); toast(st === 'revisi' ? 'Dikembalikan' : 'Diterima'); }
    catch (e) { toast(pesan(e)); }
    await muat();
  }
  // sorotan Kabag diawali dari catatan laporan tim yang sudah masuk
  const saran = () => timku ? '' : (lap || []).filter((x) => x.ke === me.id && x.umum && (x.status === 'diajukan' || x.status === 'disetujui')).map((x) => x.unit + ': ' + x.umum).join('\n');

  const catatan = (d: Lap) => d.balasan ? <div className="note"><b>Catatan {k.byId.get(d.ke)?.name}{d.status === 'diajukan' ? ' sebelumnya' : ''}</b><div className="teks">{d.balasan}</div></div> : null;

  function tulisan() {
    const d = milikku, terkunci = d && (d.status === 'diajukan' || d.status === 'disetujui');
    const baris = terkunci ? d!.baris : angka;
    const teks = umum ?? d?.umum ?? saran();
    return (
      <div className="card lap">
        <div className="cardhead"><h2>{unit}, kepada {atasan?.name || '(atasan belum diatur)'}</h2><Pil st={d ? d.status : 'draf'} /></div>
        {d && catatan(d)}
        {!baris ? <p className="sub">Menghitung…</p> : perTim(baris) || !timku ? <TabelTim baris={baris as BarisTim[]} />
          : <TabelOrang baris={baris as BarisOrang[]} kendala={terkunci ? undefined : (i) => (
            <textarea rows={2} placeholder="Tulis kendala (boleh kosong)" aria-label={'Kendala ' + (baris[i] as BarisOrang).nama} value={kendala[i] ?? (d?.baris[i] as BarisOrang | undefined)?.kendala ?? (baris[i] as BarisOrang).kendala} onChange={(e) => setKendala({ ...kendala, [i]: e.target.value })} />
          )} />}
        {timku && !terkunci && <p className="note2">Kolom kendala terisi dari catatan pegawai di kegiatannya. Boleh diringkas sebelum dikirim.</p>}
        <p className="sub">{timku ? 'Ringkasan dan kendala tim' : 'Sorotan dan kendala bagian'}</p>
        {terkunci ? <div className="teks">{teks || 'Tidak ada catatan.'}</div>
          : <textarea rows={4} aria-label="Ringkasan dan kendala" value={teks} onChange={(e) => setUmum(e.target.value)} />}
        <div className="err" role="alert">{err}</div>
        <div className="aksi">{terkunci ? d!.status === 'diajukan' && <button className="btn-ghost" onClick={tarik}>Tarik kembali</button>
          : <><button className="btn-ghost" onClick={() => kirim('draf')} disabled={!angka}>Simpan draf</button><button className="btn-primary" onClick={() => kirim('diajukan')} disabled={!angka || !atasan}>Kirim ke {atasan?.name}</button></>}</div>
      </div>
    );
  }

  function kotak(judul: string) {
    const d = pengirim.map((u) => [u, masuk(u)] as const), dibuka = d.find(([u]) => u.id === buka)?.[1];
    return (
      <>
        <div className="card lap tak-cetak"><h2>{judul}</h2>
          {d.map(([u, x]) => (
            <button key={u.id} className="masuk" disabled={!x} aria-expanded={buka === u.id} onClick={() => { setBuka(buka === u.id ? '' : u.id); setBalas(''); setErr2(''); }}>
              <Avatar nama={u.name} ukuran={38} /><span className="mt"><b>{x ? x.unit : u.name}</b><small>{x ? 'dari ' + u.name : 'belum mengirim untuk rentang ini'}</small></span>{x ? <Pil st={x.status} /> : <span className="belum">Belum mengirim</span>}
            </button>
          ))}
          {!d.length && <p className="sub">Belum ada yang melapor kepadamu.</p>}
        </div>
        {dibuka && (
          <div className="card lap">
            <div className="cardhead"><h2>{dibuka.unit}, dari {k.byId.get(dibuka.dari)?.name}</h2><Pil st={dibuka.status} /></div>
            {perTim(dibuka.baris) ? <TabelTim baris={dibuka.baris as BarisTim[]} /> : <TabelOrang baris={dibuka.baris as BarisOrang[]} />}
            <p className="sub">Catatan pengirim</p><div className="teks">{dibuka.umum || 'Tidak ada catatan.'}</div>
            {dibuka.status === 'diajukan' ? <>
              {catatan(dibuka)}
              <textarea rows={2} aria-label="Catatan balasan" placeholder="Catatan (wajib kalau dikembalikan)" value={balas} onChange={(e) => setBalas(e.target.value)} />
              <div className="err" role="alert">{err2}</div>
              <div className="aksi"><button className="btn-ghost" onClick={() => nilai(dibuka, 'revisi')}>Kembalikan</button><button className="btn-primary" onClick={() => nilai(dibuka, 'disetujui')}>Terima</button></div>
            </> : catatan(dibuka)}
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <div className="head head-rentang"><div><h1>Laporan</h1></div><div className="head-aksi"><PilihRentang r={r} ubah={setR} /><button className="btn-ghost tak-cetak cetak" onClick={() => print()}>Cetak PDF</button></div></div>
      {!lap ? <p className="sub">Memuat…</p> : <>
        {me.peran === 'kabag' && kotak('Laporan masuk dari tim')}
        {me.peran === 'pimpinan' && kotak('Laporan masuk dari Kepala Bagian')}
        {unit && tulisan()}
        {!unit && me.peran !== 'pimpinan' && <p className="sub">Laporan diisi oleh Ketua Tim, Kasubbag TU, dan Kepala Bagian.</p>}
      </>}
    </>
  );
}
