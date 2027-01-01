import type { CompressionPreset, ExifMetadata, PhotoItem, UserProfile } from '../types/gallery';

export const MONTHS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
];

export function formatBytes(n: number): string {
  if (n < 1000) return `${n} B`;
  if (n < 1_000_000) return `${Math.round(n / 1000)} kB`;
  if (n < 1_000_000_000) return `${(n / 1_000_000).toFixed(1)} MB`;
  return `${(n / 1_000_000_000).toFixed(2)} GB`;
}

export function formatCount(n: number): string {
  return `${n} ${n === 1 ? 'item' : 'items'}`;
}

export function formatIsoDate(d: Date): string {
  return (
    d.getFullYear() +
    '-' +
    String(d.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(d.getDate()).padStart(2, '0')
  );
}

export function dayLabel(iso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return 'Today';
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  });
}

export function shortDate(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function longDate(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

const VIDEO_EXT_RE = /\.(mp4|webm|mov|m4v|mkv|ogv|ogg|avi|3gp)$/i;
const IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|avif|bmp|svg|heic|heif|tiff?)$/i;
const VIDEO_FORMAT_RE = /^(mp4|webm|mov|m4v|mkv|ogv|ogg|avi|3gp|video|quicktime|x-matroska)$/i;

export function isVideoMedia(
  item?: Pick<PhotoItem, 'format' | 'name' | 'exif'> | string | null
): boolean {
  if (!item) return false;
  if (typeof item === 'string') {
    return VIDEO_FORMAT_RE.test(item.trim()) || VIDEO_EXT_RE.test(item.trim());
  }
  if (item.format && VIDEO_FORMAT_RE.test(item.format.trim())) return true;
  if (item.exif?.originalMimeType && /^video\//i.test(item.exif.originalMimeType)) return true;
  if (item.name && VIDEO_EXT_RE.test(item.name)) return true;
  return false;
}

export function isVideoFile(file: File): boolean {
  return /^video\//i.test(file.type) || VIDEO_EXT_RE.test(file.name);
}

export function isSupportedMediaFile(file: File): boolean {
  return /^image\//i.test(file.type) || IMAGE_EXT_RE.test(file.name) || isVideoFile(file);
}

export function formatVideoDuration(seconds?: number): string {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return '';
  const total = Math.round(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function resolvePhotoTimestamp(
  p: Pick<PhotoItem, 'ts' | 'date' | 'time' | 'lastModified' | 'exif'>
): number {
  if (typeof p.ts === 'number' && Number.isFinite(p.ts) && p.ts > 0) {
    return p.ts;
  }
  if (p.exif?.dateTimeOriginal) {
    const q = p.exif.dateTimeOriginal.match(/(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/);
    if (q) {
      return new Date(+q[1], +q[2] - 1, +q[3], +q[4], +q[5], +q[6]).getTime();
    }
  }
  if (p.date) {
    const dateMatch = p.date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (dateMatch) {
      let hh = 12;
      let mm = 0;
      let ss = 0;
      if (p.time) {
        const tm = p.time.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?/i);
        if (tm) {
          hh = Number(tm[1]);
          mm = Number(tm[2]);
          ss = Number(tm[3] || 0);
          if (tm[4]) {
            const ap = tm[4].toUpperCase();
            if (ap === 'PM' && hh < 12) hh += 12;
            if (ap === 'AM' && hh === 12) hh = 0;
          }
        }
      }
      return new Date(+dateMatch[1], +dateMatch[2] - 1, +dateMatch[3], hh, mm, ss).getTime();
    }
  }
  return p.lastModified || p.exif?.originalLastModified || 0;
}

export function resolveUploadedTimestamp(
  p: Pick<PhotoItem, 'uploadedAt' | 'ts' | 'lastModified' | 'exif'>
): number {
  if (typeof p.uploadedAt === 'number' && Number.isFinite(p.uploadedAt) && p.uploadedAt > 0) {
    return p.uploadedAt;
  }
  return p.lastModified || p.exif?.originalLastModified || p.ts || 0;
}

export function isFallbackDateSource(dsrc?: string): boolean {
  if (!dsrc) return true;
  const s = dsrc.toLowerCase();
  return s === 'file lastmodified' || s === 'upload' || s === 'unknown';
}

export function folderFromFile(f: File): string {
  if (isVideoFile(f)) return 'Videos';
  if (/screen[ _-]?shot/i.test(f.name)) return 'Screenshots';
  if (/jpe?g|heic|heif|raw|dng|cr2|nef|arw/i.test(f.type + f.name)) return 'Camera';
  return 'Downloads';
}

export const DATE_PARSER_VERSION = 3;

const TWO_DAYS_MS = 2 * 86_400_000;

function isValidYmd(yr: number, mo: number, dy: number): boolean {
  if (yr < 1990 || mo < 1 || mo > 12 || dy < 1 || dy > 31) return false;
  const check = new Date(yr, mo - 1, dy, 12, 0, 0);
  return check.getFullYear() === yr && check.getMonth() === mo - 1 && check.getDate() === dy;
}

function isValidCreationDate(d: Date, minYear = 1990): boolean {
  const t = d.getTime();
  if (Number.isNaN(t)) return false;
  if (d.getFullYear() < minYear) return false;
  if (t > Date.now() + TWO_DAYS_MS) return false;
  return true;
}

function readAscii(view: DataView, offset: number, length: number): string {
  let out = '';
  for (let i = 0; i < length && offset + i < view.byteLength; i++) {
    const code = view.getUint8(offset + i);
    if (code === 0) break;
    out += String.fromCharCode(code);
  }
  return out.trim();
}

function readLatin1(view: DataView, offset: number, length: number): string {
  const end = Math.min(view.byteLength, offset + length);
  if (offset < 0 || offset >= end) return '';
  const slice = new Uint8Array(view.buffer, view.byteOffset + offset, end - offset);
  return new TextDecoder('latin1').decode(slice);
}

function readUtf8(view: DataView, offset: number, length: number): string {
  const end = Math.min(view.byteLength, offset + length);
  if (offset < 0 || offset >= end) return '';
  const slice = new Uint8Array(view.buffer, view.byteOffset + offset, end - offset);
  return new TextDecoder('utf-8', { fatal: false }).decode(slice);
}

function parseIsoDateString(raw: string, allowDateOnly = false): Date | null {
  const s = raw.trim().replace(/\0.*$/, '');
  if (!s) return null;

  // Full date-time (ISO 8601 or EXIF colon format with optional fractional seconds & TZ)
  const dt = s.match(
    /^(\d{4})[-:/](\d{2})[-:/](\d{2})[T\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.(\d+))?(Z|[+-]\d{2}:?\d{2})?$/i
  );
  if (dt) {
    const yr = Number(dt[1]);
    const mo = Number(dt[2]);
    const dy = Number(dt[3]);
    const hh = Number(dt[4]);
    const mm = Number(dt[5]);
    const ss = Number(dt[6] || 0);
    if (!isValidYmd(yr, mo, dy) || hh > 23 || mm > 59 || ss > 59) return null;
    const ms = dt[7] ? Number(dt[7].slice(0, 3).padEnd(3, '0')) || 0 : 0;
    if (dt[8]) {
      const tz = dt[8].toUpperCase() === 'Z' ? 'Z' : dt[8].replace(/([+-]\d{2})(\d{2})$/, '$1:$2');
      const iso = `${dt[1]}-${dt[2]}-${dt[3]}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}${ms ? `.${String(ms).padStart(3, '0')}` : ''}${tz}`;
      const d = new Date(iso);
      return isValidCreationDate(d) ? d : null;
    }
    const d = new Date(yr, mo - 1, dy, hh, mm, ss, ms);
    return isValidCreationDate(d) ? d : null;
  }

  if (allowDateOnly) {
    const dOnly = s.match(/^(\d{4})[-:/](\d{2})[-:/](\d{2})$/);
    if (dOnly) {
      const yr = Number(dOnly[1]);
      const mo = Number(dOnly[2]);
      const dy = Number(dOnly[3]);
      if (isValidYmd(yr, mo, dy)) {
        const d = new Date(yr, mo - 1, dy, 12, 0, 0);
        return isValidCreationDate(d) ? d : null;
      }
    }
  }
  return null;
}

function parseTiffMetadata(
  b: DataView,
  tiffStart: number,
  exif: ExifMetadata
): Date | null {
  if (tiffStart < 0 || tiffStart + 8 > b.byteLength) return null;
  const endian = b.getUint16(tiffStart);
  if (endian !== 0x4949 && endian !== 0x4d4d) return null;
  const le = endian === 0x4949;
  if (b.getUint16(tiffStart + 2, le) !== 42) return null;

  const g2 = (x: number) => (x >= 0 && x + 2 <= b.byteLength ? b.getUint16(x, le) : 0);
  const g4 = (x: number) => (x >= 0 && x + 4 <= b.byteLength ? b.getUint32(x, le) : 0);

  const rd = (i: number) => {
    if (i < tiffStart || i + 2 > b.byteLength) return {};
    const count = Math.min(g2(i), 512);
    const rec: Record<number, { type: number; count: number; valOffset: number; rawOff: number }> = {};
    for (let k = 0; k < count; k++) {
      const e = i + 2 + k * 12;
      if (e + 12 > b.byteLength) break;
      rec[g2(e)] = {
        type: g2(e + 2),
        count: g4(e + 4),
        valOffset: g4(e + 8),
        rawOff: e + 8,
      };
    }
    return rec;
  };

  const readTagAscii = (tag?: { count: number; valOffset: number; rawOff: number }) => {
    if (!tag || !tag.count) return '';
    const off = tag.count <= 4 ? tag.rawOff : tiffStart + tag.valOffset;
    if (off < 0 || off >= b.byteLength) return '';
    return readAscii(b, off, Math.min(tag.count, 128));
  };

  const ifd0Offset = g4(tiffStart + 4);
  if (!ifd0Offset) return null;
  const ifd0 = rd(tiffStart + ifd0Offset);

  if (ifd0[0x010f]) exif.make = readTagAscii(ifd0[0x010f]);
  if (ifd0[0x0110]) exif.model = readTagAscii(ifd0[0x0110]);
  if (ifd0[0x0131]) exif.software = readTagAscii(ifd0[0x0131]);
  if (ifd0[0x0112]) exif.orientation = g2(ifd0[0x0112].rawOff);

  const exIfd = ifd0[0x8769] ? rd(tiffStart + ifd0[0x8769].valOffset) : {};
  if (exIfd[0x8827]) exif.iso = g2(exIfd[0x8827].rawOff);
  if (exIfd[0xa434]) exif.lens = readTagAscii(exIfd[0xa434]);

  if (exIfd[0x829d]) {
    const off = tiffStart + exIfd[0x829d].valOffset;
    if (off + 8 <= b.byteLength) {
      const num = g4(off);
      const den = g4(off + 4) || 1;
      if (num) exif.aperture = `f/${(num / den).toFixed(1).replace(/\.0$/, '')}`;
    }
  }
  if (exIfd[0x829a]) {
    const off = tiffStart + exIfd[0x829a].valOffset;
    if (off + 8 <= b.byteLength) {
      const num = g4(off);
      const den = g4(off + 4) || 1;
      if (num) {
        exif.shutter = num < den ? `1/${Math.round(den / num)}s` : `${(num / den).toFixed(1)}s`;
      }
    }
  }
  if (exIfd[0x920a]) {
    const off = tiffStart + exIfd[0x920a].valOffset;
    if (off + 8 <= b.byteLength) {
      const num = g4(off);
      const den = g4(off + 4) || 1;
      if (num) exif.focalLength = `${Math.round(num / den)}mm`;
    }
  }

  // GPS IFD (0x8825)
  let gpsDate: Date | null = null;
  if (ifd0[0x8825]) {
    const gpsIfd = rd(tiffStart + ifd0[0x8825].valOffset);
    const readRationals3 = (tag?: { valOffset: number }): [number, number, number] | null => {
      if (!tag) return null;
      const off = tiffStart + tag.valOffset;
      if (off < 0 || off + 24 > b.byteLength) return null;
      const v0 = g4(off) / (g4(off + 4) || 1);
      const v1 = g4(off + 8) / (g4(off + 12) || 1);
      const v2 = g4(off + 16) / (g4(off + 20) || 1);
      if (Number.isNaN(v0) || Number.isNaN(v1) || Number.isNaN(v2)) return null;
      return [v0, v1, v2];
    };
    const latRef = readTagAscii(gpsIfd[0x0001]);
    const latDms = readRationals3(gpsIfd[0x0002]);
    const lngRef = readTagAscii(gpsIfd[0x0003]);
    const lngDms = readRationals3(gpsIfd[0x0004]);
    if (latDms && lngDms) {
      const latVal = latDms[0] + latDms[1] / 60 + latDms[2] / 3600;
      const lngVal = lngDms[0] + lngDms[1] / 60 + lngDms[2] / 3600;
      exif.lat = Number((latRef === 'S' ? -latVal : latVal).toFixed(6));
      exif.lng = Number((lngRef === 'W' ? -lngVal : lngVal).toFixed(6));
    }

    // GPSDateStamp (0x001d) + GPSTimeStamp (0x0007) — UTC fallback when EXIF DateTime tags are stripped
    const gpsDateStr = readTagAscii(gpsIfd[0x001d]);
    const gpsTimeHms = readRationals3(gpsIfd[0x0007]);
    const gm = gpsDateStr.match(/^(\d{4})[:-](\d{2})[:-](\d{2})$/);
    if (gm) {
      const yr = Number(gm[1]);
      const mo = Number(gm[2]);
      const dy = Number(gm[3]);
      if (isValidYmd(yr, mo, dy)) {
        const hh = gpsTimeHms ? Math.min(23, Math.max(0, Math.floor(gpsTimeHms[0]))) : 12;
        const mm = gpsTimeHms ? Math.min(59, Math.max(0, Math.floor(gpsTimeHms[1]))) : 0;
        const ss = gpsTimeHms ? Math.min(59, Math.max(0, Math.floor(gpsTimeHms[2]))) : 0;
        const d = new Date(Date.UTC(yr, mo - 1, dy, hh, mm, ss));
        if (isValidCreationDate(d)) gpsDate = d;
      }
    }
  }

  const subSecRaw = readTagAscii(exIfd[0x9291] || exIfd[0x9292] || exIfd[0x9290]);
  const subSec = subSecRaw.replace(/\D/g, '');
  if (subSec) exif.subSec = subSec;
  const offsetTime = readTagAscii(exIfd[0x9011] || exIfd[0x9010]);
  if (offsetTime) exif.offsetTime = offsetTime;

  // Priority: DateTimeOriginal (0x9003) -> DateTimeDigitized (0x9004) -> IFD0 DateTime (0x0132)
  for (const tag of [exIfd[0x9003], exIfd[0x9004], ifd0[0x0132]]) {
    const candidate = readTagAscii(tag);
    if (!candidate) continue;
    const q = candidate.match(/(\d{4})[-:/](\d{1,2})[-:/](\d{1,2})[T\s]+(\d{1,2}):(\d{1,2}):(\d{1,2})/);
    if (q) {
      const yr = Number(q[1]);
      const mo = Number(q[2]);
      const dy = Number(q[3]);
      const hh = Number(q[4]);
      const mm = Number(q[5]);
      const ss = Number(q[6]);
      if (isValidYmd(yr, mo, dy) && hh <= 23 && mm <= 59 && ss <= 59) {
        const ms = subSec ? Number(subSec.slice(0, 3).padEnd(3, '0')) || 0 : 0;
        const parsed = new Date(yr, mo - 1, dy, hh, mm, ss, ms);
        if (isValidCreationDate(parsed)) {
          exif.dateTimeOriginal = candidate;
          return parsed;
        }
      }
    }
  }

  return gpsDate;
}

// Strict priority order so xmp:ModifyDate (today's edit date) never overrides original capture dates
const XMP_PRIORITY_TAGS: Array<{ tag: string; allowDateOnly: boolean }> = [
  { tag: 'exif:DateTimeOriginal', allowDateOnly: true },
  { tag: 'photoshop:DateCreated', allowDateOnly: true },
  { tag: 'exif:DateTimeDigitized', allowDateOnly: true },
  { tag: 'xmp:CreateDate', allowDateOnly: true },
  { tag: 'xap:CreateDate', allowDateOnly: true },
  { tag: 'xmp:DateCreated', allowDateOnly: true },
  { tag: 'pdf:CreationDate', allowDateOnly: true },
  { tag: 'tiff:DateTime', allowDateOnly: false },
  { tag: 'dc:date', allowDateOnly: true },
  { tag: 'xmp:ModifyDate', allowDateOnly: false },
  { tag: 'xap:ModifyDate', allowDateOnly: false },
];

function parseXmpDate(text: string): Date | null {
  for (const { tag, allowDateOnly } of XMP_PRIORITY_TAGS) {
    const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // Attribute form: tag="value" or tag='value'
    const attrRe = new RegExp(`${escaped}\\s*=\\s*["']([^"']+)["']`, 'i');
    const attrMatch = text.match(attrRe);
    if (attrMatch) {
      const parsed = parseIsoDateString(attrMatch[1], allowDateOnly);
      if (parsed) return parsed;
    }
    // Element form: <tag>value</tag> (supports nested <rdf:Seq><rdf:li>value</rdf:li></rdf:Seq>)
    const elemRe = new RegExp(`<${escaped}[^>]*>([\\s\\S]{0,240}?)</${escaped}>`, 'i');
    const elemMatch = text.match(elemRe);
    if (elemMatch) {
      const inner = elemMatch[1];
      const liMatch = inner.match(/<rdf:li[^>]*>([^<]+)<\/rdf:li>/i);
      const val = (liMatch ? liMatch[1] : inner.replace(/<[^>]+>/g, '')).trim();
      const parsed = parseIsoDateString(val, allowDateOnly);
      if (parsed) return parsed;
    }
  }
  return null;
}

function scanBufferForExifOrXmp(buf: ArrayBuffer, exif: ExifMetadata): { date: Date; source: string } | null {
  const bytes = new Uint8Array(buf);
  const view = new DataView(buf);

  // 1) Universal 'Exif\0\0' + TIFF header scanner (works for HEIC, HEIF, AVIF, JPEG, WebP)
  for (let i = 0; i + 14 < bytes.length; i++) {
    if (
      bytes[i] === 0x45 &&
      bytes[i + 1] === 0x78 &&
      bytes[i + 2] === 0x69 &&
      bytes[i + 3] === 0x66 &&
      bytes[i + 4] === 0x00 &&
      bytes[i + 5] === 0x00
    ) {
      const tiffOff = i + 6;
      const e = view.getUint16(tiffOff);
      if (e === 0x4949 || e === 0x4d4d) {
        exif.hasEmbeddedMetadata = true;
        const d = parseTiffMetadata(view, tiffOff, exif);
        if (d) return { date: d, source: 'EXIF DateTimeOriginal' };
      }
    }
  }

  // 2) Direct TIFF/DNG/RAW header at offset 0
  if (bytes.length > 16) {
    const e0 = view.getUint16(0);
    if ((e0 === 0x4949 && view.getUint16(2, true) === 42) || (e0 === 0x4d4d && view.getUint16(2, false) === 42)) {
      exif.hasEmbeddedMetadata = true;
      const d = parseTiffMetadata(view, 0, exif);
      if (d) return { date: d, source: 'EXIF DateTimeOriginal' };
    }
  }

  // 3) Embedded XMP fallback (only when an actual XMP marker is present)
  const text = new TextDecoder('latin1').decode(bytes);
  if (
    text.includes('xmpmeta') ||
    text.includes('ns.adobe.com') ||
    text.includes('exif:DateTimeOriginal') ||
    text.includes('photoshop:DateCreated') ||
    text.includes('xmp:CreateDate')
  ) {
    const xd = parseXmpDate(text);
    if (xd) {
      exif.hasEmbeddedMetadata = true;
      return { date: xd, source: 'XMP metadata' };
    }
  }
  return null;
}

function parseIptcCreationDate(bytes: Uint8Array): Date | null {
  let y = 0;
  let mo = 0;
  let dy = 0;
  let hh = 12;
  let mm = 0;
  let ss = 0;
  let tzSuffix = '';

  for (let i = 0; i + 5 < bytes.length; i++) {
    // IPTC tag marker 0x1c, record 0x02 (Application Record)
    if (bytes[i] === 0x1c && bytes[i + 1] === 0x02) {
      const dataset = bytes[i + 2];
      const len = (bytes[i + 3] << 8) | bytes[i + 4];
      if (len <= 0 || i + 5 + len > bytes.length || len > 32) continue;
      if (dataset === 55 && len >= 8) {
        let s = '';
        for (let k = 0; k < 8; k++) s += String.fromCharCode(bytes[i + 5 + k]);
        const m = s.match(/^(\d{4})(\d{2})(\d{2})$/);
        if (m) {
          const yr = Number(m[1]);
          const mn = Number(m[2]);
          const d = Number(m[3]);
          if (isValidYmd(yr, mn, d)) {
            y = yr;
            mo = mn;
            dy = d;
          }
        }
      } else if (dataset === 60 && len >= 6) {
        let s = '';
        for (let k = 0; k < len; k++) s += String.fromCharCode(bytes[i + 5 + k]);
        const m = s.match(/^(\d{2})(\d{2})(\d{2})([+-]\d{4})?$/);
        if (m) {
          const h = Number(m[1]);
          const mi = Number(m[2]);
          const sec = Number(m[3]);
          if (h <= 23 && mi <= 59 && sec <= 59) {
            hh = h;
            mm = mi;
            ss = sec;
            if (m[4]) {
              tzSuffix = `${m[4].slice(0, 3)}:${m[4].slice(3)}`;
            }
          }
        }
      }
      i += 4 + len;
    }
  }

  if (y && mo && dy) {
    if (tzSuffix) {
      const iso = `${y}-${String(mo).padStart(2, '0')}-${String(dy).padStart(2, '0')}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}${tzSuffix}`;
      const d = new Date(iso);
      if (isValidCreationDate(d)) return d;
    }
    const d = new Date(y, mo - 1, dy, hh, mm, ss);
    if (isValidCreationDate(d)) return d;
  }
  return null;
}

function parsePngCreationTimeText(text: string): Date | null {
  const idx = text.indexOf('Creation Time\0');
  if (idx === -1) return null;
  let val = text.slice(idx + 'Creation Time\0'.length);
  if (val.length > 0 && val.charCodeAt(0) === 0) {
    const parts = val.split('\0');
    val = parts[parts.length - 1] || '';
  }
  val = val.replace(/\0.*$/, '').trim();
  if (!val) return null;
  const iso = parseIsoDateString(val, true);
  if (iso) return iso;
  const parsed = new Date(val);
  return isValidCreationDate(parsed) ? parsed : null;
}

function parseHeifExifItemLocation(metaBuf: ArrayBuffer): Array<{ offset: number; length: number }> {
  const bytes = new Uint8Array(metaBuf);
  const view = new DataView(metaBuf);
  if (bytes.length < 24) return [];

  // FullBox 'meta' header: 4 size + 4 'meta' + 1 version + 3 flags = 12 bytes
  let pos = 12;
  const exifItemIds = new Set<number>();
  let ilocStart = -1;
  let ilocEnd = -1;

  while (pos + 8 <= bytes.length) {
    const size = view.getUint32(pos, false);
    const type = readAscii(view, pos + 4, 4);
    if (size < 8 || pos + size > bytes.length) break;

    if (type === 'iinf') {
      const ver = bytes[pos + 8];
      let entryCount = 0;
      let p = pos + 12;
      if (ver === 0) {
        if (p + 2 <= pos + size) entryCount = view.getUint16(p, false);
        p += 2;
      } else {
        if (p + 4 <= pos + size) entryCount = view.getUint32(p, false);
        p += 4;
      }
      for (let i = 0; i < Math.min(entryCount, 256) && p + 8 <= pos + size; i++) {
        const isize = view.getUint32(p, false);
        const itype = readAscii(view, p + 4, 4);
        if (isize < 8 || p + isize > pos + size) break;
        if (itype === 'infe') {
          const iver = bytes[p + 8];
          const q = p + 12;
          if (iver === 2 && q + 8 <= p + isize) {
            const itemId = view.getUint16(q, false);
            const itemType = readAscii(view, q + 4, 4);
            if (itemType === 'Exif') exifItemIds.add(itemId);
          } else if (iver === 3 && q + 10 <= p + isize) {
            const itemId = view.getUint32(q, false);
            const itemType = readAscii(view, q + 6, 4);
            if (itemType === 'Exif') exifItemIds.add(itemId);
          }
        }
        p += isize;
      }
    } else if (type === 'iloc') {
      ilocStart = pos + 8;
      ilocEnd = pos + size;
    }

    pos += size;
  }

  if (exifItemIds.size === 0 || ilocStart < 0 || ilocEnd - ilocStart < 10) return [];

  const ver = bytes[ilocStart];
  const sizesByte = bytes[ilocStart + 4];
  const offsetSize = (sizesByte >> 4) & 0x0f;
  const lengthSize = sizesByte & 0x0f;
  const sizesByte2 = bytes[ilocStart + 5];
  const baseOffsetSize = (sizesByte2 >> 4) & 0x0f;
  const indexSize = ver === 1 || ver === 2 ? sizesByte2 & 0x0f : 0;

  let p = ilocStart + 6;
  const itemCount = ver < 2 ? view.getUint16(p, false) : view.getUint32(p, false);
  p += ver < 2 ? 2 : 4;

  const readUint = (sz: number): number => {
    if (sz === 0) return 0;
    if (p + sz > ilocEnd) return 0;
    let val = 0;
    for (let k = 0; k < sz; k++) val = val * 256 + bytes[p + k];
    p += sz;
    return val;
  };

  const results: Array<{ offset: number; length: number }> = [];
  for (let i = 0; i < Math.min(itemCount, 256) && p + 6 <= ilocEnd; i++) {
    const itemId = ver < 2 ? view.getUint16(p, false) : view.getUint32(p, false);
    p += ver < 2 ? 2 : 4;
    if (ver === 1 || ver === 2) p += 2; // construction_method
    p += 2; // data_reference_index
    const baseOffset = readUint(baseOffsetSize);
    if (p + 2 > ilocEnd) break;
    const extentCount = view.getUint16(p, false);
    p += 2;
    for (let e = 0; e < Math.min(extentCount, 32); e++) {
      if (indexSize > 0) readUint(indexSize);
      const extOffset = readUint(offsetSize);
      const extLength = readUint(lengthSize);
      if (exifItemIds.has(itemId) && extLength > 10 && extLength <= 2_097_152) {
        results.push({ offset: baseOffset + extOffset, length: extLength });
      }
    }
  }
  return results;
}

function decodeQuickTimeEpoch(rawSecs: number): Date | null {
  if (!rawSecs || !Number.isFinite(rawSecs)) return null;
  const macEpochOffsetMs = Date.UTC(1904, 0, 1, 0, 0, 0);
  // Standard QuickTime/MP4 epoch (seconds since 1904-01-01 UTC)
  if (rawSecs > 2_800_000_000) {
    const d = new Date(macEpochOffsetMs + rawSecs * 1000);
    if (isValidCreationDate(d, 1995)) return d;
  }
  // Fallback for buggy Android/ffmpeg writers storing Unix 1970-epoch seconds directly
  if (rawSecs >= 946_684_800 && rawSecs * 1000 <= Date.now() + TWO_DAYS_MS) {
    const d = new Date(rawSecs * 1000);
    if (isValidCreationDate(d, 2000)) return d;
  }
  return null;
}

// Parse structured QuickTime meta -> keys + ilst for com.apple.quicktime.creationdate
function parseQuickTimeMetaCreationDate(view: DataView, start: number, end: number): Date | null {
  // 'meta' can be a FullBox (4-byte version/flags) or non-FullBox in older QuickTime files
  const firstType = start + 8 <= end ? readLatin1(view, start + 4, 4) : '';
  const isChildAtStart = /^(hdlr|keys|ilst|mdta|free|mhdr)$/.test(firstType);
  let pos = isChildAtStart ? start : start + 4;

  const keys: string[] = [];
  let ilstStart = -1;
  let ilstEnd = -1;

  while (pos + 8 <= end) {
    const size = view.getUint32(pos, false);
    const type = readLatin1(view, pos + 4, 4);
    if (size < 8 || pos + size > end) break;
    if (type === 'keys' && pos + 16 <= pos + size) {
      const entryCount = Math.min(view.getUint32(pos + 12, false), 512);
      let kp = pos + 16;
      for (let i = 0; i < entryCount && kp + 8 <= pos + size; i++) {
        const ksize = view.getUint32(kp, false);
        if (ksize < 8 || kp + ksize > pos + size) break;
        const keyName = readUtf8(view, kp + 8, ksize - 8);
        keys.push(keyName);
        kp += ksize;
      }
    } else if (type === 'ilst') {
      ilstStart = pos + 8;
      ilstEnd = pos + size;
    }
    pos += size;
  }

  if (ilstStart < 0) return null;

  let ip = ilstStart;
  while (ip + 8 <= ilstEnd) {
    const isize = view.getUint32(ip, false);
    const rawAtomType = readLatin1(view, ip + 4, 4);
    if (isize < 8 || ip + isize > ilstEnd) break;

    let isCreationKey =
      rawAtomType === '\xa9day' ||
      rawAtomType === '\xa9cdt' ||
      rawAtomType === 'date';

    if (!isCreationKey && keys.length > 0) {
      const keyIdx = view.getUint32(ip + 4, false); // 1-based index into keys
      if (keyIdx >= 1 && keyIdx <= keys.length) {
        const k = keys[keyIdx - 1].toLowerCase();
        if (
          k.includes('creationdate') ||
          k.includes('datecreated') ||
          k === 'com.apple.quicktime.creationdate' ||
          k === 'creation_time'
        ) {
          isCreationKey = true;
        }
      }
    }

    if (isCreationKey) {
      let dp = ip + 8;
      while (dp + 16 <= ip + isize) {
        const dsize = view.getUint32(dp, false);
        const dtype = readLatin1(view, dp + 4, 4);
        if (dsize < 8 || dp + dsize > ip + isize) break;
        if (dtype === 'data' && dsize > 16) {
          const text = readUtf8(view, dp + 16, dsize - 16);
          const parsed = parseIsoDateString(text, true);
          if (parsed) return parsed;
        }
        dp += dsize;
      }
    }

    ip += isize;
  }

  return null;
}

// Walk real MP4/MOV moov box hierarchy (never blind-scanning random bytes)
function parseQuickTimeContainerDate(buf: ArrayBuffer): Date | null {
  const view = new DataView(buf);
  let tagDate: Date | null = null;
  let mvhdDate: Date | null = null;
  let tkhdDate: Date | null = null;
  let mdhdDate: Date | null = null;
  let xmpDate: Date | null = null;

  const pickEarliest = (curr: Date | null, next: Date | null): Date | null => {
    if (!next) return curr;
    if (!curr) return next;
    return next.getTime() < curr.getTime() ? next : curr;
  };

  const readHeaderCreationTime = (payloadStart: number, payloadEnd: number): Date | null => {
    if (payloadStart + 8 > payloadEnd) return null;
    const version = view.getUint8(payloadStart);
    const flagsHigh = view.getUint8(payloadStart + 1);
    const flagsMid = view.getUint8(payloadStart + 2);
    if (flagsHigh !== 0 || flagsMid !== 0) return null;

    if (version === 0 && payloadStart + 8 <= payloadEnd) {
      return decodeQuickTimeEpoch(view.getUint32(payloadStart + 4, false));
    }
    if (version === 1 && payloadStart + 12 <= payloadEnd) {
      const hi = view.getUint32(payloadStart + 4, false);
      const lo = view.getUint32(payloadStart + 8, false);
      return decodeQuickTimeEpoch(hi * 4294967296 + lo);
    }
    return null;
  };

  const walk = (start: number, end: number, depth: number) => {
    if (depth > 6) return;
    let pos = start;
    let steps = 0;
    while (pos + 8 <= end && steps < 256) {
      steps++;
      const size32 = view.getUint32(pos, false);
      const type = readLatin1(view, pos + 4, 4);
      let boxSize = size32;
      let payload = pos + 8;
      if (size32 === 1 && pos + 16 <= end) {
        const hi = view.getUint32(pos + 8, false);
        const lo = view.getUint32(pos + 12, false);
        boxSize = hi * 4294967296 + lo;
        payload = pos + 16;
      } else if (size32 === 0) {
        boxSize = end - pos;
      }
      if (boxSize < 8) break;
      const boxEnd =
        depth === 0 && type === 'moov' ? Math.min(pos + boxSize, end) : pos + boxSize;
      if (boxEnd > end) break;

      if (type === 'mvhd') {
        mvhdDate = pickEarliest(mvhdDate, readHeaderCreationTime(payload, boxEnd));
      } else if (type === 'tkhd') {
        tkhdDate = pickEarliest(tkhdDate, readHeaderCreationTime(payload, boxEnd));
      } else if (type === 'mdhd') {
        mdhdDate = pickEarliest(mdhdDate, readHeaderCreationTime(payload, boxEnd));
      } else if (type === 'meta') {
        tagDate = tagDate || parseQuickTimeMetaCreationDate(view, payload, boxEnd);
      } else if (type === '\xa9day' || type === '\xa9cdt') {
        // Direct QuickTime udta text atom (size, '©day', len16, lang16, text...)
        if (payload + 4 <= boxEnd) {
          const innerType = payload + 8 <= boxEnd ? readLatin1(view, payload + 4, 4) : '';
          if (innerType === 'data' && payload + 16 <= boxEnd) {
            const d = parseIsoDateString(readUtf8(view, payload + 16, boxEnd - payload - 16), true);
            if (d) tagDate = tagDate || d;
          } else {
            const txtLen = view.getUint16(payload, false);
            const str = readUtf8(view, payload + 4, Math.min(txtLen, boxEnd - payload - 4));
            const d = parseIsoDateString(str, true);
            if (d) tagDate = tagDate || d;
          }
        }
      } else if (type === 'uuid' || type === 'XMP_') {
        const text = readLatin1(view, payload, Math.min(boxEnd - payload, 131_072));
        if (text.includes('xmpmeta') || text.includes('DateCreated') || text.includes('CreateDate') || text.includes('DateTimeOriginal')) {
          xmpDate = xmpDate || parseXmpDate(text);
        }
      } else if (
        type === 'moov' ||
        type === 'trak' ||
        type === 'mdia' ||
        type === 'udta' ||
        type === 'edts'
      ) {
        walk(payload, boxEnd, depth + 1);
      }

      pos = boxEnd;
    }
  };

  walk(0, buf.byteLength, 0);

  // Prefer timezone-aware Apple/QuickTime creation tag (keeps exact local wall time)
  // over UTC mvhd, then earliest tkhd/mdhd, then XMP.
  return tagDate || mvhdDate || tkhdDate || mdhdDate || xmpDate;
}

// Matroska / WebM EBML DateUTC (0x4461): signed 64-bit ns offset from 2001-01-01T00:00:00Z
function parseMatroskaCreationDate(buf: ArrayBuffer): Date | null {
  const bytes = new Uint8Array(buf);
  const view = new DataView(buf);
  if (bytes.length < 32) return null;
  if (!(bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3)) {
    return null;
  }

  const base2001Ms = Date.UTC(2001, 0, 1, 0, 0, 0);

  // Scan inside the Segment Info area for DateUTC element ID (0x44 0x61) + VINT size 0x88 (8 bytes)
  const readInt64Ms = (off: number): number | null => {
    if (off + 8 > bytes.length) return null;
    const hi = view.getInt32(off, false);
    const lo = view.getUint32(off + 4, false);
    const ns = hi * 4294967296 + lo;
    return base2001Ms + Math.round(ns / 1_000_000);
  };

  // Prefer searching after Segment Info element ID (0x15 0x49 0xa9 0x66)
  let infoIdx = -1;
  for (let i = 0; i + 16 < bytes.length; i++) {
    if (
      bytes[i] === 0x15 &&
      bytes[i + 1] === 0x49 &&
      bytes[i + 2] === 0xa9 &&
      bytes[i + 3] === 0x66
    ) {
      infoIdx = i;
      break;
    }
  }
  const searchStart = infoIdx >= 0 ? infoIdx : 0;
  const searchEnd = infoIdx >= 0 ? Math.min(bytes.length, infoIdx + 4096) : Math.min(bytes.length, 65536);

  for (let i = searchStart; i + 11 <= searchEnd; i++) {
    if (bytes[i] === 0x44 && bytes[i + 1] === 0x61 && bytes[i + 2] === 0x88) {
      const ms = readInt64Ms(i + 3);
      if (ms !== null) {
        const d = new Date(ms);
        if (isValidCreationDate(d, 2001)) return d;
      }
    }
  }
  return null;
}

// AVI RIFF LIST/INFO/IDIT creation date chunk
function parseAviCreationDate(buf: ArrayBuffer): Date | null {
  const view = new DataView(buf);
  if (buf.byteLength < 20) return null;
  if (readAscii(view, 0, 4) !== 'RIFF' || readAscii(view, 8, 4) !== 'AVI') return null;

  const text = new TextDecoder('latin1').decode(new Uint8Array(buf, 0, Math.min(buf.byteLength, 262_144)));
  const idx = text.indexOf('IDIT');
  if (idx === -1 || idx + 12 > buf.byteLength) return null;
  const size = view.getUint32(idx + 4, true);
  if (size < 6 || size > 64 || idx + 8 + size > buf.byteLength) return null;
  const raw = readAscii(view, idx + 8, size);
  const iso = parseIsoDateString(raw, true);
  if (iso) return iso;
  const d = new Date(raw);
  return isValidCreationDate(d) ? d : null;
}

async function readIsobmffBoxes(
  file: File,
  targetTypes: Set<string>
): Promise<Array<{ type: string; offset: number; size: number; dataOffset: number }>> {
  const found: Array<{ type: string; offset: number; size: number; dataOffset: number }> = [];
  let offset = 0;
  let steps = 0;
  while (offset + 8 <= file.size && steps < 4096) {
    steps++;
    const hdrBuf = await file.slice(offset, Math.min(file.size, offset + 16)).arrayBuffer();
    if (hdrBuf.byteLength < 8) break;
    const v = new DataView(hdrBuf);
    const size32 = v.getUint32(0, false);
    const type = readAscii(v, 4, 4);
    if (!type) break;
    let boxSize = size32;
    let dataOffset = offset + 8;

    if (size32 === 1 && hdrBuf.byteLength >= 16) {
      const hi = v.getUint32(8, false);
      const lo = v.getUint32(12, false);
      boxSize = hi * 4294967296 + lo;
      dataOffset = offset + 16;
    } else if (size32 === 0) {
      boxSize = file.size - offset;
    }

    if (boxSize < 8 || offset + boxSize > file.size + 8) break;
    if (targetTypes.has(type)) {
      found.push({ type, offset, size: boxSize, dataOffset });
    }
    offset += boxSize;
  }
  return found;
}

function parseFilenameDate(fileName: string, lastModified?: number): { date: Date; source: string } | null {
  // 1) Google Pixel filenames store UTC time: PXL_YYYYMMDD_HHMMSS(mmm).jpg
  const pxlMatch = fileName.match(/PXL_(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})(\d{2})(\d{3})?/i);
  if (pxlMatch) {
    const yr = +pxlMatch[1];
    const mo = +pxlMatch[2];
    const dy = +pxlMatch[3];
    const hh = +pxlMatch[4];
    const mm = +pxlMatch[5];
    const ss = +pxlMatch[6];
    const ms = pxlMatch[7] ? Number(pxlMatch[7]) : 0;
    if (isValidYmd(yr, mo, dy) && hh <= 23 && mm <= 59 && ss <= 59) {
      const d = new Date(Date.UTC(yr, mo - 1, dy, hh, mm, ss, ms));
      if (isValidCreationDate(d)) {
        return { date: d, source: 'file name (UTC)' };
      }
    }
  }

  // 2) Unseparated 14-digit camera timestamp: IMG20230514153022.jpg, VID20230514153022.mp4, 20230514153022.jpg
  const compact14 = fileName.match(
    /(?:^|[^\d])(19\d\d|20\d\d)(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])([01]\d|2[0-3])([0-5]\d)([0-5]\d)(?:[^\d]|$)/
  );
  if (compact14) {
    const yr = +compact14[1];
    const mo = +compact14[2];
    const dy = +compact14[3];
    if (isValidYmd(yr, mo, dy)) {
      const d = new Date(yr, mo - 1, dy, +compact14[4], +compact14[5], +compact14[6]);
      if (isValidCreationDate(d)) {
        return { date: d, source: 'file name' };
      }
    }
  }

  // 3) Standard phone / camera / Windows / macOS screenshot filenames (strict digit boundary, supports 24h, 12h AM/PM, narrow NBSP \u202f, and HH:MM without seconds)
  const sepRe =
    /(?:^|[^\d])(19\d\d|20\d\d)[-_.]?(0[1-9]|1[0-2])[-_.]?(0[1-9]|[12]\d|3[01])(?:(?:[-_. T]|at|\s)+(\d{1,2})[-_.:]([0-5]\d)(?:[-_.:]([0-5]\d))?(?:[\s\u00a0\u202f]*(AM|PM))?|(?:[-_. T]|at|\s)+([01]\d|2[0-3])([0-5]\d)([0-5]\d)(?:[^\d]|$))?(?:[^\d]|$)/i;
  const m = fileName.match(sepRe);
  if (m) {
    const yr = +m[1];
    const mo = +m[2];
    const dy = +m[3];
    if (isValidYmd(yr, mo, dy)) {
      if (m[4] !== undefined) {
        let hh = Number(m[4]);
        const mm = Number(m[5] || 0);
        const ss = Number(m[6] || 0);
        const ampm = m[7]?.toUpperCase();
        if (ampm === 'PM' && hh < 12) hh += 12;
        if (ampm === 'AM' && hh === 12) hh = 0;
        if (hh >= 0 && hh <= 23) {
          const d = new Date(yr, mo - 1, dy, hh, mm, ss);
          if (isValidCreationDate(d)) {
            return { date: d, source: 'file name' };
          }
        }
      } else if (m[8] !== undefined) {
        const d = new Date(yr, mo - 1, dy, +m[8], +m[9], +m[10]);
        if (isValidCreationDate(d)) {
          return { date: d, source: 'file name' };
        }
      } else {
        // Also check HHMM without separator after date (e.g. 2023-05-14_1530.jpg)
        const hmOnly = fileName.match(
          /(?:^|[^\d])(19\d\d|20\d\d)[-_.]?(0[1-9]|1[0-2])[-_.]?(0[1-9]|[12]\d|3[01])[-_. T]+([01]\d|2[0-3])([0-5]\d)(?:[^\d]|$)/
        );
        if (hmOnly && +hmOnly[1] === yr && +hmOnly[2] === mo && +hmOnly[3] === dy) {
          const d = new Date(yr, mo - 1, dy, +hmOnly[4], +hmOnly[5], 0);
          if (isValidCreationDate(d)) {
            return { date: d, source: 'file name' };
          }
        }
        const lm = lastModified ? new Date(lastModified) : null;
        const sameDay = lm && lm.getFullYear() === yr && lm.getMonth() === mo - 1 && lm.getDate() === dy;
        const d = sameDay && lm ? lm : new Date(yr, mo - 1, dy, 12, 0, 0);
        if (isValidCreationDate(d)) {
          return { date: d, source: 'file name' };
        }
      }
    }
  }

  // 4) Unambiguous DD-MM-YYYY (when day > 12, e.g. IMG_25-05-2023_15-30-22.jpg)
  const dmy = fileName.match(
    /(?:^|[^\d])(1[3-9]|2\d|3[01])[-_.](0[1-9]|1[0-2])[-_.](19\d\d|20\d\d)(?:[-_. T]+(\d{1,2})[-_.:]([0-5]\d)(?:[-_.:]([0-5]\d))?)?(?:[^\d]|$)/
  );
  if (dmy) {
    const dy = +dmy[1];
    const mo = +dmy[2];
    const yr = +dmy[3];
    if (isValidYmd(yr, mo, dy)) {
      const hh = dmy[4] !== undefined ? Number(dmy[4]) : 12;
      const mm = dmy[5] !== undefined ? Number(dmy[5]) : 0;
      const ss = dmy[6] !== undefined ? Number(dmy[6]) : 0;
      if (hh <= 23) {
        const d = new Date(yr, mo - 1, dy, hh, mm, ss);
        if (isValidCreationDate(d)) {
          return { date: d, source: 'file name' };
        }
      }
    }
  }

  // 5) 13-digit Unix millisecond timestamp in phone/messaging filenames (e.g. FB_IMG_1723749779123.jpg, wx_camera_...)
  const msMatch = fileName.match(/(?:^|[^\d])(1[2-9]\d{11})(?:[^\d]|$)/);
  if (msMatch) {
    const epochMs = Number(msMatch[1]);
    if (epochMs >= 1262304000000 && epochMs <= Date.now() + TWO_DAYS_MS) {
      return {
        date: new Date(epochMs),
        source: 'file name timestamp',
      };
    }
  }

  // 6) 10-digit Unix second timestamp in filenames (skip Snapchat numeric IDs, which are not Unix timestamps)
  if (!/snapchat[-_]/i.test(fileName)) {
    const secMatch = fileName.match(/(?:^|[^\d])(1[1-9]\d{8})(?:[^\d]|$)/);
    if (secMatch) {
      const epochMs = Number(secMatch[1]) * 1000;
      if (epochMs >= 1104537600000 && epochMs <= Date.now() + TWO_DAYS_MS) {
        return {
          date: new Date(epochMs),
          source: 'file name timestamp',
        };
      }
    }
  }

  return null;
}

export async function extractExifAndDate(
  file: File
): Promise<{ date: Date; source: string; exif: ExifMetadata }> {
  const exif: ExifMetadata = {
    originalFileName: file.name,
    originalMimeType: file.type || (isVideoFile(file) ? 'video/mp4' : 'image/jpeg'),
    originalLastModified: file.lastModified || Date.now(),
    hasEmbeddedMetadata: false,
    dateParserVersion: DATE_PARSER_VERSION,
  };

  try {
    const sliceSize = Math.min(file.size, 2_097_152);
    const buf = await file.slice(0, sliceSize).arrayBuffer();
    const b = new DataView(buf);

    // 1. JPEG APP1 (EXIF & XMP) & APP13 (IPTC Date/Time Created), dynamically reading oversized segments
    if (b.byteLength > 12 && b.getUint16(0) === 0xffd8) {
      let o = 2;
      let exifDate: Date | null = null;
      let xmpDate: Date | null = null;
      let iptcDate: Date | null = null;

      while (o + 4 <= file.size && o < 8_388_608) {
        const markerBuf =
          o + 4 <= b.byteLength
            ? new DataView(buf, o, 4)
            : new DataView(await file.slice(o, o + 4).arrayBuffer());
        const b0 = markerBuf.getUint8(0);
        let b1 = markerBuf.getUint8(1);
        if (b0 !== 0xff) {
          o++;
          continue;
        }
        while (b1 === 0xff && o + 2 < file.size) {
          o++;
          const nextB =
            o + 1 < b.byteLength
              ? b.getUint8(o + 1)
              : new DataView(await file.slice(o + 1, o + 2).arrayBuffer()).getUint8(0);
          b1 = nextB;
        }
        const marker = (0xff << 8) | b1;
        if (marker === 0xffda || marker === 0xffd9) break; // SOS or EOI
        if (marker === 0xff01 || (marker >= 0xffd0 && marker <= 0xffd8)) {
          o += 2;
          continue;
        }
        const len =
          o + 4 <= b.byteLength
            ? b.getUint16(o + 2)
            : new DataView(await file.slice(o + 2, o + 4).arrayBuffer()).getUint16(0);
        if (len < 2) break;

        if ((marker === 0xffe1 || marker === 0xffed) && o + 2 + len <= file.size && len <= 1_048_576) {
          const segBuf =
            o + 2 + len <= b.byteLength
              ? buf.slice(o + 4, o + 2 + len)
              : await file.slice(o + 4, o + 2 + len).arrayBuffer();
          const sv = new DataView(segBuf);

          if (marker === 0xffe1 && segBuf.byteLength > 6) {
            if (sv.getUint32(0) === 0x45786966) {
              exif.hasEmbeddedMetadata = true;
              const d = parseTiffMetadata(sv, 6, exif);
              if (d && !exifDate) exifDate = d;
            } else {
              const sig = readAscii(sv, 0, Math.min(29, segBuf.byteLength));
              if (sig.includes('ns.adobe.com/xap') || sig.includes('http://ns.adobe.com')) {
                exif.hasEmbeddedMetadata = true;
                const xmpText = new TextDecoder().decode(new Uint8Array(segBuf));
                const xd = parseXmpDate(xmpText);
                if (xd && !xmpDate) xmpDate = xd;
              }
            }
          } else if (marker === 0xffed && !iptcDate) {
            const id = parseIptcCreationDate(new Uint8Array(segBuf));
            if (id) {
              exif.hasEmbeddedMetadata = true;
              iptcDate = id;
            }
          }
        }
        o += 2 + len;
      }

      if (exifDate) return { date: exifDate, source: 'EXIF DateTimeOriginal', exif };
      if (xmpDate) return { date: xmpDate, source: 'XMP metadata', exif };
      if (iptcDate) return { date: iptcDate, source: 'IPTC DateCreated', exif };

      const fallbackJpg = scanBufferForExifOrXmp(buf, exif);
      if (fallbackJpg) return { date: fallbackJpg.date, source: fallbackJpg.source, exif };
    }

    // 2. PNG eXIf / XMP / Creation Time / tIME chunks (jumps across IDAT chunks anywhere in the file)
    if (b.byteLength > 16 && b.getUint32(0) === 0x89504e47) {
      let o = 8;
      let steps = 0;
      let pngTimeChunk: Date | null = null;
      while (o + 12 <= file.size && steps < 512) {
        steps++;
        const hdrBuf = await file.slice(o, o + 8).arrayBuffer();
        if (hdrBuf.byteLength < 8) break;
        const hv = new DataView(hdrBuf);
        const chunkLen = hv.getUint32(0);
        const type = readAscii(hv, 4, 4);
        if (!type) break;

        if (type === 'eXIf' && o + 8 + chunkLen <= file.size && chunkLen <= 524288) {
          exif.hasEmbeddedMetadata = true;
          const chunkBuf = await file.slice(o + 8, o + 8 + chunkLen).arrayBuffer();
          const cv = new DataView(chunkBuf);
          const tiffOff = chunkLen >= 6 && readAscii(cv, 0, 4) === 'Exif' ? 6 : 0;
          const d = parseTiffMetadata(cv, tiffOff, exif);
          if (d) return { date: d, source: 'PNG eXIf metadata', exif };
        } else if ((type === 'iTXt' || type === 'tEXt') && o + 8 + chunkLen <= file.size && chunkLen <= 524288) {
          const chunkBuf = await file.slice(o + 8, o + 8 + chunkLen).arrayBuffer();
          const text = new TextDecoder().decode(new Uint8Array(chunkBuf));
          if (text.includes('ns.adobe.com') || text.includes('DateCreated') || text.includes('CreateDate') || text.includes('DateTimeOriginal')) {
            exif.hasEmbeddedMetadata = true;
            const xd = parseXmpDate(text);
            if (xd) return { date: xd, source: 'PNG XMP metadata', exif };
          }
          const ct = parsePngCreationTimeText(text);
          if (ct) {
            exif.hasEmbeddedMetadata = true;
            return { date: ct, source: 'PNG Creation Time', exif };
          }
        } else if (type === 'tIME' && chunkLen === 7 && o + 15 <= file.size) {
          const tBuf = await file.slice(o + 8, o + 15).arrayBuffer();
          const tv = new DataView(tBuf);
          const yr = tv.getUint16(0, false);
          const mo = tv.getUint8(2);
          const dy = tv.getUint8(3);
          const hh = tv.getUint8(4);
          const mm = tv.getUint8(5);
          const ss = tv.getUint8(6);
          if (isValidYmd(yr, mo, dy) && hh <= 23 && mm <= 59 && ss <= 59) {
            const d = new Date(Date.UTC(yr, mo - 1, dy, hh, mm, ss));
            if (isValidCreationDate(d)) {
              pngTimeChunk = d;
            }
          }
        }
        if (type === 'IEND') break;
        o += 12 + chunkLen;
      }
      if (pngTimeChunk) {
        exif.hasEmbeddedMetadata = true;
        return { date: pngTimeChunk, source: 'PNG tIME metadata', exif };
      }
    }

    // 3. WebP RIFF EXIF / XMP chunks (walks full file so trailing metadata chunks are never missed)
    if (
      b.byteLength > 20 &&
      readAscii(b, 0, 4) === 'RIFF' &&
      readAscii(b, 8, 4) === 'WEBP'
    ) {
      let o = 12;
      let steps = 0;
      let webpXmp: Date | null = null;
      while (o + 8 <= file.size && steps < 256) {
        steps++;
        const hdrBuf =
          o + 8 <= b.byteLength
            ? buf.slice(o, o + 8)
            : await file.slice(o, o + 8).arrayBuffer();
        if (hdrBuf.byteLength < 8) break;
        const hv = new DataView(hdrBuf);
        const chunkId = readAscii(hv, 0, 4);
        const chunkSize = hv.getUint32(4, true);
        if (chunkId === 'EXIF' && o + 8 + chunkSize <= file.size && chunkSize <= 1_048_576) {
          exif.hasEmbeddedMetadata = true;
          const chunkBuf =
            o + 8 + chunkSize <= b.byteLength
              ? buf.slice(o + 8, o + 8 + chunkSize)
              : await file.slice(o + 8, o + 8 + chunkSize).arrayBuffer();
          const cv = new DataView(chunkBuf);
          const tiffOff = chunkSize >= 6 && readAscii(cv, 0, 4) === 'Exif' ? 6 : 0;
          const d = parseTiffMetadata(cv, tiffOff, exif);
          if (d) return { date: d, source: 'WebP EXIF metadata', exif };
        } else if (chunkId === 'XMP ' && o + 8 + chunkSize <= file.size && chunkSize <= 1_048_576) {
          exif.hasEmbeddedMetadata = true;
          const chunkBuf =
            o + 8 + chunkSize <= b.byteLength
              ? buf.slice(o + 8, o + 8 + chunkSize)
              : await file.slice(o + 8, o + 8 + chunkSize).arrayBuffer();
          const text = new TextDecoder().decode(new Uint8Array(chunkBuf));
          const xd = parseXmpDate(text);
          if (xd && !webpXmp) webpXmp = xd;
        }
        o += 8 + chunkSize + (chunkSize % 2);
      }
      if (webpXmp) return { date: webpXmp, source: 'WebP XMP metadata', exif };
    }

    // 4a. Matroska / WebM EBML DateUTC
    if (b.byteLength > 32 && b.getUint32(0, false) === 0x1a45dfa3) {
      const mkvDt = parseMatroskaCreationDate(buf);
      if (mkvDt) {
        exif.hasEmbeddedMetadata = true;
        return { date: mkvDt, source: 'Video creation metadata', exif };
      }
    }

    // 4b. AVI RIFF LIST/INFO/IDIT creation date
    if (b.byteLength > 20 && readAscii(b, 0, 4) === 'RIFF' && readAscii(b, 8, 4) === 'AVI') {
      const aviDt = parseAviCreationDate(buf);
      if (aviDt) {
        exif.hasEmbeddedMetadata = true;
        return { date: aviDt, source: 'Video creation metadata', exif };
      }
    }

    // 4c. GIF embedded XMP block
    if (b.byteLength > 14 && (readAscii(b, 0, 6) === 'GIF89a' || readAscii(b, 0, 6) === 'GIF87a')) {
      const gifScan = scanBufferForExifOrXmp(buf, exif);
      if (gifScan) return { date: gifScan.date, source: gifScan.source, exif };
    }

    // 4d. ISOBMFF containers: QuickTime/MP4/MOV videos AND HEIC/HEIF/AVIF photos
    const isIsoContainer = b.byteLength > 12 && readAscii(b, 4, 4) === 'ftyp';
    if (isIsoContainer || isVideoFile(file)) {
      const ftypBrand = isIsoContainer ? readAscii(b, 8, 4).toLowerCase() : '';
      const isHeifImage =
        /^(heic|heix|hevc|hevx|mif1|msf1|avif|avis)$/i.test(ftypBrand) ||
        /\.(heic|heif|avif)$/i.test(file.name);

      // Walk top-level boxes so we jump past multi-gigabyte mdat to find moov or meta
      const boxes = await readIsobmffBoxes(file, new Set(['moov', 'meta', 'uuid']));

      for (const box of boxes) {
        if (isHeifImage || box.type === 'meta') {
          const readLen = Math.min(box.size, 1_572_864);
          const boxBuf = await file.slice(box.offset, box.offset + readLen).arrayBuffer();

          if (box.type === 'meta') {
            const exifLocs = parseHeifExifItemLocation(boxBuf);
            for (const loc of exifLocs) {
              if (loc.offset + loc.length <= file.size) {
                const itemBuf = await file.slice(loc.offset, loc.offset + loc.length).arrayBuffer();
                if (itemBuf.byteLength > 12) {
                  const iv = new DataView(itemBuf);
                  const relTiff = iv.getUint32(0, false);
                  const tiffCandidate = 4 + relTiff;
                  if (tiffCandidate + 8 <= itemBuf.byteLength) {
                    const e = iv.getUint16(tiffCandidate);
                    if (e === 0x4949 || e === 0x4d4d) {
                      exif.hasEmbeddedMetadata = true;
                      const d = parseTiffMetadata(iv, tiffCandidate, exif);
                      if (d) {
                        return {
                          date: d,
                          source: isHeifImage ? 'HEIC EXIF metadata' : 'EXIF DateTimeOriginal',
                          exif,
                        };
                      }
                    }
                  }
                  const itemScan = scanBufferForExifOrXmp(itemBuf, exif);
                  if (itemScan) {
                    return {
                      date: itemScan.date,
                      source: isHeifImage ? 'HEIC EXIF metadata' : itemScan.source,
                      exif,
                    };
                  }
                }
              }
            }
          }

          const ex = scanBufferForExifOrXmp(boxBuf, exif);
          if (ex) {
            return {
              date: ex.date,
              source: isHeifImage ? 'HEIC EXIF metadata' : ex.source,
              exif,
            };
          }
        }
        if (box.type === 'moov') {
          const readLen = Math.min(box.size, 4_194_304);
          const moovBuf = await file.slice(box.offset, box.offset + readLen).arrayBuffer();
          const dt = parseQuickTimeContainerDate(moovBuf);
          if (dt) {
            exif.hasEmbeddedMetadata = true;
            return { date: dt, source: 'Video creation metadata', exif };
          }
        }
      }

      // Fallback structured scan for HEIF images without a clean top-level meta hit
      if (isHeifImage) {
        const headScan = scanBufferForExifOrXmp(buf, exif);
        if (headScan) return { date: headScan.date, source: 'HEIC EXIF metadata', exif };
        if (file.size > sliceSize) {
          const tailStart = Math.max(0, file.size - Math.min(file.size, 2_097_152));
          const tailBuf = await file.slice(tailStart, file.size).arrayBuffer();
          const tailScan = scanBufferForExifOrXmp(tailBuf, exif);
          if (tailScan) return { date: tailScan.date, source: 'HEIC EXIF metadata', exif };
        }
      }
    }

    // 5. Generic TIFF/DNG/RAW/embedded EXIF fallback scan (images only, avoids scanning video mdat)
    if (!isVideoFile(file)) {
      const genericScan = scanBufferForExifOrXmp(buf, exif);
      if (genericScan) return { date: genericScan.date, source: genericScan.source, exif };
    }
  } catch {
    // ignore malformed EXIF/XMP/MP4/MKV blocks
  }

  // 6. Accurate phone / camera / app filename creation date parser
  const fromName = parseFilenameDate(file.name, file.lastModified);
  if (fromName) {
    return { date: fromName.date, source: fromName.source, exif };
  }

  // 7. Fallback to original filesystem lastModified timestamp
  return {
    date: file.lastModified ? new Date(file.lastModified) : new Date(),
    source: 'file lastModified',
    exif,
  };
}

async function decodeImageSource(
  blob: Blob,
  resizeOpts?: { maxDim?: number; knownWidth?: number; knownHeight?: number }
): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    try {
      let opts: ImageBitmapOptions | undefined;
      if (
        resizeOpts?.maxDim &&
        resizeOpts.knownWidth &&
        resizeOpts.knownHeight &&
        Math.max(resizeOpts.knownWidth, resizeOpts.knownHeight) > resizeOpts.maxDim
      ) {
        const scale = resizeOpts.maxDim / Math.max(resizeOpts.knownWidth, resizeOpts.knownHeight);
        opts = {
          resizeWidth: Math.max(1, Math.round(resizeOpts.knownWidth * scale)),
          resizeHeight: Math.max(1, Math.round(resizeOpts.knownHeight * scale)),
          resizeQuality: 'low',
        };
      }
      const bitmap = opts ? await createImageBitmap(blob, opts) : await createImageBitmap(blob);
      return {
        source: bitmap,
        width: resizeOpts?.knownWidth || bitmap.width,
        height: resizeOpts?.knownHeight || bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // fallback to HTMLImageElement
    }
  }
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.src = url;
  await img.decode();
  return {
    source: img,
    width: img.naturalWidth || 1600,
    height: img.naturalHeight || 1200,
    cleanup: () => URL.revokeObjectURL(url),
  };
}

async function canvasToBestBlob(
  canvas: HTMLCanvasElement,
  quality: number,
  preferWebp = true
): Promise<{ blob: Blob; format: string }> {
  const toBlob = (mime: string, q: number) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), mime, q));

  if (preferWebp) {
    const webp = await toBlob('image/webp', quality);
    if (webp && webp.type === 'image/webp' && webp.size > 0) {
      return { blob: webp, format: 'WebP' };
    }
  }
  const jpeg = await toBlob('image/jpeg', quality);
  if (jpeg) return { blob: jpeg, format: 'JPEG' };
  const png = await toBlob('image/png', 1);
  return { blob: png || new Blob(), format: 'PNG' };
}

