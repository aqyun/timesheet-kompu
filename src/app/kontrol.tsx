// Kontrol formulir buatan sendiri (pengganti select, input tanggal, input jam bawaan browser).
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronLeft, ChevronRight, Check, Clock, CalendarDays, Search } from 'lucide-react';
import { BULAN, HARI, addM, hariBulan, hariIni, mlabel, pd } from './hitung.ts';

type Ev = { target: { value: string } };

/* lapisan melayang di bawah pemicunya; ditutup oleh klik di luar, Escape, atau gulir halaman */
function Lapis({ anchor, tutup, cls, children }: { anchor: HTMLElement; tutup: () => void; cls: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const r = anchor.getBoundingClientRect(), el = ref.current!;
    const h = el.offsetHeight, w = el.offsetWidth;
    let top = r.bottom + 6;
    if (top + h > innerHeight - 8) top = Math.max(8, r.top - h - 6);
    setPos({ left: Math.max(8, Math.min(r.left, innerWidth - w - 8)), top });
  }, [anchor]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); tutup(); anchor.focus(); } };
    const p = (e: PointerEvent) => { const t = e.target as Node; if (!ref.current?.contains(t) && !anchor.contains(t)) tutup(); };
    const g = (e: Event) => { if (!ref.current?.contains(e.target as Node)) tutup(); };
    document.addEventListener('keydown', k, true);
    document.addEventListener('pointerdown', p, true);
    addEventListener('scroll', g, true);
    addEventListener('resize', tutup);
    return () => { document.removeEventListener('keydown', k, true); document.removeEventListener('pointerdown', p, true); removeEventListener('scroll', g, true); removeEventListener('resize', tutup); };
  }, [anchor, tutup]);
  return createPortal(
    <div ref={ref} className={'lapis ' + cls} style={{ left: pos?.left ?? 0, top: pos?.top ?? 0, minWidth: anchor.offsetWidth, visibility: pos ? 'visible' : 'hidden' }}
      onPointerDown={(e) => e.stopPropagation()}>{children}</div>,
    document.body
  );
}

