import { LogOut, PanelLeft, Wrench, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useState, type ReactNode } from 'react';
import {
  AnimatedSidebar,
  AnimatedSidebarClose,
  AnimatedSidebarContent,
  AnimatedSidebarFooter,
  AnimatedSidebarGroup,
  AnimatedSidebarGroupContent,
  AnimatedSidebarHeader,
  AnimatedSidebarInset,
  AnimatedSidebarMenu,
  AnimatedSidebarMenuButton,
  AnimatedSidebarMenuItem,
  AnimatedSidebarMenuSub,
  AnimatedSidebarMenuSubButton,
  AnimatedSidebarMenuSubItem,
  AnimatedSidebarProvider,
  AnimatedSidebarRail,
  AnimatedSidebarTrigger,
} from '@/components/motion/animated-sidebar';
import { Toaster } from '@/components/motion/animated-toast-stack';
import { TextCascade } from '@/components/motion/text-cascade';
import { ThemeToggle } from '@/components/motion/theme-toggle';
import { ShaderBackground } from '@/components/motion/shader-background';
import { KantorCtx, adalahFile, bertoken, segarkanToken, useMuatKantor } from '@/lib/data';
import Beranda from './pages/Beranda';
import AsistenSandi from './pages/AsistenSandi';
import KabarSetuju from './pages/KabarSetuju';
import Notifikasi from './pages/Notifikasi';
import Kalender from './pages/Kalender';
import LaporanSaya from './pages/LaporanSaya';
import LogOutput from './pages/LogOutput';
import { BadgeAdmin, Galat, Kosong } from './pages/bagian';
import AturanJam from './pages/tu/Aturan';
import CatatanPerubahan from './pages/tu/Catatan';
import LiburKantor from './pages/tu/Libur';
import KelolaPegawai from './pages/tu/Pegawai';
import KelolaTim from './pages/tu/Tim';
import WfhWfa from './pages/tu/Wfa';
import { menuUntuk } from '@/lib/menu';
import Persetujuan from '@/pages/tim/Persetujuan';
import RekapTim from '@/pages/tim/RekapTim';
import Biro from './pages/tim/Biro';
import LaporanTim from '@/pages/tim/Laporan';
import { pb, type User } from '@/lib/pb';

