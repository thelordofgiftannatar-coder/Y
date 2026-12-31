import { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, Download, Loader2, X } from 'lucide-react';
import type { PhotoItem } from '../types/gallery';
import { isVideoMedia } from '../utils/compression';

interface PdfBookModalProps {
  open: boolean;
  onClose: () => void;
  photos: PhotoItem[];
  selectedIds?: Set<number>;
}

type PageSizeId = 'a4p' | 'a4l' | 'sq';

const PAGE_DIMS: Record<PageSizeId, { w: number; h: number; label: string }> = {
  a4p: { w: 595, h: 842, label: 'A4 Portrait' },
  a4l: { w: 842, h: 595, label: 'A4 Landscape' },
  sq: { w: 612, h: 612, label: 'Square Book' },
};

function sanitizePdfText(input: string): string {
  return input
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

async function imageToJpegBytes(
  src: string,
  maxSide: number
): Promise<{ bytes: Uint8Array; w: number; h: number } | null> {
  const img = await new Promise<HTMLImageElement | null>((resolve) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => resolve(null);
    el.src = src;
  });
  if (!img) return null;
  const scale = Math.min(1, maxSide / Math.max(1, img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.86));
  if (!blob) return null;
  return { bytes: new Uint8Array(await blob.arrayBuffer()), w, h };
}

function buildPdfDocument(
  pageW: number,
  pageH: number,
  pages: Array<{
    content: string;
    images: Array<{ name: string; bytes: Uint8Array; w: number; h: number }>;
  }>
): Uint8Array {
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let offset = 0;
  const offsets: number[] = [0]; // index 0 unused

  const pushStr = (s: string) => {
    const b = enc.encode(s);
    chunks.push(b);
    offset += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    offset += b.length;
  };

  pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  let nextObj = 3; // 1 = Catalog, 2 = Pages
  const fontObjId = nextObj++;
  const pageObjIds: number[] = [];

  const objWriters: Array<() => void> = [];
  const registerObj = (id: number, writer: () => void) => {
    objWriters[id] = writer;
  };

  registerObj(fontObjId, () => {
    pushStr(`${fontObjId} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`);
  });

  for (const page of pages) {
    const imgRefs: string[] = [];
    for (const img of page.images) {
      const imgId = nextObj++;
      imgRefs.push(`/${img.name} ${imgId} 0 R`);
      registerObj(imgId, () => {
        pushStr(
          `${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${img.w} /Height ${img.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.bytes.length} >>\nstream\n`
        );
        pushBytes(img.bytes);
        pushStr('\nendstream\nendobj\n');
      });
    }

    const contentBytes = enc.encode(page.content);
    const contentId = nextObj++;
    registerObj(contentId, () => {
      pushStr(`${contentId} 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`);
      pushBytes(contentBytes);
      pushStr('\nendstream\nendobj\n');
    });

    const pageId = nextObj++;
    pageObjIds.push(pageId);
    const xObjDict = imgRefs.length ? `/XObject << ${imgRefs.join(' ')} >>` : '';
    registerObj(pageId, () => {
      pushStr(
        `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /Font << /F1 ${fontObjId} 0 R >> ${xObjDict} >> /Contents ${contentId} 0 R >>\nendobj\n`
      );
    });
  }

  registerObj(1, () => {
    pushStr(`1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`);
  });
  registerObj(2, () => {
    pushStr(
      `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageObjIds.length} >>\nendobj\n`
    );
  });

  const totalObjs = nextObj - 1;
  for (let i = 1; i <= totalObjs; i++) {
    offsets[i] = offset;
    objWriters[i]();
  }

  const xrefPos = offset;
  pushStr(`xref\n0 ${totalObjs + 1}\n`);
  pushStr('0000000000 65535 f \n');
  for (let i = 1; i <= totalObjs; i++) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${totalObjs + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);

  const out = new Uint8Array(offset);
  let cursor = 0;
  for (const ch of chunks) {
    out.set(ch, cursor);
    cursor += ch.length;
  }
  return out;
}