export interface CompressionResult {
  width: number;
  height: number;
  aspectRatio: number;
  originalSize: number;
  compressedSize: number;
  compressionRatio: number;
  compressionMs: number;
  format: string;
  compressedFormat: string;
  duration?: number;
  displayBlob: Blob;
  thumbBlob: Blob;
  origBlob: Blob;
  colorTags?: string[];
  dHash?: string;
}

const PRESET_CONFIG: Record<CompressionPreset, { maxDim: number; quality: number }> = {
  balanced: { maxDim: 2048, quality: 0.84 },
  compact: { maxDim: 1440, quality: 0.72 },
  lossless: { maxDim: 4096, quality: 0.94 },
};

function computeColorTagsFromCanvas(srcCanvas: HTMLCanvasElement, aspect: number): string[] {
  const c = document.createElement('canvas');
  c.width = 24;
  c.height = 24;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];
  ctx.drawImage(srcCanvas, 0, 0, 24, 24);
  const d = ctx.getImageData(0, 0, 24, 24).data;
  const hb = new Array<number>(8).fill(0);
  let L = 0;
  let S = 0;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i] / 255;
    const g = d[i + 1] / 255;
    const b = d[i + 2] / 255;
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    const df = mx - mn;
    L += mx;
    S += mx ? df / mx : 0;
    if (df > 0.15 && mx > 0.2) {
      const h =
        (mx === r ? ((g - b) / df + 6) % 6 : mx === g ? (b - r) / df + 2 : (r - g) / df + 4) * 60;
      const bucket =
        h < 15 || h >= 345
          ? 0
          : h < 45
          ? 1
          : h < 70
          ? 2
          : h < 165
          ? 3
          : h < 195
          ? 4
          : h < 255
          ? 5
          : h < 290
          ? 6
          : 7;
      hb[bucket] += df;
    }
  }
  const n = d.length / 4;
  const names = ['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink'];
  const tags: string[] = [];
  L /= n;
  S /= n;
  if (S < 0.12) tags.push('monochrome');
  else {
    const m = Math.max(...hb);
    if (m > 0) tags.push(names[hb.indexOf(m)]);
  }
  if (L < 0.3) tags.push('dark');
  else if (L > 0.72) tags.push('bright');
  tags.push(aspect > 1.15 ? 'landscape' : aspect < 0.87 ? 'portrait' : 'square');
  return tags;
}

