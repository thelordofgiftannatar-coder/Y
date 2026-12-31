import { useMemo, useState } from 'react';
import { Plus, Tag, Trash2, X } from 'lucide-react';
import type { PhotoItem } from '../types/gallery';

interface TagManagerModalProps {
  open: boolean;
  onClose: () => void;
  photos: PhotoItem[];
  selectedIds?: Set<number>;
  onBulkAddTag: (ids: number[], tag: string) => Promise<void>;
  onRenameTag: (oldTag: string, newTag: string) => Promise<void>;
  onDeleteTag: (tag: string) => Promise<void>;
}

export function TagManagerModal({
  open,
  onClose,
  photos,
  selectedIds,
  onBulkAddTag,
  onRenameTag,
  onDeleteTag,
}: TagManagerModalProps) {
  const [query, setQuery] = useState('');
  const [newTag, setNewTag] = useState('');
  const [editingTag, setEditingTag] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');

  const live = useMemo(() => photos.filter((p) => !p.del), [photos]);
  const tagCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of live) {
      for (const raw of p.tags || []) {
        const t = raw.trim().toLowerCase();
        if (!t) continue;
        map.set(t, (map.get(t) || 0) + 1);
      }
    }
    return Array.from(map.entries())
      .filter(([t]) => !query.trim() || t.includes(query.trim().toLowerCase()))
      .sort((a, b) => b[1] - a[1]);
  }, [live, query]);

  if (!open) return null;

  const hasSelection = Boolean(selectedIds && selectedIds.size > 0);

  const handleAddTag = async () => {
    const clean = newTag.trim().toLowerCase();
    if (!clean) return;
    const ids = hasSelection && selectedIds ? Array.from(selectedIds) : live.map((p) => p.id);
    if (!ids.length) return;
    await onBulkAddTag(ids, clean);
    setNewTag('');
  };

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
              <Tag className="h-5 w-5 text-[#2d8cff]" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">Tag Manager</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                Add, rename, merge, or delete tags across your library
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] hover:bg-white/[0.15] hover:text-white"
            aria-label="Close tag manager"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2.5 p-5 pb-3">
          <div className="flex gap-2">
            <input
              type="text"
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleAddTag();
              }}
              placeholder={
                hasSelection
                  ? `Add tag to ${selectedIds?.size} selected…`
                  : 'Add tag to all photos…'
              }
              className="flex-1 rounded-xl border border-white/12 bg-black/50 px-3 py-2 text-xs text-white outline-none focus:border-[#2d8cff]"
            />
            <button
              onClick={() => void handleAddTag()}
              disabled={!newTag.trim()}
              className="inline-flex items-center gap-1 rounded-xl bg-[#2d8cff] px-3.5 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
            </button>
          </div>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter tags…"
            className="w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-xs text-white outline-none focus:border-[#2d8cff]"
          />
        </div>

        <div className="flex-1 space-y-1.5 overflow-y-auto px-5 pb-[max(20px,env(safe-area-inset-bottom))]">
          {tagCounts.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-5 text-center text-xs text-[var(--tx2)]">
              No matching tags found.
            </div>
          ) : (
            tagCounts.map(([tag, count]) => (
              <div
                key={tag}
                className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-2 text-xs"
              >
                {editingTag === tag ? (
                  <>
                    <input
                      autoFocus
                      type="text"
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && editValue.trim()) {
                          void onRenameTag(tag, editValue.trim().toLowerCase());
                          setEditingTag(null);
                        } else if (e.key === 'Escape') {
                          setEditingTag(null);
                        }
                      }}
                      className="flex-1 rounded-lg border border-[#2d8cff] bg-black px-2 py-1 text-xs text-white outline-none"
                    />
                    <button
                      onClick={() => {
                        if (editValue.trim()) {
                          void onRenameTag(tag, editValue.trim().toLowerCase());
                        }
                        setEditingTag(null);
                      }}
                      className="rounded-lg bg-[#2d8cff] px-2.5 py-1 text-[11px] font-semibold text-white"
                    >
                      Save
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      onClick={() => {
                        setEditingTag(tag);
                        setEditValue(tag);
                      }}
                      className="min-w-0 flex-1 truncate text-left font-medium text-white hover:text-[#7ab8ff]"
                      title="Click to rename or merge into another tag"
                    >
                      #{tag}
                    </button>
                    <span className="font-mono-num text-[11px] text-[var(--tx2)]">{count}</span>
                    <button
                      onClick={() => void onDeleteTag(tag)}
                      className="rounded-lg p-1 text-[var(--tx2)] hover:bg-rose-500/20 hover:text-rose-300"
                      aria-label={`Delete tag ${tag}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
