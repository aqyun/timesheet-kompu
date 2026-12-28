// Kelola pegawai. Akun tidak pernah dihapus (riwayat kegiatan tetap ada), hanya dinonaktifkan.
import { Pesan } from '../bagian';
import { MagneticButton } from '@/components/motion/button/magnetic';
import { TombolProses, sesudahCentang, useProses } from '../proses';
import { Button } from '@/components/motion/button/base';
import { KeyRound, Pencil, Plus, Search, UserCheck, UserX } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from '@/components/motion/animated-toast-stack';
import { Checkbox } from '@/components/motion/checkbox';
import { ATASAN_BIRO, namaTim, pesan, useKantor, type User } from '@/lib/data';
import { NAMA_PERAN, pb, type Peran } from '@/lib/pb';
import { cn } from '@/lib/utils';
import { GARIS, IKON, INPUT, KOTAK, Kosong, Segmen, UTAMA, BadgeAdmin } from '../bagian';
import { Ganti, Popup, jangkar, type Jangkar } from '../lentur';
import { BAGIAN, Konfirmasi, Label, Pilih, useTataUsaha, type Tanya } from './bersama';

// urutan bawaan mengikuti jenjang, bukan abjad
const JENJANG: Peran[] = ['pimpinan', 'kabag', 'kasubbag', 'ketua', 'pegawai'];
const SEBUT: Record<Peran, string> = { ...NAMA_PERAN, pegawai: 'Staf' };
type Urut = 'jenjang' | 'az' | 'za' | 'tim';

