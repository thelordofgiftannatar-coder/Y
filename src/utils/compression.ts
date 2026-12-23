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

function readAscii(view: DataView, offset: number, length: number): string {
  let out = '';
  for (let i = 0; i < length && offset + i < view.byteLength; i++) {
    const code = view.getUint8(offset + i);
    if (code === 0) break;
    out += String.fromCharCode(code);
  }
  return out.trim();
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
    const count = Math.min(g2(i), 250);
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
  if (ifd0[0x8825]) {
    const gpsIfd = rd(tiffStart + ifd0[0x8825].valOffset);
    const readDms = (tag?: { valOffset: number }) => {
      if (!tag) return null;
      const off = tiffStart + tag.valOffset;
      if (off < 0 || off + 24 > b.byteLength) return null;
      const d = g4(off) / (g4(off + 4) || 1);
      const m = g4(off + 8) / (g4(off + 12) || 1);
      const s = g4(off + 16) / (g4(off + 20) || 1);
      if (Number.isNaN(d) || Number.isNaN(m) || Number.isNaN(s)) return null;
      return d + m / 60 + s / 3600;
    };
    const latRef = readTagAscii(gpsIfd[0x0001]);
    const latVal = readDms(gpsIfd[0x0002]);
    const lngRef = readTagAscii(gpsIfd[0x0003]);
    const lngVal = readDms(gpsIfd[0x0004]);
    if (latVal !== null && lngVal !== null) {
      exif.lat = Number((latRef === 'S' ? -latVal : latVal).toFixed(6));
      exif.lng = Number((lngRef === 'W' ? -lngVal : lngVal).toFixed(6));
    }
  }

  const subSec = readTagAscii(exIfd[0x9291] || exIfd[0x9292] || exIfd[0x9290]);
  if (subSec) exif.subSec = subSec;
  const offsetTime = readTagAscii(exIfd[0x9011] || exIfd[0x9010]);
  if (offsetTime) exif.offsetTime = offsetTime;

  const maxYear = new Date().getFullYear() + 1;
  for (const tag of [exIfd[0x9003], exIfd[0x9004], ifd0[0x0132]]) {
    const candidate = readTagAscii(tag);
    if (!candidate) continue;
    const q = candidate.match(/(\d{4})[-:/](\d{1,2})[-:/](\d{1,2})[T\s]+(\d{1,2}):(\d{1,2}):(\d{1,2})/);
    if (q) {
      const yr = Number(q[1]);
      const mo = Number(q[2]);
      const dy = Number(q[3]);
      if (yr >= 1990 && yr <= maxYear && mo >= 1 && mo <= 12 && dy >= 1 && dy <= 31) {
        exif.dateTimeOriginal = candidate;
        const ms = subSec ? Number(subSec.slice(0, 3).padEnd(3, '0')) || 0 : 0;
        const parsed = new Date(yr, mo - 1, dy, +q[4], +q[5], +q[6], ms);
        if (!Number.isNaN(parsed.getTime())) return parsed;
      }
    }
  }
  return null;
}

