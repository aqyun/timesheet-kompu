import { kunciBawaan } from './pages/AsistenSandi';
import { ArrowRight, CalendarClock, ChartColumnBig, Eye, EyeOff, IdCard, Lock, ShieldCheck } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useState, type FormEvent } from 'react';
import { DigitSwap } from '@/components/motion/digit-swap';
import { StatefulButton } from '@/components/motion/button/stateful';
import { Input } from '@/components/motion/input';
import { ShaderBackground } from '@/components/motion/shader-background';
import { ChromaticTextReveal } from '@/components/motion/chromatic-text-reveal';
import { TextReveal } from '@/components/motion/text-reveal';
import { TiltCard } from '@/components/motion/tilt-card';
import { pb, pesanGagalMasuk } from '@/lib/pb';
import { cn } from '@/lib/utils';

const FITUR = [
  { ikon: CalendarClock, judul: 'Catat per blok jam', isi: 'Isi kegiatan langsung di kalender.' },
  { ikon: ShieldCheck, judul: 'Persetujuan berjenjang', isi: 'Dari ketua tim sampai pimpinan biro.' },
  { ikon: ChartColumnBig, judul: 'Rekap dan laporan', isi: 'Beban kerja tim terlihat jelas.' },
];

// ruang ekstra di tiap kata supaya ekor huruf (p, j, y) tidak terpotong saat dianimasikan
const RUANG = '[&>span>span]:-mx-[0.1em] [&>span>span]:-my-[0.2em] [&>span>span]:px-[0.1em] [&>span>span]:py-[0.2em]';
// huruf sambung menjorok keluar kotaknya (ekor p, y), Safari memotongnya kalau ruangnya sempit
const RUANG_SAMBUNG = '[&>span:first-child]:-mx-[0.3em] [&>span:first-child]:-my-[0.3em] [&>span:first-child]:px-[0.3em] [&>span:first-child]:py-[0.3em] [&>span:last-child>span:not(.sr-only)]:-mx-[0.3em] [&>span:last-child>span:not(.sr-only)]:-my-[0.3em] [&>span:last-child>span:not(.sr-only)]:px-[0.3em] [&>span:last-child>span:not(.sr-only)]:py-[0.3em]';