export default function KelolaPegawai({ muat }: { muat: () => void }) {
  const k = useKantor(), me = k.me;
  const { catat, jalan } = useTataUsaha(muat);
  const [cari, setCari] = useState('');
  const [fTim, setFTim] = useState('');
  const [status, setStatus] = useState<'aktif' | 'nonaktif' | 'semua'>('aktif');
  const [fPeran, setFPeran] = useState('');
  const [fBagian, setFBagian] = useState('');
  const [urut, setUrut] = useState<Urut>('jenjang');
  const [form, setForm] = useState<{ u?: User; anchor?: Jangkar }>();
  const [ganti, setGanti] = useState<{ u: User; anchor: Jangkar }>();
  const [tanya, setTanya] = useState<Tanya>(null);

  const q = cari.trim().toLowerCase();
  const nama = (a: User, b: User) => a.name.localeCompare(b.name, 'id');
  const banding: Record<Urut, (a: User, b: User) => number> = {
    jenjang: (a, b) => JENJANG.indexOf(a.peran) - JENJANG.indexOf(b.peran) || nama(a, b),
    az: nama,
    za: (a, b) => nama(b, a),
    // yang tanpa tim ditaruh paling bawah
    tim: (a, b) => (namaTim(k, a) || '\uffff').localeCompare(namaTim(k, b) || '\uffff', 'id') || banding.jenjang(a, b),
  };
  const bagianNya = (u: User) => k.tim.find((t) => t.id === u.tim)?.bagian;
  const l = k.users
    .filter((u) =>
      (status === 'semua' || !!u.aktif === (status === 'aktif')) && (!fTim || u.tim === fTim) && (!fPeran || u.peran === fPeran) &&
      (!fBagian || bagianNya(u) === fBagian) && (!q || `${u.name} ${u.jabatan} ${u.nip}`.toLowerCase().includes(q)))
    .sort(banding[urut]);
  const tersaring = !!(q || fTim || fPeran || fBagian) || status !== 'aktif' || urut !== 'jenjang';
  const aturUlang = () => { setCari(''); setFTim(''); setFPeran(''); setFBagian(''); setStatus('aktif'); setUrut('jenjang'); };

  function ubahStatus(u: User, anchor: Jangkar) {
    if (u.aktif && u.id === me.id) return void toast.warning('Akunmu sendiri tidak bisa dinonaktifkan');
    const b = k.users.filter((x) => x.aktif && x.atasan === u.id);
    if (u.aktif && b.length) return void toast.warning(`${u.name} masih atasan ${b.length} orang. Pindahkan dulu atasan langsung: ${b.map((x) => x.name).join(', ')}.`);
    const ya = () => void jalan(`${u.aktif ? 'Menonaktifkan' : 'Mengaktifkan'} ${u.name}`, () => pb.collection('users').update(u.id, { aktif: !u.aktif }));
    if (!u.aktif) return ya();
    setTanya({ judul: `Nonaktifkan ${u.name}?`, isi: 'Riwayat kegiatannya tetap tersimpan, dan akun bisa diaktifkan lagi.', tombol: 'Nonaktifkan', ya, anchor });
  }

  async function reset(u: User, baru: string) {
    try {
      await pb.collection('users').update(u.id, { password: baru, passwordConfirm: baru, wajib_ganti: baru === u.nip });
      await catat('Ganti sandi ' + u.name);
      toast.success(`Kata sandi ${u.name} disimpan`);
      return true;
    } catch (e) {
      toast.error(pesan(e));
      return false;
    }
  }

  return (
    <>
      <div className={cn(KOTAK, 'mb-3 flex flex-col gap-3 p-3')}>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-52 flex-1">
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground" />
            <input type="search" aria-label="Cari nama, jabatan, atau NIP" placeholder="Cari nama, jabatan, atau NIP" value={cari} onChange={(e) => setCari(e.target.value)} className={cn(INPUT, 'rounded-full pl-11')} />
          </div>
          <Segmen label="Status akun" nilai={status} ubah={setStatus} opsi={[['aktif', 'Aktif'], ['nonaktif', 'Nonaktif'], ['semua', 'Semua']]} />
          <MagneticButton strength={0.25} sound ripple type="button" className={UTAMA} onClick={(e) => setForm({ anchor: jangkar(e) })}>
            <Plus className="size-4" />Tambah pegawai
          </MagneticButton>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Label teks="Peran">
            <Pilih label="Saring peran" value={fPeran} onChange={setFPeran} className="rounded-full">
              <option value="">Semua peran</option>
              {JENJANG.map((p) => <option key={p} value={p}>{SEBUT[p]}</option>)}
            </Pilih>
          </Label>
          <Label teks="Bagian">
            <Pilih label="Saring bagian" value={fBagian} onChange={(v) => { setFBagian(v); setFTim(''); }} className="rounded-full">
              <option value="">Semua bagian</option>
              {(Object.keys(BAGIAN) as (keyof typeof BAGIAN)[]).map((b) => <option key={b} value={b}>{BAGIAN[b]}</option>)}
            </Pilih>
          </Label>
          <Label teks="Tim">
            <Pilih label="Saring tim" value={fTim} onChange={setFTim} className="rounded-full">
              <option value="">Semua tim</option>
              {k.tim.filter((t) => !fBagian || t.bagian === fBagian).map((t) => <option key={t.id} value={t.id}>{t.nama}</option>)}
            </Pilih>
          </Label>
          <Label teks="Urutkan">
            <Pilih label="Urutkan" value={urut} onChange={(v) => setUrut(v as Urut)} className="rounded-full">
              <option value="jenjang">Jenjang jabatan</option>
              <option value="az">Nama A–Z</option>
              <option value="za">Nama Z–A</option>
              <option value="tim">Tim</option>
            </Pilih>
          </Label>
        </div>
      </div>

      <p className="mb-2 flex items-center justify-between gap-3 pl-1 text-xs text-muted-foreground" aria-live="polite">
        {l.length} pegawai
        {tersaring && <button type="button" className="cursor-pointer font-medium text-primary" onClick={aturUlang}>Atur ulang</button>}
      </p>

      <Ganti kunci={[fTim, fPeran, fBagian, status, urut].join()} className={cn(KOTAK, 'px-4 py-1')}>
        {l.map((u) => {
          const a = k.byId.get(u.atasan);
          return (
            <div key={u.id} className={cn('grid items-center gap-x-4 gap-y-2 border-b border-border py-3 last:border-b-0 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_auto]', !u.aktif && 'opacity-60')}>
              <div className="min-w-0">
                <b className="flex items-center text-sm font-medium"><span className="truncate">{u.name}</span>{u.admin_tu && <BadgeAdmin />}</b>
                <small className="block truncate text-xs text-muted-foreground">
                  {[u.jabatan, !u.aktif && 'nonaktif'].filter(Boolean).join(', ')}
                </small>
                <small className="block text-xs text-muted-foreground tabular-nums">{u.nip}</small>
              </div>
              <div className="min-w-0 text-sm">
                <span className="block truncate">{namaTim(k, u) || 'Tanpa tim'}</span>
                <small className="block text-xs text-muted-foreground">{NAMA_PERAN[u.peran]}</small>
              </div>
              <div className="min-w-0 text-sm">
                <small className="block text-xs text-muted-foreground">Atasan langsung</small>
                <span className="block break-words">
                  {a ? a.name + (a.aktif ? '' : ' (nonaktif)') : u.peran === 'pimpinan' ? ATASAN_BIRO : <span className="text-amber-600 dark:text-amber-400">Belum ada</span>}
                </span>
              </div>
              <div className="flex justify-end gap-1.5">
                {u.aktif && (
                  <>
                    <button type="button" className={IKON} aria-label={'Ubah ' + u.name} title="Ubah" onClick={(e) => setForm({ u, anchor: jangkar(e) })}><Pencil className="size-4" /></button>
                    <button type="button" className={IKON} aria-label={'Ganti sandi ' + u.name} title="Ganti sandi" onClick={(e) => setGanti({ u, anchor: jangkar(e) })}>
                      <KeyRound className="size-4" />
                    </button>
                  </>
                )}
                <button type="button" className={IKON} aria-label={(u.aktif ? 'Nonaktifkan ' : 'Aktifkan lagi ') + u.name} title={u.aktif ? 'Nonaktifkan' : 'Aktifkan lagi'} onClick={(e) => ubahStatus(u, jangkar(e))}>
                  {u.aktif ? <UserX className="size-4" /> : <UserCheck className="size-4" />}
                </button>
              </div>
            </div>
          );
        })}
        {!l.length && <Kosong>Tidak ada yang cocok.</Kosong>}
      </Ganti>

      <Popup open={!!form} onClose={() => setForm(undefined)} anchor={form?.anchor} lebar={440} tinggi={720} label={form?.u ? 'Ubah data pegawai' : 'Tambah pegawai'}>
        {form && (
          <FormPegawai key={form.u?.id || 'baru'} u={form.u} muat={muat} tutup={() => setForm(undefined)}
            jadi={(nama) => { setForm(undefined); toast.success(`Data ${nama} disimpan`); }} />
        )}
      </Popup>

      <Popup open={!!ganti} onClose={() => setGanti(undefined)} anchor={ganti?.anchor} lebar={360} tinggi={300} label="Ganti sandi">
        {ganti && <FormSandi key={ganti.u.id} u={ganti.u} simpan={(baru) => reset(ganti.u, baru)} tutup={() => setGanti(undefined)} />}
      </Popup>

      <Konfirmasi tanya={tanya} tutup={() => setTanya(null)} />
    </>
  );
}