function computeDHashFromCanvas(srcCanvas: HTMLCanvasElement): string {
  const c = document.createElement('canvas');
  c.width = 9;
  c.height = 8;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '';
  ctx.drawImage(srcCanvas, 0, 0, 9, 8);
  const d = ctx.getImageData(0, 0, 9, 8).data;
  let hash = '';
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const a = y * 36 + x * 4;
      const b = a + 4;
      const la = d[a] * 0.3 + d[a + 1] * 0.6 + d[a + 2] * 0.1;
      const lb = d[b] * 0.3 + d[b + 1] * 0.6 + d[b + 2] * 0.1;
      hash += la > lb ? '1' : '0';
    }
  }
  return hash.split('1').length - 1 < 6 ? '' : hash;
}

export async function compressImagePipeline(
  origBlob: Blob,
  preset: CompressionPreset = 'balanced',
  fileName = 'image.jpg',
  options?: { fastSkipDisplay?: boolean; maxDecodeDim?: number; knownWidth?: number; knownHeight?: number }
): Promise<CompressionResult> {
  const t0 = performance.now();
  const decoded = await decodeImageSource(
    origBlob,
    options?.fastSkipDisplay && options?.maxDecodeDim
      ? {
          maxDim: options.maxDecodeDim,
          knownWidth: options.knownWidth,
          knownHeight: options.knownHeight,
        }
      : undefined
  );
  const { source, width, height, cleanup } = decoded;
  const aspectRatio = width / Math.max(1, height);
  const origFormat = (origBlob.type.split('/')[1] || fileName.split('.').pop() || 'IMG')
    .toUpperCase()
    .replace('JPEG', 'JPG');

  try {
    const cfg = PRESET_CONFIG[preset];
    const fast = Boolean(options?.fastSkipDisplay);

    // 1. Fast Thumbnail (380px in fast bulk mode, 480px otherwise)
    const maxThumb = fast ? 380 : 480;
    const thumbScale = Math.min(1, maxThumb / Math.max(width, height));
    const tw = Math.max(1, Math.round(width * thumbScale));
    const th = Math.max(1, Math.round(height * thumbScale));
    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.width = tw;
    thumbCanvas.height = th;
    const tCtx = thumbCanvas.getContext('2d');
    if (tCtx) {
      tCtx.imageSmoothingEnabled = true;
      tCtx.imageSmoothingQuality = fast ? 'medium' : 'high';
      tCtx.drawImage(source, 0, 0, tw, th);
    }

    // Compute colorTags & dHash directly from the already-drawn canvas (avoids 2 extra image decodes)
    let colorTags: string[] = [];
    let dHash = '';
    try {
      colorTags = computeColorTagsFromCanvas(thumbCanvas, aspectRatio);
      dHash = computeDHashFromCanvas(thumbCanvas);
    } catch {
      // ignore tainted canvas errors
    }

    const { blob: thumbBlob } = await canvasToBestBlob(thumbCanvas, fast ? 0.72 : 0.76, true);

    // 2. Display Asset — skip expensive full-res re-encoding in fast bulk mode or for already-compact files
    let displayBlob = origBlob;
    let compressedFormat = origFormat;

    const alreadyCompactWeb =
      (origFormat === 'JPG' || origFormat === 'WEBP' || origFormat === 'PNG') &&
      origBlob.size <= 1_800_000;

    if (
      fast ||
      (preset === 'lossless' && origBlob.size <= 3_500_000) ||
      (preset === 'balanced' && alreadyCompactWeb && Math.max(width, height) <= cfg.maxDim)
    ) {
      displayBlob = origBlob;
      compressedFormat = origFormat;
    } else {
      const dispScale = Math.min(1, cfg.maxDim / Math.max(width, height));
      const dw = Math.max(1, Math.round(width * dispScale));
      const dh = Math.max(1, Math.round(height * dispScale));
      const dispCanvas = document.createElement('canvas');
      dispCanvas.width = dw;
      dispCanvas.height = dh;
      const dCtx = dispCanvas.getContext('2d');
      if (dCtx) {
        dCtx.imageSmoothingEnabled = true;
        dCtx.imageSmoothingQuality = 'high';
        dCtx.drawImage(source, 0, 0, dw, dh);
      }
      const candidate = await canvasToBestBlob(dispCanvas, cfg.quality, true);
      if (candidate.blob.size > 0 && (candidate.blob.size < origBlob.size || dispScale < 1)) {
        displayBlob = candidate.blob;
        compressedFormat = candidate.format;
      }
    }

    const compressionMs = Math.max(1, Math.round(performance.now() - t0));
    const ratio = origBlob.size > 0 ? Math.max(0, 1 - displayBlob.size / origBlob.size) : 0;

    // Release thumbnail canvas backing memory immediately (critical for 4000+ photos on Android)
    thumbCanvas.width = 0;
    thumbCanvas.height = 0;

    return {
      width,
      height,
      aspectRatio,
      originalSize: origBlob.size,
      compressedSize: displayBlob.size,
      compressionRatio: ratio,
      compressionMs,
      format: origFormat,
      compressedFormat,
      displayBlob,
      thumbBlob,
      origBlob,
      colorTags,
      dHash,
    };
  } finally {
    cleanup();
  }
}