export function PdfBookModal({ open, onClose, photos, selectedIds }: PdfBookModalProps) {
  const [scope, setScope] = useState<'all' | 'favs' | 'selected'>(
    selectedIds && selectedIds.size > 0 ? 'selected' : 'favs'
  );
  const [pageSize, setPageSize] = useState<PageSizeId>('a4p');
  const [perPage, setPerPage] = useState<1 | 2 | 4>(2);
  const [includeCover, setIncludeCover] = useState(true);
  const [includeCaptions, setIncludeCaptions] = useState(true);
  const [title, setTitle] = useState('Photo Album');
  const [subtitle, setSubtitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  const items = useMemo(() => {
    const base = photos.filter((p) => !p.del && !isVideoMedia(p));
    if (scope === 'selected' && selectedIds && selectedIds.size > 0) {
      return base.filter((p) => selectedIds.has(p.id)).slice(0, 60);
    }
    if (scope === 'favs') return base.filter((p) => p.fav).slice(0, 60);
    return base.slice(0, 60);
  }, [photos, scope, selectedIds]);

  if (!open) return null;

  const generatePdf = async () => {
    if (!items.length) return;
    setBusy(true);
    setDoneMsg(null);
    const { w: pageW, h: pageH } = PAGE_DIMS[pageSize];
    const pdfPages: Array<{
      content: string;
      images: Array<{ name: string; bytes: Uint8Array; w: number; h: number }>;
    }> = [];

    if (includeCover) {
      const safeTitle = sanitizePdfText(title.trim() || 'Photo Album');
      const safeSub = sanitizePdfText(
        subtitle.trim() || `${items.length} photos • ${new Date().toLocaleDateString()}`
      );
      pdfPages.push({
        content: [
          '0.05 0.05 0.07 rg',
          `0 0 ${pageW} ${pageH} re f`,
          '1 1 1 rg',
          'BT /F1 34 Tf',
          `54 ${Math.round(pageH * 0.56)} Td (${safeTitle}) Tj ET`,
          '0.65 0.72 0.85 rg',
          'BT /F1 14 Tf',
          `54 ${Math.round(pageH * 0.50)} Td (${safeSub}) Tj ET`,
        ].join('\n'),
        images: [],
      });
    }

    const margin = 36;
    const gap = 18;
    const captionH = includeCaptions ? 16 : 0;

    for (let i = 0; i < items.length; i += perPage) {
      const slice = items.slice(i, i + perPage);
      setProgress(`Embedding ${Math.min(i + perPage, items.length)} / ${items.length}`);
      const cmds: string[] = ['1 1 1 rg', `0 0 ${pageW} ${pageH} re f`];
      const pageImgs: Array<{ name: string; bytes: Uint8Array; w: number; h: number }> = [];

      const cols = perPage === 4 ? 2 : 1;
      const rows = perPage === 1 ? 1 : 2;
      const cellW = (pageW - margin * 2 - gap * (cols - 1)) / cols;
      const cellH = (pageH - margin * 2 - gap * (rows - 1)) / rows;

      for (let j = 0; j < slice.length; j++) {
        const p = slice[j];
        const jpg = await imageToJpegBytes(p.src || p.origSrc, perPage === 1 ? 1400 : 1000);
        if (!jpg) continue;
        const name = `Im${j}`;
        pageImgs.push({ name, ...jpg });

        const col = j % cols;
        const row = Math.floor(j / cols);
        const slotX = margin + col * (cellW + gap);
        const slotTop = pageH - margin - row * (cellH + gap);
        const availH = cellH - captionH;

        const imgRatio = jpg.w / Math.max(1, jpg.h);
        const boxRatio = cellW / Math.max(1, availH);
        const drawW = imgRatio > boxRatio ? cellW : availH * imgRatio;
        const drawH = imgRatio > boxRatio ? cellW / imgRatio : availH;
        const dx = slotX + (cellW - drawW) / 2;
        const dy = slotTop - availH + (availH - drawH) / 2;

        cmds.push(`q ${drawW.toFixed(1)} 0 0 ${drawH.toFixed(1)} ${dx.toFixed(1)} ${dy.toFixed(1)} cm /${name} Do Q`);

        if (includeCaptions) {
          const cap = sanitizePdfText(`${p.date || ''}  ${p.name || ''}`.trim()).slice(0, 62);
          cmds.push(`0.35 0.35 0.4 rg BT /F1 8.5 Tf ${slotX.toFixed(1)} ${(slotTop - cellH + 4).toFixed(1)} Td (${cap}) Tj ET`);
        }
      }

      pdfPages.push({ content: cmds.join('\n'), images: pageImgs });
    }

    setProgress('Finalizing PDF…');
    const pdfBytes = buildPdfDocument(pageW, pageH, pdfPages);
    const blob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(title.trim() || 'photo-album').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    setBusy(false);
    setProgress('');
    setDoneMsg(`Exported ${pdfPages.length}-page PDF (${(blob.size / 1024 / 1024).toFixed(2)} MB)`);
  };

  return (
    <div
      className="fixed inset-0 z-[82] flex items-end justify-center bg-black/80 backdrop-blur-md sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-[28px] border border-white/10 bg-[#0d0e12] p-5 pb-[max(22px,env(safe-area-inset-bottom))] text-[var(--tx)] shadow-2xl sm:rounded-[28px] sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.08] ring-1 ring-white/10">
              <BookOpen className="h-5 w-5 text-[#7ab8ff]" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">PDF Photo Book</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                Export a multi-page printable PDF album
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] hover:bg-white/[0.15] hover:text-white"
            aria-label="Close PDF book builder"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <div className="mb-1.5 text-[10px] font-semibold tracking-wider text-[var(--tx2)] uppercase">
              Photos to include (max 60)
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ['selected', 'Selected'],
                  ['favs', 'Favourites'],
                  ['all', 'Latest 60'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setScope(id)}
                  className={`rounded-xl border py-2 text-xs font-medium transition ${
                    scope === id
                      ? 'border-[#2d8cff] bg-[#2d8cff]/20 text-white'
                      : 'border-white/[0.08] bg-white/[0.03] text-[var(--tx2)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="mt-1.5 text-[11px] text-[var(--tx2)]">
              Matched: <span className="font-mono-num text-white">{items.length}</span> photos
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Book title"
              className="rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-xs text-white outline-none focus:border-[#2d8cff]"
            />
            <input
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Subtitle (optional)"
              className="rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-xs text-white outline-none focus:border-[#2d8cff]"
            />
          </div>

          <div>
            <div className="mb-1.5 text-[10px] font-semibold tracking-wider text-[var(--tx2)] uppercase">
              Page size
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(Object.keys(PAGE_DIMS) as PageSizeId[]).map((k) => (
                <button
                  key={k}
                  onClick={() => setPageSize(k)}
                  className={`rounded-xl border py-2 text-[11px] font-medium transition ${
                    pageSize === k
                      ? 'border-[#2d8cff] bg-[#2d8cff]/20 text-white'
                      : 'border-white/[0.08] bg-white/[0.03] text-[var(--tx2)]'
                  }`}
                >
                  {PAGE_DIMS[k].label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-[10px] font-semibold tracking-wider text-[var(--tx2)] uppercase">
              Photos per page
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {([1, 2, 4] as const).map((n) => (
                <button
                  key={n}
                  onClick={() => setPerPage(n)}
                  className={`rounded-xl border py-2 text-xs font-medium transition ${
                    perPage === n
                      ? 'border-[#2d8cff] bg-[#2d8cff]/20 text-white'
                      : 'border-white/[0.08] bg-white/[0.03] text-[var(--tx2)]'
                  }`}
                >
                  {n} / page
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs text-[var(--tx2)]">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={includeCover}
                onChange={(e) => setIncludeCover(e.target.checked)}
                className="accent-[#2d8cff]"
              />
              Cover page
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={includeCaptions}
                onChange={(e) => setIncludeCaptions(e.target.checked)}
                className="accent-[#2d8cff]"
              />
              Date &amp; filename captions
            </label>
          </div>

          {doneMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {doneMsg}
            </div>
          )}

          <button
            disabled={busy || items.length === 0}
            onClick={() => void generatePdf()}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#2d8cff] py-3 text-xs font-semibold text-white transition hover:bg-[#1e7ae6] disabled:opacity-40"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            {busy ? progress || 'Building PDF…' : 'Export PDF Book'}
          </button>
        </div>
      </div>
    </div>
  );
}
