// Alert untuk pemilik kegiatan saat kegiatannya disetujui atasan. Melayang, jadi tidak menggeser isi halaman.
import { useEffect, useState } from 'react';
import { Alert, AlertContent, AlertDescription, AlertClose, AlertIcon, AlertTitle } from '@/components/motion/alert';
import { pb } from '@/lib/pb';
import type { Kantor } from '@/lib/data';

export default function KabarSetuju({ kantor, halaman }: { kantor: Kantor; halaman: string }) {
  const [kabar, setKabar] = useState<{ judul: string; isi: string } | null>(null);
  const [tampil, setTampil] = useState(false);

  // diperiksa saat pindah halaman dan tiap 30 detik; tiap persetujuan hanya diberitahukan sekali
  useEffect(() => {
    const cek = async () => {
      const id = kantor.me.id, kunci = 'setuju-dilihat:' + id;
      const sejak = localStorage.getItem(kunci) || new Date(Date.now() - 3 * 86_400_000).toISOString().replace('T', ' ');
      try {
        const { items, totalItems } = await pb.collection('kegiatan').getList(1, 1, {
          filter: pb.filter('pegawai = {:id} && status = "disetujui" && oleh != "" && updated > {:sejak}', { id, sejak }),
          sort: '-updated', requestKey: null,
        });
        if (!items.length) return;
        localStorage.setItem(kunci, items[0].updated);
        const oleh = kantor.byId.get(items[0].oleh)?.name || 'atasan';
        setKabar({
          judul: totalItems > 1 ? `${totalItems} kegiatanmu disetujui` : 'Kegiatanmu disetujui',
          isi: totalItems > 1 ? `Terakhir: ${items[0].judul}, oleh ${oleh}` : `${items[0].judul}, oleh ${oleh}`,
        });
        setTampil(true);
      } catch { /* dicoba lagi pada pemeriksaan berikutnya */ }
    };
    cek();
    const t = setInterval(cek, 30_000);
    return () => clearInterval(t);
  }, [kantor, halaman]);

  useEffect(() => {
    if (!tampil) return;
    const t = setTimeout(() => setTampil(false), 8000);
    return () => clearTimeout(t);
  }, [tampil, kabar]);

  return (
    <div className="pointer-events-none fixed top-20 right-4 z-50 w-[min(22rem,calc(100vw-2rem))] transform-gpu sm:right-6">
      <Alert variant="success" open={tampil} onOpenChange={setTampil} className="pointer-events-auto border border-emerald-500/40 bg-card">
        <AlertIcon />
        <AlertContent>
          <AlertTitle>{kabar?.judul}</AlertTitle>
          <AlertDescription className="break-words">{kabar?.isi}</AlertDescription>
        </AlertContent>
        <AlertClose />
      </Alert>
    </div>
  );
}
