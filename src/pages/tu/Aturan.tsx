// Aturan jam kerja, dipakai untuk menghitung lembur.
import { TombolProses, useProses } from '../proses';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { toast } from '@/components/motion/animated-toast-stack';
import { useKantor, type RamadanSimpan } from '@/lib/data';
import { addD, hariIni, m2t, t2m, tglPendek } from '@/lib/hitung';
import { pb } from '@/lib/pb';
import { cn } from '@/lib/utils';
import { GARIS, IKON, INPUT, KOTAK, UTAMA } from '../bagian';
import { JamInput, TglInput } from '../lentur';
import { useTataUsaha } from './bersama';

export default function AturanJam({ muat }: { muat: () => void }) {
  const A = useKantor().aturan;
  const { jalan } = useTataUsaha(muat);
  const [f, setF] = useState({ masuk: m2t(A.masuk), pulang: m2t(A.pulang), jumat: m2t(A.pulangJumat), tol: String(A.toleransi), maks: String(A.maksLembur) });

  const [statusSimpan, prosesSimpan] = useProses();
  function simpan() {
    if (!f.masuk || !f.pulang || !f.jumat || f.tol === '' || f.maks === '') return (toast.warning('Isi semua kolom'), false);
    if (t2m(f.pulang) <= t2m(f.masuk) || t2m(f.jumat) <= t2m(f.masuk)) return (toast.warning('Jam pulang harus sesudah jam masuk'), false);
    if (!(+f.tol >= 0) || !(+f.maks >= 0)) return (toast.warning('Angka tidak boleh kurang dari nol'), false);
    const nilai = { jam_masuk: f.masuk, pulang: f.pulang, pulang_jumat: f.jumat, toleransi_menit: +f.tol, maks_lembur_hari_kerja: +f.maks };
    return jalan('Mengubah aturan jam kerja', async () => {
      const ada = await pb.collection('aturan').getFullList({ requestKey: null });
      await Promise.all(Object.entries(nilai).map(([kunci, v]) => {
        const r = ada.find((x) => x.kunci === kunci);
        return r ? pb.collection('aturan').update(r.id, { nilai: v }, { requestKey: null }) : pb.collection('aturan').create({ kunci, nilai: v }, { requestKey: null });
      }));
    });
  }

  // jam Ramadan: berlaku hanya pada tanggalnya, bulan lain tidak ikut berubah
  const lama: RamadanSimpan[] = (A.ramadan || []).map((r) => ({ dari: r.dari, sampai: r.sampai, masuk: m2t(r.masuk), pulang: m2t(r.pulang), pulang_jumat: m2t(r.pulangJumat), target_jam: r.targetHarian / 60 }));
  const [rm, setRm] = useState<RamadanSimpan>({ dari: hariIni(), sampai: addD(hariIni(), 29), masuk: '08:00', pulang: '15:00', pulang_jumat: '15:30', target_jam: 6.5 });
  const sibuk = useRef(false); // klik berulang tidak mengirim dua kali
  const simpanRamadan = async (aksi: string, daftar: RamadanSimpan[]) => {
    if (sibuk.current) return;
    sibuk.current = true;
    const ok = await jalan(aksi, async () => {
      const kol = pb.collection('aturan');
      const r = (await kol.getFullList({ requestKey: null })).find((x) => x.kunci === 'ramadan');
      // server menolak daftar kosong, jadi periode terakhir dihapus bersama barisnya
      if (!daftar.length) return r && kol.delete(r.id, { requestKey: null });
      return r ? kol.update(r.id, { nilai: daftar }, { requestKey: null }) : kol.create({ kunci: 'ramadan', nilai: daftar }, { requestKey: null });
    });
    sibuk.current = false;
    return ok;
  };
  const tambahRamadan = () => {
    if (!rm.masuk || !rm.pulang || !rm.pulang_jumat || !(rm.target_jam > 0)) return (toast.warning('Isi semua kolom Ramadan'), false);
    if (t2m(rm.pulang) <= t2m(rm.masuk) || t2m(rm.pulang_jumat) <= t2m(rm.masuk)) return (toast.warning('Jam pulang harus sesudah jam masuk'), false);
    if (lama.some((r) => rm.dari <= r.sampai && rm.sampai >= r.dari)) return (toast.warning('Tanggalnya bertumpuk dengan periode yang sudah ada'), false);
    return simpanRamadan('Menambah jam Ramadan', [...lama, rm].sort((a, b) => a.dari.localeCompare(b.dari)));
  };
  const jamRm = (label: string, kol: 'masuk' | 'pulang' | 'pulang_jumat') => <div><p className="mb-1 text-xs font-medium text-muted-foreground">{label}</p><JamInput label={'Ramadan ' + label} value={rm[kol]} onChange={(v) => setRm({ ...rm, [kol]: v })} /></div>;

  const isian = (judul: string, ket: string, kontrol: ReactNode) => (
    <div className="flex min-w-0 flex-col gap-2.5 rounded-2xl border border-border p-4">
      <b className="text-sm font-medium">{judul}</b>
      {kontrol}
      <small className="text-xs text-muted-foreground">{ket}</small>
    </div>
  );
  const jamnya = (label: string, kol: 'masuk' | 'pulang' | 'jumat') => <JamInput label={label} value={f[kol]} onChange={(v) => setF({ ...f, [kol]: v })} />;
  // tombol minus dan plus, bentuknya sama dengan isian jam
  const angka = (label: string, kol: 'tol' | 'maks', langkah: number, satuan: string) => {
    const geser = (n: number) => setF({ ...f, [kol]: String(Math.max(0, (+f[kol] || 0) + n)) });
    const tombol = 'press grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-card hover:text-foreground';
    return (
      <span className="flex h-11 items-center gap-0.5 rounded-full bg-muted px-1 focus-within:ring-2 focus-within:ring-ring/40">
        <button type="button" className={tombol} aria-label={`${label} kurangi ${langkah}`} onClick={() => geser(-langkah)}><Minus className="size-3.5" /></button>
        <input inputMode="numeric" aria-label={label} value={f[kol]} onChange={(e) => setF({ ...f, [kol]: e.target.value.replace(/\D/g, '') })}
          className="w-full min-w-0 bg-transparent text-right text-base font-medium tabular-nums outline-none" />
        <span className="w-full min-w-0 pl-1.5 text-xs text-muted-foreground">{satuan}</span>
        <button type="button" className={tombol} aria-label={`${label} tambah ${langkah}`} onClick={() => geser(langkah)}><Plus className="size-3.5" /></button>
      </span>
    );
  };

  // ringkasan mengikuti isian, sebelum disimpan
  const HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];
  const masuk = f.masuk ? t2m(f.masuk) : 0;
  const akhir = Math.max(...[f.pulang, f.jumat].map((x) => (x ? t2m(x) : 0)), masuk + 1);
  const titik = (v: string) => v.replace(':', '.') || '--.--';

  return (
    <form onSubmit={(e: FormEvent) => { e.preventDefault(); void prosesSimpan(simpan); }} className="grid w-full items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="flex min-w-0 flex-col gap-5">
        <div className={cn(KOTAK, 'rounded-3xl p-6')}>
          <h2 className="text-base">Jam kerja</h2>
          <p className="text-xs text-muted-foreground">Dipakai untuk menghitung lembur. Jam Ramadan diisi terpisah di bawah.</p>
          <div className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(11.5rem,1fr))] gap-3">
            {isian('Jam masuk', 'Berlaku Senin sampai Jumat', jamnya('Jam masuk', 'masuk'))}
            {isian('Pulang Senin–Kamis', 'Lewat jam ini dihitung lembur', jamnya('Pulang Senin–Kamis', 'pulang'))}
            {isian('Pulang Jumat', 'Khusus hari Jumat', jamnya('Pulang Jumat', 'jumat'))}
          </div>
          <h2 className="mt-6 text-base">Toleransi dan lembur</h2>
          <div className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(14rem,1fr))] gap-3">
            {isian('Toleransi terlambat', 'Kelonggaran sesudah jam masuk', angka('Toleransi terlambat', 'tol', 5, 'menit'))}
            {isian('Batas lembur hari kerja', 'Paling banyak dalam sehari', angka('Batas lembur hari kerja', 'maks', 1, 'jam'))}
          </div>
          <div className="mt-5 flex justify-end border-t border-border pt-5">
            <TombolProses type="submit" className={UTAMA} status={statusSimpan}>Simpan aturan</TombolProses>
          </div>
        </div>

        <section className={cn(KOTAK, 'rounded-3xl p-6')}>
          <h2 className="text-base">Jam kerja Ramadan</h2>
          <p className="text-xs text-muted-foreground">Berlaku hanya pada tanggal yang dipilih. Isian awal, sesuaikan dengan surat edaran tahun berjalan.</p>
          {lama.map((r) => (
            <div key={r.dari} className="mt-3 flex items-center gap-3 border-t border-border pt-3">
              <span className="min-w-0 flex-1">
                <b className="block text-sm font-medium">{tglPendek(r.dari)} {r.dari.slice(0, 4)} – {tglPendek(r.sampai)} {r.sampai.slice(0, 4)}</b>
                <small className="block text-xs text-muted-foreground tabular-nums">Masuk {r.masuk}, pulang {r.pulang}, Jumat {r.pulang_jumat}, target {r.target_jam.toLocaleString('id-ID')} jam per hari</small>
              </span>
              <button type="button" className={IKON} aria-label={'Hapus jam Ramadan ' + r.dari} title="Hapus" onClick={() => simpanRamadan('Menghapus jam Ramadan', lama.filter((x) => x.dari !== r.dari))}><Trash2 className="size-4" /></button>
            </div>
          ))}
          <div className="mt-4 grid items-end gap-x-3 gap-y-4 border-t border-border pt-5 sm:grid-cols-3">
            <TglInput label="Dari" value={rm.dari} ubah={(d) => setRm({ ...rm, dari: d, sampai: d > rm.sampai ? d : rm.sampai })} />
            <TglInput label="Sampai" value={rm.sampai} ubah={(d) => setRm({ ...rm, sampai: d, dari: d < rm.dari ? d : rm.dari })} />
            <label className="text-xs font-medium text-muted-foreground">
              <span className="mb-1 block pl-1">Target (jam per hari)</span>
              <input type="number" step="0.5" min="1" className={cn(INPUT, 'h-10 rounded-full px-4 text-center text-foreground tabular-nums')} value={rm.target_jam} onChange={(e) => setRm({ ...rm, target_jam: +e.target.value })} />
            </label>
            {jamRm('Masuk', 'masuk')}
            {jamRm('Pulang Sen–Kam', 'pulang')}
            {jamRm('Pulang Jumat', 'pulang_jumat')}
          </div>
          <div className="mt-5 flex justify-end border-t border-border pt-5"><TombolProses variant="outline" type="button" className={GARIS} aksi={tambahRamadan}>Tambah periode Ramadan</TombolProses></div>
        </section>
      </div>

      <aside className={cn(KOTAK, 'rounded-3xl p-6 xl:sticky xl:top-4')}>
        <h2 className="text-base">Seminggu</h2>
        <p className="text-xs text-muted-foreground">Berubah langsung mengikuti isian.</p>
        <ul className="mt-5 flex flex-col gap-4">
          {HARI.map((h) => {
            const pulang = h === 'Jumat' ? f.jumat : f.pulang;
            const lebar = pulang && f.masuk ? Math.max(0, (t2m(pulang) - masuk) / (akhir - masuk)) * 100 : 0;
            return (
              <li key={h}>
                <div className="mb-1 flex justify-between gap-3 text-xs">
                  <span className="font-medium">{h}</span>
                  <span className="text-muted-foreground tabular-nums">{titik(f.masuk)} – {titik(pulang)}</span>
                </div>
                <div className="h-2 rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: lebar + '%' }} />
                </div>
              </li>
            );
          })}
        </ul>
        <dl className="mt-6 grid grid-cols-2 gap-3 border-t border-border pt-5">
          <div>
            <dt className="text-xs text-muted-foreground">Paling lambat masuk</dt>
            <dd className="text-2xl font-medium tabular-nums">{f.masuk ? m2t((masuk + (+f.tol || 0)) % 1440).replace(':', '.') : '--.--'}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Lembur maksimal</dt>
            <dd className="text-2xl font-medium tabular-nums">{+f.maks || 0} <small className="text-xs font-normal text-muted-foreground">jam/hari</small></dd>
          </div>
        </dl>
      </aside>
    </form>
  );
}
