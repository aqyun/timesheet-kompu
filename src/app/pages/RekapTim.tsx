// Rekap tim untuk Ketua Tim dan Kasubbag, dipindah dari mockup/rekap-atasan.html.
import { Fragment, useEffect, useState } from 'react';
import { batasLemburBanyak, hariAntara, jam, kerja, pd, statusRekap, tglPendek, HARI, type StatusRekap } from '../hitung.ts';
import { bawahan, pb, pesan, salahSatu, useKantor } from '../pb.ts';
import { muatRekap, type Orang } from '../rekap.ts';
import { PilihRentang, rentangAwal, toast } from '../ui.tsx';

const ST: Record<StatusRekap, string> = { banyak: 'Kurang, lembur banyak', kurang: 'Kurang dari target', karena: 'Tercapai karena lembur', ok: 'Tercapai' };
const URUT: Record<StatusRekap, number> = { banyak: 0, kurang: 1, karena: 2, ok: 3 };

export const Bar = ({ b, l, max }: { b: number; l: number; max: number }) => {
  const p = Math.min(100, (b / (max || 1)) * 100);
  return <div className="tbar"><i style={{ width: p + '%' }}></i><i className="l" style={{ width: Math.min(100 - p, (l / (max || 1)) * 100) + '%' }}></i></div>;
};
export const Kpi = ({ l, v, u, foot }: { l: string; v: string | number; u: string; foot: string }) => (
  <div className="card kpi"><div className="lbl">{l}</div><div className="val mono">{v} <small>{u}</small></div><div className="foot">{foot}</div></div>
);