const bacaHalaman = () => location.hash.replace(/^#\/?/, '');

export default function Aplikasi({ user }: { user: User }) {
  const [hash, setHash] = useState(bacaHalaman);
  useEffect(() => {
    const ubah = () => setHash(bacaHalaman());
    addEventListener('hashchange', ubah);
    return () => removeEventListener('hashchange', ubah);
  }, []);

  const { kantor, galat, muatUlang } = useMuatKantor(user);
  const plh = !!kantor?.tim.some((t) => t.plh === user.id);
  const grup = menuUntuk(user, plh);
  useEffect(() => {
    const t = setInterval(segarkanToken, 100_000);
    const pasang = (e: Event) => {
      const a = (e.target as HTMLElement).closest?.('a');
      if (a && adalahFile(a.href)) a.href = bertoken(a.href);
    };
    const jenis = ['click', 'auxclick', 'contextmenu'];
    jenis.forEach((j) => document.addEventListener(j, pasang, true));
    document.addEventListener('visibilitychange', segarkanToken);
    return () => {
      clearInterval(t);
      jenis.forEach((j) => document.removeEventListener(j, pasang, true));
      document.removeEventListener('visibilitychange', segarkanToken);
    };
  }, []);
  const semua = grup.flatMap((g) => g.menu);
  // alamat di luar menu peran ini jatuh ke Beranda
  const aktif = semua.find((m) => m.id === hash) ?? semua[0];
  useEffect(() => {
    document.title = `${aktif.label} · TimeSheet Biro Komunikasi Publik`;
  }, [aktif.label]);

  const keluar = () => {
    location.hash = '';
    pb.authStore.clear();
  };
  const nama = user.name || user.nip;
  const inisial = user.name ? user.name.split(/\s+/).slice(0, 2).map((k) => k[0]).join('').toUpperCase() : '?';
  const grupAktif = grup.find((g) => g.menu.includes(aktif))?.label;
  const [terbuka, setTerbuka] = useState<string | null>(grupAktif ?? null);
  const buka = (id: string) => {
    location.hash = `#/${id}`;
  };
  const reduce = useReducedMotion();
  // tanggal yang dibuka dari Beranda
  const [fokus, setFokus] = useState<string>();
  const bukaHari = (d: string) => {
    setFokus(d);
    buka('kalender');
  };
  const HALAMAN: Record<string, () => ReactNode> = {
    beranda: () => <Beranda bukaHari={bukaHari} />,
    kalender: () => <Kalender fokusAwal={fokus} />,
    log: () => <LogOutput />,
    'laporan-saya': () => <LaporanSaya />,
    // Tata Usaha: menunya hanya ada untuk akun dengan hak Admin TU
    'kelola-pegawai': () => <KelolaPegawai muat={muatUlang} />,
    'kelola-tim': () => <KelolaTim muat={muatUlang} />,
    'libur-kantor': () => <LiburKantor muat={muatUlang} />,
    'wfh-wfa': () => <WfhWfa muat={muatUlang} />,
    'aturan-jam': () => <AturanJam muat={muatUlang} />,
    'catatan-perubahan': () => <CatatanPerubahan />,
  };
  // Tim Saya / Subbagian / Bagian / Biro
  if (user.peran !== 'pegawai' || plh) HALAMAN.persetujuan = () => <Persetujuan />;
  if (user.peran !== 'pegawai') {
    HALAMAN.rekap = () => (user.peran === 'pimpinan' ? <Biro /> : <RekapTim />);
    HALAMAN.laporan = () => <LaporanTim />;
  }
  const isi = HALAMAN[aktif.id];

  return (
    <AnimatedSidebarProvider>
      <AnimatedSidebar ariaLabel="Menu utama" collapsible="icon" className="menu-biru">
        {/* latar yang sama dengan panel login: di atas (banyak teks) hampir tertutup, di bawah dibiarkan bergerak */}
        <ShaderBackground variant="mesh-gradient" colors={['#0b1b4d', '#1d3fbf', '#1fa5d8', '#2b1a6b', '#c98a2b']} distortion={0.85} swirl={0.35} speed={reduce ? 0 : 0.25} className="pointer-events-none absolute inset-0 -z-20 size-full" />
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(to_bottom,rgb(11_27_77/0.92)_0%,rgb(11_27_77/0.88)_45%,rgb(11_27_77/0.45)_72%,rgb(7_17_47/0.2)_100%)] dark:bg-[linear-gradient(to_bottom,rgb(8_11_22/0.95)_0%,rgb(8_11_22/0.93)_45%,rgb(8_11_22/0.8)_72%,rgb(8_11_22/0.68)_100%)]" />
        <AnimatedSidebarHeader className="p-3 pb-2">
          <div className="relative flex min-h-11 flex-col items-start overflow-hidden border-b border-border pt-2 pb-3 transition-[border-color] duration-[360ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none group-data-[state=collapsed]/sidebar:border-transparent">
            <span className="ml-2.5 grid size-9 shrink-0 place-items-center rounded-lg bg-white p-1 shadow-sm transition-[margin] duration-[360ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none group-data-[state=collapsed]/sidebar:ml-0">
              <img src="/logo.svg" alt="" className="size-full object-contain" />
            </span>
            {/* lebarnya tetap supaya teks tidak membungkus ulang; tingginya menutup pelan, jadi ikon di bawahnya meluncur, tidak meloncat */}
            <span className="grid w-[13.5rem] shrink-0 grid-rows-[1fr] transition-[grid-template-rows,opacity] duration-[360ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none group-data-[state=collapsed]/sidebar:grid-rows-[0fr] group-data-[state=collapsed]/sidebar:opacity-0">
              <span className="min-h-0 overflow-hidden px-2.5">
              <span className="block pt-2.5 text-[13px] leading-snug font-semibold text-foreground text-balance">TimeSheet Biro Komunikasi Publik</span>
              <span className="mt-0.5 block text-[10px] leading-snug text-muted-foreground text-balance">Kementerian Perumahan dan Kawasan Permukiman</span>
              </span>
            </span>
            <AnimatedSidebarClose className="absolute top-2 right-1 text-muted-foreground hover:bg-muted md:hidden">
              <X aria-hidden className="size-4" />
            </AnimatedSidebarClose>
          </div>
        </AnimatedSidebarHeader>

        <AnimatedSidebarContent className="px-2 pt-1">
          <AnimatedSidebarGroup className="pb-2">
            <AnimatedSidebarGroupContent>
              <AnimatedSidebarMenu hoverPillClassName="rounded-full" hoverPillContainerClassName="inset-y-0 h-auto">
                {grup[0].menu.map((m) => (
                  <AnimatedSidebarMenuItem key={m.id} layoutDependency={terbuka}>
                    <AnimatedSidebarMenuButton isActive={m.id === aktif.id} icon={<m.ikon className="size-4" />} onSelect={() => buka(m.id)}>
                      {m.label}
                    </AnimatedSidebarMenuButton>
                  </AnimatedSidebarMenuItem>
                ))}
              </AnimatedSidebarMenu>
            </AnimatedSidebarGroupContent>
          </AnimatedSidebarGroup>

          {grup.length > 1 && (
            <AnimatedSidebarGroup className="border-t border-border pt-3">
              <AnimatedSidebarGroupContent>
                <AnimatedSidebarMenu>
                  {grup.slice(1).map(({ label = '', ikon: Ikon = Wrench, menu }) => (
                    <AnimatedSidebarMenuItem key={label} layoutDependency={terbuka}>
                      <AnimatedSidebarMenuButton
                        isActive={menu.includes(aktif)}
                        ariaExpanded={terbuka === label}
                        icon={<Ikon className="size-4" />}
                        onSelect={() => setTerbuka((t) => (t === label ? null : label))}
                      >
                        {label}
                      </AnimatedSidebarMenuButton>
                      <AnimatedSidebarMenuSub open={terbuka === label} className="ml-[18px] pl-2">
                        {menu.map((m) => (
                          <AnimatedSidebarMenuSubItem key={m.id}>
                            <AnimatedSidebarMenuSubButton isActive={m.id === aktif.id} onSelect={() => buka(m.id)} className="px-[11px] text-[13px] [&>span[aria-hidden]]:hidden">
                              {m.label}
                            </AnimatedSidebarMenuSubButton>
                          </AnimatedSidebarMenuSubItem>
                        ))}
                      </AnimatedSidebarMenuSub>
                    </AnimatedSidebarMenuItem>
                  ))}
                </AnimatedSidebarMenu>
              </AnimatedSidebarGroupContent>
            </AnimatedSidebarGroup>
          )}
        </AnimatedSidebarContent>

        <AnimatedSidebarFooter className="border-none p-3">
          <div className="w-full overflow-hidden rounded-3xl border border-foreground/[0.08] bg-card transition-[border-width,background-color] duration-[360ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none group-data-[state=collapsed]/sidebar:overflow-visible group-data-[state=collapsed]/sidebar:border-0 group-data-[state=collapsed]/sidebar:bg-transparent">
            <div className="flex items-center gap-3 p-3 transition-[padding] duration-[360ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none group-data-[state=collapsed]/sidebar:p-0">
              <span className="relative shrink-0">
                <span aria-hidden title={nama} className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground transition-[width,height,font-size] duration-[360ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none group-data-[state=collapsed]/sidebar:size-9 group-data-[state=collapsed]/sidebar:text-xs">
                  {inisial}
                </span>
                {user.admin_tu && <span className="absolute -right-1.5 -bottom-1 flex [&>span]:ml-0 [&>span]:ring-2 [&>span]:ring-[#0b1b4d]"><BadgeAdmin /></span>}
              </span>
              {/* nama dibungkus, tidak dipotong */}
              <span className="max-h-28 w-[9.125rem] shrink-0 overflow-hidden transition-[max-height,opacity] duration-[360ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none group-data-[state=collapsed]/sidebar:max-h-9 group-data-[state=collapsed]/sidebar:opacity-0">
                <span className="block text-sm leading-snug font-semibold break-words text-foreground">{nama}</span>
                <span className="mt-0.5 block text-[11px] whitespace-nowrap text-muted-foreground tabular-nums">{user.nip}</span>
              </span>
            </div>
            <button
              type="button"
              onClick={keluar}
              aria-label="Keluar"
              title="Keluar"
              className="flex w-full cursor-pointer items-center justify-center border-t border-foreground/[0.08] text-[13px] font-medium text-muted-foreground transition-[height,margin,border-radius,background-color,color] duration-[360ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none h-10 hover:bg-muted hover:text-foreground group-data-[state=collapsed]/sidebar:mt-2 group-data-[state=collapsed]/sidebar:h-9 group-data-[state=collapsed]/sidebar:rounded-full group-data-[state=collapsed]/sidebar:border-transparent"
            >
              <LogOut aria-hidden className="size-4" />
              <span className="ml-2 max-w-16 overflow-hidden whitespace-nowrap transition-[max-width,margin,opacity] duration-[360ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none group-data-[state=collapsed]/sidebar:ml-0 group-data-[state=collapsed]/sidebar:max-w-0 group-data-[state=collapsed]/sidebar:opacity-0">Keluar</span>
            </button>
          </div>
        </AnimatedSidebarFooter>

        <AnimatedSidebarRail />
      </AnimatedSidebar>

      <AnimatedSidebarInset>
        <header className="flex h-16 shrink-0 items-center gap-3 border-border border-b px-4">
          <AnimatedSidebarTrigger aria-label="Buka atau tutup menu" className="text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
            <PanelLeft aria-hidden className="size-4" />
          </AnimatedSidebarTrigger>
          <div className="h-5 w-px bg-border" />
          <h1 className="text-[15px] text-foreground"><TextCascade text={aktif.label} /></h1>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle iconClassName="size-4" aria-label="Ganti tema terang atau gelap" title="Ganti tema" className="press grid size-9 shrink-0 cursor-pointer place-items-center rounded-full bg-card text-foreground hover:bg-muted" />
            {kantor && <Notifikasi kantor={kantor} halaman={aktif.id} />}
          </div>
        </header>
        {isi ? (
          // halaman lama memudar dulu, gulir dikembalikan ke atas saat layar kosong, baru halaman baru muncul
          <AnimatePresence mode="wait" onExitComplete={() => scrollTo(0, 0)}>
          <motion.div key={aktif.id} initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.32, ease: 'easeOut' } }} exit={{ opacity: 0, transition: { duration: 0.14, ease: 'easeIn' } }} className="halaman min-w-0 flex-1 p-4 sm:p-6">
            {galat ? <Galat pesan={galat} ulang={muatUlang} /> : !kantor ? <Kosong>Memuat data kantor…</Kosong> : <KantorCtx.Provider value={kantor}>{isi()}</KantorCtx.Provider>}
          </motion.div>
          </AnimatePresence>
        ) : (
          <div className="flex flex-1 p-5 sm:p-7">
            <motion.div
              key={aktif.id}
              initial={reduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-foreground/[0.08] p-8 text-center"
            >
              <span className="grid size-11 place-items-center rounded-full bg-muted text-foreground">
                <Wrench className="size-5" aria-hidden />
              </span>
              <p className="mt-4 text-xl font-medium tracking-tight">Sedang maintenance</p>
              <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">Halaman {aktif.label} belum bisa dipakai.</p>
            </motion.div>
          </div>
        )}
      </AnimatedSidebarInset>
      {kantor && <KabarSetuju kantor={kantor} halaman={aktif.id} />}
      <AsistenSandi key={user.id} user={user} />
      <Toaster position="bottom-center" />
    </AnimatedSidebarProvider>
  );
}
