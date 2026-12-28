// Asisten berbentuk chat di kanan bawah: mengingatkan kalau kata sandi masih bawaan (NIP) dan menggantinya.
// Bukan AI: alurnya tetap (sandi baru, ulangi, simpan). Ukuran panel tetap supaya tidak ada yang bergeser.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowUp, ShieldCheck, X } from 'lucide-react';
import { StreamingResponse } from '@/components/agents/streaming-response';
import { Magnetic } from '@/components/motion/magnetic';
import { ExpandableButton } from '@/components/motion/expandable-control';
import { pb, type User } from '@/lib/pb';
import { cn } from '@/lib/utils';

export const kunciBawaan = (nip: string) => 'sandi-bawaan:' + nip;

type Pesan = { dari: 'asisten' | 'saya'; teks: string };
const bintang = (n: number) => '*'.repeat(n);

const HURUF_PER_DETIK = 110;

function Balasan({ utama, teks, langsung, gulir, selesai }: { utama?: boolean; teks: string; langsung: boolean; gulir: () => void; selesai: () => void }) {
  const huruf = Array.from(teks);
  const [n, setN] = useState(langsung ? huruf.length : 0);
  useEffect(() => {
    // jangan `return selesai()`: efek hanya boleh mengembalikan fungsi pembersih
    if (n >= huruf.length) { selesai(); return; }
    const mulai = performance.now(), awal = n;
    let id = requestAnimationFrame(function alir(kini) {
      const ke = Math.min(huruf.length, awal + Math.max(1, Math.floor(((kini - mulai) / 1000) * HURUF_PER_DETIK)));
      setN(ke);
      if (ke < huruf.length) id = requestAnimationFrame(alir);
      else selesai();
    });
    return () => cancelAnimationFrame(id);
  }, [teks]);
  useEffect(gulir, [n]);
  return (
    <StreamingResponse status={n < huruf.length ? 'streaming' : 'complete'} showActions={false} announce={false} className="shrink-0 pr-4" contentClassName={cn('text-sm break-words text-white/70', utama && '[&>p:first-child]:mb-1 [&>p:first-child]:text-[26px] [&>p:first-child]:leading-8 [&>p:first-child]:font-semibold [&>p:first-child]:tracking-tight [&>p:first-child]:text-white')}>
      {huruf.slice(0, n).join('').split('\n\n').map((p, i) => <p key={i}>{p}</p>)}
    </StreamingResponse>
  );
}

