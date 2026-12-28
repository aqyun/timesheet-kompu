import { HoldActionButton } from '@/components/motion/hold-action-button';
// Panel isian satu blok kegiatan. Aturan isian dan lembur mengikuti aplikasi lama.
import { Pesan } from './bagian';
import { TombolProses, useProses, sesudahCentang } from './proses';
import { Button } from '@/components/motion/button/base';
import { ChevronDown, FileText, Trash2, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useRef, useState, type ReactNode } from 'react';
import { toast } from '@/components/motion/animated-toast-stack';
import { AttachmentUpload } from '@/components/motion/attachment-upload';
import type { AttachmentUploadItem } from '@/components/motion/attachment-upload/types';
import { Checkbox } from '@/components/motion/checkbox';
import { CAT, bertoken, fileUrl, pesan, useKantor, type Kat, type Kg, type useSaya } from '@/lib/data';
import { HARIL, addD, aturanPada, dlabel, fmt, kerja, lemburCalc, lemburHari, m2d, m2t, pd, t2m, type Aturan } from '@/lib/hitung';
import { pb } from '@/lib/pb';
import { cn } from '@/lib/utils';
import { GARIS, IKON, INPUT, Pil, PilKat, UTAMA } from './bagian';
import { JamInput, Lipat, Popup, type Jangkar } from './lentur';

export type Saya = ReturnType<typeof useSaya>;
export type Target = { kg?: Kg; tanggal: string; s: number; e: number; jangkar?: Jangkar };

const MAX = { bukti: 6, foto: 4 }, MAXB = 10 * 1024 * 1024;
const OKF = /\.(jpe?g|png|webp|gif|pdf|docx?|xlsx?|pptx?)$/i, OKP = /\.(jpe?g|png|webp)$/i;
const LABEL_LAMPIRAN = {
  input: 'Unggah lampiran', limitTitle: 'Lampiran sudah penuh', limitDescription: '{count} dari {max} lampiran',
  uploading: 'Menambahkan {name}', uploadComplete: 'Ditambahkan', uploadCompleteFor: '{name} ditambahkan',
  removingAttachment: 'Menghapus lampiran', removing: 'Menghapus {name}', removeAttachment: 'Hapus lampiran', remove: 'Hapus {name}',
  clickToPreview: 'Klik untuk melihat', preview: 'Lihat {name}', previewOf: 'Pratinjau {name}', closePreview: 'Tutup pratinjau', open: 'Buka {name}',
};
export const terkunci = (x: Kg) => x.status === 'diajukan' || x.status === 'disetujui';

export const bentrok = (ev: Kg[], d: string, s: number, e: number, ex?: string) =>
  ev.find((x) => x.tanggal === d && x.id !== ex && s < x.e && e > x.s);

/* lembur satu hari; `ganti` menimpa atau menambah blok yang sedang diisi */
export function lemburDay(ev: Kg[], A: Aturan, d: string, pres: number | null, ganti?: { id: string; s: number; e: number; lanjut: boolean }) {
  const l = ev.filter((x) => x.tanggal === d && x.lembur && x.id !== ganti?.id).map((x) => ({ id: x.id, s: x.s, e: x.e, lanjut: x.lanjut }));
  if (ganti) l.push(ganti);
  return lemburHari(d, l, pres, A);
}

/* alasan sebuah jam boleh dicentang lembur; kosong berarti tidak boleh */
export function lemburInfo(A: Aturan, d: string, e: number, lanjut: boolean) {
  if (lanjut) return 'Sambungan dari kemarin';
  const B = aturanPada(A, d), w = pd(d).getDay(), lim = w === 5 ? B.pulangJumat : B.pulang;
  return w % 6 === 0 ? 'Hari ' + HARIL[w] : e > lim ? 'Lewat jam ' + m2d(lim) : '';
}

const Label = ({ teks, children }: { teks: string; children: ReactNode }) => (
  <label className="block text-xs font-medium text-muted-foreground">
    {teks}
    <span className="mt-1 block text-sm font-normal text-foreground">{children}</span>
  </label>
);

type Props = { target: Target | null; saya: Saya; tutup: () => void };

