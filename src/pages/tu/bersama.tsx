// Dipakai halaman-halaman Tata Usaha: pencatatan perubahan dan potongan isian.
import { Button } from '@/components/motion/button/base';
import { ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { toast } from '@/components/motion/animated-toast-stack';
import { pesan, useKantor, type Bagian } from '@/lib/data';
import { pb } from '@/lib/pb';
import { cn } from '@/lib/utils';
import { GARIS, INPUT, UTAMA } from '../bagian';
import { Popup, type Jangkar } from '../lentur';

export const BAGIAN: Record<Bagian, string> = { PPP: 'Pelayanan Publik dan Publikasi', PDHM: 'Pengelolaan Dokumentasi dan Hubungan Media', TU: 'Tata Usaha' };

export function useTataUsaha(muat: () => void) {
  const { me } = useKantor();
  // gagal mencatat tidak boleh membatalkan perubahannya sendiri
  const catat = (aksi: string, detail = '') => pb.collection('catatan_perubahan').create({ oleh: me.id, aksi, detail }).catch(() => {});
  async function jalan(aksi: string, f: () => Promise<unknown>) {
    try {
      await f();
      await catat(aksi);
      muat();
      toast.success(aksi);
      return true;
    } catch (e) {
      toast.error(pesan(e));
      return false;
    }
  }
  return { catat, jalan };
}

export const Label = ({ teks, children, className }: { teks: string; children: ReactNode; className?: string }) => (
  <label className={cn('block text-xs font-medium text-muted-foreground', className)}>
    <span className="mb-1 block pl-1">{teks}</span>
    {children}
  </label>
);
// tampilan bawaan browser dimatikan, supaya bentuknya sama di Safari dan Chrome
export const Pilih = ({ value, onChange, children, label, className }: { value: string; onChange: (v: string) => void; children: ReactNode; label: string; className?: string }) => (
  <span className="relative block">
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={cn(INPUT, 'cursor-pointer appearance-none truncate rounded-full pr-10 text-foreground', className)}>
      {children}
    </select>
    <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-muted-foreground" />
  </span>
);

export type Tanya = { judul: string; isi: string; tombol: string; ya: () => void; anchor?: Jangkar } | null;
export function Konfirmasi({ tanya, tutup }: { tanya: Tanya; tutup: () => void }) {
  return (
    <Popup open={!!tanya} onClose={tutup} anchor={tanya?.anchor} lebar={340} tinggi={260} label={tanya?.judul || 'Konfirmasi'}>
      {tanya && (
        <div className="flex flex-col gap-3 p-5">
          <h2 className="text-base">{tanya.judul}</h2>
          <p className="text-sm text-muted-foreground">{tanya.isi}</p>
          <div className="mt-2 flex justify-end gap-2">
            <Button sound ripple variant="outline" type="button" className={GARIS} onClick={tutup}>Batal</Button>
            <Button sound ripple type="button" className={UTAMA} onClick={() => { tanya.ya(); tutup(); }}>{tanya.tombol}</Button>
          </div>
        </div>
      )}
    </Popup>
  );
}
