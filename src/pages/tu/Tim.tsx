import { AnimatePresence, motion } from 'motion/react';
// Tim: bagian, ketua, pengganti (Plh), tambah dan hapus.
import { Pesan } from '../bagian';
import { MagneticButton } from '@/components/motion/button/magnetic';
import { Button } from '@/components/motion/button/base';
import { Plus, Trash2, Users } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useKantor, type Bagian, type Tim, type User } from '@/lib/data';
import { pb } from '@/lib/pb';
import { gantiKetua } from '@/lib/struktur';
import { cn } from '@/lib/utils';
import { GARIS, IKON, INPUT, KOTAK, Kosong, UTAMA } from '../bagian';
import { Popup, jangkar, type Jangkar } from '../lentur';
import { TombolProses, sesudahCentang, useProses } from '../proses';
import { BAGIAN, Label, Pilih, useTataUsaha } from './bersama';

const KODE = Object.keys(BAGIAN) as Bagian[];
// PPP dan PDHM berbentuk Bagian, Tata Usaha berbentuk Subbagian
const JUDUL: Record<Bagian, string> = { PPP: `Bagian ${BAGIAN.PPP}`, PDHM: `Bagian ${BAGIAN.PDHM}`, TU: `Subbagian ${BAGIAN.TU}` };