function parseXmpDate(text: string): Date | null {
  const m = text.match(
    /(?:photoshop:DateCreated|xmp:CreateDate|exif:DateTimeOriginal|xmp:ModifyDate)["'>\s=]+(\d{4})[-:](\d{2})[-:](\d{2})[T ](\d{2}):(\d{2}):(\d{2})(?:\.(\d+))?(Z|[+-]\d{2}:?\d{2})?/i
  );
  if (!m) return null;
  const yr = +m[1];
  if (yr < 1990 || yr > new Date().getFullYear() + 1) return null;
  if (m[8]) {
    const tz = m[8].replace(/([+-]\d{2})(\d{2})$/, '$1:$2');
    const parsed = new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}${m[7] ? `.${m[7].slice(0, 3)}` : ''}${tz}`);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  const ms = m[7] ? Number(m[7].slice(0, 3).padEnd(3, '0')) || 0 : 0;
  const parsed = new Date(yr, +m[2] - 1, +m[3], +m[4], +m[5], +m[6], ms);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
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

  // 3) Embedded XMP fallback
  const text = new TextDecoder('latin1').decode(bytes);
  if (text.includes('DateCreated') || text.includes('DateTimeOriginal') || text.includes('CreateDate')) {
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
  const maxYear = new Date().getFullYear() + 1;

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
          if (yr >= 1990 && yr <= maxYear && mn >= 1 && mn <= 12 && d >= 1 && d <= 31) {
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
          hh = Number(m[1]);
          mm = Number(m[2]);
          ss = Number(m[3]);
          if (m[4]) {
            tzSuffix = `${m[4].slice(0, 3)}:${m[4].slice(3)}`;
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
      if (!Number.isNaN(d.getTime())) return d;
    }
    const d = new Date(y, mo - 1, dy, hh, mm, ss);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return null;
}

function parsePngCreationTimeText(text: string): Date | null {
  const idx = text.indexOf('Creation Time\0');
  if (idx === -1) return null;
  let val = text.slice(idx + 'Creation Time\0'.length);
  // iTXt may have compression flag/method/language/translated keyword null bytes
  if (val.length > 0 && val.charCodeAt(0) === 0) {
    const parts = val.split('\0');
    val = parts[parts.length - 1] || '';
  }
  val = val.replace(/\0.*$/, '').trim();
  if (!val) return null;
  const parsed = new Date(val);
  const maxYear = new Date().getFullYear() + 1;
  if (!Number.isNaN(parsed.getTime()) && parsed.getFullYear() >= 1990 && parsed.getFullYear() <= maxYear) {
    return parsed;
  }
  return null;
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
          let q = p + 12;
          let itemId = 0;
          if (iver === 2 && q + 8 <= p + isize) {
            itemId = view.getUint16(q, false);
            const itemType = readAscii(view, q + 4, 4);
            if (itemType === 'Exif') exifItemIds.add(itemId);
          } else if (iver === 3 && q + 10 <= p + isize) {
            itemId = view.getUint32(q, false);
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
  const itemCount =
    ver < 2
      ? view.getUint16(p, false)
      : view.getUint32(p, false);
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

function parseQuickTimeIsoCreationDate(buf: ArrayBuffer): Date | null {
  const text = new TextDecoder('latin1').decode(buf);
  const maxYear = new Date().getFullYear() + 1;
  const patterns = [
    /(?:creationdate|\xa9day|\xa9cdt|DateCreated|CreateDate)[\s\S]{0,180}?(\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)/i,
    /(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2}))/,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m) {
      const normalized = m[1]
        .replace(' ', 'T')
        .replace(/([+-]\d{2})(\d{2})$/, '$1:$2');
      const d = new Date(normalized);
      if (!Number.isNaN(d.getTime()) && d.getFullYear() >= 1995 && d.getFullYear() <= maxYear) {
        return d;
      }
    }
  }
  return null;
}

function parseQuickTimeAtomTimestamp(buf: ArrayBuffer, atomName: string): Date | null {
  const bytes = new Uint8Array(buf);
  const view = new DataView(buf);
  const macEpochOffsetMs = Date.UTC(1904, 0, 1, 0, 0, 0);
  const maxYear = new Date().getUTCFullYear() + 1;
  const a0 = atomName.charCodeAt(0);
  const a1 = atomName.charCodeAt(1);
  const a2 = atomName.charCodeAt(2);
  const a3 = atomName.charCodeAt(3);

  for (let i = 4; i + 20 < bytes.length; i++) {
    if (
      bytes[i] === a0 &&
      bytes[i + 1] === a1 &&
      bytes[i + 2] === a2 &&
      bytes[i + 3] === a3
    ) {
      const version = bytes[i + 4];
      // flags in FullBox are normally 0 (or small track flags on tkhd, <= 0x0f)
      const flagsHigh = bytes[i + 5];
      const flagsMid = bytes[i + 6];
      if (flagsHigh !== 0 || flagsMid !== 0) continue;

      if (version === 0 && i + 12 <= bytes.length) {
        const creationSecs = view.getUint32(i + 8, false);
        if (creationSecs > 2_800_000_000) {
          const d = new Date(macEpochOffsetMs + creationSecs * 1000);
          const yr = d.getUTCFullYear();
          if (yr >= 1995 && yr <= maxYear) return d;
        }
      } else if (version === 1 && i + 16 <= bytes.length) {
        const hi = view.getUint32(i + 8, false);
        const lo = view.getUint32(i + 12, false);
        const creationSecs = hi * 4294967296 + lo;
        if (creationSecs > 2_800_000_000) {
          const d = new Date(macEpochOffsetMs + creationSecs * 1000);
          const yr = d.getUTCFullYear();
          if (yr >= 1995 && yr <= maxYear) return d;
        }
      }
    }
  }
  return null;
}

function parseQuickTimeContainerDate(buf: ArrayBuffer): Date | null {
  return (
    parseQuickTimeIsoCreationDate(buf) ||
    parseQuickTimeAtomTimestamp(buf, 'mvhd') ||
    parseQuickTimeAtomTimestamp(buf, 'tkhd') ||
    parseQuickTimeAtomTimestamp(buf, 'mdhd')
  );
}

async function readIsobmffBoxes(
  file: File,
  targetTypes: Set<string>
): Promise<Array<{ type: string; offset: number; size: number; dataOffset: number }>> {
  const found: Array<{ type: string; offset: number; size: number; dataOffset: number }> = [];
  let offset = 0;
  let steps = 0;
  while (offset + 8 <= file.size && steps < 128) {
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

export async function extractExifAndDate(
  file: File
): Promise<{ date: Date; source: string; exif: ExifMetadata }> {
  const exif: ExifMetadata = {
    originalFileName: file.name,
    originalMimeType: file.type || (isVideoFile(file) ? 'video/mp4' : 'image/jpeg'),
    originalLastModified: file.lastModified || Date.now(),
    hasEmbeddedMetadata: false,
  };

  try {
    const sliceSize = Math.min(file.size, 2_097_152);
    const buf = await file.slice(0, sliceSize).arrayBuffer();
    const b = new DataView(buf);

    // 1. JPEG APP1 (EXIF & XMP) & APP13 (IPTC Date/Time Created), dynamically reading oversized segments
    if (b.byteLength > 12 && b.getUint16(0) === 0xffd8) {
      let o = 2;
      let parsedDate: Date | null = null;
      let parsedSource = '';
      let iptcDate: Date | null = null;

      while (o + 4 <= file.size && o < 8_388_608) {
        const markerBuf =
          o + 4 <= b.byteLength
            ? new DataView(buf, o, 4)
            : new DataView(await file.slice(o, o + 4).arrayBuffer());
        let b0 = markerBuf.getUint8(0);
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
              if (d && !parsedDate) {
                parsedDate = d;
                parsedSource = 'EXIF DateTimeOriginal';
              }
            } else {
              const sig = readAscii(sv, 0, Math.min(29, segBuf.byteLength));
              if (sig.includes('ns.adobe.com/xap') || sig.includes('http://ns.adobe.com')) {
                exif.hasEmbeddedMetadata = true;
                const xmpText = new TextDecoder().decode(new Uint8Array(segBuf));
                const xd = parseXmpDate(xmpText);
                if (xd && !parsedDate) {
                  parsedDate = xd;
                  parsedSource = 'XMP metadata';
                }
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

      if (parsedDate) {
        return { date: parsedDate, source: parsedSource, exif };
      }
      if (iptcDate) {
        return { date: iptcDate, source: 'IPTC DateCreated', exif };
      }

      const fallbackJpg = scanBufferForExifOrXmp(buf, exif);
      if (fallbackJpg) return { date: fallbackJpg.date, source: fallbackJpg.source, exif };
    }

    // 2. PNG eXIf / XMP / Creation Time chunks (jumps across IDAT chunks anywhere in the file)
    if (b.byteLength > 16 && b.getUint32(0) === 0x89504e47) {
      let o = 8;
      let steps = 0;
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
          const d = parseTiffMetadata(new DataView(chunkBuf), 0, exif);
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
        }
        if (type === 'IEND') break;
        o += 12 + chunkLen;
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
          if (xd) return { date: xd, source: 'WebP XMP metadata', exif };
        }
        o += 8 + chunkSize + (chunkSize % 2);
      }
    }

    // 4. ISOBMFF containers: QuickTime/MP4/MOV videos AND HEIC/HEIF/AVIF photos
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

          // Direct HEIC/AVIF item location parsing (reads Exif item inside mdat even with raw TIFF header)
          if (box.type === 'meta') {
            const exifLocs = parseHeifExifItemLocation(boxBuf);
            for (const loc of exifLocs) {
              if (loc.offset + loc.length <= file.size) {
                const itemBuf = await file.slice(loc.offset, loc.offset + loc.length).arrayBuffer();
                if (itemBuf.byteLength > 12) {
                  const iv = new DataView(itemBuf);
                  // HEIF Exif item starts with 4-byte exif_tiff_header_offset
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
          const headLen = Math.min(box.size, 1_048_576);
          const moovHead = await file.slice(box.offset, box.offset + headLen).arrayBuffer();
          const headDt = parseQuickTimeContainerDate(moovHead);
          if (headDt) {
            exif.hasEmbeddedMetadata = true;
            return { date: headDt, source: 'Video creation metadata', exif };
          }
          if (box.size > headLen) {
            const tailStart = Math.max(box.offset, box.offset + box.size - 1_048_576);
            const moovTail = await file.slice(tailStart, box.offset + box.size).arrayBuffer();
            const tailDt = parseQuickTimeContainerDate(moovTail);
            if (tailDt) {
              exif.hasEmbeddedMetadata = true;
              return { date: tailDt, source: 'Video creation metadata', exif };
            }
          }
        }
      }

      // Fallback direct scan of header + tail buffer
      const headScan = isHeifImage ? scanBufferForExifOrXmp(buf, exif) : null;
      if (headScan) return { date: headScan.date, source: headScan.source, exif };

      const headQt = parseQuickTimeContainerDate(buf);
      if (headQt) {
        exif.hasEmbeddedMetadata = true;
        return { date: headQt, source: 'Video creation metadata', exif };
      }

      if (file.size > sliceSize) {
        const tailStart = Math.max(0, file.size - Math.min(file.size, 2_097_152));
        const tailBuf = await file.slice(tailStart, file.size).arrayBuffer();
        const tailScan = isHeifImage ? scanBufferForExifOrXmp(tailBuf, exif) : null;
        if (tailScan) return { date: tailScan.date, source: tailScan.source, exif };

        const tailQt = parseQuickTimeContainerDate(tailBuf);
        if (tailQt) {
          exif.hasEmbeddedMetadata = true;
          return { date: tailQt, source: 'Video creation metadata', exif };
        }
      }
    }

    // 5. Generic TIFF/DNG/RAW/embedded EXIF fallback scan
    const genericScan = scanBufferForExifOrXmp(buf, exif);
    if (genericScan) return { date: genericScan.date, source: genericScan.source, exif };
  } catch {
    // ignore malformed EXIF/XMP/MP4 blocks
  }

  // 6a. Google Pixel filenames store UTC time: PXL_YYYYMMDD_HHMMSS(mmm).jpg
  const pxlMatch = file.name.match(/PXL_(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})(\d{2})(\d{3})?/i);
  if (pxlMatch) {
    const ms = pxlMatch[7] ? Number(pxlMatch[7]) : 0;
    const d = new Date(
      Date.UTC(+pxlMatch[1], +pxlMatch[2] - 1, +pxlMatch[3], +pxlMatch[4], +pxlMatch[5], +pxlMatch[6], ms)
    );
    if (!Number.isNaN(d.getTime())) {
      return { date: d, source: 'file name (UTC)', exif };
    }
  }

  // 6b. Standard phone / camera / screenshot filenames (supports 12h AM/PM too)
  const m = file.name.match(
    /(19\d\d|20\d\d)[-_.]?(0[1-9]|1[0-2])[-_.]?(0[1-9]|[12]\d|3[01])(?:(?:[-_. T]|at|\s)+(\d{1,2})[-_.:]([0-5]\d)[-_.:]([0-5]\d)(?:\s*(AM|PM))?|(?:[-_. T]|at|\s)+([01]\d|2[0-3])([0-5]\d)([0-5]\d))?/i
  );
  if (m) {
    const yr = +m[1];
    const mo = +m[2] - 1;
    const dy = +m[3];
    if (m[4] !== undefined) {
      let hh = Number(m[4]);
      const mm = Number(m[5] || 0);
      const ss = Number(m[6] || 0);
      const ampm = m[7]?.toUpperCase();
      if (ampm === 'PM' && hh < 12) hh += 12;
      if (ampm === 'AM' && hh === 12) hh = 0;
      if (hh >= 0 && hh <= 23) {
        return { date: new Date(yr, mo, dy, hh, mm, ss), source: 'file name', exif };
      }
    } else if (m[8] !== undefined) {
      return {
        date: new Date(yr, mo, dy, +m[8], +m[9], +m[10]),
        source: 'file name',
        exif,
      };
    } else {
      const lm = file.lastModified ? new Date(file.lastModified) : null;
      const sameDay = lm && lm.getFullYear() === yr && lm.getMonth() === mo && lm.getDate() === dy;
      return {
        date: sameDay && lm ? lm : new Date(yr, mo, dy, 12, 0, 0),
        source: 'file name',
        exif,
      };
    }
  }

  // 6c. 13-digit Unix millisecond timestamp in phone/messaging filenames (e.g. FB_IMG_1723749779123.jpg)
  const msMatch = file.name.match(/(?:^|[^0-9])(1[2-9]\d{11})(?:[^0-9]|$)/);
  if (msMatch) {
    const epochMs = Number(msMatch[1]);
    if (epochMs >= 1262304000000 && epochMs <= Date.now() + 86400000 * 365) {
      return {
        date: new Date(epochMs),
        source: 'file name timestamp',
        exif,
      };
    }
  }

  // 6d. 10-digit Unix second timestamp in filenames (e.g. image_1734654123.jpg)
  const secMatch = file.name.match(/(?:^|[^0-9])(1[2-9]\d{8})(?:[^0-9]|$)/);
  if (secMatch) {
    const epochMs = Number(secMatch[1]) * 1000;
    if (epochMs >= 1262304000000 && epochMs <= Date.now() + 86400000 * 365) {
      return {
        date: new Date(epochMs),
        source: 'file name timestamp',
        exif,
      };
    }
  }

  // 7. Fallback to original filesystem lastModified timestamp
  return {
    date: file.lastModified ? new Date(file.lastModified) : new Date(),
    source: 'file lastModified',
    exif,
  };
}

async function decodeImageSource(blob: Blob): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(blob);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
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
}

const PRESET_CONFIG: Record<CompressionPreset, { maxDim: number; quality: number }> = {
  balanced: { maxDim: 2048, quality: 0.84 },
  compact: { maxDim: 1440, quality: 0.72 },
  lossless: { maxDim: 4096, quality: 0.94 },
};

export async function compressImagePipeline(
  origBlob: Blob,
  preset: CompressionPreset = 'balanced',
  fileName = 'image.jpg'
): Promise<CompressionResult> {
  const t0 = performance.now();
  const decoded = await decodeImageSource(origBlob);
  const { source, width, height, cleanup } = decoded;
  const origFormat = (origBlob.type.split('/')[1] || fileName.split('.').pop() || 'IMG')
    .toUpperCase()
    .replace('JPEG', 'JPG');

  try {
    const cfg = PRESET_CONFIG[preset];

    // 1. Fast Thumbnail (480px max)
    const thumbScale = Math.min(1, 480 / Math.max(width, height));
    const tw = Math.max(1, Math.round(width * thumbScale));
    const th = Math.max(1, Math.round(height * thumbScale));
    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.width = tw;
    thumbCanvas.height = th;
    const tCtx = thumbCanvas.getContext('2d');
    if (tCtx) {
      tCtx.imageSmoothingEnabled = true;
      tCtx.imageSmoothingQuality = 'high';
      tCtx.drawImage(source, 0, 0, tw, th);
    }
    const { blob: thumbBlob } = await canvasToBestBlob(thumbCanvas, 0.76, true);

    // 2. Optimized Display Asset
    let displayBlob = origBlob;
    let compressedFormat = origFormat;

    if (preset === 'lossless' && origBlob.size <= 3_500_000) {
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

    return {
      width,
      height,
      aspectRatio: width / Math.max(1, height),
      originalSize: origBlob.size,
      compressedSize: displayBlob.size,
      compressionRatio: ratio,
      compressionMs,
      format: origFormat,
      compressedFormat,
      displayBlob,
      thumbBlob,
      origBlob,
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

export function createDefaultProfiles(): UserProfile[] {
  return [
    {
      id: 'profile-1',
      name: 'Bill Mercer',
      handle: '@billmercer',
      role: 'Lead Architectural Photographer',
      location: 'Seattle, WA',
      bio: 'Documenting Pacific Northwest brutalism, coastal dusk, and macro electronics in full uncompressed resolution.',
      avatarPhotoId: 1,
      coverPhotoId: 2,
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
      avatarPhotoId: 3,
      coverPhotoId: 4,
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
      avatarPhotoId: 5,
      coverPhotoId: 6,
      isMainOpenerDefault: true,
      compressionPreset: 'compact',
      createdAt: Date.now() - 86400000 * 5,
    },
  ];
}

interface StarterSpec {
  id: number;
  profileId: string;
  name: string;
  folder: string;
  place: string;
  daysAgo: number;
  w: number;
  h: number;
  palette: [string, string, string];
  tags: string[];
  desc: string;
  fav: boolean;
  motif: 'architecture' | 'sunset' | 'macro' | 'rain' | 'alpine' | 'portrait';
}

const STARTER_SPECS: StarterSpec[] = [
  {
    id: 1,
    profileId: 'profile-1',
    name: 'glass-pavilion-4k.png',
    folder: 'Camera',
    place: 'Seattle Art Museum',
    daysAgo: 0,
    w: 2400,
    h: 1600,
    palette: ['#0d1b2a', '#415a77', '#e0a96d'],
    tags: ['architecture', 'glass', 'dusk', 'blue', 'landscape'],
    desc: 'Warm golden-hour light slicing across angled structural glass ribs and brushed steel.',
    fav: true,
    motif: 'architecture',
  },
  {
    id: 2,
    profileId: 'profile-1',
    name: 'coastal-horizon-uhd.png',
    folder: 'Camera',
    place: 'Olympic Coast',
    daysAgo: 1,
    w: 2560,
    h: 1440,
    palette: ['#12263a', '#f26a4b', '#ffd166'],
    tags: ['sunset', 'ocean', 'horizon', 'orange', 'landscape'],
    desc: 'Low Pacific tide reflecting amber clouds and distant sea stacks at twilight.',
    fav: true,
    motif: 'sunset',
  },
  {
    id: 3,
    profileId: 'profile-2',
    name: 'emerald-pcb-macro.png',
    folder: 'Macro Lab',
    place: 'Lisbon Studio',
    daysAgo: 2,
    w: 1800,
    h: 2400,
    palette: ['#0b3b24', '#2ecc71', '#d4af37'],
    tags: ['macro', 'circuit', 'hardware', 'green', 'portrait'],
    desc: 'Close-range inspection frame revealing gold-plated traces, solder pads, and optical sensor array.',
    fav: false,
    motif: 'macro',
  },
  {
    id: 4,
    profileId: 'profile-2',
    name: 'crosswalk-rain-study.png',
    folder: 'Street',
    place: 'Alfama, Lisbon',
    daysAgo: 4,
    w: 2400,
    h: 1600,
    palette: ['#11151c', '#212d40', '#f4d35e'],
    tags: ['street', 'rain', 'night', 'yellow', 'landscape'],
    desc: 'Wet asphalt zebra stripes catching neon amber reflections after an evening downpour.',
    fav: true,
    motif: 'rain',
  },
  {
    id: 5,
    profileId: 'profile-3',
    name: 'alpine-ridge-dawn.png',
    folder: 'Expedition',
    place: 'Kamikochi Valley',
    daysAgo: 8,
    w: 2400,
    h: 1800,
    palette: ['#1b263b', '#778da9', '#f7b267'],
    tags: ['mountains', 'dawn', 'alpine', 'blue', 'landscape'],
    desc: 'First crisp alpine sunlight cresting granite ridgelines above the morning valley mist.',
    fav: true,
    motif: 'alpine',
  },
  {
    id: 6,
    profileId: 'profile-3',
    name: 'botanical-monograph.png',
    folder: 'Field Notes',
    place: 'Kyoto Conservatory',
    daysAgo: 12,
    w: 1920,
    h: 2400,
    palette: ['#14281d', '#588157', '#dad7cd'],
    tags: ['botanical', 'leaves', 'minimal', 'green', 'portrait'],
    desc: 'Soft diffused skylight illuminating layered fern fronds with fine surface grain.',
    fav: false,
    motif: 'portrait',
  },
];

function renderStarterCanvasBlob(spec: StarterSpec): Promise<Blob> {
  const c = document.createElement('canvas');
  c.width = spec.w;
  c.height = spec.h;
  const ctx = c.getContext('2d')!;
  const [c0, c1, c2] = spec.palette;

  const grad = ctx.createLinearGradient(0, 0, spec.w, spec.h);
  grad.addColorStop(0, c0);
  grad.addColorStop(0.55, c1);
  grad.addColorStop(1, c2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, spec.w, spec.h);

  // Add crisp geometric architectural/photographic details for real zoom inspection
  ctx.save();
  if (spec.motif === 'architecture') {
    for (let i = 0; i < 18; i++) {
      ctx.strokeStyle = `rgba(255,255,255,${0.08 + (i % 4) * 0.04})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(i * (spec.w / 14), 0);
      ctx.lineTo(i * (spec.w / 14) - spec.h * 0.35, spec.h);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(224, 169, 109, 0.25)';
    ctx.beginPath();
    ctx.arc(spec.w * 0.72, spec.h * 0.28, spec.h * 0.24, 0, Math.PI * 2);
    ctx.fill();
  } else if (spec.motif === 'sunset') {
    ctx.fillStyle = 'rgba(255, 209, 102, 0.75)';
    ctx.beginPath();
    ctx.arc(spec.w * 0.5, spec.h * 0.56, spec.h * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(10, 20, 34, 0.78)';
    ctx.fillRect(0, spec.h * 0.62, spec.w, spec.h * 0.38);
    for (let y = 0; y < 24; y++) {
      ctx.fillStyle = `rgba(255, 190, 95, ${0.42 - y * 0.015})`;
      const w = spec.w * (0.28 - y * 0.008);
      ctx.fillRect((spec.w - w) / 2, spec.h * 0.63 + y * 18, w, 6);
    }
  } else if (spec.motif === 'macro') {
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.55)';
    ctx.lineWidth = 6;
    for (let i = 0; i < 16; i++) {
      const y = 180 + i * 120;
      ctx.beginPath();
      ctx.moveTo(140, y);
      ctx.lineTo(spec.w * 0.45, y);
      ctx.lineTo(spec.w * 0.65, y - 60);
      ctx.lineTo(spec.w - 140, y - 60);
      ctx.stroke();
    }
    ctx.fillStyle = '#18181b';
    ctx.fillRect(spec.w * 0.34, spec.h * 0.32, spec.w * 0.32, spec.h * 0.36);
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 8;
    ctx.strokeRect(spec.w * 0.34, spec.h * 0.32, spec.w * 0.32, spec.h * 0.36);
  } else if (spec.motif === 'rain') {
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(244, 211, 94, 0.85)' : 'rgba(17, 21, 28, 0.5)';
      ctx.fillRect(spec.w * 0.1 + i * (spec.w * 0.09), spec.h * 0.55, spec.w * 0.055, spec.h * 0.4);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 120; i++) {
      const rx = (i * 197) % spec.w;
      const ry = (i * 313) % spec.h;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 14, ry + 64);
      ctx.stroke();
    }
  } else if (spec.motif === 'alpine') {
    const drawPeak = (x0: number, peakX: number, peakY: number, x1: number, fill: string) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(x0, spec.h);
      ctx.lineTo(peakX, peakY);
      ctx.lineTo(x1, spec.h);
      ctx.closePath();
      ctx.fill();
    };
    drawPeak(-100, spec.w * 0.28, spec.h * 0.36, spec.w * 0.72, 'rgba(27,38,59,0.72)');
    drawPeak(spec.w * 0.25, spec.w * 0.66, spec.h * 0.28, spec.w + 150, 'rgba(13,27,42,0.86)');
    drawPeak(-50, spec.w * 0.45, spec.h * 0.48, spec.w * 0.95, 'rgba(15,23,42,0.94)');
  } else {
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = `rgba(218, 215, 205, ${0.1 + (i % 3) * 0.06})`;
      ctx.beginPath();
      ctx.ellipse(
        spec.w * 0.5 + Math.cos(i * 0.6) * 240,
        spec.h * 0.5 + Math.sin(i * 0.6) * 320,
        320,
        95,
        i * 0.45,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
  }

  // Fine high-frequency micro-grid texture so 1:1 pixel zoom shows sharp detail
  ctx.strokeStyle = 'rgba(255,255,255,0.035)';
  ctx.lineWidth = 1;
  for (let x = 0; x < spec.w; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, spec.h);
    ctx.stroke();
  }
  for (let y = 0; y < spec.h; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(spec.w, y);
    ctx.stroke();
  }
  ctx.restore();

  return new Promise((resolve) => {
    c.toBlob((blob) => resolve(blob || new Blob()), 'image/png');
  });
}

