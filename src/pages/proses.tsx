// Tombol simpan/kirim dengan status: berputar saat diproses, centang bila berhasil, silang bila gagal.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { ButtonProps } from '@/components/motion/button/base';
import { StatefulButton, type ButtonState } from '@/components/motion/button/stateful';
import { cn } from '@/lib/utils';

type Hasil = boolean | void; // true berhasil, false gagal, kosong = tidak ada yang dikerjakan

export function useProses() {
  const [status, setStatus] = useState<ButtonState>('idle');
  const sibuk = useRef(false), jeda = useRef<number>(undefined);
  useEffect(() => () => clearTimeout(jeda.current), []);
  const proses = async (aksi: () => Hasil | Promise<Hasil>) => {
    if (sibuk.current) return;
    sibuk.current = true;
    clearTimeout(jeda.current);
    setStatus('loading');
    let ok: Hasil = false;
    try { ok = await aksi(); } finally {
      sibuk.current = false;
      setStatus(ok === true ? 'success' : ok === false ? 'error' : 'idle');
      jeda.current = window.setTimeout(() => setStatus('idle'), 1600);
    }
  };
  return [status, proses] as const;
}

// beri waktu centangnya terlihat sebelum popupnya ditutup
export const sesudahCentang = (f: () => void) => void window.setTimeout(f, 800);

type Props = Omit<ButtonProps, 'children' | 'onClick'> & {
  children: string;
  icon?: ReactNode;
  aksi?: () => Hasil | Promise<Hasil>; // untuk tombol biasa
  status?: ButtonState; // untuk tombol submit, statusnya dipegang form
  kotak?: string;
};

export function TombolProses({ children, icon, aksi, status, kotak, className, ...rest }: Props) {
  const [sendiri, proses] = useProses();
  return (
    // lebarnya dikunci selebar tulisan plus satu ikon, jadi pergantian status tidak menggeser apa pun
    <span className={cn('inline-grid', kotak)}>
      <span aria-hidden className={cn(className, 'invisible gap-0 [grid-area:1/1]')}>{children}<span className="w-7" /></span>
      <StatefulButton sound ripple {...rest} className={cn(className, 'w-full [grid-area:1/1]')} state={status ?? sendiri} icon={icon}
        loadingText={children} successText={children} errorText={children} onClick={aksi && (() => void proses(aksi))}>
        {children}
      </StatefulButton>
    </span>
  );
}
