'use client';

/* Browser-side CV import: text from PDF/DOCX, and the portrait photo from a
 * PDF when there is one. Nothing leaves the browser here; the text is then
 * sent to /api/ai/parse to be mapped onto the resume fields. */

import { localeOfPath, type Locale } from '@/lib/i18n/config';

const MAX_BYTES = 10 * 1024 * 1024;

export type Extracted = { text: string; photo: string | null; kind: 'pdf' | 'docx' };

export type ImportErrorCode = 'TOO_BIG' | 'SCANNED_PDF' | 'EMPTY' | 'OLD_DOC' | 'UNSUPPORTED';

const IMPORT_MESSAGES: Record<Locale, Record<ImportErrorCode, string>> = {
  it: {
    TOO_BIG: 'Il file supera i 10 MB.',
    SCANNED_PDF: 'Non riusciamo a leggere il testo di questo PDF. Probabilmente è una scansione: prova con il file Word o compila da zero.',
    EMPTY: 'Il documento sembra vuoto.',
    OLD_DOC: 'Il vecchio formato .doc non è supportato: salvalo come .docx o PDF.',
    UNSUPPORTED: 'Carica un file PDF o Word (.docx).',
  },
  en: {
    TOO_BIG: 'The file is larger than 10 MB.',
    SCANNED_PDF: 'We cannot read the text in this PDF. It is probably a scan: try the Word file instead, or fill in your details from scratch.',
    EMPTY: 'The document looks empty.',
    OLD_DOC: 'The old .doc format is not supported. Save it as .docx or PDF.',
    UNSUPPORTED: 'Upload a PDF or Word (.docx) file.',
  },
};

/** A file we cannot import. `code` is stable; the message is in the page's
 *  language (or the one passed in). */
export class ImportError extends Error {
  constructor(public code: ImportErrorCode, locale?: Locale) {
    const l = locale ?? (typeof window === 'undefined' ? 'it' : localeOfPath(window.location.pathname));
    super(IMPORT_MESSAGES[l][code]);
  }
}

/** The message for an import error code, for callers that format their own. */
export const importErrorMessage = (code: ImportErrorCode, locale: Locale) => IMPORT_MESSAGES[locale][code];

export async function extractFile(file: File): Promise<Extracted> {
  if (file.size > MAX_BYTES) throw new ImportError('TOO_BIG');
  const name = file.name.toLowerCase();
  if (file.type === 'application/pdf' || name.endsWith('.pdf')) {
    const buf = await file.arrayBuffer();
    const [text, photo] = await Promise.all([pdfText(buf.slice(0)), pdfPhoto(buf.slice(0))]);
    if (text.replace(/\s/g, '').length < 40) throw new ImportError('SCANNED_PDF');
    return { text, photo, kind: 'pdf' };
  }
  if (name.endsWith('.docx') || file.type.includes('officedocument.wordprocessingml')) {
    const mammoth = await import('mammoth');
    const { value } = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    if (value.trim().length < 40) throw new ImportError('EMPTY');
    return { text: value, photo: null, kind: 'docx' };
  }
  if (name.endsWith('.doc')) throw new ImportError('OLD_DOC');
  throw new ImportError('UNSUPPORTED');
}

async function pdfjs() {
  const lib = await import('pdfjs-dist');
  lib.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
  return lib;
}

async function pdfText(data: ArrayBuffer): Promise<string> {
  const { getDocument } = await pdfjs();
  const pdf = await getDocument({ data }).promise;
  const pages: string[] = [];
  for (let i = 1; i <= Math.min(pdf.numPages, 6); i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const items = content.items.filter((it) => 'str' in it && 'transform' in it) as { str: string; transform: number[] }[];
    // Group runs into lines by baseline (4pt buckets), then read top-down, left-right.
    const lines = new Map<number, { x: number; s: string }[]>();
    for (const it of items) {
      const y = Math.round(it.transform[5] / 4) * 4;
      (lines.get(y) ?? lines.set(y, []).get(y)!).push({ x: it.transform[4], s: it.str });
    }
    pages.push(
      [...lines.entries()].sort((a, b) => b[0] - a[0])
        .map(([, runs]) => runs.sort((a, b) => a.x - b.x).map((r) => r.s).join('  ').trim())
        .filter(Boolean).join('\n'),
    );
  }
  return pages.join('\n');
}