export default function AsistenSandi({ user }: { user: User }) {
  const perlu = !!user.wajib_ganti || !!localStorage.getItem(kunciBawaan(user.nip));
  const [ada, setAda] = useState(perlu);
  const [buka, setBuka] = useState(false);
  const [sorot, setSorot] = useState(false);
  // paragraf dipisah baris kosong; balasan asisten mengalir huruf demi huruf
  const [pesan, setPesan] = useState<Pesan[]>(() => [
    { dari: 'asisten', teks: `Psst, ${user.name.split(' ')[0]}! 👀\n\nSandimu masih pakai NIP nih. Gampang ditebak, rawan dibajak 😬\n\nYuk ganti! Ketik sandi baru di bawah, minimal 8 karakter ya 🔐` },
  ]);
  const sudahAlir = useRef(new Set<number>());
  const [isi, setIsi] = useState('');
  const [baru, setBaru] = useState('');
  const [intip, setIntip] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [beres, setBeres] = useState(false);
  const ujung = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!ada) return;
    const t = setTimeout(() => setBuka(true), 900);
    return () => clearTimeout(t);
  }, [ada]);
  const keBawah = () => { const el = ujung.current; if (el) el.scrollTop = el.scrollHeight; };
  useEffect(keBawah, [pesan, buka]);
  // huruf terakhir terlihat sebentar, lalu ikut jadi bintang
  useEffect(() => {
    if (!intip) return;
    const t = setTimeout(() => setIntip(false), 700);
    return () => clearTimeout(t);
  }, [intip, isi]);
  useEffect(() => {
    if (!beres) return;
    const t = setTimeout(() => { setBuka(false); setAda(false); }, 4000);
    return () => clearTimeout(t);
  }, [beres]);

  if (!ada) return null;

  const jawab = (teks: string) => setPesan((p) => [...p, { dari: 'asisten', teks }]);

  const kirim = async (e: FormEvent) => {
    e.preventDefault();
    if (!isi || sibuk || beres) return;
    const sandi = isi;
    setIsi('');
    setIntip(false);
    setPesan((p) => [...p, { dari: 'saya', teks: bintang(sandi.length) }]);
    if (!baru) {
      if (sandi.length < 8) return jawab('Kependekan bestie 😅 minimal 8 karakter ya.');
      if (sandi === user.nip) return jawab('Itu masih NIP-mu 🙃 cari yang lain yuk.');
      setBaru(sandi);
      return jawab('Sip ✨ ketik sekali lagi biar yakin.');
    }
    if (sandi !== baru) {
      setBaru('');
      return jawab('Beda nih 😵 ulang dari sandi baru ya.');
    }
    setSibuk(true);
    try {
      await pb.collection('users').update(user.id, { oldPassword: user.nip, password: baru, passwordConfirm: baru, wajib_ganti: false });
      localStorage.removeItem(kunciBawaan(user.nip));
      // sesi lama hangus begitu sandi berganti, jadi langsung masuk lagi
      await pb.collection('users').authWithPassword(user.nip, baru);
      setBeres(true);
      jawab('Yeay, beres! 🎉 Akunmu udah aman. Nanti masuk pakai sandi baru ya.');
    } catch (x) {
      const status = (x as { status?: number }).status;
      jawab(status === 0 ? 'Servernya lagi nggak kejangkau 😶‍🌫️ ketik ulang sandi barumu sebentar lagi ya.' : 'Yah, gagal kesimpen 😢 coba ketik lagi, atau kabari Admin TU.');
    } finally {
      setBaru('');
      setSibuk(false);
    }
  };

  const tampak = intip && isi ? bintang(isi.length - 1) + isi.slice(-1) : bintang(isi.length);

  return (
    <>
      <AnimatePresence>
        {buka && <motion.div key="latar" aria-hidden onClick={() => setBuka(false)} className="fixed inset-0 z-30 bg-[#050814]/35 backdrop-blur-[3px] dark:bg-black/55" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} />}
      </AnimatePresence>
      <div className="fixed right-4 bottom-4 z-30 flex flex-col items-end gap-3 sm:right-6 sm:bottom-6">
        <AnimatePresence>
          {buka && (
            <motion.section role="dialog" aria-label="Asisten kata sandi"
              initial={{ opacity: 0, scale: reduce ? 1 : 0.92, y: reduce ? 0 : 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: reduce ? 1 : 0.95, y: reduce ? 0 : 8 }}
              transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }} style={{ transformOrigin: 'bottom right' }}
              className="relative isolate flex h-[min(28rem,calc(100dvh-7.5rem))] w-[min(22rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-[32px] border border-white/10 bg-[#0a0f1f] text-white">
              {/* cahaya biru lembut di bagian atas */}
              <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(90%_55%_at_15%_0%,rgb(51_85_224/0.55),transparent_70%),radial-gradient(70%_45%_at_100%_8%,rgb(31_165_216/0.35),transparent_70%)]" />
              <header className="flex shrink-0 items-center gap-2.5 px-5 pt-4 pb-2">
                <span aria-hidden className="grid size-8 place-items-center rounded-full bg-[linear-gradient(135deg,#5b7cff,#1fa5d8)]"><ShieldCheck className="size-4" /></span>
                <h2 className="min-w-0 flex-1 text-[13px] font-medium text-white/80">Penjaga Akun</h2>
                <button type="button" aria-label="Kecilkan asisten" onClick={() => setBuka(false)} className="grid size-8 cursor-pointer place-items-center rounded-full bg-white/10 text-white/80 hover:bg-white/20"><X className="size-4" /></button>
              </header>
              <div ref={ujung} role="log" className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 py-3">
                {pesan.map((p, i) => p.dari === 'saya' ? (
                  <motion.p key={i} initial={{ opacity: 0, y: reduce ? 0 : 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}
                    className="max-w-[85%] self-end rounded-full bg-white px-4 py-2 font-mono text-[13.5px] leading-5 tracking-widest break-all text-[#0a0f1f]">
                    {p.teks}
                  </motion.p>
                ) : (
                  <Balasan key={i} utama={i === 0} teks={p.teks} langsung={!!reduce || sudahAlir.current.has(i)} gulir={keBawah} selesai={() => sudahAlir.current.add(i)} />
                ))}
              </div>
              <form onSubmit={kirim} className="shrink-0 p-3">
                <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.07] p-1.5 focus-within:border-[#5b7cff]">
                  <label className="relative h-10 min-w-0 flex-1">
                    {/* huruf aslinya tidak digambar; yang terlihat adalah lapisan bintang di atasnya */}
                    <input type="password" autoComplete="new-password" autoFocus maxLength={64} disabled={sibuk || beres} value={isi}
                      onChange={(e) => { setIntip(e.target.value.length > isi.length); setIsi(e.target.value); }}
                      aria-label={baru ? 'Ulangi kata sandi baru' : 'Kata sandi baru'}
                      className="tanpa-isi-otomatis peer absolute inset-0 w-full bg-transparent px-3.5 text-transparent caret-transparent outline-none" />
                    <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center overflow-hidden px-3.5 font-mono text-sm tracking-widest whitespace-pre text-white peer-focus:[&>i]:opacity-100">
                      {tampak.slice(-18)}
                      <i className="h-4 w-px shrink-0 animate-pulse bg-white opacity-0" />
                      {!isi && <span className="pl-1 font-sans text-[13.5px] tracking-normal text-white/45">{baru ? 'Ulangi sandinya' : 'Sandi barumu'}</span>}
                    </span>
                  </label>
                  <button type="submit" aria-label="Kirim" disabled={!isi || sibuk || beres} className="press grid size-10 shrink-0 cursor-pointer place-items-center rounded-full bg-white text-[#0a0f1f] transition-opacity disabled:cursor-default disabled:opacity-30"><ArrowUp className="size-[18px]" /></button>
                </div>
              </form>
            </motion.section>
          )}
        </AnimatePresence>
        {/* bulat saat diam; melebar saat disorot atau panelnya terbuka. Tepi kanannya tetap, jadi tidak ada yang bergeser */}
        <Magnetic strength={0.25}>
        <span className="relative inline-flex" onMouseEnter={() => setSorot(true)} onMouseLeave={() => setSorot(false)}>
          <ExpandableButton
            expanded={buka || sorot}
            onClick={(e) => { e.preventDefault(); setBuka((v) => !v); }}
            onFocus={(e) => e.currentTarget.matches(':focus-visible') && setSorot(true)}
            onBlur={() => setSorot(false)}
            aria-label={buka ? 'Kecilkan asisten' : 'Buka asisten, kata sandi belum diganti'}
            label="Amankan akun"
            icon={
              <span className="relative grid size-9 place-items-center rounded-full bg-[linear-gradient(135deg,#5b7cff,#1fa5d8)]">
                {!beres && !buka && <span className="absolute inset-0 animate-ping rounded-full bg-[#5b7cff] opacity-50 motion-reduce:hidden" />}
                <ShieldCheck className="relative size-5" />
              </span>
            }
            className="h-14 min-w-14 cursor-pointer border-white/10 bg-[#0a0f1f] p-[9px] font-semibold text-white"
          />
          {!beres && <span aria-hidden className="pointer-events-none absolute top-0 right-0.5 size-3 rounded-full bg-rose-500" />}
        </span>
        </Magnetic>
      </div>
    </>
  );
}
