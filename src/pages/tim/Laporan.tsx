// Laporan tim: Ketua Tim dan Kasubbag melapor per orang ke atasannya (Kabag).
import { HoldActionButton } from '@/components/motion/hold-action-button';
// Angka dibekukan di kolom baris saat dikirim, supaya laporan yang sudah diterima tidak berubah.
import { Pesan } from '../bagian';
import { TombolProses } from '../proses';
import { Button } from '@/components/motion/button/base';
import { ChevronDown, Clock, Paperclip, Timer } from 'lucide-react';
import { useEffect, useState, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { TombolKirim } from '../kirim';
import { TombolUnduh } from '../unduh';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { toast } from '@/components/motion/animated-toast-stack';
import { fileUrl, pesan, useKantor } from '@/lib/data';
import { jam, tglPendek } from '@/lib/hitung';
import { pb } from '@/lib/pb';
import { bawahan, muatRekap, type Orang } from '@/lib/rekap';
import { cn } from '@/lib/utils';
import { GARIS, INPUT, KOTAK, Kosong, UTAMA } from '../bagian';
import { Hitung, Muncul, Lipat, Susut } from '../lentur';
import { Segmen } from '../bagian';
import { BAGIAN } from '../tu/bersama';
import { usePeriode } from './periode';
import { JEJAK, ST, kapan, keLap, type Aksi, type Baris, type Jejak, type Lap } from './jejak';

const keBaris = (o: Orang): Baris => ({
  nama: o.u.name, jam: o.tot, lem: o.l, cuti: o.nOff, target: o.target, kendala: o.kendala,
  hasil: o.kg.filter((x) => x.url || x.bukti.length).map((x) => ({ t: x.tanggal, judul: x.judul, href: x.url || fileUrl(x, x.bukti[0]) })),
});

const keTim = (nama: string, a: Orang[]): Baris => ({
  nama, orang: a.length, capai: a.filter((o) => o.tot >= o.target).length, kendala: '',
  jam: a.reduce((s, o) => s + o.tot, 0), target: a.reduce((s, o) => s + o.target, 0), lem: a.reduce((s, o) => s + o.l, 0), cuti: a.reduce((s, o) => s + o.nOff, 0),
  hasil: a.flatMap((o) => keBaris(o).hasil.map((h) => ({ ...h, judul: `${o.u.name}: ${h.judul}` }))),
});

const satuBaris = (nama: string, a: Baris[]): Baris => ({
  nama, orang: a.length, capai: a.filter((x) => x.jam >= x.target).length, kendala: '',
  jam: a.reduce((s, x) => s + x.jam, 0), target: a.reduce((s, x) => s + x.target, 0), lem: a.reduce((s, x) => s + x.lem, 0), cuti: a.reduce((s, x) => s + x.cuti, 0),
  hasil: a.flatMap((x) => x.hasil.map((h) => ({ ...h, judul: `${x.nama}: ${h.judul}` }))),
});

export default function Laporan() {
  const k = useKantor(), me = k.me;
  const { dari, sampai, panel } = usePeriode(true);
  const kabag = me.peran === 'kabag';
  const karo = me.peran === 'pimpinan'; // Kepala Biro hanya menerima, tidak menyusun laporan
  const urutOrang = (id: string) => { const i = k.tim.findIndex((t) => t.ketua === id || k.byId.get(t.ketua)?.atasan === id); return i < 0 ? k.tim.length : i; };
  // tim di bagian ini: ketuanya melapor langsung ke Kabag
  const timBagian = kabag ? k.tim.filter((t) => k.byId.get(t.ketua)?.atasan === me.id) : [];
  const unit = kabag ? (timBagian.length ? BAGIAN[(timBagian.find((t) => t.bagian !== 'TU') || timBagian[0]).bagian] : '')
    : k.tim.find((t) => t.ketua === me.id)?.nama || (me.peran === 'kasubbag' ? 'Subbagian Tata Usaha' : '');
  const pengirim = kabag || karo ? k.users.filter((u) => u.aktif && u.atasan === me.id && (karo ? u.peran === 'kabag' || u.peran === 'kasubbag' : u.peran === 'ketua' || u.peran === 'kasubbag'))
    // urut seperti bagian: tim pertama yang dipimpin atau yang melapor kepadanya
    .sort((a, b) => urutOrang(a.id) - urutOrang(b.id)) : [];
  const [lihat, setLihat] = useState<'masuk' | 'tulis'>(kabag || karo ? 'masuk' : 'tulis');
  const [masuk, setMasuk] = useState<Record<string, unknown>[]>([]);
  const atasan = k.byId.get(me.atasan);
  const [angka, setAngka] = useState<Baris[] | null>(null);
  const [lap, setLap] = useState<Lap | null>(null);
  const [galatLap, setGalatLap] = useState(''); // tabel laporan belum ada: angka tetap tampil
  const [kendala, setKendala] = useState<Record<number, string>>({});
  const [umum, setUmum] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [buka, setBuka] = useState(''); // anggota yang rinciannya terbuka
  const [dipilih, setDipilih] = useState(''); // pengirim yang laporannya sedang dibaca Kabag
  const [balas, setBalas] = useState('');

  const muatLap = () =>
    pb.collection('laporan')
      .getFullList({ filter: pb.filter('dari = {:me} && unit = {:u} && dari_tgl = {:a} && sampai_tgl = {:b}', { me: me.id, u: unit, a: dari, b: sampai }), requestKey: null })
      .then(([x]) => { setLap(x ? keLap(x, me.name, atasan?.name) : null); setGalatLap(''); })
      .catch((e) => { setLap(null); setGalatLap(pesan(e)); });

  const muatMasuk = () =>
    pb.collection('laporan')
      .getFullList({ filter: pb.filter('ke = {:me} && status != "draf" && dari_tgl = {:a} && sampai_tgl = {:b}', { me: me.id, a: dari, b: sampai }), requestKey: null })
      .then(setMasuk)
      .catch(() => setMasuk([]));
  useEffect(() => {
    let batal = false;
    setAngka(null); setLap(null); setKendala({}); setUmum(null); setErr(''); setBalas('');
    muatLap();
    if (kabag || karo) { setMasuk([]); muatMasuk(); }
    if (karo) return;
    const orang = kabag ? k.users.filter((u) => u.aktif && timBagian.some((t) => t.id === u.tim)) : bawahan(k);
    muatRekap(k, orang, dari, sampai).then((o) => !batal && setAngka(kabag ? timBagian.map((t) => keTim(t.nama, o.filter((x) => x.u.tim === t.id))) : o.map(keBaris))).catch((e) => { if (batal) return; toast.error(pesan(e)); setAngka([]); });
    return () => { batal = true; };
  }, [dari, sampai]);

  if (!unit && !karo) return <Kosong>{kabag ? 'Belum ada tim yang ketuanya melapor kepadamu.' : 'Laporan diisi oleh ketua tim. Akunmu belum tercatat memimpin tim.'}</Kosong>;

  // sorotan Kabag diawali dari ringkasan laporan tim yang sudah masuk
  const saran = masuk.filter((x) => x.umum && x.status !== 'revisi' && pengirim.some((u) => u.id === x.dari)).map((x) => `${x.unit}: ${x.umum}`).join('\n');
  const baca = karo || (kabag && lihat === 'masuk'); // laporan tim: tampilannya sama dengan milik ketua, hanya dibaca
  const kiriman = (id: string) => masuk.find((x) => x.dari === id);
  // Kabag tidak memimpin tim: namanya diambil dari bagian tim yang ketuanya melapor kepadanya
  const bagianDari = (id: string) => { const t = k.tim.filter((t) => k.byId.get(t.ketua)?.atasan === id); const b = t.find((x) => x.bagian !== 'TU') || t[0]; return b ? BAGIAN[b.bagian] : ''; };
  const namaUnit = (u: { id: string; name: string; peran?: string }) => (karo && u.peran === 'kasubbag' ? BAGIAN.TU : '') || (kiriman(u.id)?.unit as string) || k.tim.find((t) => t.ketua === u.id)?.nama || bagianDari(u.id) || u.name;
  const semua = karo && !dipilih; // Kepala Biro: gabungan semua bagian
  const siapa = semua ? undefined : pengirim.find((u) => u.id === dipilih) || pengirim.find((u) => kiriman(u.id)?.status === 'diajukan') || pengirim.find((u) => kiriman(u.id)) || pengirim[0];
  const rekaman = baca && siapa ? kiriman(siapa.id) : undefined;
  const masukan = semua ? pengirim.flatMap((u) => { const x = kiriman(u.id); if (!x) return [];
    const lap = keLap(x, u.name, me.name);
    // laporan Kasubbag berbaris per orang: di gabungan diringkas jadi satu baris, sejajar dengan tim
    if (u.peran === 'kasubbag') lap.baris = [satuBaris(x.unit as string, lap.baris)];
    return [{ unit: namaUnit(u), lap }]; }) : [];
  const gabungan: Lap | null = masukan.length ? {
    id: '', balasan: '', status: masukan.every((x) => x.lap.status === masukan[0].lap.status) ? masukan[0].lap.status : 'diajukan',
    baris: masukan.flatMap((x) => x.lap.baris),
    umum: masukan.map((x) => `${x.unit}\n${x.lap.umum}`).join('\n\n'),
    riwayat: masukan.flatMap((x) => x.lap.riwayat.map((j) => ({ ...j, oleh: `${j.oleh}, ${x.unit}` }))).sort((a, b) => a.waktu.localeCompare(b.waktu)),
  } : null;
  const kini = semua ? gabungan : baca ? (rekaman ? keLap(rekaman, siapa!.name, me.name) : null) : lap;
  const bisaNilai = !semua && kini?.status === 'diajukan'; // keputusan selalu per laporan
  const judul = semua ? 'Semua bagian' : baca ? (siapa ? namaUnit(siapa) : '') : unit;
  const penyusun = semua ? 'para Kepala Bagian' : baca ? siapa?.name || '' : me.name;
  const penerima = baca ? me.name : atasan?.name || '(atasan belum diatur)';
  const terkunci = baca || lap?.status === 'diajukan' || lap?.status === 'disetujui';
  const baris = baca ? kini?.baris ?? null : terkunci ? lap!.baris : angka;
  const teks = baca ? kini?.umum || '' : umum ?? lap?.umum ?? saran;
  const isiKendala = (x: Baris, i: number) => kendala[i] ?? lap?.baris.find((b) => b.nama === x.nama)?.kendala ?? x.kendala;

  // simpan draf berturut-turut cukup satu baris
  const catat = (aksi: Aksi): Jejak[] => {
    const lama = lap?.riwayat || [];
    return [...(aksi === 'draf' && lama.at(-1)?.aksi === 'draf' ? lama.slice(0, -1) : lama), { aksi, oleh: me.name, waktu: new Date().toISOString() }];
  };
  const terkirim = useRef(false);
  const kirim = async (status: 'draf' | 'diajukan') => {
    if (!angka || !atasan || terkirim.current) return;
    if (status === 'diajukan' && !teks.trim()) return (setErr('Isi ringkasan dulu, walau singkat.'), false);
    const data = { status, riwayat: catat(status === 'draf' ? 'draf' : 'kirim'), umum: teks.trim(), baris: angka.map((x, i) => ({ ...x, kendala: isiKendala(x, i).trim() })) };
    try {
      if (lap) await pb.collection('laporan').update(lap.id, data);
      else await pb.collection('laporan').create({ ...data, unit, dari: me.id, ke: atasan.id, dari_tgl: dari, sampai_tgl: sampai });
      setErr('');
      toast.success(status === 'draf' ? 'Draf disimpan' : 'Terkirim ke ' + atasan.name);
      const segarkan = async () => { await muatLap(); setKendala({}); setUmum(null); terkirim.current = false; };
      // setelah dikirim, tombolnya ditahan dulu sampai tulisan "Terkirim" terbaca
      if (status === 'diajukan') { terkirim.current = true; window.setTimeout(segarkan, 1800); }
      else await segarkan();
      return true;
    } catch (e) { setErr(pesan(e)); return false; }
  };
  const tarik = async () => {
    try {
      await pb.collection('laporan').update(lap!.id, { status: 'draf', riwayat: catat('tarik') });
      toast.success('Ditarik jadi draf');
      window.setTimeout(muatLap, 800); // tulisan "Ditarik" sempat terbaca
    } catch (e) { toast.error(pesan(e)); await muatLap(); }
  };
  const nilai = async (status: 'disetujui' | 'revisi') => {
    const c = balas.trim();
    if (!kini || !bisaNilai) return;
    if (status === 'revisi' && !c) return (setErr('Tulis dulu apa yang perlu diperbaiki.'), false);
    const jejak: Jejak = { aksi: status === 'revisi' ? 'kembali' : 'terima', oleh: me.name, waktu: new Date().toISOString(), ...(c && { catatan: c }) };
    try {
      await pb.collection('laporan').update(kini.id, { status, balasan: c, riwayat: [...kini.riwayat, jejak] });
      setBalas(''); setErr('');
      toast.success(status === 'revisi' ? 'Dikembalikan' : 'Diterima');
    } catch (e) { toast.error(pesan(e)); await muatMasuk(); return false; }
    await muatMasuk();
    return true;
  };
  const unduh = () => {
    const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
    doc.setFontSize(16).text('Laporan ' + judul, 14, 18);
    doc.setFontSize(10).text(`Periode ${tglPendek(dari)} – ${tglPendek(sampai)} ${sampai.slice(0, 4)}. Disusun ${penyusun}.`, 14, 25);
    autoTable(doc, {
      startY: 31, theme: 'grid', headStyles: { fillColor: [36, 86, 230] }, styles: { fontSize: 9 },
      head: [[karo || (kabag && !baca) ? 'Tim' : 'Nama', 'Jam / target', 'Lembur', 'Libur, cuti', 'Hasil', 'Kendala']],
      body: baris!.map((x, i) => [x.nama, `${jam(x.jam)} / ${jam(x.target)}`, jam(x.lem) + ' jam', x.cuti + ' hari', String(x.hasil.length), terkunci ? x.kendala : isiKendala(x, i)]),
    });
    const y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
    autoTable(doc, { startY: y + 6, theme: 'grid', headStyles: { fillColor: [36, 86, 230] }, styles: { fontSize: 9 }, head: [[karo || (kabag && !baca) ? 'Sorotan dan kendala bagian' : 'Ringkasan dan kendala tim']], body: [[teks || 'Tidak ada catatan.']] });
    doc.save(`laporan-${dari}-${sampai}.pdf`);
  };

  const perTim = karo || (kabag && !baca); // barisnya tim, bukan orang
  const jumlah = (f: (x: Baris) => number) => (baris || []).reduce((a, x) => a + f(x), 0);
  const ringkas = [
    [perTim ? 'Jam bagian' : 'Jam tim', jumlah((x) => x.jam) / 60, `dari ${jam(jumlah((x) => x.target))} jam`, Clock],
    ['Lembur', jumlah((x) => x.lem) / 60, 'jam', Timer],
    ['Hasil', jumlah((x) => x.hasil.length), 'lampiran', Paperclip],
  ] as const;
  const status = kini?.status || 'draf';
  const berikut = status === 'disetujui' ? '' : baca
    ? (!kini ? 'Belum ada kiriman' : semua ? 'Pilih satu bagian untuk menerima atau mengembalikan' : status === 'diajukan' ? 'Menunggu keputusanmu' : `Menunggu ${penyusun} memperbaiki`)
    : status === 'diajukan' ? `Menunggu diterima ${atasan?.name || 'atasan'}` : status === 'revisi' ? 'Perbaiki, lalu kirim ulang' : 'Belum dikirim ke atasan';

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_17rem]">
      <div className="order-2 flex min-w-0 flex-col gap-4 lg:order-1">
        {kabag && <Segmen label="Jenis laporan" nilai={lihat} ubah={setLihat} opsi={[['masuk', 'Laporan masuk'], ['tulis', 'Laporan bagian']]} />}
        {baca && !kini ? <Kosong>{siapa ? `${siapa.name} belum mengirim untuk periode ini.` : pengirim.length ? 'Belum ada bagian yang mengirim untuk periode ini.' : 'Belum ada yang melapor kepadamu.'}</Kosong> : <>
        <Muncul className={cn(KOTAK, 'rounded-3xl p-5')}>
          <h2 className="text-lg break-words">{judul}</h2>
          <p className="text-xs text-muted-foreground">Periode {tglPendek(dari)} sampai {tglPendek(sampai)} {sampai.slice(0, 4)}, {semua ? `${masukan.length} dari ${pengirim.length} bagian sudah mengirim, ` : baca && `dari ${penyusun}, `}kepada {penerima}</p>
          <dl className="mt-4 grid gap-3 sm:grid-cols-3">
            {ringkas.map(([label, nilai, satuan, Ikon]) => (
              <div key={label} className="flex items-center gap-3 rounded-2xl bg-muted p-4">
                <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground"><Ikon className="size-4.5" /></span>
                <div className="min-w-0">
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd className="text-2xl leading-tight font-medium tracking-tight tabular-nums">{baris ? <Hitung nilai={nilai} /> : '–'} <small className="text-xs font-normal text-muted-foreground">{satuan}</small></dd>
                </div>
              </div>
            ))}
          </dl>
        </Muncul>

        {!baris ? <Kosong>Menghitung…</Kosong> : !baris.length ? <Kosong>{baca ? 'Laporan ini belum berisi angka.' : 'Belum ada bawahan langsung.'}</Kosong> : (
          <Muncul i={1} className={cn(KOTAK, 'rounded-3xl px-5 py-1')}>
            <ul>
              {baris.map((x, i) => {
                const terbuka = buka === x.nama;
                return (
                  <li key={x.nama} className="border-t border-border first:border-t-0">
                    <button type="button" aria-expanded={terbuka} onClick={() => setBuka(terbuka ? '' : x.nama)} className="flex w-full cursor-pointer items-center gap-4 py-3 text-left">
                      <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">{x.nama.split(/\s+/).slice(0, 2).map((n) => n[0]).join('').toUpperCase()}</span>
                      <span className="min-w-0 flex-1 text-sm font-medium break-words">{x.nama}</span>
                      <span aria-hidden className="hidden h-2 w-40 shrink-0 overflow-hidden rounded-full bg-muted md:block"><i className="block h-full rounded-full bg-primary" style={{ width: Math.min(100, (x.jam / (x.target || 1)) * 100) + '%' }} /></span>
                      <span className={cn('w-36 shrink-0 text-right text-sm whitespace-nowrap tabular-nums', x.jam < x.target && 'text-rose-600 dark:text-rose-400')}>{jam(x.jam)} / {jam(x.target)} jam</span>
                      <ChevronDown aria-hidden className={cn('size-4 shrink-0 text-muted-foreground transition-transform', terbuka && 'rotate-180')} />
                    </button>
                    <Lipat malas buka={terbuka}>
                      <div className="mb-4 grid gap-5 rounded-2xl bg-muted/60 p-4 xl:grid-cols-2">
                        <div className="min-w-0 text-sm">
                          <dl className="grid grid-cols-[6rem_minmax(0,1fr)] gap-x-4 gap-y-2">
                            <dt className="text-xs text-muted-foreground">Kurang</dt><dd>{x.jam < x.target ? jam(x.target - x.jam) + ' jam' : 'Tidak ada'}</dd>
                            {x.orang != null && <><dt className="text-xs text-muted-foreground">Masuk target</dt><dd>{x.capai} dari {x.orang} orang</dd></>}
                            <dt className="text-xs text-muted-foreground">Lembur</dt><dd>{jam(x.lem)} jam</dd>
                            <dt className="text-xs text-muted-foreground">Libur, cuti</dt><dd>{x.cuti} hari</dd>
                            <dt className="text-xs text-muted-foreground">Hasil</dt>
                            <dd>
                              {x.hasil.length ? <ul className="space-y-1">{x.hasil.map((o, j) => <li key={j}>{tglPendek(o.t)}, <a className="text-primary hover:underline" href={o.href} target="_blank" rel="noopener noreferrer">{o.judul}</a></li>)}</ul> : 'Belum ada'}
                            </dd>
                          </dl>
                        </div>
                        {x.orang == null && (
                        <div className="min-w-0">
                          <p className="mb-1 text-xs font-medium text-muted-foreground">Kendala</p>
                          {terkunci ? <p className="text-sm break-words">{x.kendala || 'Tidak ada.'}</p>
                            : <textarea rows={3} className={cn(INPUT, 'h-auto resize-none bg-card py-3')} aria-label={'Kendala ' + x.nama} placeholder="Belum ada kendala yang dicatat" value={isiKendala(x, i)} onChange={(e) => setKendala({ ...kendala, [i]: e.target.value })} />}
                        </div>
                        )}
                      </div>
                    </Lipat>
                  </li>
                );
              })}
            </ul>
          </Muncul>
        )}

        <div className={cn(KOTAK, 'rounded-3xl p-5')}>
          <h3 className="mb-2 text-[15px]">{perTim ? 'Sorotan dan kendala bagian' : 'Ringkasan dan kendala tim'}</h3>
          <textarea rows={5} className={cn(INPUT, 'h-auto resize-none py-3')} aria-label="Ringkasan dan kendala" placeholder="Apa yang dikerjakan tim pada periode ini, dan apa yang menghambat?" readOnly={terkunci} value={teks} onChange={(e) => setUmum(e.target.value)} />
        </div>
        </>}
      </div>

      <div className="order-1 flex flex-col gap-4 lg:sticky lg:top-4 lg:order-2 lg:max-h-[calc(100svh-2rem)] lg:overflow-y-auto lg:overscroll-contain [&>*]:shrink-0 lg:[&>*]:!static">
        {baca && pengirim.length > 0 && (
          <div className={cn(KOTAK, 'order-2 rounded-3xl p-4 lg:order-1')} role="group" aria-label="Pilih laporan tim">
            <h2 className="mb-2 text-xs font-medium text-muted-foreground">{karo ? 'Bagian' : 'Tim'}</h2>
            {karo && (
              <button type="button" aria-pressed={semua} onClick={() => { setDipilih(''); setBuka(''); setBalas(''); setErr(''); }}
                className={cn('flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm transition-colors', semua ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}>
                <span>Semua bagian</span>
                <span className="w-24 shrink-0 text-right text-xs">{pengirim.filter((u) => kiriman(u.id)).length} dari {pengirim.length}</span>
              </button>
            )}
            {pengirim.map((u) => {
              const aktif = u.id === siapa?.id, x = kiriman(u.id);
              return (
                <button key={u.id} type="button" aria-pressed={aktif} onClick={() => { setDipilih(u.id); setBuka(''); setBalas(''); setErr(''); }}
                  className={cn('flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm transition-colors', aktif ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}>
                  <span className="min-w-0 break-words">{namaUnit(u)}</span>
                  <span className="w-24 shrink-0 text-right text-xs">{x ? ST[x.status as keyof typeof ST] : 'Belum ada'}</span>
                </button>
              );
            })}
          </div>
        )}
        <div className={cn(KOTAK, 'order-3 rounded-3xl p-5 lg:order-2')}>
          <div className="flex items-center justify-between">
            <h2 className="text-[15px]">Progress</h2>
            <span className="w-28 rounded-full bg-muted py-1 text-center text-xs font-medium">{baca && !kini ? 'Belum ada' : semua ? `${masukan.length}/${pengirim.length} masuk` : ST[status]}</span>
          </div>
          <AnimatePresence initial={false}>
            {!!galatLap && <Susut key="galat"><Pesan jenis="warning" judul="Laporan belum bisa disimpan atau dikirim" className="mt-3 text-xs">{galatLap}</Pesan></Susut>}
          </AnimatePresence>
          {/* tombol di atas log, supaya tidak terdorong saat catatan bertambah */}
          <div className="mt-3 flex flex-col gap-2">
            {baca ? (
              <>
                {/* selalu ada supaya tidak bergeser; aktif hanya saat menunggu keputusan */}
                <textarea rows={3} className={cn(INPUT, 'h-auto resize-none py-2 disabled:opacity-50')} aria-label="Catatan balasan" placeholder="Catatan (wajib kalau dikembalikan)" disabled={!bisaNilai} value={balas} onChange={(e) => setBalas(e.target.value)} />
                <TombolProses type="button" className={UTAMA} aksi={() => nilai('disetujui')} disabled={!bisaNilai}>Terima</TombolProses>
                <TombolProses variant="outline" type="button" className={GARIS} aksi={() => nilai('revisi')} disabled={!bisaNilai}>Kembalikan</TombolProses>
              </>
            ) : (
              <>
                {/* dua baris ini selalu ada dan setinggi tombol lain; isinya berganti dengan memudar */}
                <div className="relative h-10 shrink-0">
                  <AnimatePresence initial={false}>
                    <motion.div key={!terkunci ? 'kirim' : lap?.status === 'diajukan' ? 'tarik' : 'terima'} className="absolute inset-0 flex flex-col" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.45, ease: [0.4, 0, 0.2, 1] }}>
                      {!terkunci ? <TombolKirim teks="Kirim ke atasan" kirim={() => kirim('diajukan')} disabled={!angka || !atasan || !!galatLap} />
                        : lap?.status === 'diajukan' ? <HoldActionButton type="horizontal" holdDuration={1200} holdingLabel="Tahan terus…" completeLabel="Ditarik" onHoldComplete={tarik} className="h-10 w-full min-w-0 shrink-0 px-3" labelClassName="text-sm whitespace-nowrap">Tahan untuk tarik kembali</HoldActionButton>
                        : <button type="button" disabled className={cn(UTAMA, 'w-full')}>Sudah diterima</button>}
                    </motion.div>
                  </AnimatePresence>
                </div>
                <TombolProses variant="outline" type="button" kotak="w-full" className={GARIS} aksi={() => kirim('draf')} disabled={terkunci || !angka || !!galatLap}>Simpan draf</TombolProses>
              </>
            )}
            <TombolUnduh penuh unduh={unduh} disabled={!baris} />
          </div>
          <p className="min-h-5 pt-1 text-xs text-destructive" role="alert">{err}</p>
          <div className="h-60 overflow-y-auto border-t border-border pt-4">
            <ol>
              {/* terbaru di atas */}
              <AnimatePresence initial={false}>
              {berikut && (
                <Susut li key="berikut"><div className="relative flex gap-3 pb-4">
                  {!!kini?.riwayat.length && <i aria-hidden className="absolute top-7 bottom-0 left-3.5 border-l border-dashed border-border-strong" />}
                  <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full border border-dashed border-border-strong"><Clock className="size-3.5 text-muted-foreground" /></span>
                  <p className="min-h-9 min-w-0 pt-1 text-xs text-muted-foreground">{berikut}</p>
                </div></Susut>
              )}
              {[...(kini?.riwayat || [])].reverse().map((x, i, semua) => {
                const [judul, Ikon] = JEJAK[x.aksi];
                return (
                  <Susut li key={x.waktu + x.aksi + x.oleh}><div className="relative flex gap-3 pb-4">
                    {i < semua.length - 1 && <i aria-hidden className="absolute top-7 bottom-0 left-3.5 border-l border-border" />}
                    <span aria-hidden className={cn('grid size-7 shrink-0 place-items-center rounded-full transition-colors duration-500', i === 0 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}><Ikon className="size-3.5" /></span>
                    <div className="min-w-0 pt-0.5">
                      <p className="text-sm font-medium">{judul}</p>
                      <p className="text-xs text-muted-foreground break-words">{[kapan(x.waktu), x.oleh].filter(Boolean).join(', ')}</p>
                      {(x.catatan || (x.aksi === 'kembali' && kini?.balasan)) && <p className="mt-1 rounded-xl bg-muted p-2 text-xs break-words">{x.catatan || kini?.balasan}</p>}
                    </div>
                  </div></Susut>
                );
              })}
              </AnimatePresence>
            </ol>
          </div>
        </div>
        {panel}
      </div>
    </div>
  );
}