type PdfImage = { width: number; height: number; data?: Uint8ClampedArray; kind?: number; bitmap?: ImageBitmap };

async function pdfPhoto(data: ArrayBuffer): Promise<string | null> {
  try {
    const { getDocument, OPS } = await pdfjs();
    const pdf = await getDocument({ data }).promise;
    const found: { img: PdfImage; area: number; square: number }[] = [];
    for (let p = 1; p <= Math.min(pdf.numPages, 2); p++) {
      const page = await pdf.getPage(p);
      const ops = await page.getOperatorList();
      const seen = new Set<string>();
      for (let i = 0; i < ops.fnArray.length; i++) {
        if (ops.fnArray[i] !== OPS.paintImageXObject) continue;
        const id = ops.argsArray[i]?.[0] as string | undefined;
        if (!id || seen.has(id)) continue;
        seen.add(id);
        const img = await getObj(page, id);
        if (!img?.width || !img.height || img.width < 60 || img.height < 60) continue;
        const ratio = img.width / img.height;
        if (ratio < 0.5 || ratio > 1.6 || img.width * img.height > 3_000_000) continue;
        found.push({ img, area: img.width * img.height, square: Math.abs(1 - ratio) });
      }
    }
    if (!found.length) return null;
    found.sort((a, b) => (Math.abs(a.square - b.square) > 0.15 ? a.square - b.square : b.area - a.area));
    return toJpeg(found[0].img);
  } catch {
    return null;
  }
}

function getObj(page: { objs: { get: (id: string, cb?: (v: unknown) => void) => unknown }; commonObjs: { has?: (id: string) => boolean; get: (id: string, cb?: (v: unknown) => void) => unknown } }, id: string): Promise<PdfImage | null> {
  const store = id.startsWith('g_') ? page.commonObjs : page.objs;
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve(null), 1500);
    try {
      store.get(id, (v) => { clearTimeout(t); resolve(v as PdfImage); });
    } catch {
      clearTimeout(t); resolve(null);
    }
  });
}

/** Draws the image into a canvas no larger than 480px and returns a JPEG data URL. */
function toJpeg(img: PdfImage): string | null {
  const scale = Math.min(1, 480 / Math.max(img.width, img.height));
  const w = Math.round(img.width * scale), h = Math.round(img.height * scale);
  const src = document.createElement('canvas');
  src.width = img.width; src.height = img.height;
  const sctx = src.getContext('2d');
  if (!sctx) return null;
  if (img.bitmap) {
    sctx.drawImage(img.bitmap, 0, 0);
  } else if (img.data) {
    const n = img.width * img.height;
    let rgba: Uint8ClampedArray;
    if (img.kind === 3) rgba = img.data;
    else if (img.kind === 2) { rgba = new Uint8ClampedArray(n * 4); for (let i = 0; i < n; i++) { rgba[i * 4] = img.data[i * 3]; rgba[i * 4 + 1] = img.data[i * 3 + 1]; rgba[i * 4 + 2] = img.data[i * 3 + 2]; rgba[i * 4 + 3] = 255; } }
    else return null;
    sctx.putImageData(new ImageData(new Uint8ClampedArray(rgba), img.width, img.height), 0, 0);
  } else return null;
  const out = document.createElement('canvas');
  out.width = w; out.height = h;
  const octx = out.getContext('2d');
  if (!octx) return null;
  octx.imageSmoothingQuality = 'high';
  octx.drawImage(src, 0, 0, w, h);
  return out.toDataURL('image/jpeg', 0.86);
}
