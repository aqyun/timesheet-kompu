// Ringkasan biro untuk Kepala Biro, dipindah dari mockup/pimpinan-biro.html.
import { Fragment, useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { batasLemburBanyak, hariAntara, jam } from '../hitung.ts';
import { ChevronDown } from 'lucide-react';
import { BAGIAN, pesan, useKantor } from '../pb.ts';
import { Avatar, warnaTim } from '../ui.tsx';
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

  if (!data) return <><Judul><PilihRentang r={r} ubah={setR} /></Judul><p className="sub">Menghitung…</p></>;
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
      <Judul><PilihRentang r={r} ubah={setR} /></Judul>
      <div className="grid g4">
        <Kpi l="Masuk target" v={n - krg} u={"dari " + n + " orang"} foot="" />
        <Kpi l="Total lembur" v={jam(data.reduce((s, o) => s + o.l, 0))} u="jam" foot="" />
        <Kpi l="Libur dan cuti" v={data.reduce((s, o) => s + o.nOff, 0)} u="hari" foot="hari kerja" />
        <Kpi l="Hasil kerja" v={data.reduce((s, o) => s + adaHasil(o), 0)} u="output" foot="kegiatan dengan tautan atau file" />
      </div>
      <div className="biro-grid">
        {tim.map((x) => (
          <div className={'card tim-b' + (buka === x.t.id ? ' buka' : '')} key={x.t.id} style={{ '--gc': warnaTim(k.tim.map((t) => t.nama), x.t.nama) } as CSSProperties}>
            <button className="tim-bh" aria-expanded={buka === x.t.id} onClick={() => setBuka(buka === x.t.id ? '' : x.t.id)}>
              <span className="tb-pct" aria-label={x.pct + '% dari target'}>{x.pct}<small>%</small></span>
              <span className="tb-n"><b>{x.t.nama}</b><small>{BAGIAN[x.t.bagian]} · {x.a.length} orang{x.krg ? ' · ' + x.krg + ' belum masuk target' : ''}</small></span>
              <ChevronDown className="tb-chev" size={18} aria-hidden="true" />
            </button>
            <div className="tb-bar" role="img" aria-label={x.pct + '% dari target'}><i style={{ width: Math.min(100, x.pct) + '%' }}></i></div>
            <div className="tb-stat">
              <span><b>{jam(x.lem)}</b>jam lembur</span><span><b>{x.cuti}</b>hari libur/cuti</span><span><b>{x.hasil}</b>hasil kerja</span>
            </div>
            {buka === x.t.id && <div className="tb-anggota">{x.a.map((o) => (
              <div className="tb-o" key={o.u.id}>
                <Avatar nama={o.u.name} ukuran={30} />
                <span className="tb-on"><b>{o.u.name}</b>{(o.l || o.nOff) ? <small>{o.l ? 'lembur ' + jam(o.l) + ' jam' : ''}{o.l && o.nOff ? ' · ' : ''}{o.nOff ? 'libur/cuti ' + o.nOff + ' hari' : ''}</small> : null}</span>
                <span className="tb-oj"><b className={o.tot < o.target ? 'krg' : 'ok'}>{jam(o.tot)}</b> / {jam(o.target)} jam<span className="mini"><i className={o.tot < o.target ? 'krg' : 'ok'} style={{ width: Math.min(100, o.target ? (o.tot / o.target) * 100 : 0) + '%' }}></i></span></span>
              </div>
            ))}</div>}
          </div>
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
const Judul = ({ children }: { children?: ReactNode }) => <div className="head head-rentang"><div><h1>Ringkasan biro</h1></div>{children}</div>;
