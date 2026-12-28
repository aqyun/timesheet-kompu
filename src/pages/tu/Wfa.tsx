import { AnimatePresence } from 'motion/react';
// WFH dan WFA per pegawai per tanggal. Hanya penanda lokasi kerja: tidak mengurangi target jam dan tidak mengubah hitungan lembur.
import { MagneticButton } from '@/components/motion/button/magnetic';
import { Button } from '@/components/motion/button/base';
import type { RecordModel } from 'pocketbase';
import { ChevronDown, Laptop, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Checkbox } from '@/components/motion/checkbox';
import { ingatan, pesan, useKantor } from '@/lib/data';
import { addD, hariIni, kerja, mlabel, monday, pd, tglPanjang, tglPendek } from '@/lib/hitung';
import { pb } from '@/lib/pb';
import { cn } from '@/lib/utils';
import { GARIS, Galat, IKON, INPUT, KOTAK, Kosong, Segmen, UTAMA } from '../bagian';
import { Popup, TglInput, jangkar, type Jangkar, Lipat, Susut } from '../lentur';
import { TombolProses, sesudahCentang, useProses } from '../proses';
import { Penanggalan } from './Penanggalan';
import { Konfirmasi, useTataUsaha, type Tanya } from './bersama';

type Jenis = 'WFH' | 'WFA';
type Jarak = RecordModel & { pegawai: string; tanggal: string; jenis: Jenis; ket: string };
const ARTI: Record<Jenis, string> = { WFH: 'Dari rumah', WFA: 'Dari mana saja' };

