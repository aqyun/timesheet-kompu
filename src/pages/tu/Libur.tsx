import { AnimatePresence } from 'motion/react';
// Libur kantor: sekali diisi, berlaku untuk semua pegawai. Daftar di kiri, kalender di kanan, isian lewat popup.
import { MagneticButton } from '@/components/motion/button/magnetic';
import { Button } from '@/components/motion/button/base';
import { CalendarOff, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from '@/components/motion/animated-toast-stack';
import { useKantor } from '@/lib/data';
import { hariIni, pd, tglPanjang, tglPendek } from '@/lib/hitung';
import { pb } from '@/lib/pb';
import { cn } from '@/lib/utils';
import { GARIS, IKON, INPUT, KOTAK, Kosong, UTAMA } from '../bagian';
import { PilihTanggal, Popup, TombolBulan, jangkar, type Jangkar, Susut } from '../lentur';
import { TombolProses, sesudahCentang, useProses } from '../proses';
import { Penanggalan } from './Penanggalan';
import { Konfirmasi, Label, Pilih, useTataUsaha, type Tanya } from './bersama';

const WARNA: Record<string, string> = { 'Libur nasional': 'bg-rose-600 text-white', 'Cuti bersama': 'bg-amber-500 text-white' };

export default function LiburKantor({ muat }: { muat: () => void }) {
  const k = useKantor(), hi = hariIni();
  const { jalan } = useTataUsaha(muat);
  const [form, setForm] = useState<{ anchor: Jangkar; tgl: string }>();
  const [ym, setYm] = useState(hi.slice(0, 7));
  const [tanya, setTanya] = useState<Tanya>(null);
  const terisi = new Map(k.liburKantor.map((l) => [l.tanggal, l]));

  return (
    <>
      {/* dua kartu sejajar dan sama tinggi */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_26rem]">
        <div className={cn(KOTAK, 'order-2 flex min-w-0 flex-col rounded-3xl p-5 lg:order-1')}>
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
            <div className="min-w-0 flex-1">
              <h2 className="text-base">Daftar libur <span className="text-muted-foreground">({k.liburKantor.length})</span></h2>
              <p className="text-xs text-muted-foreground">Berlaku untuk semua pegawai dan mengurangi target jam.</p>
            </div>
            <MagneticButton strength={0.25} sound ripple type="button" className={UTAMA} onClick={(e) => setForm({ anchor: jangkar(e), tgl: '' })}>
              <Plus className="size-4" />Tambah tanggal libur
            </MagneticButton>
          </div>

          <AnimatePresence initial={false}>{k.liburKantor.map((l) => (
            <Susut key={l.id} className="border-b border-border last:border-b-0">
            <div className="flex items-center gap-4 py-3">
              <span className={cn('grid size-12 shrink-0 place-items-center rounded-2xl text-center leading-tight', WARNA[l.jenis] || 'bg-primary text-primary-foreground')}>
                <span><b className="block text-base font-semibold tabular-nums">{pd(l.tanggal).getDate()}</b><span className="block text-[10px] uppercase">{tglPendek(l.tanggal).split(' ')[1]}</span></span>
              </span>
              {/* klik barisnya: kalender pindah ke bulan itu */}
              <button type="button" className="min-w-0 flex-1 cursor-pointer text-left" onClick={() => setYm(l.tanggal.slice(0, 7))}>
                <b className="block text-sm font-medium break-words">{l.ket || l.jenis}</b>
                <small className="block text-xs text-muted-foreground">{tglPanjang(l.tanggal)}, {l.jenis}</small>
              </button>
              <button type="button" className={IKON} aria-label={'Hapus libur ' + tglPanjang(l.tanggal)} title="Hapus"
                onClick={(e) => setTanya({ judul: 'Hapus libur kantor?', isi: `${tglPanjang(l.tanggal)} akan dihitung sebagai hari kerja lagi bila jatuh pada hari kerja.`, tombol: 'Hapus', anchor: jangkar(e), ya: () => void jalan('Menghapus libur kantor ' + tglPanjang(l.tanggal), () => pb.collection('libur').delete(l.id)) })}>
                <Trash2 className="size-4" />
              </button>
            </div>
            </Susut>
          ))}</AnimatePresence>
          {!k.liburKantor.length && (
            <div className="grid flex-1 place-content-center justify-items-center gap-2 py-12 text-center">
              <span className="grid size-14 place-items-center rounded-full bg-muted text-muted-foreground"><CalendarOff className="size-6" /></span>
              <b className="text-sm font-medium">Belum ada libur kantor</b>
              <small className="text-xs text-muted-foreground">Klik tombol tambah, atau klik tanggal di kalender.</small>
            </div>
          )}
        </div>

        <div className="order-1 lg:sticky lg:top-4 lg:order-2 lg:self-start">
        <Penanggalan ym={ym} setYm={setYm} terpilih={form?.tgl}
          tanda={(d) => { const l = terisi.get(d); return l && { warna: WARNA[l.jenis] || 'bg-primary text-primary-foreground', ket: `${l.jenis}${l.ket && `: ${l.ket}`}` }; }}
          klik={(d, anchor) => !terisi.has(d) && setForm({ anchor, tgl: d })}
          legenda={Object.entries(WARNA)} />
        </div>
      </div>
      <Popup open={!!form} onClose={() => setForm(undefined)} anchor={form?.anchor} lebar={340} tinggi={620} label="Tambah tanggal libur">
        {form && <FormLibur awal={form.tgl} muat={muat} tutup={() => setForm(undefined)} selesai={(d) => setYm(d.slice(0, 7))} />}
      </Popup>
      <Konfirmasi tanya={tanya} tutup={() => setTanya(null)} />
    </>
  );
}

function FormLibur({ awal, muat, tutup, selesai }: { awal: string; muat: () => void; tutup: () => void; selesai: (d: string) => void }) {
  const k = useKantor();
  const { jalan } = useTataUsaha(muat);
  const [tgl, setTgl] = useState(awal);
  const [ym, setYm] = useState((awal || hariIni()).slice(0, 7));
  const [jenis, setJenis] = useState('Libur nasional');
  const [ket, setKet] = useState('');
  const [status, proses] = useProses();
  const terisi = Object.fromEntries(k.liburKantor.map((l) => [l.tanggal, l.jenis]));

  async function kirim(e: FormEvent) {
    e.preventDefault();
    if (status === 'loading' || status === 'success') return;
    if (!tgl) return void toast.warning('Pilih tanggalnya dulu');
    if (terisi[tgl]) return void toast.warning('Tanggal itu sudah tercatat');
    await proses(async () => {
      const ok = await jalan('Menambah libur kantor ' + tglPanjang(tgl), () => pb.collection('libur').create({ pegawai: '', tanggal: tgl, jenis, ket: ket.trim() }));
      if (ok) { selesai(tgl); sesudahCentang(tutup); }
      return ok;
    });
  }

  return (
    <form onSubmit={kirim} className="flex flex-col gap-3 p-5">
      <div>
        <h2 className="text-base">Tambah tanggal libur</h2>
        <p className="text-xs text-muted-foreground" aria-live="polite">{tgl ? tglPanjang(tgl) : 'Pilih tanggalnya di bawah.'}</p>
      </div>
      <div className="flex flex-col items-start gap-2 rounded-2xl border border-border p-3">
        <TombolBulan ym={ym} pilih={setYm} />
        <div className="w-full"><PilihTanggal ym={ym} nilai={tgl} terisi={terisi} pilih={setTgl} /></div>
      </div>
      <Label teks="Jenis">
        <Pilih label="Jenis libur" value={jenis} onChange={setJenis}>
          {Object.keys(WARNA).map((j) => <option key={j}>{j}</option>)}
        </Pilih>
      </Label>
      <Label teks="Keterangan">
        <input className={cn(INPUT, 'rounded-full text-foreground')} placeholder="Misalnya: Hari Raya Natal" value={ket} onChange={(e) => setKet(e.target.value)} />
      </Label>
      <div className="flex justify-end gap-2">
        <Button sound ripple variant="outline" type="button" className={GARIS} onClick={tutup}>Batal</Button>
        <TombolProses type="submit" className={UTAMA} status={status}>Simpan</TombolProses>
      </div>
    </form>
  );
}
