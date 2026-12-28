// Catatan perubahan yang dibuat Admin TU.
import type { RecordModel } from 'pocketbase';
import { useEffect, useState } from 'react';
import { ingatan, pesan, useKantor } from '@/lib/data';
import { pb } from '@/lib/pb';
import { cn } from '@/lib/utils';
import { Galat, KOTAK, Kosong } from '../bagian';

export default function CatatanPerubahan() {
  const k = useKantor();
  const [l, setL] = useState<RecordModel[] | undefined>(() => ingatan.get('catatan'));
  const [galat, setGalat] = useState('');
  const [ulang, setUlang] = useState(0);
  useEffect(() => {
    setGalat('');
    pb.collection('catatan_perubahan').getList(1, 200, { sort: '-created', requestKey: null }).then((r) => { ingatan.set('catatan', r.items); setL(r.items); }).catch((e) => setGalat(pesan(e)));
  }, [ulang]);

  if (galat) return <Galat pesan={galat} ulang={() => setUlang((n) => n + 1)} />;
  if (!l) return <Kosong>Memuat catatan…</Kosong>;
  return (
    <div className={cn(KOTAK, 'px-4 py-1')}>
      {l.map((x) => (
        <div key={x.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-border py-3 last:border-b-0">
          <b className="min-w-60 flex-1 text-sm font-medium">{x.aksi}</b>
          <span className="w-44 truncate text-sm text-muted-foreground">{k.byId.get(x.oleh)?.name}</span>
          <span className="w-36 text-right text-xs text-muted-foreground tabular-nums">
            {x.created ? new Date(x.created).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : ''}
          </span>
        </div>
      ))}
      {!l.length && <Kosong>Belum ada perubahan.</Kosong>}
    </div>
  );
}