const GESER = { duration: 0.45, ease: [0.4, 0, 0.2, 1] as const };
const inisial = (n: string) => n.split(/\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase();

export default function KelolaTim({ muat }: { muat: () => void }) {
  const k = useKantor();
  const { jalan } = useTataUsaha(muat);
  const [baru, setBaru] = useState<{ anchor: Jangkar }>();
  const [hapus, setHapus] = useState<{ t: Tim; anchor: Jangkar }>();

  const aktif = k.users.filter((u) => u.aktif);
  const anggota = (t: Tim) => k.users.filter((u) => u.tim === t.id);

  async function setTim(t: Tim, kol: 'bagian' | 'ketua' | 'plh', v: string) {
    if (kol === 'bagian') return jalan(`${t.nama} dipindah ke ${BAGIAN[v as Bagian]}`, () => pb.collection('tim').update(t.id, { bagian: v }));
    const o = k.byId.get(v);
    return jalan(`${kol === 'ketua' ? 'Ketua tim' : 'Pengganti (Plh)'} ${t.nama}: ${o ? o.name : 'dikosongkan'}`, async () => {
      await pb.collection('tim').update(t.id, { [kol]: v, ...(kol === 'ketua' && t.plh === v ? { plh: '' } : {}) });
      // ganti ketua ikut memindahkan atasan langsung anggotanya
      if (kol === 'ketua') await Promise.all(gantiKetua(t, k.users, k.tim, v).map((x) => pb.collection('users').update(x.id, x.data, { requestKey: null })));
    });
  }

  const kelompok = [
    ...KODE.map((b) => ({ judul: JUDUL[b], tim: k.tim.filter((t) => t.bagian === b) })),
    { judul: 'Belum punya bagian', tim: k.tim.filter((t) => !KODE.includes(t.bagian)) },
  ].filter((g) => g.tim.length);

  const orang = (l: User[]) => (
    <>
      <option value="">Belum ditentukan</option>
      {l.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
    </>
  );

  return (
    <>
      <div>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">Pengganti (Plh) menyetujui kegiatan selama ketua tim berhalangan.</p>
          <MagneticButton strength={0.25} sound ripple type="button" className={UTAMA} onClick={(e) => setBaru({ anchor: jangkar(e) })}>
            <Plus className="size-4" />Tambah Tim
          </MagneticButton>
        </div>

        <div className="flex flex-col gap-6">
          {kelompok.map((g) => (
            <motion.section key={g.judul} layout="position" transition={GESER}>
              <h2 className="mb-2.5 flex items-center gap-3 text-[15px]">
                {g.judul}
                <small className="rounded-full bg-card px-2.5 py-0.5 text-xs font-normal text-muted-foreground">{g.tim.length} tim</small>
                <span aria-hidden className="h-px flex-1 bg-border" />
              </h2>
              <div className="relative grid gap-3 lg:grid-cols-2">
                <AnimatePresence initial={false} mode="popLayout">{g.tim.map((t) => {
                  const isi = anggota(t).filter((u) => u.aktif);
                  return (
                    <motion.div key={t.id} layout="position" transition={GESER} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className={cn(KOTAK, 'flex flex-col p-4')}>
                      <div className="flex min-h-15 items-center gap-3">
                        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground"><Users className="size-4" /></span>
                        <div className="min-w-0 flex-1">
                          <h3 className="break-words text-[15px] leading-snug">{t.nama}</h3>
                          <small className="text-xs text-muted-foreground">{isi.length} orang aktif</small>
                        </div>
                        {/* wajah tim: inisial anggota, sisanya dijumlah */}
                        <span className="hidden -space-x-2 sm:flex">
                          {isi.slice(0, 5).map((u) => <span key={u.id} title={u.name} className="grid size-8 place-items-center rounded-full bg-muted text-[11px] font-medium ring-2 ring-card">{inisial(u.name)}</span>)}
                          {isi.length > 5 && <span className="grid size-8 place-items-center rounded-full bg-muted text-[11px] text-muted-foreground ring-2 ring-card">+{isi.length - 5}</span>}
                        </span>
                        <button type="button" className={IKON} aria-label={'Hapus tim ' + t.nama} title="Hapus tim" onClick={(e) => setHapus({ t, anchor: jangkar(e) })}><Trash2 className="size-4" /></button>
                      </div>
                      <div className="mt-auto grid grid-cols-2 gap-x-3 gap-y-2 pt-3">
                        <div className="col-span-2">
                          <Label teks="Bagian">
                            <Pilih label={'Bagian ' + t.nama} value={t.bagian} onChange={(v) => void setTim(t, 'bagian', v)} className="h-9 sm:text-[13px]">
                              {!t.bagian && <option value="">Belum ditentukan</option>}
                              {KODE.map((b) => <option key={b} value={b}>{BAGIAN[b]}</option>)}
                            </Pilih>
                          </Label>
                        </div>
                        <Label teks="Ketua"><Pilih label={'Ketua ' + t.nama} value={t.ketua} onChange={(v) => void setTim(t, 'ketua', v)} className="h-9 sm:text-[13px]">{orang(aktif)}</Pilih></Label>
                        <Label teks="Pengganti (Plh)"><Pilih label={'Pengganti ' + t.nama} value={t.plh} onChange={(v) => void setTim(t, 'plh', v)} className="h-9 sm:text-[13px]">{orang(aktif.filter((u) => u.id !== t.ketua))}</Pilih></Label>
                      </div>
                    </motion.div>
                  );
                })}</AnimatePresence>
              </div>
            </motion.section>
          ))}
        </div>
        {!k.tim.length && <Kosong>Belum ada tim.</Kosong>}
      </div>

      <Popup open={!!baru} onClose={() => setBaru(undefined)} anchor={baru?.anchor} lebar={360} tinggi={340} label="Tambah tim">
        {baru && <FormTim muat={muat} tutup={() => setBaru(undefined)} />}
      </Popup>

      <Popup open={!!hapus} onClose={() => setHapus(undefined)} anchor={hapus?.anchor} lebar={360} tinggi={360} label="Hapus tim">
        {hapus && <HapusTim t={hapus.t} anggota={anggota(hapus.t)} muat={muat} tutup={() => setHapus(undefined)} />}
      </Popup>
    </>
  );
}

function FormTim({ muat, tutup }: { muat: () => void; tutup: () => void }) {
  const k = useKantor();
  const { jalan } = useTataUsaha(muat);
  const [nama, setNama] = useState('');
  const [bagian, setBagian] = useState<Bagian>('PPP');
  const [err, setErr] = useState('');
  const [status, proses] = useProses();
  async function kirim(e: FormEvent) {
    e.preventDefault();
    if (status === 'loading' || status === 'success') return;
    const n = nama.trim();
    if (!n) return setErr('Isi nama timnya dulu.');
    if (k.tim.some((t) => t.nama.toLowerCase() === n.toLowerCase())) return setErr('Tim itu sudah ada.');
    await proses(async () => {
      const ok = await jalan('Menambah tim ' + n, () => pb.collection('tim').create({ nama: n, bagian }));
      if (ok) sesudahCentang(tutup);
      return ok;
    });
  }
  return (
    <form onSubmit={kirim} className="flex flex-col gap-3 p-5">
      <h2 className="text-base">Tambah tim</h2>
      <Label teks="Nama tim"><input autoFocus className={INPUT} value={nama} onChange={(e) => { setNama(e.target.value); setErr(''); }} /></Label>
      <Label teks="Bagian atau subbagian">
        <Pilih label="Bagian atau subbagian" value={bagian} onChange={(v) => setBagian(v as Bagian)}>
          {KODE.map((b) => <option key={b} value={b}>{JUDUL[b]}</option>)}
        </Pilih>
      </Label>
      <Pesan>{err}</Pesan>
      <div className="flex justify-end gap-2">
        <Button sound ripple variant="outline" type="button" className={GARIS} onClick={tutup}>Batal</Button>
        <TombolProses type="submit" className={UTAMA} status={status}>Simpan</TombolProses>
      </div>
    </form>
  );
}

function HapusTim({ t, anggota: a, muat, tutup }: { t: Tim; anggota: User[]; muat: () => void; tutup: () => void }) {
  const k = useKantor();
  const { jalan } = useTataUsaha(muat);
  const [tujuan, setTujuan] = useState('');
  const [err, setErr] = useState('');
  const ok = async () => {
    const ke = k.tim.find((x) => x.id === tujuan);
    if (a.length && !ke) return setErr('Pilih tim tujuan.');
    const berhasil = await jalan(`Menghapus tim ${t.nama}${ke ? `, ${a.length} orang pindah ke ${ke.nama}` : ''}`, async () => {
      if (ke)
        await Promise.all(a.map((u) => pb.collection('users').update(u.id,
          { tim: ke.id, ...((u.atasan === t.ketua || u.id === t.ketua) && ke.ketua && ke.ketua !== u.id ? { atasan: ke.ketua } : {}) }, { requestKey: null })));
      await pb.collection('tim').delete(t.id);
    });
    if (berhasil) tutup();
  };
  return (
    <div className="flex flex-col gap-3 p-5">
      <h2 className="text-base">Hapus tim {t.nama}?</h2>
      {a.length ? (
        <>
          <p className="text-sm text-muted-foreground">{a.length} orang di tim ini harus dipindahkan dulu. Atasan langsung mereka ikut ketua tim tujuan.</p>
          <Label teks="Pindahkan ke">
            <Pilih label="Pindahkan ke" value={tujuan} onChange={(v) => { setTujuan(v); setErr(''); }}>
              <option value="">Pilih tim</option>
              {k.tim.filter((x) => x.id !== t.id).map((x) => <option key={x.id} value={x.id}>{x.nama}</option>)}
            </Pilih>
          </Label>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">Tim ini tidak punya anggota.</p>
      )}
      <Pesan>{err}</Pesan>
      <div className="flex justify-end gap-2">
        <Button sound ripple variant="outline" type="button" className={GARIS} onClick={tutup}>Batal</Button>
        <Button sound ripple type="button" className={UTAMA} onClick={ok}>Hapus tim</Button>
      </div>
    </div>
  );
}