function FormSandi({ u, simpan, tutup }: { u: User; simpan: (baru: string) => Promise<boolean>; tutup: () => void }) {
  const [baru, setBaru] = useState(u.nip);
  const [err, setErr] = useState('');
  const [status, proses] = useProses();
  const kirim = async (e: FormEvent) => {
    e.preventDefault();
    if (status === 'loading' || status === 'success') return;
    if (baru.length < 8) return setErr('Paling sedikit 8 karakter.');
    await proses(async () => {
      const ok = await simpan(baru);
      if (ok) sesudahCentang(tutup);
      return ok;
    });
  };
  return (
    <form noValidate className="flex flex-col gap-3 p-5" onSubmit={kirim}>
      <h2 className="text-base">Ganti sandi {u.name}</h2>
      <Label teks="Kata sandi baru (terisi NIP)"><input className={cn(INPUT, 'tabular-nums')} autoComplete="off" value={baru} onChange={(e) => { setBaru(e.target.value); setErr(''); }} /></Label>
      <p className="text-sm text-muted-foreground">Sandi lamanya langsung tidak berlaku.</p>
      <Pesan>{err}</Pesan>
      <div className="flex justify-end gap-2">
        <Button sound ripple variant="outline" type="button" className={GARIS} onClick={tutup}>Batal</Button>
        <TombolProses type="submit" className={UTAMA} status={status}>Simpan</TombolProses>
      </div>
    </form>
  );
}

const ATASAN_SAH: Peran[] = ['pimpinan', 'kabag', 'kasubbag', 'ketua'];

