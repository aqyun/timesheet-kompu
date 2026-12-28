// Potongan tampilan yang dipakai beberapa halaman.
import { Alert, AlertAction, AlertContent, AlertDescription, AlertIcon, AlertTitle } from '@/components/motion/alert';
import { Button } from '@/components/motion/button/base';
import { ChevronLeft, ChevronRight, UserRound } from 'lucide-react';
import type { ReactNode } from 'react';
import { Tabs, TabsList, TabsTrigger } from '@/components/motion/tabs';
import { TextShimmer } from '@/components/motion/text-shimmer';
import { CAT, ST, fileUrl, type Kat, type Kg, type St } from '@/lib/data';
import { cn } from '@/lib/utils';

export const KOTAK = 'rounded-2xl bg-card';
export const INPUT = 'h-11 w-full rounded-2xl border border-transparent bg-muted px-4 text-base sm:text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:bg-card focus-visible:ring-4 focus-visible:ring-ring/15';
export const TOMBOL = 'press inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40';
export const UTAMA = cn(TOMBOL, 'bg-primary text-primary-foreground');
export const GARIS = cn(TOMBOL, 'border border-border bg-card hover:bg-muted');
export const IKON = 'press grid size-9 shrink-0 cursor-pointer place-items-center rounded-full border border-border bg-card outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring';

export const WARNA_KAT: Record<Kat, string> = { utama: '#2456e6', tambahan: '#0284c7', manajerial: '#5b47d6' };
const WARNA_ST: Record<St, string> = {
  draf: 'text-muted-foreground',
  diajukan: 'text-blue-600 dark:text-blue-400',
  disetujui: 'text-teal-600 dark:text-teal-400',
  revisi: 'text-rose-600 dark:text-rose-400',
};
export const Pil = ({ st }: { st: St }) => <span className={cn('text-[11px] font-medium', WARNA_ST[st])}>{ST[st]}</span>;
export const PilKat = ({ kat }: { kat: Kat }) => (
  <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
    <i className="size-2 rounded-full" style={{ background: WARNA_KAT[kat] }} />
    {CAT[kat]}
  </span>
);

export function Segmen<T extends string>({ nilai, ubah, opsi, label }: { nilai: T; ubah: (v: T) => void; opsi: [T, string][]; label: string }) {
  return (
    <div role="group" aria-label={label}>
      <Tabs<T> variant="segment" value={nilai} onValueChange={ubah}>
        <TabsList>
          {opsi.map(([v, teks]) => (
            <TabsTrigger key={v} value={v}>
              {teks}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </div>
  );
}

export const Geser = ({ geser }: { geser: (n: number) => void }) => (
  <span className="flex gap-1">
    <button type="button" className={IKON} aria-label="Sebelumnya" onClick={() => geser(-1)}>
      <ChevronLeft className="size-4" />
    </button>
    <button type="button" className={IKON} aria-label="Berikutnya" onClick={() => geser(1)}>
      <ChevronRight className="size-4" />
    </button>
  </span>
);

// teks yang sedang memuat (diakhiri "…") diberi kilau
export const Kosong = ({ children }: { children: ReactNode }) => (
  <p className="py-4 text-sm text-muted-foreground">{typeof children === 'string' && children.endsWith('…') ? <TextShimmer duration={1.5}>{children}</TextShimmer> : children}</p>
);

export function Galat({ pesan, ulang }: { pesan: string; ulang: () => void }) {
  return (
    <Alert variant="destructive">
      <AlertIcon />
      <AlertContent>
        <AlertTitle>Ada yang tidak beres</AlertTitle>
        <AlertDescription>{pesan}</AlertDescription>
        <AlertAction>
          <Button sound ripple variant="outline" type="button" className={GARIS} onClick={ulang}>
            Coba lagi
          </Button>
        </AlertAction>
      </AlertContent>
    </Alert>
  );
}

const JENIS: [RegExp, string][] = [[/\.(jpe?g|png|webp|gif)$/i, 'Gambar'], [/\.pdf$/i, 'PDF'], [/\.docx?$/i, 'Dokumen'], [/\.xlsx?$/i, 'Tabel'], [/\.pptx?$/i, 'Presentasi']];
export const hasil = (x: Kg) => [
  ...(x.url ? [{ href: x.url, jenis: 'Tautan' }] : []),
  ...x.bukti.map((f) => ({ href: fileUrl(x, f), jenis: JENIS.find(([r]) => r.test(f))?.[1] || 'File' })),
];
export function LinkHasil({ x }: { x: Kg }) {
  const h = hasil(x);
  return (
    <>
      {h.map((o, i) => (
        <a key={o.href} className="text-xs font-medium whitespace-nowrap text-primary underline-offset-2 hover:underline" href={o.href} target="_blank" rel="noopener noreferrer">
          {h.length > 1 ? `Hasil ${i + 1}` : 'Lihat hasil'}
        </a>
      ))}
    </>
  );
}

// penanda akun Admin TU, ditempel di sebelah nama
export const BadgeAdmin = () => (
  <span title="Admin TU" role="img" aria-label="Admin TU" className="ml-1.5 inline-grid size-5 shrink-0 place-items-center rounded-full bg-primary align-text-bottom text-primary-foreground">
    <UserRound aria-hidden className="size-3" />
  </span>
);

// pesan peringatan atau galat; hilang sendiri kalau tidak ada isinya
export function Pesan({ children, jenis = 'destructive', judul, className }: { children?: React.ReactNode; jenis?: 'destructive' | 'warning'; judul?: string; className?: string }) {
  return (
    <Alert variant={jenis} open={!!children} className={cn('p-3 text-left', className)}>
      <AlertIcon />
      <AlertContent>
        {judul && <AlertTitle>{judul}</AlertTitle>}
        <AlertDescription className={judul ? undefined : 'text-current'}>{children}</AlertDescription>
      </AlertContent>
    </Alert>
  );
}
