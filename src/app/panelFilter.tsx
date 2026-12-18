// Panel filter samping yang dipakai bersama oleh Log & Output dan Persetujuan:
// cari, filter tambahan, pemilih tanggal (semua / pekan / hari) dan ringkasan angka.
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { Fragment, useState, type ReactNode } from 'react';
import { HARI, addD, hariIni, monday, pd } from './hitung.ts';

export type ModeTgl = 'semua' | 'pekan' | 'hari';
const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const tgl2 = (s: string) => pd(s).getDate() + ' ' + BLN[pd(s).getMonth()];

export function useTanggal(terbaru?: string, awal0: ModeTgl = 'semua') {
  const [mode, setMode] = useState<ModeTgl>(awal0);
  const [tgl, setTgl] = useState('');
  const [awal, setPekan] = useState('');
  const pk = awal || monday(terbaru || hariIni());
  return {
    mode, setMode, tgl, setTgl, pk, setPekan,
    cocok: (d: string) => (mode === 'semua' ? true : mode === 'pekan' ? d >= pk && d <= addD(pk, 6) : d === tgl),
    reset: () => { setMode('semua'); setTgl(''); },
  };
}
export type Tanggal = ReturnType<typeof useTanggal>;

export function PanelFilter({ t, hitung, cari, setCari, placeholder = 'Cari nama pegawai', ekstra }: {
  t: Tanggal; hitung: (d: string) => number; cari: string; setCari: (v: string) => void; placeholder?: string;
  ekstra?: ReactNode;
}) {
  const hari = Array.from({ length: 7 }, (_, i) => addD(t.pk, i));
  const jml = hari.map(hitung), maks = Math.max(1, ...jml), total = jml.reduce((a, b) => a + b, 0);
  const kini = hariIni();
  return (
    <div className="rel-rail" role="search">
      <div className="rel-kotak">
        <label className="rel-cari"><Search size={16} aria-hidden="true" /><input type="search" aria-label={placeholder} placeholder={placeholder} value={cari} onChange={(e) => setCari(e.target.value)} /></label>
        {ekstra && <div className="rel-ekstra">{ekstra}</div>}
      </div>
      <div className="rel-kotak">
        <div className="rel-judul"><h3>Tanggal</h3><button className={'rel-semua' + (t.mode === 'semua' ? ' on' : '')} aria-pressed={t.mode === 'semua'} onClick={() => t.setMode('semua')}>Semua</button></div>
        <div className="rel-pekan">
          <button aria-label="Pekan sebelumnya" onClick={() => { t.setPekan(addD(t.pk, -7)); t.setMode('pekan'); }}><ChevronLeft size={17} /></button>
          <button className={'rel-label' + (t.mode === 'pekan' ? ' on' : '')} aria-pressed={t.mode === 'pekan'} onClick={() => t.setMode('pekan')}>
            {tgl2(t.pk)} - {tgl2(addD(t.pk, 6))}<small>{total} data</small>
          </button>
          <button aria-label="Pekan berikutnya" onClick={() => { t.setPekan(addD(t.pk, 7)); t.setMode('pekan'); }}><ChevronRight size={17} /></button>
        </div>
        <ul className="rel-hari" aria-label="Hari dalam pekan">
          {hari.map((d, i) => (
            <li key={d}>
              <button className={(t.mode === 'hari' && t.tgl === d ? 'on' : '') + (jml[i] ? '' : ' nol') + (d === kini ? ' kini' : '')} aria-pressed={t.mode === 'hari' && t.tgl === d} disabled={!jml[i]} onClick={() => { t.setTgl(d); t.setMode('hari'); }}>
                <span className="rh-t"><small>{HARI[pd(d).getDay()]}</small><b>{pd(d).getDate()}</b></span>
                <span className="rh-bar"><i style={{ width: (jml[i] / maks) * 100 + '%' }} /></span>
                <span className="rh-n">{jml[i] || '-'}</span>
              </button>
            </li>
          ))}
        </ul>
        <button className="rel-ini" onClick={() => { t.setPekan(monday(kini)); t.setMode('pekan'); }}>Ke pekan ini</button>
      </div>
    </div>
  );
}

export function Ringkas({ items }: { items: { n: ReactNode; l: string }[] }) {
  return <div className="rg-strip">{items.map((r) => <div key={r.l}><b>{r.n}</b><small>{r.l}</small></div>)}</div>;
}

/* baris konteks: jejak (breadcrumb) di kiri, angka untuk tingkat yang sedang dibuka di kanan */
export function Konteks({ krum, ke, stat }: { krum: string[]; ke: (i: number) => void; stat: { n: ReactNode; l: string }[] }) {
  return (
    <div className="lv-bar">
      <div className="tim-jejak" role="navigation" aria-label="Jejak">{krum.map((c, i) => i === krum.length - 1
        ? <b key={c} aria-current="page">{c}</b>
        : <Fragment key={c}><button onClick={() => ke(i)}>{c}</button><ChevronRight size={14} aria-hidden="true" /></Fragment>)}</div>
      <div className="lv-stat">{stat.map((r) => <span key={r.l}><b>{r.n}</b>{r.l}</span>)}</div>
    </div>
  );
}