function FormPegawai({ u, muat, tutup, jadi }: { u?: User; muat: () => void; tutup: () => void; jadi: (nama: string) => void }) {
  const k = useKantor(), me = k.me;
  const { catat } = useTataUsaha(muat);
  const [f, setF] = useState({ name: u?.name || '', jabatan: u?.jabatan || '', peran: (u?.peran || 'pegawai') as Peran, tim: u?.tim || '', atasan: u?.atasan || '', nip: u?.nip || '', admin_tu: !!u?.admin_tu });
  const [err, setErr] = useState('');
  const [status, proses] = useProses();
  const set = (p: Partial<typeof f>) => { setF({ ...f, ...p }); setErr(''); };

  // staf: atasan langsung ikut ketua tim yang dipilih (masih bisa diganti manual)
  const ikutKetua = (p: Partial<typeof f>) => {
    const v = { ...f, ...p };
    const t = k.tim.find((x) => x.id === v.tim);
    set(v.peran === 'pegawai' && t ? { ...p, atasan: t.ketua === u?.id ? '' : t.ketua || '' } : p);
  };

  const kirim = async (e: FormEvent) => {
    e.preventDefault();
    if (status === 'loading' || status === 'success') return;
    const v = { ...f, name: f.name.trim(), jabatan: f.jabatan.trim(), nip: f.nip.trim() };
    if (!v.name || !v.jabatan) return setErr('Nama dan jabatan wajib diisi.');
    if (!v.atasan && v.peran !== 'pimpinan') return setErr('Pilih atasan langsung, supaya kegiatannya ada yang menyetujui.');
    for (let a = k.byId.get(v.atasan), n = 0; a && n < 20; a = k.byId.get(a.atasan), n++)
      if (u && a.id === u.id) return setErr('Atasan ini berada di bawah pegawai tersebut, jadi urutannya berputar.');
    if (!/^\d{18}$/.test(v.nip)) return setErr('NIP harus 18 angka.');
    const kembar = k.users.find((x) => x.nip === v.nip && x.id !== u?.id);
    if (kembar) return setErr(`NIP itu sudah dipakai ${kembar.name}.`);
    if (u?.id === me.id && !v.admin_tu) return setErr('Kamu tidak bisa mencabut hak Admin TU dari akunmu sendiri.');
    await proses(async () => {
    try {
      if (u) {
        const sebut: Record<string, string> = { name: 'nama', nip: 'NIP', admin_tu: 'hak Admin TU' };
        const beda = (Object.keys(v) as (keyof typeof v)[]).filter((x) => v[x] !== (x === 'admin_tu' ? !!u.admin_tu : (u[x] ?? '')));
        if (beda.length) {
          await pb.collection('users').update(u.id, v);
          await catat(`Mengubah ${beda.map((x) => sebut[x] || x).join(', ')} ${v.name}`);
          muat();
          toast.success(`Data ${v.name} disimpan`);
          sesudahCentang(tutup);
          return true;
        }
        tutup(); // tidak ada yang berubah
      } else {
        const sandi = v.nip; // kata sandi awal sama dengan NIP
        await pb.collection('users').create({ ...v, aktif: true, wajib_ganti: sandi === v.nip, password: sandi, passwordConfirm: sandi });
        await catat('Menambah pegawai ' + v.name);
        muat();
        sesudahCentang(() => jadi(v.name));
        return true;
      }
    } catch (x) {
      setErr(pesan(x));
      return false;
    }
    });
  };

  return (
    <form onSubmit={kirim} noValidate className="flex flex-col gap-3 p-5">
      <h2 className="text-base">{u ? 'Ubah data pegawai' : 'Tambah pegawai'}</h2>
      <Label teks="Nama"><input className={INPUT} value={f.name} onChange={(e) => set({ name: e.target.value })} /></Label>
      <Label teks="NIP (dipakai sebagai username)">
        <input className={cn(INPUT, 'tabular-nums')} inputMode="numeric" maxLength={18} placeholder="18 angka" value={f.nip} onChange={(e) => set({ nip: e.target.value.replace(/\D/g, '') })} />
      </Label>
      <Label teks="Jabatan"><input className={INPUT} value={f.jabatan} onChange={(e) => set({ jabatan: e.target.value })} /></Label>
      <div className="grid grid-cols-2 gap-3">
        <Label teks="Peran di aplikasi">
          <Pilih label="Peran di aplikasi" value={f.peran} onChange={(v) => ikutKetua({ peran: v as Peran })}>
            {(Object.keys(NAMA_PERAN) as Peran[]).map((p) => <option key={p} value={p}>{NAMA_PERAN[p]}</option>)}
          </Pilih>
        </Label>
        <Label teks="Tim">
          <Pilih label="Tim" value={f.tim} onChange={(v) => ikutKetua({ tim: v })}>
            <option value="">Tanpa tim</option>
            {k.tim.map((t) => <option key={t.id} value={t.id}>{t.nama}</option>)}
          </Pilih>
        </Label>
      </div>
      <Label teks="Atasan langsung">
        <Pilih label="Atasan langsung" value={f.atasan} onChange={(v) => set({ atasan: v })}>
          <option value="">{f.peran === 'pimpinan' ? ATASAN_BIRO : 'Belum ditentukan'}</option>
          {/* hanya Kepala Biro, Kepala Bagian, Kasubbag, dan Ketua Tim; atasan lama tetap tampil sampai diganti */
            k.users.filter((x) => x.aktif && x.id !== u?.id && (ATASAN_SAH.includes(x.peran) || x.id === u?.atasan || x.id === f.atasan)).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </Pilih>
      </Label>
      <Checkbox label="Admin TU (boleh mengelola pegawai, tim, libur, dan aturan jam)" checked={f.admin_tu} onCheckedChange={(v) => set({ admin_tu: v })} />
      <Pesan>{err}</Pesan>
      <div className="flex justify-end gap-2">
        <Button sound ripple variant="outline" type="button" className={GARIS} onClick={tutup}>Batal</Button>
        <TombolProses type="submit" className={UTAMA} status={status}>Simpan</TombolProses>
      </div>
    </form>
  );
}
