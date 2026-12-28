// Tombol unduh: seluruh tombol jadi bilah kemajuan, lalu melipat jadi centang.
import { toast } from '@/components/motion/animated-toast-stack';
import { DownloadButton } from '@/components/motion/download-button';
import { pesan } from '@/lib/data';

const TULISAN = { download: 'Unduh', downloading: 'Mengunduh', downloaded: 'Terunduh', progress: 'Kemajuan unduhan' };

export function TombolUnduh({ unduh, disabled, penuh }: { unduh: () => unknown; disabled?: boolean; penuh?: boolean }) {
  return (
    // selebar tombolnya saat penuh, jadi melipatnya tidak menggeser apa pun
    <span className={penuh ? 'flex w-full shrink-0 justify-center' : 'inline-flex w-48 shrink-0 justify-center self-center'}>
      <DownloadButton sound penuh={penuh} labels={TULISAN} disabled={disabled} className="cursor-pointer"
        onDownload={async (lapor) => {
          lapor(0.6);
          try { await unduh(); } catch (e) { toast.error(pesan(e)); throw e; }
          lapor(1);
          await new Promise((r) => setTimeout(r, 500)); // isiannya sempat penuh sebelum melipat
        }} />
    </span>
  );
}