export default function WfhWfa({ muat }: { muat: () => void }) {
  const k = useKantor();
  const { jalan } = useTataUsaha(muat);
  const hi = hariIni();
  const [l, setL] = useState<Jarak[] | undefined>(() => ingatan.get('jarak'));
  const [galat, setGalat] = useState('');
  const [baru, setBaru] = useState<{ anchor: Jangkar; tgl: string }>();
  const [ym, setYm] = useState(hi.slice(0, 7));
  const [buka, setBuka] = useState('');
  const [riwayat, setRiwayat] = useState(false);
  const [tanya, setTanya] = useState<Tanya>(null);

  const ambil = () => {
    setGalat('');
    return pb.collection('kerja_jarak').getFullList<Jarak>({ sort: 'tanggal', requestKey: null }).then((d) => { ingatan.set('jarak', d); setL(d); }).catch((e) => setGalat(pesan(e)));
  };
  useEffect(() => {
    void ambil();
  }, []);

  if (galat) return <Galat pesan={galat} ulang={ambil} />;
  if (!l) return <Kosong>Memuat jadwal…</Kosong>;

  const nama = (id: string) => k.byId.get(id)?.name || '';
  // satu baris per tanggal + jenis + keterangan
  const grup = new Map<string, Jarak[]>();
  for (const x of l) {
    const kunci = `${x.tanggal}|${x.jenis}|${x.ket}`;
    grup.set(kunci, [...(grup.get(kunci) || []), x]);
  }
  const semua = [...grup];
  const tampil = riwayat ? semua.filter(([, g]) => g[0].tanggal < hi).reverse() : semua.filter(([, g]) => g[0].tanggal >= hi);

  const cabut = (rs: Jarak[], label: string, anchor: Jangkar) =>
    setTanya({
      judul: 'Cabut jadwal?', isi: `${label} akan dihapus.`, tombol: 'Cabut', anchor,
      ya: () => void jalan('Mencabut ' + label, () => Promise.all(rs.map((r) => pb.collection('kerja_jarak').delete(r.id, { requestKey: null })))).then(ambil),
    });

  const WARNA: Record<Jenis, string> = { WFH: 'bg-sky-600 text-white', WFA: 'bg-violet-600 text-white' };
  const tanda = (d: string) => {
    const r = l.filter((x) => x.tanggal === d);
    if (!r.length) return;
    const jenis = [...new Set(r.map((x) => x.jenis))];
    // satu tanggal bisa berisi dua jenis: bulatannya dibagi dua
    return { warna: jenis.length > 1 ? 'bg-linear-to-r from-sky-600 from-50% to-violet-600 to-50% text-white' : WARNA[jenis[0]], ket: `${jenis.join(' dan ')}, ${r.length} orang` };
  };
  // klik tanggal: kalau sudah ada jadwalnya, buka rinciannya; kalau belum, isi baru
  const klikTanggal = (d: string, anchor: Jangkar) => {
    const ada = semua.find(([, g]) => g[0].tanggal === d);
    if (!ada) return setBaru({ anchor, tgl: d });
    setRiwayat(d < hi);
    setBuka(ada[0]);
  };

  const bulanIni = l.filter((x) => x.tanggal.startsWith(ym));
  const hariJenis = (j: Jenis) => new Set(bulanIni.filter((x) => x.jenis === j).map((x) => x.tanggal)).size;
  const sekarang = l.filter((x) => x.tanggal === hi);
  const angka: [string, number][] = [['Hari WFH', hariJenis('WFH')], ['Hari WFA', hariJenis('WFA')], ['Pegawai', new Set(bulanIni.map((x) => x.pegawai)).size]];
  const berikut = l.find((x) => x.tanggal > hi);

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_26rem]">
        <div className={cn(KOTAK, 'order-2 flex min-w-0 flex-col rounded-3xl p-5 lg:order-1')}>
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
            <div className="min-w-0 flex-1">
              <h2 className="text-base">Jadwal WFH / WFA <span className="text-muted-foreground">({tampil.length})</span></h2>
              <p className="text-xs text-muted-foreground">Penanda lokasi kerja. Tidak mengubah target jam atau hitungan lembur.</p>
            </div>
            <Segmen label="Jadwal" nilai={riwayat ? 'lalu' : 'nanti'} ubah={(v) => setRiwayat(v === 'lalu')} opsi={[['nanti', 'Mendatang'], ['lalu', 'Riwayat']]} />
            <MagneticButton strength={0.25} sound ripple type="button" className={UTAMA} onClick={(e) => setBaru({ anchor: jangkar(e), tgl: hi })}>
              <Plus className="size-4" />Tambah WFH / WFA
            </MagneticButton>
          </div>

          <AnimatePresence initial={false}>{tampil.map(([kunci, g]) => {
            const x = g[0], terbuka = buka === kunci;
            return (
              <Susut key={kunci} className="border-b border-border last:border-b-0">
              <div className="py-3">
                <div className="flex items-center gap-4">
                  <button type="button" className="flex min-w-0 flex-1 cursor-pointer items-center gap-4 text-left" aria-expanded={terbuka} onClick={() => { setBuka(terbuka ? '' : kunci); setYm(x.tanggal.slice(0, 7)); }}>
                    <span className={cn('grid size-12 shrink-0 place-items-center rounded-2xl text-center leading-tight', WARNA[x.jenis])}>
                      <span><b className="block text-base font-semibold tabular-nums">{pd(x.tanggal).getDate()}</b><span className="block text-[10px] uppercase">{tglPendek(x.tanggal).split(' ')[1]}</span></span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <b className="block text-sm font-medium break-words">{x.ket || `${x.jenis}, ${ARTI[x.jenis].toLowerCase()}`}</b>
                      <small className="block text-xs text-muted-foreground">{tglPanjang(x.tanggal)}, {x.jenis}, {g.length} orang</small>
                    </span>
                    <ChevronDown aria-hidden className={cn('size-4 shrink-0 text-muted-foreground transition-transform', terbuka && 'rotate-180')} />
                  </button>
                  <button type="button" className={IKON} aria-label={`Cabut ${x.jenis} ${tglPanjang(x.tanggal)}`} title="Cabut semua" onClick={(e) => cabut(g, `${x.jenis} ${tglPanjang(x.tanggal)}`, jangkar(e))}>
                    <Trash2 className="size-4" />
                  </button>
                </div>
                <Lipat malas buka={terbuka}>
                  <ul className="mt-3 ml-16 divide-y divide-border rounded-2xl border border-border">
                    <AnimatePresence initial={false}>{g.map((r) => (
                      <Susut li key={r.id}><div className="flex items-center gap-3 py-2 pr-2 pl-4">
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm break-words">{nama(r.pegawai)}</span>
                          <small className="block text-xs text-muted-foreground">{k.byId.get(r.pegawai)?.jabatan}</small>
                        </span>
                        <button type="button" className="press grid size-7 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground" aria-label={'Cabut ' + nama(r.pegawai)}
                          onClick={(e) => cabut([r], `${r.jenis} ${nama(r.pegawai)}, ${tglPendek(r.tanggal)}`, jangkar(e))}>
                          <X className="size-3.5" />
                        </button>
                      </div></Susut>
                    ))}</AnimatePresence>
                  </ul>
                </Lipat>
              </div>
              </Susut>
            );
          })}</AnimatePresence>
          {!tampil.length && (
            <div className="grid flex-1 place-content-center justify-items-center gap-2 py-12 text-center">
              <span className="grid size-14 place-items-center rounded-full bg-muted text-muted-foreground"><Laptop className="size-6" /></span>
              <b className="text-sm font-medium">{riwayat ? 'Belum ada riwayat' : 'Belum ada jadwal WFH/WFA'}</b>
              {!riwayat && <small className="text-xs text-muted-foreground">Klik tombol tambah, atau klik tanggal di kalender.</small>}
            </div>
          )}
        </div>

        <div className="order-1 flex flex-col gap-4 lg:order-2">
          <Penanggalan ym={ym} setYm={setYm} terpilih={baru?.tgl} tanda={tanda} klik={klikTanggal} legenda={[['WFH', 'bg-sky-600'], ['WFA', 'bg-violet-600']]} />
          <section className={cn(KOTAK, 'rounded-3xl p-5')}>
            <h2 className="text-base">Ringkasan</h2>
            <p className="text-xs text-muted-foreground">{mlabel(ym)}</p>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
              {angka.map(([label, n]) => (
                <div key={label} className="rounded-2xl bg-muted py-3">
                  <dd className="text-2xl font-medium tabular-nums">{n}</dd>
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                </div>
              ))}
            </dl>
            <dl className="mt-3 divide-y divide-border text-sm">
              <div className="flex justify-between gap-3 py-2">
                <dt className="text-muted-foreground">Hari ini</dt>
                <dd className="text-right">{sekarang.length ? `${sekarang.length} orang di luar kantor` : 'Tidak ada'}</dd>
              </div>
              <div className="flex justify-between gap-3 py-2">
                <dt className="text-muted-foreground">Jadwal berikutnya</dt>
                <dd className="text-right">{berikut ? `${berikut.jenis}, ${tglPendek(berikut.tanggal)}` : 'Belum ada'}</dd>
              </div>
            </dl>
          </section>
        </div>
      </div>

      <Popup open={!!baru} onClose={() => setBaru(undefined)} anchor={baru?.anchor} lebar={580} tinggi={680} label="Tambah WFH atau WFA">
        {baru && <FormJarak awal={baru.tgl} ada={l} muat={muat} tutup={() => setBaru(undefined)} selesai={() => { setRiwayat(false); void ambil(); }} />}
      </Popup>
      <Konfirmasi tanya={tanya} tutup={() => setTanya(null)} />
    </>
  );
}

