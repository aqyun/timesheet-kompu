// Tombol kirim: pesawat kertas terbang, titik-titik selagi mengirim, lalu centang.
import { SendButton } from '@/components/motion/send-button';

export function TombolKirim({ teks, kirim, disabled }: { teks: string; kirim: () => Promise<boolean | void>; disabled?: boolean }) {
  return (
    // ikon dan tulisan satu kesatuan di tengah tombol; tombolnya sendiri tidak berubah ukuran
    <SendButton sound disabled={disabled} className="h-10 w-full shrink-0 cursor-pointer justify-center px-4" labelClassName="whitespace-nowrap pr-0"
      labels={{ send: teks, sending: 'Mengirim', sent: 'Terkirim' }}
      onSend={async () => { if ((await kirim()) !== true) throw new Error('batal'); }} />
  );
}