export default function RekapTim() {
  const k = useKantor(), anggota = bawahan(k);
  const [r, setR] = useState(rentangAwal);
  const [tampil, setTampil] = useState<'ringkas' | 'hari'>('ringkas');
  const [filt, setFilt] = useState<'semua' | StatusRekap>('semua');
  const [buka, setBuka] = useState('');
  const [data, setData] = useState<Orang[] | null>(null);
  const [tunggu, setTunggu] = useState<Record<string, number>>({});

  useEffect(() => {
    setData(null);
    muatRekap(k, anggota, r.a, r.b).then(setData).catch((e) => { toast(pesan(e)); setData([]); });
  }, [r.a, r.b]);
  useEffect(() => { // menunggu persetujuan, semua tanggal
    if (!anggota.length) return;
    pb.collection('kegiatan').getFullList({ filter: `${salahSatu('pegawai', anggota.map((u) => u.id))} && status = "diajukan"`, fields: 'pegawai' })
      .then((l) => setTunggu(l.reduce<Record<string, number>>((a, x) => ({ ...a, [x.pegawai]: (a[x.pegawai] || 0) + 1 }), {}))).catch(() => {});
  }, []);

  const hari = hariAntara(r.a, r.b), nk = hari.filter(kerja).length, banyak = batasLemburBanyak(hari);
  const all = (data || []).map((o) => ({ o, s: statusRekap(o.tot, o.l, o.target, banyak) })).sort((a, b) => URUT[a.s] - URUT[b.s] || a.o.tot - b.o.tot);
  const n = (s: StatusRekap) => all.filter((x) => x.s === s).length, max = Math.max(1, ...all.map((x) => Math.max(x.o.target, x.o.tot)));
  const list = all.filter((x) => filt === 'semua' || x.s === filt);

  const jenis = (o: Orang) => { // jam per judul kerja, enam terbesar
    const m = new Map<string, number>();
    o.kg.forEach((x) => m.set(x.judul, (m.get(x.judul) || 0) + x.e - x.s));
    return [...m].sort((a, b) => b[1] - a[1]).slice(0, 6);
  };
  const det = (o: Orang) => (
    <div className="det">
      <div><h3>Per hari</h3>{o.hari.filter((x) => kerja(x.t) || x.b + x.l).map((x) => (
        <div className="day" key={x.t}><span>{tglPendek(x.t)}</span><Bar b={x.b} l={x.l} max={12 * 60} />
          <span>{[x.b + x.l ? jam(x.b + x.l) + ' jam' + (x.l ? ', ' + jam(x.l) + ' lembur' : '') : '', x.off || ''].filter(Boolean).join(', ') || 'kosong'}</span></div>
      ))}</div>
      <div><h3>Jenis pekerjaan</h3><ul>{jenis(o).map(([j, m]) => <li key={j}><span>{j}</span><b>{jam(m)} jam</b></li>)}</ul>
        {o.kendala && <p className="note2"><b>Kendala:</b> {o.kendala}</p>}
        <p className="note2">{tunggu[o.u.id] ? tunggu[o.u.id] + ' kegiatan menunggu persetujuanmu.' : 'Tidak ada yang menunggu persetujuan.'}</p></div>
    </div>
  );
  const kode = (off: string) => (/^(Libur|Cuti bersama)/.test(off) ? 'L' : off.startsWith('Sakit') ? 'S' : 'C');
  const kisi = (
    <>
      <div className="gulir"><table className="kisi">
        <thead><tr><th scope="col">Pegawai</th>{hari.map((t) => <th scope="col" key={t} className={kerja(t) ? '' : 'w'}>{HARI[pd(t).getDay()]}<br />{tglPendek(t)}</th>)}<th scope="col">Total</th></tr></thead>
        <tbody>{list.map(({ o }) => (
          <tr key={o.u.id}><th scope="row">{o.u.name}</th>{o.hari.map((x) => {
            const tot = x.b + x.l, [c, isi] = x.off && !tot ? ['off', kode(x.off)] : x.l ? ['lbr', jam(tot)] : !kerja(x.t) ? ['w', tot ? jam(tot) : ''] : x.b < k.aturan.targetHarian ? ['krg', jam(x.b)] : ['', jam(x.b)];
            return <td key={x.t} className={c} title={`${tglPendek(x.t)}: ${jam(x.b)} jam biasa, ${jam(x.l)} lembur${x.off ? ', ' + x.off : ''}`}>{isi}</td>;
          })}<td className="mono"><b>{jam(o.tot)}</b></td></tr>
        ))}</tbody>
      </table></div>
      <p className="note2" style={{ padding: '0 16px' }}>Merah: di bawah {jam(k.aturan.targetHarian)} jam. Kuning: ada lembur. C cuti, S sakit, L libur kantor.</p>
    </>
  );

  return (
    <>
      <div className="head head-rentang">
        <div className="head-kiri">
          <h1>Rekap tim</h1>
          <div className="fbar" role="group" aria-label="Tampilan">
            <button className={tampil === 'ringkas' ? 'on' : ''} aria-pressed={tampil === 'ringkas'} onClick={() => setTampil('ringkas')}>Ringkasan</button>
            <button className={tampil === 'hari' ? 'on' : ''} aria-pressed={tampil === 'hari'} onClick={() => setTampil('hari')}>Per hari</button>
          </div>
        </div>
        <PilihRentang r={r} ubah={setR} />
      </div>
      {!data ? <p className="sub">Menghitung…</p> : <>
        <div className="grid g4">
          <Kpi l="Target rentang ini" v={jam(nk * k.aturan.targetHarian)} u="jam" foot={`${nk} hari kerja × ${jam(k.aturan.targetHarian)} jam`} />
          <Kpi l="Belum masuk target" v={n('banyak') + n('kurang')} u="orang" foot={n('banyak') + ' di antaranya lembur banyak'} />
          <Kpi l="Total lembur tim" v={jam(all.reduce((a, x) => a + x.o.l, 0))} u="jam" foot={all.filter((x) => x.o.l).length + ' orang lembur'} />
          <Kpi l="Menunggu persetujuan" v={Object.values(tunggu).reduce((a, x) => a + x, 0)} u="kegiatan" foot={Object.keys(tunggu).length + ' orang'} />
        </div>
        <div className="card rekap">
          <div className="fbar" role="group" aria-label="Saring status">
            {(['semua', 'banyak', 'kurang', 'karena', 'ok'] as const).map((s) => <button key={s} className={filt === s ? 'on' : ''} aria-pressed={filt === s} onClick={() => setFilt(s)}>{s === 'semua' ? 'Semua ' + all.length : ST[s] + ' ' + n(s)}</button>)}
          </div>
          {!list.length ? <p className="note2" style={{ padding: '0 16px' }}>Tidak ada pegawai dengan status ini.</p> : tampil === 'hari' ? kisi : <>
            <div className="r th"><span>Pegawai</span><span>Jam biasa dan lembur terhadap target</span><span>Total</span><span>Lembur</span><span>Status</span></div>
            {list.map(({ o, s }) => (
              <Fragment key={o.u.id}>
                <button className="r" aria-expanded={buka === o.u.id} onClick={() => setBuka(buka === o.u.id ? '' : o.u.id)}>
                  <span><b>{o.u.name}</b><small>{o.u.jabatan}</small></span>
                  <span><Bar b={o.b} l={o.l} max={max} /><small>{jam(o.b)} jam biasa{o.l ? ', ' + jam(o.l) + ' jam lembur' : ''}{o.tot < o.target ? ', kurang ' + jam(o.target - o.tot) : ''}{o.nOff ? ', ' + o.nOff + ' hari libur/cuti' : ''}</small></span>
                  <span className="num mono">{jam(o.tot)}</span><span className="num mono">{o.l ? jam(o.l) : '0'}</span>
                  <span className={'stat s-' + s}>{ST[s]}</span>
                </button>
                {buka === o.u.id && det(o)}
              </Fragment>
            ))}
          </>}
        </div>
        <p className="note2">{tglPendek(r.a)} sampai {tglPendek(r.b)} {r.b.slice(0, 4)}. Lembur banyak berarti minimal {jam(banyak)} jam pada rentang ini (ambang ini belum dikonfirmasi). Kegiatan draf belum ikut dihitung.</p>
      </>}
    </>
  );
}
