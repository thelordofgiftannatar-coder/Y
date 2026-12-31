import { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import type { PhotoItem } from '../types/gallery';
import { formatBytes, formatIsoDate } from '../utils/compression';

interface EncryptedVaultModalProps {
  open: boolean;
  onClose: () => void;
  photos: PhotoItem[];
  onImportLockedFiles: (
    entries: Array<{ file: File; folder: string; fav: boolean; ts: number; dsrc: string }>
  ) => Promise<number>;
}

interface VaultEntryMeta {
  name: string;
  folder: string;
  mimeType: string;
  fav: boolean;
  ts: number;
  dsrc: string;
  byteLength: number;
}

const VAULT_MAGIC = new Uint8Array([0x42, 0x57, 0x56, 0x31]); // "BWV1"

async function deriveKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: 120000,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export function EncryptedVaultModal({
  open,
  onClose,
  photos,
  onImportLockedFiles,
}: EncryptedVaultModalProps) {
  const lockedPhotos = useMemo(() => photos.filter((p) => !p.del && p.locked), [photos]);
  const [tab, setTab] = useState<'export' | 'import'>('export');
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [vaultFile, setVaultFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleExport = async () => {
    if (busy || lockedPhotos.length === 0) return;
    if (password.length < 6) {
      setError('Use a vault password of at least 6 characters.');
      return;
    }
    if (password !== confirmPw) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    setError(null);
    setDoneMsg(null);
    try {
      const metaList: VaultEntryMeta[] = [];
      const blobBuffers: Uint8Array[] = [];
      let totalPayloadBytes = 0;

      for (const p of lockedPhotos) {
        const blob = p.ob || p.blob;
        if (!blob) continue;
        const buf = new Uint8Array(await blob.arrayBuffer());
        blobBuffers.push(buf);
        totalPayloadBytes += buf.byteLength;
        metaList.push({
          name: p.name,
          folder: p.folder || 'Locked',
          mimeType: blob.type || p.exif?.originalMimeType || 'image/jpeg',
          fav: Boolean(p.fav),
          ts: p.ts || Date.now(),
          dsrc: p.dsrc || 'file lastModified',
          byteLength: buf.byteLength,
        });
      }

      const headerBytes = new TextEncoder().encode(JSON.stringify(metaList));
      const plaintext = new Uint8Array(4 + headerBytes.byteLength + totalPayloadBytes);
      const view = new DataView(plaintext.buffer);
      view.setUint32(0, headerBytes.byteLength, false);
      plaintext.set(headerBytes, 4);
      let cursor = 4 + headerBytes.byteLength;
      for (const b of blobBuffers) {
        plaintext.set(b, cursor);
        cursor += b.byteLength;
      }

      const salt = crypto.getRandomValues(new Uint8Array(16));
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const key = await deriveKey(password, salt);
      const ciphertext = new Uint8Array(
        await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, plaintext)
      );

      const out = new Uint8Array(VAULT_MAGIC.byteLength + salt.byteLength + iv.byteLength + ciphertext.byteLength);
      out.set(VAULT_MAGIC, 0);
      out.set(salt, 4);
      out.set(iv, 20);
      out.set(ciphertext, 32);

      const outBlob = new Blob([out], { type: 'application/octet-stream' });
      const fileName = `locked-vault-${formatIsoDate(new Date())}.bwvault`;
      const url = URL.createObjectURL(outBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);

      setDoneMsg(
        `Encrypted ${metaList.length} locked ${metaList.length === 1 ? 'photo' : 'photos'} into ${fileName} (${formatBytes(outBlob.size)}).`
      );
      setPassword('');
      setConfirmPw('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Encryption failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleImport = async () => {
    if (busy || !vaultFile) return;
    if (password.length < 1) {
      setError('Enter the vault password to decrypt.');
      return;
    }

    setBusy(true);
    setError(null);
    setDoneMsg(null);
    try {
      const raw = new Uint8Array(await vaultFile.arrayBuffer());
      if (
        raw.byteLength < 36 ||
        raw[0] !== VAULT_MAGIC[0] ||
        raw[1] !== VAULT_MAGIC[1] ||
        raw[2] !== VAULT_MAGIC[2] ||
        raw[3] !== VAULT_MAGIC[3]
      ) {
        throw new Error('Not a valid .bwvault encrypted archive.');
      }

      const salt = raw.slice(4, 20);
      const iv = raw.slice(20, 32);
      const ciphertext = raw.slice(32);
      const key = await deriveKey(password, salt);

      let decrypted: ArrayBuffer;
      try {
        decrypted = await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: iv as BufferSource },
          key,
          ciphertext
        );
      } catch {
        throw new Error('Incorrect password or corrupted vault file.');
      }

      const plain = new Uint8Array(decrypted);
      const dv = new DataView(plain.buffer);
      const headerLen = dv.getUint32(0, false);
      const headerJson = new TextDecoder().decode(plain.slice(4, 4 + headerLen));
      const metaList = JSON.parse(headerJson) as VaultEntryMeta[];

      let cursor = 4 + headerLen;
      const entries: Array<{ file: File; folder: string; fav: boolean; ts: number; dsrc: string }> = [];
      for (const m of metaList) {
        const slice = plain.slice(cursor, cursor + m.byteLength);
        cursor += m.byteLength;
        const f = new File([slice], m.name, {
          type: m.mimeType || 'image/jpeg',
          lastModified: m.ts || Date.now(),
        });
        entries.push({
          file: f,
          folder: m.folder || 'Locked',
          fav: Boolean(m.fav),
          ts: m.ts || Date.now(),
          dsrc: m.dsrc || 'file lastModified',
        });
      }

      const count = await onImportLockedFiles(entries);
      setDoneMsg(`Decrypted and restored ${count} ${count === 1 ? 'photo' : 'photos'} into your Locked folder.`);
      setVaultFile(null);
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to decrypt vault.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[82] flex items-end justify-center bg-black/80 backdrop-blur-md sm:items-center sm:p-4"
      onClick={() => !busy && onClose()}
    >
      <div
        className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-t-[28px] border border-white/10 bg-[#0d0e12] p-5 pb-[max(22px,env(safe-area-inset-bottom))] text-[var(--tx)] shadow-2xl sm:rounded-[28px] sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 ring-1 ring-emerald-500/35">
              <ShieldCheck className="h-5 w-5 text-emerald-400" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">Encrypted Locked Vault</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                AES-256-GCM password encryption (.bwvault)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={busy}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] hover:bg-white/[0.15] hover:text-white"
            aria-label="Close vault dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-2xl bg-white/[0.04] p-1">
          <button
            onClick={() => {
              setTab('export');
              setError(null);
              setDoneMsg(null);
            }}
            className={`rounded-xl py-2 text-xs font-semibold transition ${
              tab === 'export' ? 'bg-[#2d8cff] text-white' : 'text-[var(--tx2)] hover:text-white'
            }`}
          >
            Export Vault
          </button>
          <button
            onClick={() => {
              setTab('import');
              setError(null);
              setDoneMsg(null);
            }}
            className={`rounded-xl py-2 text-xs font-semibold transition ${
              tab === 'import' ? 'bg-[#2d8cff] text-white' : 'text-[var(--tx2)] hover:text-white'
            }`}
          >
            Unlock &amp; Restore
          </button>
        </div>

        {tab === 'export' ? (
          <div className="space-y-3">
            <div className="rounded-2xl border border-white/[0.07] bg-black/45 px-4 py-3 text-xs text-[var(--tx2)]">
              <strong className="font-mono-num text-white">{lockedPhotos.length}</strong>{' '}
              {lockedPhotos.length === 1 ? 'photo' : 'photos'} currently in your Locked folder will be
              sealed with AES-256 encryption.
            </div>

            <label className="block space-y-1 text-[11px] text-[var(--tx2)]">
              <span>Vault password</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full rounded-xl border border-white/12 bg-black/50 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#2d8cff]"
              />
            </label>

            <label className="block space-y-1 text-[11px] text-[var(--tx2)]">
              <span>Confirm password</span>
              <input
                type="password"
                value={confirmPw}
                onChange={(e) => setConfirmPw(e.target.value)}
                placeholder="Re-enter password"
                className="w-full rounded-xl border border-white/12 bg-black/50 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#2d8cff]"
              />
            </label>

            <button
              onClick={() => void handleExport()}
              disabled={busy || lockedPhotos.length === 0}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#2d8cff] text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-45"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              <span>{busy ? 'Encrypting…' : 'Export Encrypted .bwvault'}</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-white/20 bg-white/[0.03] px-4 py-5 text-xs font-semibold text-white transition hover:border-[#2d8cff]/60 hover:bg-[#2d8cff]/10"
            >
              <Lock className="h-4 w-4 text-[#7ab8ff]" />
              <span>{vaultFile ? vaultFile.name : 'Choose .bwvault File'}</span>
            </button>

            <label className="block space-y-1 text-[11px] text-[var(--tx2)]">
              <span>Vault password</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password to decrypt"
                className="w-full rounded-xl border border-white/12 bg-black/50 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#2d8cff]"
              />
            </label>

            <button
              onClick={() => void handleImport()}
              disabled={busy || !vaultFile}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#2d8cff] text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-45"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              <span>{busy ? 'Decrypting…' : 'Decrypt & Restore to Locked'}</span>
            </button>

            <input
              ref={fileRef}
              type="file"
              accept=".bwvault"
              className="hidden"
              onChange={(e) => {
                setVaultFile(e.target.files?.[0] || null);
                setError(null);
                e.target.value = '';
              }}
            />
          </div>
        )}

        <p className="mt-3 flex items-center gap-1.5 text-[10px] text-[var(--tx2)]">
          <KeyRound className="h-3 w-3 shrink-0 text-emerald-400" />
          <span>Encryption runs 100% locally. Forgotten passwords cannot be recovered.</span>
        </p>

        {doneMsg && (
          <div className="mt-3 flex items-start gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>{doneMsg}</span>
          </div>
        )}

        {error && (
          <div className="mt-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
            {error}
          </div>
        )}
      </div>
    </div>
  );
}