/* ---------- Pilih: pengganti <select>, memakai <option> yang sama ---------- */
export function Pilih({ value, onChange, children, className = '', disabled, ...aria }: {
  value: string; onChange: (e: Ev) => void; children?: ReactNode; className?: string; disabled?: boolean; 'aria-label'?: string;
}) {
  const sumber = useRef<HTMLSelectElement>(null), tombol = useRef<HTMLButtonElement>(null);
  const [buka, setBuka] = useState(false), [label, setLabel] = useState(''), [opsi, setOpsi] = useState<{ v: string; t: string }[]>([]);
  const [cari, setCari] = useState(''), [aktif, setAktif] = useState(0);
  // <option> dibaca dari select tersembunyi, jadi komponen pembuat opsi seperti OpsiTim tetap bisa dipakai
  useLayoutEffect(() => {
    const s = sumber.current!;
    const o = Array.from(s.options, (x) => ({ v: x.value, t: x.text }));
    setOpsi((p) => (JSON.stringify(p) === JSON.stringify(o) ? p : o));
    setLabel(s.selectedOptions[0]?.text ?? '');
  });
  const tutup = () => { setBuka(false); setCari(''); };
  const daftar = cari ? opsi.filter((o) => o.t.toLowerCase().includes(cari.toLowerCase())) : opsi;
  const pilih = (v: string) => { onChange({ target: { value: v } }); tutup(); tombol.current?.focus(); };
  const bukaMenu = () => { setAktif(Math.max(0, daftar.findIndex((o) => o.v === value))); setBuka(true); };
  const tombolKey = (e: React.KeyboardEvent) => {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); bukaMenu(); }
  };
  const menuKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setAktif((a) => Math.min(daftar.length - 1, a + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAktif((a) => Math.max(0, a - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (daftar[aktif]) pilih(daftar[aktif].v); }
  };
  useEffect(() => { if (buka) document.querySelector('.lapis .opsi.aktif')?.scrollIntoView({ block: 'nearest' }); }, [aktif, buka]);
  return (
    <span className={'pilih ' + className}>
      <select ref={sumber} value={value} onChange={() => {}} tabIndex={-1} aria-hidden="true" hidden>{children}</select>
      <button type="button" ref={tombol} className={'kontrol' + (buka ? ' buka' : '')} disabled={disabled} aria-haspopup="listbox" aria-expanded={buka} {...aria}
        onClick={() => (buka ? tutup() : bukaMenu())} onKeyDown={tombolKey}>
        <span className="isi">{label || ' '}</span><ChevronDown size={15} aria-hidden="true" />
      </button>
      {buka && tombol.current && (
        <Lapis anchor={tombol.current} tutup={tutup} cls="menu">
          {opsi.length > 9 && <label className="cari"><Search size={14} aria-hidden="true" /><input autoFocus placeholder="Cari…" value={cari} onChange={(e) => { setCari(e.target.value); setAktif(0); }} onKeyDown={menuKey} /></label>}
          <div className="daftar" role="listbox" tabIndex={opsi.length > 9 ? -1 : 0} ref={(el) => { if (el && opsi.length <= 9) el.focus({ preventScroll: true }); }} onKeyDown={menuKey}>
            {daftar.map((o, i) => (
              <button type="button" key={o.v + i} role="option" aria-selected={o.v === value} tabIndex={-1} className={'opsi' + (i === aktif ? ' aktif' : '') + (o.v === value ? ' dipilih' : '')}
                onMouseEnter={() => setAktif(i)} onClick={() => pilih(o.v)}>
                <span>{o.t}</span>{o.v === value && <Check size={14} aria-hidden="true" />}
              </button>
            ))}
            {!daftar.length && <div className="kosong">Tidak ada yang cocok</div>}
          </div>
        </Lapis>
      )}
    </span>
  );
}

/* ---------- Tanggal: pengganti <input type="date"> ---------- */
export function Tanggal({ value, onChange, min, max, className = '', ...aria }: {
  value: string; onChange: (e: Ev) => void; min?: string; max?: string; className?: string; 'aria-label'?: string;
}) {
  const tombol = useRef<HTMLButtonElement>(null);
  const [buka, setBuka] = useState(false), [ym, setYm] = useState((value || hariIni()).slice(0, 7));
  const tutup = () => setBuka(false);
  const hari = hariBulan(ym), kosong = (pd(hari[0]).getDay() + 6) % 7, hi = hariIni();
  const dilarang = (d: string) => (!!min && d < min) || (!!max && d > max);
  const pilih = (d: string) => { onChange({ target: { value: d } }); tutup(); tombol.current?.focus(); };
  const teks = value ? pd(value).getDate() + ' ' + BULAN[pd(value).getMonth()] + ' ' + pd(value).getFullYear() : '';
  return (
    <span className={'pilih ' + className}>
      <button type="button" ref={tombol} className={'kontrol' + (buka ? ' buka' : '')} aria-haspopup="dialog" aria-expanded={buka} {...aria}
        onClick={() => { if (!buka) setYm((value || hi).slice(0, 7)); setBuka(!buka); }}>
        <CalendarDays size={15} aria-hidden="true" /><span className={'isi' + (teks ? '' : ' ph')}>{teks || 'Pilih tanggal'}</span>
      </button>
      {buka && tombol.current && (
        <Lapis anchor={tombol.current} tutup={tutup} cls="kal">
          <div className="kal-kepala">
            <button type="button" className="iconbtn" aria-label="Bulan sebelumnya" onClick={() => setYm(addM(ym, -1))}><ChevronLeft size={15} /></button>
            <b>{mlabel(ym)}</b>
            <button type="button" className="iconbtn" aria-label="Bulan berikutnya" onClick={() => setYm(addM(ym, 1))}><ChevronRight size={15} /></button>
          </div>
          <div className="kal-grid">
            {[...HARI.slice(1), HARI[0]].map((h) => <span key={h} className="hr">{h}</span>)}
            {Array.from({ length: kosong }, (_, i) => <span key={'k' + i} />)}
            {hari.map((d) => (
              <button type="button" key={d} disabled={dilarang(d)} className={(d === value ? 'dipilih ' : '') + (d === hi ? 'ini ' : '') + (pd(d).getDay() % 6 === 0 ? 'akhir' : '')}
                onClick={() => pilih(d)}>{+d.slice(8)}</button>
            ))}
          </div>
          <div className="kal-kaki"><button type="button" className="link" disabled={dilarang(hi)} onClick={() => pilih(hi)}>Hari ini</button></div>
        </Lapis>
      )}
    </span>
  );
}

/* ---------- Jam: pengganti <input type="time"> ---------- */
export function Jam({ value, onChange, langkah = 15, className = '', ...aria }: {
  value: string; onChange: (e: Ev) => void; langkah?: number; className?: string; 'aria-label'?: string; id?: string;
}) {
  const tombol = useRef<HTMLButtonElement>(null);
  const [buka, setBuka] = useState(false);
  const tutup = () => setBuka(false);
  const [h, m] = value ? value.split(':') : ['', ''];
  const jamList = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
  const menit = Array.from({ length: Math.ceil(60 / langkah) }, (_, i) => String(i * langkah).padStart(2, '0'));
  const set = (hh: string, mm: string, selesai: boolean) => { onChange({ target: { value: hh + ':' + mm } }); if (selesai) { tutup(); tombol.current?.focus(); } };
  useEffect(() => { if (buka) document.querySelectorAll('.lapis.jam .on').forEach((e) => e.scrollIntoView({ block: 'center' })); }, [buka]);
  return (
    <span className={'pilih ' + className}>
      <button type="button" ref={tombol} className={'kontrol' + (buka ? ' buka' : '')} aria-haspopup="dialog" aria-expanded={buka} {...aria}
        onClick={() => setBuka(!buka)}>
        <Clock size={15} aria-hidden="true" /><span className={'isi mono' + (value ? '' : ' ph')}>{value ? value.replace(':', '.') : '––.––'}</span>
      </button>
      {buka && tombol.current && (
        <Lapis anchor={tombol.current} tutup={tutup} cls="jam">
          <div className="kol" role="listbox" aria-label="Jam">{jamList.map((x) => <button type="button" key={x} className={x === h ? 'on' : ''} onClick={() => set(x, m || '00', false)}>{x}</button>)}</div>
          <div className="kol" role="listbox" aria-label="Menit">{menit.map((x) => <button type="button" key={x} className={x === m ? 'on' : ''} onClick={() => set(h || '08', x, true)}>{x}</button>)}</div>
        </Lapis>
      )}
    </span>
  );
}