export default function LoginPage() {
  const reduce = useReducedMotion();
  const muncul = (delay: number) => ({
    initial: reduce ? false : { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.6, delay, ease: [0.16, 1, 0.3, 1] as const },
  });

  return (
    <main className="grid min-h-dvh grid-rows-[auto_1fr] lg:grid-cols-[1.15fr_1fr] lg:grid-rows-1">
      {/* panel sambutan */}
      <section className="relative isolate overflow-hidden bg-[#0b1b4d] text-white lg:m-3 lg:rounded-[2rem]">
        <ShaderBackground
          variant="mesh-gradient"
          colors={['#0b1b4d', '#1d3fbf', '#1fa5d8', '#2b1a6b', '#c98a2b']}
          distortion={0.85}
          swirl={0.35}
          speed={reduce ? 0 : 0.25}
          className="absolute inset-0 -z-20 size-full"
        />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-[#07112f]/85 via-[#07112f]/35 to-[#07112f]/30" />

        <div className="flex h-full flex-col justify-between gap-8 px-6 pb-16 pt-8 sm:px-10 lg:p-12">
          <Merek terang />

          <div className="max-w-xl">
            <h1 className="text-[2.1rem] font-bold leading-[1.12] tracking-[-0.035em] sm:text-5xl xl:text-[3.5rem]">
              <TextReveal text="Setiap jam kerja," className={RUANG} />
              {/* lebarnya sudah disediakan untuk kata terpanjang, jadi tidak ada yang bergeser saat katanya berganti */}
              <span className="block">
                <ChromaticTextReveal prefix="punya" words={['cerita.', 'arti.', 'hasil.']} foregroundColor="#ffd48a" colors={['#60a5fa', '#22d3ee', '#fbbf24']} delay={0.3} pauseDuration={1.6} startOnView={false}
                  className={`${RUANG_SAMBUNG} font-sambung text-[1.25em] font-bold tracking-normal text-[#ffd48a]`} />
              </span>
            </h1>
            <motion.p {...muncul(0.6)} className="mt-5 max-w-md text-base leading-relaxed text-white/80">
              Timesheet Biro Komunikasi Publik, Kementerian PKP. Catat pekerjaanmu, lihat apa yang dikerjakan rekan, dan jaga beban kerja tetap seimbang.
            </motion.p>
          </div>

          <ul className="hidden gap-3 lg:grid lg:grid-cols-3">
            {FITUR.map((f, i) => (
              <motion.li key={f.judul} {...muncul(0.8 + i * 0.1)}>
                {/* --foreground putih supaya kilaunya terlihat di latar gelap */}
                <TiltCard className="h-full border border-white/15 bg-white/10 p-4 backdrop-blur-xl [--foreground:#ffffff] [&>div[aria-hidden]]:opacity-0 [&>div[aria-hidden]]:transition-opacity [&:hover>div[aria-hidden]]:opacity-15">
                  <f.ikon className="size-5 text-[#ffd48a]" aria-hidden />
                  <p className="mt-3 text-sm font-semibold leading-snug">{f.judul}</p>
                  <p className="mt-1 text-xs leading-relaxed text-white/70">{f.isi}</p>
                </TiltCard>
              </motion.li>
            ))}
          </ul>
        </div>
      </section>

      {/* panel masuk */}
      <section className="relative flex items-start justify-center px-5 pb-10 lg:items-center lg:px-10 lg:py-10">
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -right-24 -top-24 size-80 rounded-full bg-[#7dd3fc]/25 blur-3xl" />
          <div className="absolute -bottom-24 -left-16 size-80 rounded-full bg-[#fcd38a]/25 blur-3xl" />
        </div>
        <motion.div
          {...muncul(0.2)}
          className="relative -mt-8 w-full max-w-md rounded-3xl border border-border bg-card/90 p-6 shadow-[0_30px_70px_-35px_rgba(29,63,191,0.45)] backdrop-blur-xl sm:p-9 lg:mt-0"
        >
          <FormMasuk />
        </motion.div>
      </section>
    </main>
  );
}

function Merek({ terang }: { terang?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-11 place-items-center rounded-xl bg-white p-1.5 shadow-lg">
        <img src="/logo.svg" alt="Logo Kementerian PKP" className="size-full object-contain" />
      </span>
      <span className={terang ? 'text-white' : ''}>
        <span className="block text-base font-bold leading-tight tracking-tight">TimeSheet Biro Komunikasi Publik</span>
        <span className="block text-xs opacity-70">Kementerian Perumahan dan Kawasan Permukiman</span>
      </span>
    </div>
  );
}

const HURUF_SANDI = 'tabular-nums [font-kerning:none] [font-variant-ligatures:none]';

function FormMasuk() {
  const [nip, setNip] = useState('');
  const [sandi, setSandi] = useState('');
  const [lihat, setLihat] = useState(false);
  // selama sebentar setelah tombol mata diklik, hurufnya digantikan lapisan animasi
  const [tukar, setTukar] = useState(0);
  useEffect(() => {
    if (!tukar) return;
    const t = setTimeout(() => setTukar(0), 460 + Math.min(sandi.length, 30) * 18);
    return () => clearTimeout(t);
  }, [tukar]);
  const [err, setErr] = useState<{ nip?: string; sandi?: string }>({});
  const [sibuk, setSibuk] = useState(false);
  const [info, setInfo] = useState('');

  const kirim = async (e: FormEvent) => {
    e.preventDefault();
    const baru = {
      nip: nip.length === 18 ? undefined : 'NIP harus 18 angka.',
      sandi: sandi ? undefined : 'Isi kata sandi.',
    };
    setErr(baru);
    setInfo('');
    if (baru.nip || baru.sandi) return;
    setSibuk(true);
    try {
      // ditandai sebelum masuk, supaya asisten sudah tahu saat aplikasi pertama kali tampil
      if (sandi === nip) localStorage.setItem(kunciBawaan(nip), '1'); else localStorage.removeItem(kunciBawaan(nip));
      await pb.collection('users').authWithPassword(nip, sandi);
    } catch (x) {
      setInfo(pesanGagalMasuk(x));
      setSibuk(false);
    }
  };

  return (
    <form onSubmit={kirim} noValidate className="flex flex-col">
      <h2 className="text-[1.75rem] font-semibold tracking-[-0.025em]">
        Selamat <span className="font-sambung text-[1.35em] leading-none font-bold tracking-normal text-primary">datang</span>
      </h2>
      <p className="mb-7 mt-2 text-sm text-muted-foreground">Masuk dengan NIP dan kata sandimu.</p>

      <Input
        label="NIP"
        name="nip"
        inputMode="numeric"
        autoComplete="username"
        maxLength={18}
        placeholder="18 angka"
        leftIcon={<IdCard />}
        value={nip}
        onChange={(v) => {
          setNip(v.replace(/\D/g, ''));
          setErr((x) => ({ ...x, nip: undefined }));
        }}
        success={nip.length === 18}
        error={err.nip}
        reserveErrorLine
      />
      <div className="relative">
        <Input
          label="Kata sandi"
          name="password"
          type={lihat ? 'text' : 'password'}
          autoComplete="current-password"
          placeholder="Kata sandi"
          leftIcon={<Lock />}
          rightIcon={
            <button
              type="button"
              onClick={() => { setLihat((s) => !s); if (sandi) setTukar((n) => n + 1); }}
              aria-label={lihat ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
              className="pointer-events-auto cursor-pointer"
            >
              {lihat ? <EyeOff /> : <Eye />}
            </button>
          }
          value={sandi}
          onChange={(v) => {
            setSandi(v);
            setErr((x) => ({ ...x, sandi: undefined }));
          }}
          error={err.sandi}
          reserveErrorLine
          classNames={{ input: cn(HURUF_SANDI, tukar ? 'text-transparent' : 'transition-colors duration-300') }}
        />
        {/* menumpang tepat di atas isi kolom: di bawah label, di antara kedua ikon */}
        <div aria-hidden className={`pointer-events-none absolute top-[26px] right-11 left-[41px] flex h-11 items-center overflow-hidden text-base ${HURUF_SANDI} ${tukar ? 'opacity-100' : 'opacity-0 transition-opacity duration-300'}`}>
          {/* selalu huruf asli supaya ukurannya sama; titik sandi tetap milik browser */}
          <DigitSwap value={sandi} glyphClassName={lihat ? '' : 'invisible'} animationKey={lihat ? 'tampil' : 'tutup'} direction={lihat ? 'up' : 'down'} duration={0.4} stagger={0.018} />
        </div>
      </div>

      <StatefulButton
        type="submit"
        size="lg"
        state={sibuk ? 'loading' : 'idle'}
        loadingText="Memeriksa"
        icon={<ArrowRight className="size-4" />}
        className="mt-3 w-full bg-gradient-to-r from-[#1d3fbf] to-[#1684c4] font-semibold shadow-[0_14px_30px_-12px_rgba(29,63,191,0.7)]"
      >
        Masuk
      </StatefulButton>

      <p role="alert" className="mt-3 min-h-5 text-center text-sm font-medium text-destructive">{info}</p>

      <p className="mt-4 border-t border-border pt-5 text-center text-xs leading-relaxed text-muted-foreground">
        Mau ganti atau lupa kata sandi? Hubungi Admin TU atau Superadmin.
      </p>
    </form>
  );
}
