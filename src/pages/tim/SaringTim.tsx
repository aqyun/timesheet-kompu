// Saring per tim (atau per bagian, untuk Kepala Biro) di panel kanan Rekap Tim dan Persetujuan.
import type { User } from '@/lib/data';
import { cn } from '@/lib/utils';

type Props = { tim: { id: string; nama: string }[]; orang: User[]; nilai: string; ubah: (id: string) => void; judul?: string; kunci?: (u: User) => string };

export default function SaringTim({ tim, orang, nilai, ubah, judul = 'Tim', kunci = (u) => u.tim }: Props) {
  return (
    <div role="group" aria-label={'Saring ' + judul.toLowerCase()}>
      <h3 className="mb-2 text-xs font-medium text-muted-foreground">{judul}</h3>
      {[{ id: '', nama: 'Semua ' + judul.toLowerCase() }, ...tim].map((t) => (
        <button key={t.id} type="button" aria-pressed={nilai === t.id} onClick={() => ubah(t.id)}
          className={cn('flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm transition-colors', nilai === t.id ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}>
          <span className="min-w-0 break-words">{t.nama}</span>
          <span className="shrink-0 text-xs tabular-nums">{orang.filter((u) => !t.id || kunci(u) === t.id).length}</span>
        </button>
      ))}
      {!tim.length && <p className="px-3 pt-1 text-xs text-muted-foreground">Orang di bagianmu belum dimasukkan ke tim.</p>}
    </div>
  );
}
