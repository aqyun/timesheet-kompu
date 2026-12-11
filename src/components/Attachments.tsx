import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FileText,
  ImagePlus,
  Loader2,
  Paperclip,
  Presentation,
  UploadCloud,
  X
} from 'lucide-react';
import {
  ATTACHMENT_ACCEPT,
  ATTACHMENT_MIME_TYPES,
  LogAttachment,
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENTS_PER_LOG,
  formatFileSizeId,
  isImageAttachment
} from '../utils/timesheetLogic';

/* ------------------------------------------------------------------ */
/* API context: files are fetched with the Bearer token, never by URL  */
/* ------------------------------------------------------------------ */

interface AttachmentApi {
  upload: (file: File) => Promise<LogAttachment>;
  fetchBlob: (id: string) => Promise<Blob>;
}

const AttachmentApiContext = createContext<AttachmentApi | null>(null);

export function AttachmentApiProvider({
  api,
  children
}: {
  api: AttachmentApi;
  children: React.ReactNode;
}) {
  return <AttachmentApiContext.Provider value={api}>{children}</AttachmentApiContext.Provider>;
}

function useAttachmentApi(): AttachmentApi {
  const api = useContext(AttachmentApiContext);
  if (!api) throw new Error('AttachmentApiProvider belum dipasang.');
  return api;
}

// Object URLs are cached per attachment id for the lifetime of the page.
const blobUrlCache = new Map<string, Promise<string>>();

function useAttachmentUrl(attachment: LogAttachment | null): string | null {
  const { fetchBlob } = useAttachmentApi();
  const [url, setUrl] = useState<string | null>(null);
  const id = attachment?.id;

  useEffect(() => {
    if (!id) {
      setUrl(null);
      return;
    }
    let cancelled = false;
    let pending = blobUrlCache.get(id);
    if (!pending) {
      pending = fetchBlob(id).then((blob) => URL.createObjectURL(blob));
      pending.catch(() => blobUrlCache.delete(id));
      blobUrlCache.set(id, pending);
    }
    setUrl(null);
    pending.then(
      (u) => !cancelled && setUrl(u),
      () => !cancelled && setUrl(null)
    );
    return () => {
      cancelled = true;
    };
  }, [id, fetchBlob]);

  return url;
}

/* ------------------------------------------------------------------ */
/* Small building blocks                                               */
/* ------------------------------------------------------------------ */

function FileTypeIcon({ mimeType, className }: { mimeType: string; className?: string }) {
  const kind = ATTACHMENT_MIME_TYPES[mimeType];
  if (kind === 'Excel') return <FileSpreadsheet className={className} />;
  if (kind === 'PowerPoint') return <Presentation className={className} />;
  return <FileText className={className} />;
}

const KIND_TINT: Record<string, string> = {
  PDF: 'bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-300',
  Word: 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300',
  Excel: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300',
  PowerPoint: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300'
};