export default function PanelKegiatan({ target, saya, tutup }: Props) {
  // simpan isi terakhir supaya animasi keluar tidak kosong
  const terakhir = useRef<Target | null>(null);
  if (target) terakhir.current = target;
  const t = target ?? terakhir.current;
  const tutupLuar = useRef(tutup);
  return (
    <Popup open={!!target} onClose={() => tutupLuar.current()} anchor={t?.jangkar} lebar={400} tinggi={720} label="Isian kegiatan">
      {t && (t.kg && terkunci(t.kg)
        ? <Terkunci x={t.kg} saya={saya} tutup={tutup} daftar={(f) => (tutupLuar.current = f)} />
        : <Isian key={(t.kg?.id ?? 'baru') + t.tanggal + t.s} t={t} saya={saya} tutup={tutup} daftar={(f) => (tutupLuar.current = f)} />)}
    </Popup>
  );
}

const Kepala = ({ judul, teks, tutup }: { judul: string; teks: string; tutup: () => void }) => (
  <div className="sticky top-0 z-10 -mx-5 -mt-5 flex items-center justify-between gap-3 border-b border-foreground/[0.06] bg-card/90 px-5 py-3 backdrop-blur">
    <div>
      <h2 className="text-base">{judul}</h2>
      <p className="text-xs text-muted-foreground">{teks}</p>
    </div>
    <button type="button" className={IKON} aria-label="Tutup" onClick={tutup}>
      <X className="size-4" />
    </button>
  </div>
);

function Terkunci({ x, saya, tutup, daftar }: { x: Kg; saya: Saya; tutup: () => void; daftar: (f: () => void) => void }) {
  const k = useKantor();
  daftar(tutup);
  const tarik = async () => {
    try {
      await pb.collection('kegiatan').update(x.id, { status: 'draf' });
      toast.success('Ditarik kembali jadi draf');
      // ditahan sebentar supaya tulisan "Ditarik" di tombolnya terlihat
      sesudahCentang(() => { tutup(); void saya.muat(); });
    } catch (e) {
      toast.error(pesan(e));
    }
  };
  return (
    <div className="flex flex-col gap-4 p-5">
      <Kepala judul="Rincian kegiatan" teks={dlabel(x.tanggal)} tutup={tutup} />
      <h2 className="text-base">{x.judul}</h2>
      <div className="flex items-center gap-3">
        <Pil st={x.status} />
        <PilKat kat={x.kategori} />
      </div>
      <p className="text-sm tabular-nums">
        {m2d(x.s)}–{m2d(x.e)}, {fmt(x.e - x.s)}
        {x.lembur && ', lembur'}
      </p>
      {x.uraian && <p className="text-sm leading-6">{x.uraian}</p>}
      {x.kendala && <p className="text-sm leading-6"><b className="font-medium">Kendala:</b> {x.kendala}</p>}
      {x.url && <a className="text-sm break-all text-primary hover:underline" href={x.url} target="_blank" rel="noopener noreferrer">{x.url}</a>}
      {x.bukti.map((b) => (
        <a key={b} className="flex items-center gap-2 rounded-2xl bg-muted px-4 py-2 text-xs break-all hover:text-primary" href={fileUrl(x, b)} target="_blank" rel="noopener noreferrer">
          <FileText className="size-4 shrink-0" aria-hidden />{b}
        </a>
      ))}
      {x.foto_lembur.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-medium text-muted-foreground">Timestamp lembur</p>
          <div className="flex gap-2">
            {x.foto_lembur.map((f) => <img key={f} className="size-20 rounded-xl object-cover" src={bertoken(fileUrl(x, f, '100x100'))} alt={'Timestamp ' + x.judul} />)}
          </div>
        </div>
      )}
      {x.catatan && <p className="rounded-xl bg-muted p-3 text-sm"><b className="font-medium">Catatan {k.byId.get(x.oleh)?.name || 'atasan'}:</b> {x.catatan}</p>}
      <p className="text-xs text-muted-foreground">
        {x.status === 'disetujui' ? 'Sudah disetujui atasan, tidak bisa diubah.' : 'Sudah dikirim ke atasan langsung. Tarik kembali jadi draf kalau perlu mengubah.'}
      </p>
      {x.status === 'diajukan' && <HoldActionButton type="horizontal" holdDuration={1200} holdingLabel="Tahan terus…" completeLabel="Ditarik" onHoldComplete={tarik} className="h-12 w-full min-w-0 shrink-0" labelClassName="text-sm">Tahan untuk tarik jadi draf</HoldActionButton>}
    </div>
  );
}