function FormJarak({ awal, ada, muat, tutup, selesai }: { awal: string; ada: Jarak[]; muat: () => void; tutup: () => void; selesai: () => void }) {
  const k = useKantor(), hi = hariIni();
  const { jalan } = useTataUsaha(muat);
  const [jenis, setJenis] = useState<Jenis>('WFH');
  const [dari, setDari] = useState(awal);
  const [sampai, setSampai] = useState(awal);
  const [untuk, setUntuk] = useState<'semua' | 'tim' | 'orang'>('semua');
  const [pilih, setPilih] = useState<Set<string>>(new Set());
  const [q, setQ] = useState('');
  const [ket, setKet] = useState('');
  const [status, proses] = useProses();

  // akhir pekan dan libur kantor dilewati; paling panjang 62 hari sekali isi
  const libur = new Set(k.liburKantor.map((x) => x.tanggal));
  const hari: string[] = [];
  for (let d = dari, n = 0; d <= sampai && n < 62; d = addD(d, 1), n++) if (kerja(d) && !libur.has(d)) hari.push(d);
  const aktif = k.users.filter((u) => u.aktif);
  const sasaran = aktif.filter((u) => untuk === 'semua' || pilih.has(untuk === 'tim' ? u.tim : u.id));
  const sudah = new Set(ada.map((x) => x.pegawai + '|' + x.tanggal));
  const catatan = hari.flatMap((d) => sasaran.filter((u) => !sudah.has(u.id + '|' + d)).map((u) => ({ pegawai: u.id, tanggal: d })));
  const lewat = hari.length * sasaran.length - catatan.length;

  const atur = (a: string, b: string) => { setDari(a); setSampai(b); };
  const centang = (id: string, on: boolean) => {
    const n = new Set(pilih);
    if (on) n.add(id);
    else n.delete(id);
    setPilih(n);
  };
  const pekanDepan = monday(addD(hi, 7));

  async function kirim(e: FormEvent) {
    e.preventDefault();
    if (status === 'loading' || status === 'success') return;
    if (!catatan.length) return;
    const label = hari.length > 1 ? `${tglPanjang(hari[0])} sampai ${tglPanjang(hari[hari.length - 1])}` : tglPanjang(hari[0]);
    await proses(async () => {
    const ok = await jalan(`Menetapkan ${jenis} ${label} untuk ${sasaran.length} orang`, async () => {
      // dikirim per 25 supaya server tidak kebanjiran
      for (let i = 0; i < catatan.length; i += 25)
        await Promise.all(catatan.slice(i, i + 25).map((x) => pb.collection('kerja_jarak').create({ ...x, jenis, ket: ket.trim() }, { requestKey: null })));
    });
    // sebagian bisa sudah tersimpan walau gagal di tengah, jadi daftar tetap dimuat ulang
    selesai();
    if (ok) sesudahCentang(tutup);
    return ok;
    });
  }

  const judul = 'text-sm font-medium sm:pt-2';
  const pil = 'press cursor-pointer rounded-full bg-muted px-3 py-1 text-xs hover:bg-accent';
  return (
    <form onSubmit={kirim} className="p-6">
      <h2 className="border-b border-border pb-4 text-base">Tambah WFH / WFA</h2>

      {/* label di kiri, isian di kanan: semua isian mulai di garis yang sama */}
      <div className="grid gap-x-4 gap-y-5 py-5 sm:grid-cols-[6rem_minmax(0,1fr)]">
        <p className={judul}>Jenis</p>
        <div className="flex items-center gap-4">
          <Segmen label="Jenis" nilai={jenis} ubah={setJenis} opsi={[['WFH', 'WFH'], ['WFA', 'WFA']]} />
          <span className="text-xs text-muted-foreground">{ARTI[jenis]}</span>
        </div>

        <p className={judul}>Tanggal</p>
        <div>
          <div className="grid grid-cols-2 gap-3">
            <TglInput label="Dari" value={dari} ubah={(d) => atur(d, d > sampai ? d : sampai)} />
            <TglInput label="Sampai" value={sampai} ubah={(d) => atur(d < dari ? d : dari, d)} />
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className={pil} onClick={() => atur(hi, hi)}>Hari ini</button>
            <button type="button" className={pil} onClick={() => atur(addD(hi, 1), addD(hi, 1))}>Besok</button>
            <button type="button" className={pil} onClick={() => atur(pekanDepan, addD(pekanDepan, 4))}>Pekan depan</button>
          </div>
        </div>

        <p className={judul}>Pelaku</p>
        <div className="min-w-0">
          <Segmen label="Pelaku" nilai={untuk} ubah={(v) => { setUntuk(v); setPilih(new Set()); }} opsi={[['semua', 'Semua Pegawai'], ['tim', 'Per Tim'], ['orang', 'Pilih Orang']]} />
          {/* tinggi kotak ini tetap, supaya isian di bawahnya tidak bergeser saat pilihan diganti */}
          <div className="mt-2 flex h-40 flex-col gap-2 rounded-2xl border border-border p-3">
            {untuk === 'orang' && <input type="search" aria-label="Cari pegawai" placeholder="Cari nama atau jabatan" value={q} onChange={(e) => setQ(e.target.value)} className={cn(INPUT, 'h-9 shrink-0 rounded-full')} />}
            {untuk === 'semua' && <p className="text-xs font-medium text-muted-foreground">Semua pegawai aktif ({aktif.length} orang)</p>}
            <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
              {untuk === 'semua' && aktif.map((u) => <span key={u.id} className="text-sm">{u.name}</span>)}
              {untuk === 'tim' && k.tim.map((t) => <Checkbox key={t.id} label={t.nama} checked={pilih.has(t.id)} onCheckedChange={(v) => centang(t.id, v)} />)}
              {untuk === 'orang' && aktif.filter((u) => `${u.name} ${u.jabatan}`.toLowerCase().includes(q.trim().toLowerCase()))
                .map((u) => <Checkbox key={u.id} label={u.name} checked={pilih.has(u.id)} onCheckedChange={(v) => centang(u.id, v)} />)}
            </div>
          </div>
        </div>

        <p className={judul}>Keterangan</p>
        <input aria-label="Keterangan" className={cn(INPUT, 'rounded-full text-foreground')} maxLength={120} placeholder="Misalnya: sesudah libur Natal" value={ket} onChange={(e) => setKet(e.target.value)} />
      </div>

      <div className="flex items-center gap-3 border-t border-border pt-4">
        <p className="min-h-8 min-w-0 flex-1 text-xs text-muted-foreground" aria-live="polite">
          {!hari.length ? 'Rentang ini tidak punya hari kerja.'
            : !sasaran.length ? 'Pilih dulu siapa yang WFH/WFA.'
            : `${hari.length} hari kerja, ${sasaran.length} orang: ${catatan.length} catatan baru${lewat ? `, ${lewat} sudah ada dan dilewati` : ''}.`}
        </p>
        <Button sound ripple variant="outline" type="button" className={GARIS} onClick={tutup}>Batal</Button>
        <TombolProses type="submit" className={cn(UTAMA, 'w-40 justify-center')} status={status} disabled={!catatan.length && status === 'idle'}>{'Terapkan ' + jenis}</TombolProses>
      </div>
    </form>
  );
}