function AttachmentThumb({ attachment, onOpen }: { attachment: LogAttachment; onOpen: () => void }) {
  const isImage = isImageAttachment(attachment);
  const url = useAttachmentUrl(isImage ? attachment : null);
  const kind = ATTACHMENT_MIME_TYPES[attachment.mimeType] ?? 'File';

  return (
    <button
      type="button"
      onClick={onOpen}
      title={`Pratinjau ${attachment.name}`}
      className="group relative w-full aspect-[4/3] rounded-xl overflow-hidden border border-neutral-200 dark:border-slate-700 bg-neutral-100 dark:bg-night-850 focus-visible:outline-2 focus-visible:outline-brand-500"
    >
      {isImage ? (
        url ? (
          <img
            src={url}
            alt={attachment.name}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <span className="absolute inset-0 grid place-items-center">
            <Loader2 className="w-4 h-4 animate-spin text-neutral-400" />
          </span>
        )
      ) : (
        <span className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 p-2">
          <span className={`w-9 h-9 rounded-lg grid place-items-center ${KIND_TINT[kind] ?? KIND_TINT.Word}`}>
            <FileTypeIcon mimeType={attachment.mimeType} className="w-4.5 h-4.5" />
          </span>
          <span className="text-[10px] font-bold uppercase tracking-wide text-neutral-500 dark:text-slate-400">
            {kind}
          </span>
        </span>
      )}
      <span className="absolute inset-x-0 bottom-0 px-2 py-1.5 bg-gradient-to-t from-black/70 to-transparent text-left">
        <span className="block text-[10.5px] font-medium text-white truncate">{attachment.name}</span>
      </span>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Lightbox preview                                                    */
/* ------------------------------------------------------------------ */

function AttachmentLightbox({
  attachments,
  index,
  onIndexChange,
  onClose
}: {
  attachments: LogAttachment[];
  index: number;
  onIndexChange: (next: number) => void;
  onClose: () => void;
}) {
  const current = attachments[index];
  const url = useAttachmentUrl(current);
  const hasMany = attachments.length > 1;
  const isImage = isImageAttachment(current);
  const isPdf = current.mimeType === 'application/pdf';

  const go = useCallback(
    (delta: number) => onIndexChange((index + delta + attachments.length) % attachments.length),
    [index, attachments.length, onIndexChange]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      } else if (e.key === 'ArrowRight' && hasMany) go(1);
      else if (e.key === 'ArrowLeft' && hasMany) go(-1);
    };
    // capture phase so Escape closes the preview before the drawer underneath
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [go, hasMany, onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[70] flex flex-col bg-night-950/90 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Pratinjau lampiran ${current.name}`}
    >
      <div className="flex items-center justify-between gap-4 px-5 py-3 text-white shrink-0">
        <div className="min-w-0">
          <p className="text-sm font-semibold truncate">{current.name}</p>
          <p className="text-[11px] text-white/60 font-mono">
            {ATTACHMENT_MIME_TYPES[current.mimeType] ?? 'File'} · {formatFileSizeId(current.size)}
            {hasMany && ` · ${index + 1} dari ${attachments.length}`}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {url && (
            <a
              href={url}
              download={current.name}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-full bg-white/10 hover:bg-white/20 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh
            </a>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau"
            className="p-2 rounded-full hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="relative flex-1 min-h-0 flex items-center justify-center px-4 pb-6" onClick={onClose}>
        <div className="w-full h-full flex items-center justify-center" onClick={(e) => e.stopPropagation()}>
          {!url ? (
            <Loader2 className="w-7 h-7 animate-spin text-white/70" />
          ) : isImage ? (
            <img
              src={url}
              alt={current.name}
              className="max-w-full max-h-full object-contain rounded-lg shadow-2xl"
            />
          ) : isPdf ? (
            <iframe
              src={url}
              title={current.name}
              className="w-full max-w-4xl h-full rounded-lg bg-white"
            />
          ) : (
            <div className="text-center text-white space-y-4 max-w-sm">
              <span className="mx-auto w-16 h-16 rounded-2xl bg-white/10 grid place-items-center">
                <FileTypeIcon mimeType={current.mimeType} className="w-7 h-7" />
              </span>
              <p className="text-sm text-white/75 leading-relaxed">
                Pratinjau langsung belum tersedia untuk file{' '}
                {ATTACHMENT_MIME_TYPES[current.mimeType] ?? 'ini'}. Unduh untuk membukanya di
                aplikasi Office.
              </p>
              <a
                href={url}
                download={current.name}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-full text-white bg-brand-gradient hover:brightness-110"
              >
                <Download className="w-4 h-4" />
                Unduh {current.name}
              </a>
            </div>
          )}
        </div>

        {hasMany && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                go(-1);
              }}
              aria-label="Lampiran sebelumnya"
              className="absolute left-4 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                go(1);
              }}
              aria-label="Lampiran berikutnya"
              className="absolute right-4 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}
      </div>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Read-only gallery (detail log)                                      */
/* ------------------------------------------------------------------ */

export function AttachmentGallery({ attachments }: { attachments: LogAttachment[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  if (attachments.length === 0) return null;

  return (
    <>
      <div className="grid grid-cols-3 gap-2.5">
        {attachments.map((a, i) => (
          <AttachmentThumb key={a.id} attachment={a} onOpen={() => setOpenIndex(i)} />
        ))}
      </div>
      <AnimatePresence>
        {openIndex !== null && attachments[openIndex] && (
          <AttachmentLightbox
            attachments={attachments}
            index={openIndex}
            onIndexChange={setOpenIndex}
            onClose={() => setOpenIndex(null)}
          />
        )}
      </AnimatePresence>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Editable picker (formulir log)                                      */
/* ------------------------------------------------------------------ */

interface UploadingItem {
  key: string;
  name: string;
}

export function AttachmentPicker({
  value,
  onChange,
  onUploadingChange
}: {
  value: LogAttachment[];
  onChange: (next: LogAttachment[]) => void;
  onUploadingChange?: (uploading: boolean) => void;
}) {
  const { upload } = useAttachmentApi();
  const [uploading, setUploading] = useState<UploadingItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const valueRef = useRef(value);
  valueRef.current = value;

  useEffect(() => {
    onUploadingChange?.(uploading.length > 0);
  }, [uploading.length, onUploadingChange]);

  const remainingSlots = MAX_ATTACHMENTS_PER_LOG - value.length - uploading.length;

  const handleFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;
    setError(null);

    const problems: string[] = [];
    const accepted: File[] = [];
    for (const file of files) {
      if (!ATTACHMENT_MIME_TYPES[file.type]) {
        problems.push(`${file.name}: jenis file tidak didukung`);
      } else if (file.size > MAX_ATTACHMENT_BYTES) {
        problems.push(`${file.name}: melebihi 10 MB`);
      } else if (accepted.length >= remainingSlots) {
        problems.push(`${file.name}: maksimal ${MAX_ATTACHMENTS_PER_LOG} lampiran per log`);
      } else {
        accepted.push(file);
      }
    }

    await Promise.all(
      accepted.map(async (file) => {
        const key = `${file.name}_${Math.random().toString(36).slice(2)}`;
        setUploading((prev) => [...prev, { key, name: file.name }]);
        try {
          const attachment = await upload(file);
          onChange([...valueRef.current, attachment]);
        } catch (err) {
          problems.push(`${file.name}: ${err instanceof Error ? err.message : 'gagal diunggah'}`);
        } finally {
          setUploading((prev) => prev.filter((u) => u.key !== key));
        }
      })
    );

    if (problems.length > 0) setError(problems.join(' · '));
  };

  const inputProps = {
    type: 'file' as const,
    className: 'sr-only',
    tabIndex: -1,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files) void handleFiles(e.target.files);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          void handleFiles(e.dataTransfer.files);
        }}
        className={`rounded-xl border-2 border-dashed px-4 py-5 text-center transition-colors ${
          isDragging
            ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/10'
            : 'border-neutral-300 dark:border-slate-700 bg-neutral-50/60 dark:bg-night-850/60'
        }`}
      >
        <UploadCloud className="mx-auto w-6 h-6 text-brand-500 dark:text-brand-300" />
        <p className="mt-2 text-xs font-semibold text-neutral-800 dark:text-slate-200">
          Tarik & lepas file di sini
        </p>
        <p className="mt-0.5 text-[11px] text-neutral-500 dark:text-slate-400">
          Foto, PDF, Word, Excel, PowerPoint · maks. 10 MB per file · {MAX_ATTACHMENTS_PER_LOG} file per log
        </p>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            disabled={remainingSlots <= 0}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-brand-gradient rounded-full hover:brightness-110 transition disabled:opacity-50"
          >
            <Paperclip className="w-3.5 h-3.5" />
            Pilih File
          </button>
          <button
            type="button"
            disabled={remainingSlots <= 0}
            onClick={() => cameraInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-neutral-800 dark:text-slate-200 bg-white dark:bg-night-900 border border-neutral-200 dark:border-slate-700 rounded-full hover:bg-neutral-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
          >
            <ImagePlus className="w-3.5 h-3.5" />
            Ambil / Pilih Foto
          </button>
        </div>
        <input ref={fileInputRef} {...inputProps} multiple accept={ATTACHMENT_ACCEPT} aria-label="Pilih file lampiran" />
        <input
          ref={cameraInputRef}
          {...inputProps}
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          aria-label="Ambil foto lampiran"
        />
      </div>

      {error && (
        <p role="alert" className="text-xs text-red-700 dark:text-red-400 leading-relaxed">
          {error}
        </p>
      )}

      {(value.length > 0 || uploading.length > 0) && (
        <div className="grid grid-cols-3 gap-2.5">
          {value.map((a, i) => (
            <div key={a.id} className="relative">
              <AttachmentThumb attachment={a} onOpen={() => setOpenIndex(i)} />
              <button
                type="button"
                onClick={() => onChange(value.filter((x) => x.id !== a.id))}
                aria-label={`Hapus lampiran ${a.name}`}
                className="absolute -top-1.5 -right-1.5 w-6 h-6 grid place-items-center rounded-full bg-white dark:bg-night-900 border border-neutral-200 dark:border-slate-700 text-neutral-600 dark:text-slate-300 hover:text-red-600 shadow-sm"
              >
                <X className="w-3.5 h-3.5" />
              </button>
              <p className="mt-1 text-[10px] font-mono text-neutral-500 dark:text-slate-400">
                {formatFileSizeId(a.size)}
              </p>
            </div>
          ))}
          {uploading.map((u) => (
            <div
              key={u.key}
              className="aspect-[4/3] rounded-xl border border-dashed border-brand-300 dark:border-brand-500/50 bg-brand-50/60 dark:bg-brand-500/10 flex flex-col items-center justify-center gap-1.5 p-2"
            >
              <Loader2 className="w-4 h-4 animate-spin text-brand-500" />
              <span className="text-[10px] text-neutral-600 dark:text-slate-300 truncate max-w-full">
                Mengunggah {u.name}
              </span>
            </div>
          ))}
        </div>
      )}

      <AnimatePresence>
        {openIndex !== null && value[openIndex] && (
          <AttachmentLightbox
            attachments={value}
            index={openIndex}
            onIndexChange={setOpenIndex}
            onClose={() => setOpenIndex(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
