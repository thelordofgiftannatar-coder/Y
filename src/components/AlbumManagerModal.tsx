import { useMemo, useState } from 'react';
import { FolderCog, GitMerge, Pencil, Trash2, X } from 'lucide-react';
import type { PhotoItem } from '../types/gallery';
import { formatBytes } from '../utils/compression';

interface AlbumManagerModalProps {
  open: boolean;
  onClose: () => void;
  photos: PhotoItem[];
  folders: string[];
  onRenameAlbum: (oldName: string, newName: string) => Promise<void>;
  onMergeAlbums: (source: string, target: string) => Promise<void>;
  onTrashAlbum: (name: string) => Promise<void>;
}

export function AlbumManagerModal({
  open,
  onClose,
  photos,
  folders,
  onRenameAlbum,
  onMergeAlbums,
  onTrashAlbum,
}: AlbumManagerModalProps) {
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [mergeSrc, setMergeSrc] = useState<string>('');
  const [mergeDst, setMergeDst] = useState<string>('');

  const summaries = useMemo(() => {
    const map = new Map<string, { count: number; bytes: number }>();
    for (const f of folders) map.set(f, { count: 0, bytes: 0 });
    for (const p of photos) {
      if (p.del) continue;
      const cur = map.get(p.folder) || { count: 0, bytes: 0 };
      cur.count++;
      cur.bytes += p.originalSize || p.compressedSize || 0;
      map.set(p.folder, cur);
    }
    return Array.from(map.entries())
      .map(([name, info]) => ({ name, ...info }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [folders, photos]);

  if (!open) return null;

  const srcName = mergeSrc || summaries[0]?.name || '';
  const dstName = mergeDst || summaries.find((s) => s.name !== srcName)?.name || '';

  return (
    <div
      className="fixed inset-0 z-[82] flex items-end justify-center bg-black/80 backdrop-blur-md sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-t-[28px] border border-white/10 bg-[#0d0e12] text-[var(--tx)] shadow-2xl sm:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] p-5 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2d8cff]/15 ring-1 ring-[#2d8cff]/40">
              <FolderCog className="h-5 w-5 text-[#2d8cff]" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">Album Manager</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                Rename, merge, or clean up albums across your library
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] hover:bg-white/[0.15] hover:text-white"
            aria-label="Close album manager"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Merge Two Albums Bar */}
        {summaries.length >= 2 && (
          <div className="border-b border-white/[0.07] bg-black/40 p-4">
            <div className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-[var(--tx2)] uppercase">
              <GitMerge className="h-3 w-3 text-[#7ab8ff]" />
              <span>Merge Albums</span>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={srcName}
                onChange={(e) => setMergeSrc(e.target.value)}
                className="min-w-0 flex-1 rounded-xl border border-white/12 bg-black px-2.5 py-2 text-xs text-white outline-none"
              >
                {summaries.map((s) => (
                  <option key={s.name} value={s.name}>{s.name} ({s.count})</option>
                ))}
              </select>
              <span className="text-xs text-[var(--tx2)]">→</span>
              <select
                value={dstName}
                onChange={(e) => setMergeDst(e.target.value)}
                className="min-w-0 flex-1 rounded-xl border border-white/12 bg-black px-2.5 py-2 text-xs text-white outline-none"
              >
                {summaries
                  .filter((s) => s.name !== srcName)
                  .map((s) => (
                    <option key={s.name} value={s.name}>{s.name} ({s.count})</option>
                  ))}
              </select>
              <button
                disabled={!srcName || !dstName || srcName === dstName}
                onClick={() => {
                  if (srcName && dstName && srcName !== dstName) {
                    void onMergeAlbums(srcName, dstName);
                  }
                }}
                className="shrink-0 rounded-xl bg-[#2d8cff] px-3 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-40"
              >
                Merge
              </button>
            </div>
          </div>
        )}

        <div className="flex-1 space-y-1.5 overflow-y-auto p-4 pb-[max(20px,env(safe-area-inset-bottom))]">
          {summaries.map((s) => (
            <div
              key={s.name}
              className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-2.5 text-xs"
            >
              {editing === s.name ? (
                <>
                  <input
                    autoFocus
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && draft.trim()) {
                        void onRenameAlbum(s.name, draft.trim());
                        setEditing(null);
                      } else if (e.key === 'Escape') setEditing(null);
                    }}
                    className="flex-1 rounded-lg border border-[#2d8cff] bg-black px-2 py-1 text-xs text-white outline-none"
                  />
                  <button
                    onClick={() => {
                      if (draft.trim()) void onRenameAlbum(s.name, draft.trim());
                      setEditing(null);
                    }}
                    className="rounded-lg bg-[#2d8cff] px-2.5 py-1 text-[11px] font-semibold text-white"
                  >
                    Save
                  </button>
                </>
              ) : (
                <>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold text-white">{s.name}</div>
                    <div className="font-mono-num text-[10px] text-[var(--tx2)]">
                      {s.count} {s.count === 1 ? 'item' : 'items'} · {formatBytes(s.bytes)}
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setEditing(s.name);
                      setDraft(s.name);
                    }}
                    className="rounded-lg p-1.5 text-[var(--tx2)] hover:bg-white/[0.08] hover:text-white"
                    aria-label={`Rename ${s.name}`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => void onTrashAlbum(s.name)}
                    className="rounded-lg p-1.5 text-[var(--tx2)] hover:bg-rose-500/20 hover:text-rose-300"
                    aria-label={`Trash album ${s.name}`}
                    title={s.count > 0 ? 'Move all photos in album to Trash' : 'Remove empty album'}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
