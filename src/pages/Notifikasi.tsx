import { Bell } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { NotificationStack, type NotificationStackItem } from '@/components/motion/notification-stack';
import { lingkup, salahSatu, type Kantor } from '@/lib/data';
import { pb } from '@/lib/pb';

type Kabar = { id: string; judul: string; isi: string; jumlah: number; ke: string };

const hitung = (koleksi: string, filter: string) =>
  pb.collection(koleksi).getList(1, 1, { filter, requestKey: null }).then((r) => r.totalItems).catch(() => 0);

/* Hanya hal yang masih menunggu tindakanmu. Hilang sendiri begitu sudah dikerjakan. */
async function ambil(k: Kantor): Promise<Kabar[]> {
  const me = k.me, ids = lingkup(k).map((u) => u.id);
  const bisaSetujui = me.peran !== 'pegawai' || k.tim.some((t) => t.plh === me.id);
  const saya = (s: string) => pb.filter(`pegawai = {:me} && status = "${s}"`, { me: me.id });
  const [revisi, draf, ajuan, balik, masuk] = await Promise.all([
    hitung('kegiatan', saya('revisi')),
    hitung('kegiatan', saya('draf')),
    bisaSetujui && ids.length ? hitung('kegiatan', `${salahSatu('pegawai', ids)} && status = "diajukan"`) : 0,
    me.peran === 'ketua' || me.peran === 'kasubbag' || me.peran === 'kabag' ? hitung('laporan', pb.filter('dari = {:me} && status = "revisi"', { me: me.id })) : 0,
    me.peran === 'kabag' || me.peran === 'pimpinan' ? hitung('laporan', pb.filter('ke = {:me} && status = "diajukan"', { me: me.id })) : 0,
  ]);
  return [
    { id: 'ajuan', jumlah: ajuan, judul: 'Menunggu persetujuanmu', isi: `${ajuan} kegiatan diajukan`, ke: 'persetujuan' },
    { id: 'masuk', jumlah: masuk, judul: 'Laporan masuk', isi: `${masuk} laporan menunggu keputusanmu`, ke: 'laporan' },
    { id: 'revisi', jumlah: revisi, judul: 'Perlu direvisi', isi: `${revisi} kegiatanmu dikembalikan`, ke: 'kalender' },
    { id: 'balik', jumlah: balik, judul: 'Laporan dikembalikan', isi: `${balik} laporan perlu diperbaiki`, ke: 'laporan' },
    { id: 'draf', jumlah: draf, judul: 'Belum dikirim', isi: `${draf} kegiatan masih draf`, ke: 'kalender' },
  ].filter((x) => x.jumlah > 0);
}

export default function Notifikasi({ kantor, halaman }: { kantor: Kantor; halaman: string }) {
  const [kabar, setKabar] = useState<Kabar[]>([]);
  const [buka, setBuka] = useState(false);
  const akar = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  const muat = () => { ambil(kantor).then(setKabar); };
  // diperbarui saat pindah halaman, saat panel dibuka, dan tiap menit
  useEffect(() => { muat(); }, [kantor, halaman, buka]);
  useEffect(() => {
    const t = setInterval(muat, 60_000);
    return () => clearInterval(t);
  }, [kantor]);
  useEffect(() => {
    if (!buka) return;
    const luar = (e: Event) => { if (!akar.current?.contains(e.target as Node)) setBuka(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setBuka(false); };
    document.addEventListener('pointerdown', luar);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', luar); document.removeEventListener('keydown', esc); };
  }, [buka]);

  const items: NotificationStackItem[] = kabar.map((x) => ({
    id: x.id,
    title: (
      <>
        {x.judul}
        {/* seluruh kartu bisa diklik */}
        <span className="absolute inset-0" onClick={(e) => { e.stopPropagation(); setBuka(false); location.hash = `#/${x.ke}`; }} />
      </>
    ),
    description: x.isi,
    trailing: <span className="font-medium text-primary tabular-nums">{x.jumlah}</span>,
  }));

  return (
    <div ref={akar} className="relative">
      <button type="button" onClick={() => setBuka((v) => !v)} aria-expanded={buka} aria-label={`Notifikasi${kabar.length ? `: ${kabar.length}` : ''}`} title="Notifikasi"
        className="press relative grid size-9 cursor-pointer place-items-center rounded-full bg-card text-foreground hover:bg-muted">
        <Bell className="size-4" aria-hidden />
        {kabar.length > 0 && <span className="absolute -top-0.5 -right-0.5 grid size-4 place-items-center rounded-full bg-red-600 text-[10px] font-semibold text-white tabular-nums">{kabar.length}</span>}
      </button>
      <AnimatePresence>
        {buka && (
          <motion.div className="absolute top-full right-0 z-50 mt-2 w-[20rem] origin-top-right rounded-3xl bg-card drop-shadow-xl"
            initial={reduce ? false : { opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ duration: 0.2, ease: 'easeOut' }}>
            <NotificationStack items={items} maxVisible={5} collapsedLabel="Notifikasi" expandedLabel="Pilih untuk membuka" emptyLabel="Tidak ada yang perlu dikerjakan" classNames={{ card: 'relative', count: 'bg-primary dark:bg-primary' }} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