export async function processVideoFile(
  file: File
): Promise<CompressionResult & { duration?: number }> {
  const t0 = performance.now();
  const ext = (file.name.split('.').pop() || file.type.split('/')[1] || 'MP4')
    .toUpperCase()
    .replace('QUICKTIME', 'MOV')
    .replace('X-MATROSKA', 'MKV');

  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.preload = 'metadata';
  video.muted = true;
  video.playsInline = true;
  video.src = url;

  let width = 1280;
  let height = 720;
  let duration: number | undefined;

  try {
    await new Promise<void>((resolve) => {
      const timeout = window.setTimeout(resolve, 4000);
      const done = () => {
        window.clearTimeout(timeout);
        resolve();
      };
      video.onloadedmetadata = () => {
        width = video.videoWidth || 1280;
        height = video.videoHeight || 720;
        if (Number.isFinite(video.duration) && video.duration > 0) {
          duration = Math.round(video.duration);
        }
        const seekTarget =
          Number.isFinite(video.duration) && video.duration > 0.25
            ? Math.min(0.4, video.duration * 0.1)
            : 0;
        if (seekTarget > 0) {
          video.onseeked = done;
          video.currentTime = seekTarget;
        } else {
          video.onloadeddata = done;
        }
      };
      video.onerror = done;
    });
  } catch {
    // fallback if metadata fails
  }

  let thumbBlob: Blob;
  try {
    const thumbScale = Math.min(1, 480 / Math.max(width, height));
    const tw = Math.max(16, Math.round(width * thumbScale));
    const th = Math.max(16, Math.round(height * thumbScale));
    const canvas = document.createElement('canvas');
    canvas.width = tw;
    canvas.height = th;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      if (video.readyState >= 2) {
        ctx.drawImage(video, 0, 0, tw, th);
      } else {
        ctx.fillStyle = '#181c22';
        ctx.fillRect(0, 0, tw, th);
      }
    }
    const res = await canvasToBestBlob(canvas, 0.78, true);
    thumbBlob = res.blob;
  } finally {
    URL.revokeObjectURL(url);
  }

  return {
    width,
    height,
    aspectRatio: width / Math.max(1, height),
    originalSize: file.size,
    compressedSize: file.size,
    compressionRatio: 0,
    compressionMs: Math.max(1, Math.round(performance.now() - t0)),
    format: ext,
    compressedFormat: ext,
    displayBlob: file,
    thumbBlob,
    origBlob: file,
    duration,
  };
}