function Isian({ t, saya, tutup, daftar }: { t: Target; saya: Saya; tutup: () => void; daftar: (f: () => void) => void }) {
  const k = useKantor(), A = k.aturan, x = t.kg, { ev, pres } = saya;
  const presAwal = pres[t.tanggal]?.masuk;
  const [f, setF] = useState(() => ({
    judul: x?.judul || '', uraian: x?.uraian || '', mulai: m2t(t.s), selesai: m2t(t.e % 1440), lembur: x ? x.lembur : !kerja(t.tanggal),
    pres: presAwal == null ? '' : m2t(presAwal), kategori: (x?.kategori || 'utama') as Kat, url: x?.url || '', kendala: x?.kendala || '',
    buktiLama: x?.bukti || [], buktiBaru: [] as File[], fotoLama: x?.foto_lembur || [], fotoBaru: [] as File[],
  }));
  const [err, setErr] = useState('');
  const sibuk = useRef(false), kotor = useRef(false);
  const [statusSimpan, prosesSimpan] = useProses();
  const [bukaLembur, setBukaLembur] = useState(true); // detail lembur boleh dilipat tanpa membatalkan centangnya
  const ubah = (p: Partial<typeof f>) => {
    kotor.current = true;
    setErr('');
    setF((l) => ({ ...l, ...p }));
  };

  const s = t2m(f.mulai || '0:0');
  const eRaw = t2m(f.selesai || '0:0');
  const e = eRaw === 0 ? 1440 : eRaw < s ? eRaw + 1440 : eRaw; // lewat tengah malam
  const lanjut = !!x?.lanjut && s === 0;
  const alasan = f.selesai ? lemburInfo(A, t.tanggal, e, lanjut) : '';
  const lem = f.lembur && !!alasan;

  async function simpan() {
    if (sibuk.current) return;
    const besok = addD(t.tanggal, 1);
    if (!f.mulai || !f.selesai) return setErr('Isi jam mulai dan selesai.');
    if (e === s) return setErr('Jam selesai harus beda dari jam mulai.');
    const c = bentrok(ev, t.tanggal, s, Math.min(e, 1440), x?.id) || (e > 1440 ? bentrok(ev, besok, 0, e - 1440, x?.id) : undefined);
    if (c) return setErr(`Bertumpuk dengan “${c.judul}” ${m2d(c.s)}–${m2d(c.e)}. Ubah jamnya, atau ubah blok itu dulu.`);
    if (!f.judul.trim()) return setErr('Judul kerja wajib diisi.');
    const url = f.url.trim() ? f.url.trim().replace(/^(?!https?:\/\/)/, 'https://') : '';
    if (url && !/^https?:\/\/\S+\.\S+/.test(url)) return setErr('Tautan bukti tidak valid.');
    sibuk.current = true;
    const lewat = e > 1440, pakaiFoto = lem || lewat;
    const isi = {
      tanggal: t.tanggal, mulai: m2t(s), selesai: m2t(Math.min(e, 1440)), kategori: f.kategori, judul: f.judul.trim(), uraian: f.uraian.trim(),
      lembur: pakaiFoto, lanjut, url, kendala: f.kendala.trim(), status: 'draf',
    };
    const fotoBaru = pakaiFoto ? f.fotoBaru : [];
    try {
      const kol = pb.collection('kegiatan');
      if (x) {
        const buang = x.bukti.filter((b) => !f.buktiLama.includes(b)), buangFoto = x.foto_lembur.filter((b) => !(lem && f.fotoLama.includes(b)));
        await kol.update(x.id, {
          ...isi, ...(f.buktiBaru.length && { 'bukti+': f.buktiBaru }), ...(buang.length && { 'bukti-': buang }),
          ...(fotoBaru.length && { 'foto_lembur+': fotoBaru }), ...(buangFoto.length && { 'foto_lembur-': buangFoto }),
        });
      } else await kol.create({ ...isi, pegawai: k.me.id, bukti: f.buktiBaru, foto_lembur: fotoBaru });
      let msg = 'Disimpan sebagai draf';
      if (lewat) {
        // pecah: sisanya masuk hari berikutnya
        await kol.create({ ...isi, pegawai: k.me.id, tanggal: besok, mulai: '00:00', selesai: m2t(e - 1440), lembur: true, lanjut: true, bukti: f.buktiBaru, foto_lembur: fotoBaru });
        msg = `Dipecah jadi dua blok: ${dlabel(t.tanggal)} dan ${dlabel(besok)}`;
      }
      if (lem && kerja(t.tanggal)) {
        const p = pres[t.tanggal], pc = pb.collection('presensi');
        if (f.pres && p) await pc.update(p.id, { masuk: f.pres });
        else if (f.pres) await pc.create({ pegawai: k.me.id, tanggal: t.tanggal, masuk: f.pres });
        else if (p) await pc.delete(p.id);
      }
      tutup();
      await saya.muat();
      toast.success(msg);
    } catch (er) {
      setErr(pesan(er));
    }
    sibuk.current = false;
  }
  // tutup lewat latar/Escape: isian yang sudah diubah disimpan jadi draf
  daftar(() => (kotor.current ? void simpan() : tutup()));

  const hapus = async () => {
    try {
      await pb.collection('kegiatan').delete(x!.id);
      tutup();
      await saya.muat();
      toast.success('Blok dihapus');
    } catch (er) {
      toast.error(pesan(er));
    }
  };

  const tolak = useRef(''); // alasan file ditolak komponen unggah
  function tambah(jenis: 'bukti' | 'foto', list: File[]) {
    const baru = jenis === 'foto' ? [...f.fotoBaru] : [...f.buktiBaru];
    const lama = (jenis === 'foto' ? f.fotoLama : f.buktiLama).length;
    let bad = '';
    for (const file of list) {
      if (!(jenis === 'foto' ? OKP : OKF).test(file.name)) bad = file.name + (jenis === 'foto' ? ' bukan foto JPG, PNG, atau WEBP.' : ' tidak bisa dipakai. Pakai foto, PDF, Word, Excel, atau PowerPoint.');
      else if (file.size > MAXB) bad = file.name + ' lebih dari 10 MB.';
      else if (lama + baru.length >= MAX[jenis]) bad = `Paling banyak ${MAX[jenis]} ${jenis === 'foto' ? 'foto' : 'file'}.`;
      else baru.push(file);
    }
    ubah(jenis === 'foto' ? { fotoBaru: baru } : { buktiBaru: baru });
    setErr(bad || tolak.current);
  }

  // baris milik file baru disimpan, supaya pratinjaunya tetap sama selama isian terbuka
  const barisBaru = useRef(new Map<File, AttachmentUploadItem>());
  const berkas = (jenis: 'bukti' | 'foto', ajakan: string) => {
    const lama = jenis === 'foto' ? f.fotoLama : f.buktiLama, baru = jenis === 'foto' ? f.fotoBaru : f.buktiBaru;
    const daftar: AttachmentUploadItem[] = [
      ...lama.map((n) => {
        const gambar = OKP.test(n) || /\.gif$/i.test(n), href = bertoken(fileUrl(x!, n));
        return { id: n, name: n, kind: gambar ? ('image' as const) : ('file' as const), href, previewUrl: gambar ? href : undefined };
      }),
      ...baru.map((file) => barisBaru.current.get(file)!),
    ];
    return (
      <AttachmentUpload
        value={daftar}
        onValueChange={(isi) => {
          const tambahan = isi.filter((y) => y.file && !baru.includes(y.file));
          if (tambahan.length) {
            tambahan.forEach((y) => barisBaru.current.set(y.file!, y));
            return tambah(jenis, tambahan.map((y) => y.file!));
          }
          const ada = new Set(isi.map((y) => y.id));
          const sisaLama = lama.filter((n) => ada.has(n)), sisaBaru = baru.filter((file) => ada.has(barisBaru.current.get(file)!.id));
          ubah(jenis === 'foto' ? { fotoLama: sisaLama, fotoBaru: sisaBaru } : { buktiLama: sisaLama, buktiBaru: sisaBaru });
        }}
        onFilesRejected={(files, sebab) => {
          tolak.current = sebab === 'too-large' ? `${files[0].name} lebih dari 10 MB.` : `Paling banyak ${MAX[jenis]} ${jenis === 'foto' ? 'foto' : 'file'}.`;
          setErr(tolak.current);
          // kalau ada file lain yang lolos, pesannya dipasang lagi oleh tambah()
          setTimeout(() => (tolak.current = ''));
        }}
        accept={jenis === 'foto' ? 'image/jpeg,image/png,image/webp' : 'image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx'}
        maxFiles={MAX[jenis]}
        maxFileSize={MAXB}
        title={ajakan}
        description={jenis === 'foto' ? 'JPG, PNG, atau WEBP, paling besar 10 MB' : 'Paling besar 10 MB per file'}
        attachmentsLabel="Lampiran"
        labels={LABEL_LAMPIRAN}
        classNames={{ dropzone: 'min-h-36' }}
        className="[&>section]:mt-3"
      />
    );
  };

  let hit: ReactNode = null;
  if (lem) {
    const pv = f.pres ? t2m(f.pres) : null;
    const c = lemburCalc(t.tanggal, s, pv, lanjut, A);
    if (!c) hit = 'Isi jam presensi supaya lembur bisa dihitung.';
    else {
      const D = lemburDay(ev, A, t.tanggal, pv, { id: x?.id || 'baru', s, e: Math.min(e, 1440), lanjut });
      hit = (
        <>
          {D.jam ? <b className="font-medium">Lembur hari ini {D.jam} jam{Object.keys(D.part).length > 1 ? ', gabungan semua kegiatan' : Math.min(e, 1440) > c.start ? `, mulai ${m2d(c.start)}` : ''}.</b> : <b className="font-medium">Belum terhitung lembur.</b>}
          {D.jam ? '' : Math.min(e, 1440) > c.start ? ` Mulai ${m2d(c.start)}, belum genap 1 jam.` : ` Jam kerjamu sampai ${m2d(c.end)}.`}
          {D.over && ` Batas hari kerja ${A.maksLembur} jam.`}
          {c.late > 0 && ` Telat ${fmt(c.late)}, diganti sampai ${m2d(c.end)}.${c.late > A.toleransi ? ` Lewat toleransi ${A.toleransi} menit.` : ''}`}
        </>
      );
    }
  }

  return (
    <form className="flex flex-col gap-4 p-5" onSubmit={(ev2) => { ev2.preventDefault(); void prosesSimpan(simpan); }}>
      <Kepala judul={x ? 'Ubah kegiatan' : 'Kegiatan baru'} teks={dlabel(t.tanggal)} tutup={tutup} />
      {x?.catatan && <Pesan judul={`Catatan ${k.byId.get(x.oleh)?.name || 'atasan'}`}>{x.catatan}</Pesan>}
      <input autoFocus={!x} className={cn(INPUT, 'h-11 text-base font-medium')} aria-label="Judul kerja" placeholder="Judul kerja" value={f.judul} onChange={(ev2) => ubah({ judul: ev2.target.value })} />
      <textarea className={cn(INPUT, 'h-auto py-2')} rows={2} aria-label="Uraian singkat" placeholder="Uraian singkat" value={f.uraian} onChange={(ev2) => ubah({ uraian: ev2.target.value })} />
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_5rem] items-end gap-2">
        <div><p className="mb-1 text-xs font-medium text-muted-foreground">Mulai</p><JamInput label="Mulai" value={f.mulai} onChange={(v) => ubah({ mulai: v })} /></div>
        <div><p className="mb-1 text-xs font-medium text-muted-foreground">Selesai</p><JamInput label="Selesai" value={f.selesai} onChange={(v) => ubah({ selesai: v })} /></div>
        <div><p className="mb-1 text-xs font-medium text-muted-foreground">Durasi</p><p className="flex h-11 items-center text-sm font-medium tabular-nums whitespace-nowrap">{f.mulai && f.selesai && e !== s ? fmt(e - s) : '—'}</p></div>
      </div>
      <div className={cn('rounded-2xl border bg-card p-4 transition-colors duration-300', alasan ? 'border-amber-500' : 'border-border')}>
        <div className="flex min-h-8 items-center justify-between gap-3">
          {alasan ? <Checkbox checked={f.lembur} onCheckedChange={(v) => { ubah({ lembur: v }); if (v) setBukaLembur(true); }} label={`Lembur (${alasan})`} />
            : <p className="text-sm text-muted-foreground">Tidak ada lembur di jam ini</p>}
          {alasan && f.lembur && (
            <button type="button" aria-expanded={bukaLembur} onClick={() => setBukaLembur((v) => !v)}
              className="flex min-h-8 shrink-0 cursor-pointer items-center gap-1 rounded-full px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted">
              Detail <ChevronDown className={cn('size-4 transition-transform duration-300', bukaLembur && 'rotate-180')} aria-hidden />
            </button>
          )}
        </div>
        <Lipat buka={!!alasan && f.lembur && bukaLembur}>
          <div className="flex flex-col gap-3 pt-3">
          {alasan && (
            <>
              {kerja(t.tanggal) && !lanjut && <div><p className="mb-1 text-xs font-medium text-muted-foreground">Presensi masuk MyPKP</p><JamInput label="Presensi masuk" value={f.pres} onChange={(v) => ubah({ pres: v })} /></div>}
              <p className="text-xs leading-5" aria-live="polite">{hit}{e > 1440 && ' Lewat tengah malam: disimpan jadi dua blok.'}</p>
              <p className="text-xs font-medium text-muted-foreground">Timestamp lembur</p>
              {berkas('foto', 'Tarik foto timestamp ke sini, atau pilih foto')}
            </>
          )}
          </div>
        </Lipat>
      </div>
      <fieldset>
        <legend className="mb-1 text-xs font-medium text-muted-foreground">Kategori</legend>
        <div className="flex gap-1 rounded-full bg-muted p-1">
          {(Object.keys(CAT) as Kat[]).map((c) => (
            <label key={c} className={cn('relative flex-1 cursor-pointer rounded-full px-3 py-2 text-center text-sm transition-colors has-focus-visible:ring-2 has-focus-visible:ring-ring', f.kategori === c ? 'text-primary-foreground' : 'text-muted-foreground')}>
              <input type="radio" name="kategori" className="sr-only" checked={f.kategori === c} onChange={() => ubah({ kategori: c })} />
              {f.kategori === c && <motion.span layoutId="kategori" className="absolute inset-0 rounded-full bg-primary" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
              <span className="relative">{CAT[c]}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <p className="mb-1 text-xs font-medium text-muted-foreground">Bukti atau output</p>
        <input className={cn(INPUT, 'mb-2')} aria-label="Tautan bukti" placeholder="Tempel tautan" value={f.url} onChange={(ev2) => ubah({ url: ev2.target.value })} />
        {berkas('bukti', 'Tarik file ke sini, atau pilih file')}
      </div>
      <Label teks="Kendala (boleh kosong)"><textarea className={cn(INPUT, 'h-auto py-2')} rows={2} placeholder="Apa yang menghambat? Ikut masuk ke laporan tim" value={f.kendala} onChange={(ev2) => ubah({ kendala: ev2.target.value })} /></Label>
      <div className="sticky bottom-0 z-10 -mx-5 -mb-5 border-t border-foreground/[0.06] bg-card/90 px-5 py-3 backdrop-blur">
        <Pesan className="mb-2">{err}</Pesan>
        <div className="flex justify-between gap-3">
          {x ? <Button sound ripple variant="outline" type="button" className={cn(GARIS, 'text-destructive')} onClick={hapus}><Trash2 className="size-4" />Hapus</Button> : <span />}
          <TombolProses type="submit" className={cn(UTAMA, 'px-8')} status={statusSimpan}>Simpan draf</TombolProses>
        </div>
      </div>
    </form>
  );
}