export async function generateStarterLibrary(): Promise<{
  photos: PhotoItem[];
  profiles: UserProfile[];
}> {
  const profiles = createDefaultProfiles();
  const photos: PhotoItem[] = [];

  for (const spec of STARTER_SPECS) {
    const origBlob = await renderStarterCanvasBlob(spec);
    const comp = await compressImagePipeline(origBlob, 'balanced', spec.name);
    const d = new Date();
    d.setDate(d.getDate() - spec.daysAgo);
    d.setHours(9 + (spec.id % 10), (spec.id * 17) % 60, 0, 0);

    const origSrc = URL.createObjectURL(comp.origBlob);
    const src = URL.createObjectURL(comp.displayBlob);
    const thumbSrc = URL.createObjectURL(comp.thumbBlob);

    photos.push({
      id: spec.id,
      profileId: spec.profileId,
      name: spec.name,
      folder: spec.folder,
      date: formatIsoDate(d),
      time: d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
      ts: d.getTime(),
      dsrc: 'camera EXIF',
      place: spec.place,
      desc: spec.desc,
      fav: spec.fav,
      del: false,
      backedUp: spec.id !== 3,
      a: comp.aspectRatio,
      width: comp.width,
      height: comp.height,
      originalSize: comp.originalSize,
      compressedSize: comp.compressedSize,
      compressionRatio: comp.compressionRatio,
      compressionMs: comp.compressionMs,
      compressionPreset: 'balanced',
      format: comp.format,
      compressedFormat: comp.compressedFormat,
      src,
      thumbSrc,
      origSrc,
      ob: comp.origBlob,
      blob: comp.displayBlob,
      thumbBlob: comp.thumbBlob,
      tags: [...spec.tags, spec.folder.toLowerCase(), MONTHS[d.getMonth()], String(d.getFullYear())],
      exif: {
        make: spec.id % 2 === 0 ? 'Sony' : 'Leica',
        model: spec.id % 2 === 0 ? 'ILCE-7RM5' : 'Q3 28mm',
        iso: spec.id === 4 ? 1600 : 100,
        aperture: spec.id === 3 ? 'f/2.8' : 'f/4.0',
        shutter: spec.id === 4 ? '1/125s' : '1/500s',
        focalLength: spec.id === 3 ? '90mm' : '28mm',
      },
    });
  }

  return { photos, profiles };
}