export async function blobToDataUrl(blob: Blob, maxDim = 960): Promise<string> {
  const decoded = await decodeImageSource(blob);
  try {
    const scale = Math.min(1, maxDim / Math.max(decoded.width, decoded.height));
    const w = Math.max(1, Math.round(decoded.width * scale));
    const h = Math.max(1, Math.round(decoded.height * scale));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (ctx) ctx.drawImage(decoded.source, 0, 0, w, h);
    return c.toDataURL('image/jpeg', 0.82);
  } finally {
    decoded.cleanup();
  }
}

export async function computeColorTags(src: string, aspect: number): Promise<string[]> {
  const img = new Image();
  img.src = src;
  await img.decode().catch(() => {});
  if (!img.naturalWidth) return [];
  const c = document.createElement('canvas');
  c.width = 24;
  c.height = 24;
  const ctx = c.getContext('2d');
  if (!ctx) return [];
  ctx.drawImage(img, 0, 0, 24, 24);
  const d = ctx.getImageData(0, 0, 24, 24).data;
  const hb = new Array<number>(8).fill(0);
  let L = 0;
  let S = 0;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i] / 255;
    const g = d[i + 1] / 255;
    const b = d[i + 2] / 255;
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    const df = mx - mn;
    L += mx;
    S += mx ? df / mx : 0;
    if (df > 0.15 && mx > 0.2) {
      const h =
        (mx === r ? ((g - b) / df + 6) % 6 : mx === g ? (b - r) / df + 2 : (r - g) / df + 4) * 60;
      const bucket =
        h < 15 || h >= 345
          ? 0
          : h < 45
          ? 1
          : h < 70
          ? 2
          : h < 165
          ? 3
          : h < 195
          ? 4
          : h < 255
          ? 5
          : h < 290
          ? 6
          : 7;
      hb[bucket] += df;
    }
  }
  const n = d.length / 4;
  const names = ['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink'];
  const tags: string[] = [];
  L /= n;
  S /= n;
  if (S < 0.12) tags.push('monochrome');
  else {
    const m = Math.max(...hb);
    if (m > 0) tags.push(names[hb.indexOf(m)]);
  }
  if (L < 0.3) tags.push('dark');
  else if (L > 0.72) tags.push('bright');
  tags.push(aspect > 1.15 ? 'landscape' : aspect < 0.87 ? 'portrait' : 'square');
  return tags;
}

