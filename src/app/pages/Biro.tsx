// Ringkasan biro untuk Kepala Biro, dipindah dari mockup/pimpinan-biro.html.
import { Fragment, useEffect, useState } from 'react';
import { batasLemburBanyak, hariAntara, jam } from '../hitung.ts';
import { BAGIAN, pesan, useKantor } from '../pb.ts';
import { muatRekap, type Orang } from '../rekap.ts';
import { PilihRentang, rentangAwal, toast } from '../ui.tsx';
import { Kpi } from './RekapTim.tsx';

const adaHasil = (o: Orang) => o.kg.filter((x) => x.url || x.bukti.length).length;

export default function Biro() {
  const k = useKantor();
  const [r, setR] = useState(rentangAwal);
  const [data, setData] = useState<Orang[] | null>(null);
  const [buka, setBuka] = useState('');
  const orang = k.users.filter((u) => u.aktif && u.tim);

  useEffect(() => {
    setData(null);
    muatRekap(k, orang, r.a, r.b, true).then(setData).catch((e) => { toast(pesan(e)); setData([]); });
  }, [r.a, r.b]);

  if (!data) return <><Judul /><PilihRentang r={r} ubah={setR} /><p className="sub">Menghitung…</p></>;
  const kurang = (o: Orang) => o.tot < o.target;
  const tim = k.tim.map((t) => {
    const a = data.filter((o) => o.u.tim === t.id), tot = a.reduce((s, o) => s + o.tot, 0), target = a.reduce((s, o) => s + o.target, 0);
    return { t, a, pct: target ? Math.round((tot / target) * 100) : 100, hasil: a.reduce((s, o) => s + adaHasil(o), 0), lem: a.reduce((s, o) => s + o.l, 0), cuti: a.reduce((s, o) => s + o.nOff, 0), krg: a.filter(kurang).length };
  }).filter((x) => x.a.length).sort((a, b) => a.pct - b.pct);
  const n = data.length, krg = data.filter(kurang).length, banyak = batasLemburBanyak(hariAntara(r.a, r.b));
  const timNama = (o: Orang) => k.timById.get(o.u.tim)?.nama || '';
  const perhatian: [string, Orang[], (o: Orang) => string][] = [
    ['Lembur paling banyak', data.filter((o) => o.l >= banyak).sort((a, b) => b.l - a.l).slice(0, 3), (o) => jam(o.l) + ' jam lembur'],
    ['Paling jauh dari target', data.filter(kurang).sort((a, b) => a.tot - a.target - (b.tot - b.target)).slice(0, 3), (o) => 'kurang ' + jam(o.target - o.tot) + ' jam']
  ];

  return (
    <>
      <Judul />
      <PilihRentang r={r} ubah={setR} />
      <div className="grid g4">
        <Kpi l="Masuk target" v={n - krg} u={'dari ' + n + ' orang'} foot="pada rentang ini" />
        <Kpi l="Total lembur" v={jam(data.reduce((s, o) => s + o.l, 0))} u="jam" foot="pada rentang ini" />
        <Kpi l="Libur dan cuti" v={data.reduce((s, o) => s + o.nOff, 0)} u="hari" foot="hari kerja, pada rentang ini" />
        <Kpi l="Hasil kerja" v={data.reduce((s, o) => s + adaHasil(o), 0)} u="output" foot="kegiatan dengan tautan atau file" />
      </div>
      <div className="card rekap">
        <div className="tim th"><span>Tim</span><span>Jam terhadap target pada rentang</span><span>Lembur</span><span>Cuti</span><span>Hasil</span></div>
        {tim.map((x) => (
          <Fragment key={x.t.id}>
            <button className="tim" aria-expanded={buka === x.t.id} onClick={() => setBuka(buka === x.t.id ? '' : x.t.id)}>
              <span><b>{x.t.nama}</b><small>{BAGIAN[x.t.bagian]}, {x.a.length} orang{x.krg ? ', ' + x.krg + ' belum masuk target' : ''}</small></span>
              <span><div className="tbar"><i style={{ width: Math.min(100, x.pct) + '%' }}></i></div><small>{x.pct}% dari target</small></span>
              <span className="mono">{jam(x.lem)}</span><span className="mono">{x.cuti}</span><span className="mono">{x.hasil}</span>
            </button>
            {buka === x.t.id && <div className="anggota">{x.a.map((o) => (
              <div key={o.u.id}><span>{o.u.name}</span><span>{jam(o.tot)} dari {jam(o.target)} jam{o.l ? ', lembur ' + jam(o.l) + ' jam' : ''}{o.nOff ? ', libur/cuti ' + o.nOff + ' hari' : ''}</span></div>
            ))}</div>}
          </Fragment>
        ))}
      </div>
      <div className="duo">
        <div className="card"><h2>Perlu perhatian</h2>{perhatian.map(([j, d, teks]) => (
          <Fragment key={j}><p className="hint">{j}</p>{d.length ? d.map((o) => <div className="ajuan" key={o.u.id}><span><b>{o.u.name}</b><small>{timNama(o)}</small></span><span>{teks(o)}</span></div>) : <p className="hint">Tidak ada.</p>}</Fragment>
        ))}</div>
      </div>
      <p className="note2">Cuti dalam hari kerja, lembur dalam jam, hasil adalah jumlah kegiatan bertautan atau berfile pada rentang. Kegiatan draf belum ikut dihitung.</p>
    </>
  );
}
const Judul = () => <div className="head"><div><p className="sub">Semua tim di Biro Komunikasi Publik</p><h1>Ringkasan biro</h1></div></div>;