export async function computeDHash(src: string): Promise<string> {
  const img = new Image();
  img.src = src;
  await img.decode().catch(() => {});
  if (!img.naturalWidth) return '';
  const c = document.createElement('canvas');
  c.width = 9;
  c.height = 8;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  ctx.drawImage(img, 0, 0, 9, 8);
  const d = ctx.getImageData(0, 0, 9, 8).data;
  let hash = '';
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const a = y * 36 + x * 4;
      const b = a + 4;
      const la = d[a] * 0.3 + d[a + 1] * 0.6 + d[a + 2] * 0.1;
      const lb = d[b] * 0.3 + d[b + 1] * 0.6 + d[b + 2] * 0.1;
      hash += la > lb ? '1' : '0';
    }
  }
  return hash.split('1').length - 1 < 6 ? '' : hash;
}

export const GENERATED_STARTER_FILENAMES = new Set<string>([
  'glass-pavilion-4k.png',
  'coastal-horizon-uhd.png',
  'emerald-pcb-macro.png',
  'crosswalk-rain-study.png',
  'alpine-ridge-dawn.png',
  'botanical-monograph.png',
]);

export function createDefaultProfiles(): UserProfile[] {
  return [
    {
      id: 'profile-1',
      name: 'Bill Mercer',
      handle: '@billmercer',
      role: 'Owner',
      location: 'Seattle, WA',
      bio: 'Personal high-resolution photo & video gallery.',
      avatarPhotoId: null,
      coverPhotoId: null,
      isMainOpenerDefault: true,
      compressionPreset: 'balanced',
      createdAt: Date.now() - 86400000 * 30,
    },
    {
      id: 'profile-2',
      name: 'Elena Vance',
      handle: '@elenavance',
      role: 'Editorial Portrait & Film',
      location: 'Lisbon, PT',
      bio: 'High-contrast street light, rain reflections, and medium-format portrait studies.',
      avatarPhotoId: null,
      coverPhotoId: null,
      isMainOpenerDefault: true,
      compressionPreset: 'lossless',
      createdAt: Date.now() - 86400000 * 14,
    },
    {
      id: 'profile-3',
      name: 'Marcus Sato',
      handle: '@marcussato',
      role: 'Alpine Field Researcher',
      location: 'Nagano, JP',
      bio: 'High-altitude ridge panoramas, botanical macro studies, and compressed field dispatches.',
      avatarPhotoId: null,
      coverPhotoId: null,
      isMainOpenerDefault: true,
      compressionPreset: 'compact',
      createdAt: Date.now() - 86400000 * 5,
    },
  ];
}
