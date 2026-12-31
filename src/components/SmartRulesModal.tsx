import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Play, Plus, Trash2, Wand2, X } from 'lucide-react';
import type { PhotoItem } from '../types/gallery';

interface SmartRule {
  id: string;
  enabled: boolean;
  name: string;
  condition: 'name_contains' | 'portrait_tall' | 'panorama' | 'large_mb' | 'night' | 'no_album';
  value: string;
  action: 'move_folder' | 'add_tag' | 'favourite' | 'archive';
  target: string;
}

interface SmartRulesModalProps {
  open: boolean;
  onClose: () => void;
  photos: PhotoItem[];
  onApplyUpdates: (updates: Array<{ id: number; folder?: string; addTag?: string; fav?: boolean; archived?: boolean }>) => Promise<void>;
}

const STORAGE_KEY = 'bw-smart-rules-v1';

const DEFAULT_RULES: SmartRule[] = [
  {
    id: 'r-screenshots',
    enabled: true,
    name: 'Sort Screenshots',
    condition: 'name_contains',
    value: 'screenshot',
    action: 'move_folder',
    target: 'Screenshots',
  },
  {
    id: 'r-wallpapers',
    enabled: true,
    name: 'Tall Wallpapers',
    condition: 'portrait_tall',
    value: '0.62',
    action: 'move_folder',
    target: 'Wallpapers',
  },
  {
    id: 'r-panoramas',
    enabled: true,
    name: 'Wide Panoramas',
    condition: 'panorama',
    value: '2.0',
    action: 'move_folder',
    target: 'Panoramas',
  },
  {
    id: 'r-large',
    enabled: false,
    name: 'Tag High-Res (> 5 MB)',
    condition: 'large_mb',
    value: '5',
    action: 'add_tag',
    target: 'high-res',
  },
  {
    id: 'r-night',
    enabled: false,
    name: 'Tag Night Shots',
    condition: 'night',
    value: '',
    action: 'add_tag',
    target: 'night',
  },
];

function matchesRule(p: PhotoItem, rule: SmartRule): boolean {
  if (p.del) return false;
  const name = (p.name || '').toLowerCase();
  const ratio = p.width && p.height ? p.width / p.height : p.a || 1;
  switch (rule.condition) {
    case 'name_contains':
      return rule.value.trim()
        ? rule.value
            .toLowerCase()
            .split(',')
            .some((t) => t.trim() && name.includes(t.trim()))
        : false;
    case 'portrait_tall':
      return ratio > 0 && ratio <= (Number(rule.value) || 0.62);
    case 'panorama':
      return ratio >= (Number(rule.value) || 2.0);
    case 'large_mb':
      return (p.originalSize || p.compressedSize || 0) >= (Number(rule.value) || 5) * 1024 * 1024;
    case 'night': {
      if (!p.ts) return false;
      const h = new Date(p.ts).getHours();
      return h >= 20 || h < 5;
    }
    case 'no_album':
      return !p.folder || p.folder === 'General' || p.folder === 'Unsorted';
    default:
      return false;
  }
}

export function SmartRulesModal({ open, onClose, photos, onApplyUpdates }: SmartRulesModalProps) {
  const [rules, setRules] = useState<SmartRule[]>(DEFAULT_RULES);
  const [newName, setNewName] = useState('');
  const [newCond, setNewCond] = useState<SmartRule['condition']>('name_contains');
  const [newVal, setNewVal] = useState('');
  const [newAction, setNewAction] = useState<SmartRule['action']>('move_folder');
  const [newTarget, setNewTarget] = useState('');
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SmartRule[];
        if (Array.isArray(parsed) && parsed.length) setRules(parsed);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const persist = (next: SmartRule[]) => {
    setRules(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const matchCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const r of rules) {
      counts[r.id] = photos.filter((p) => matchesRule(p, r)).length;
    }
    return counts;
  }, [photos, rules]);

  if (!open) return null;

  const runEnabled = async () => {
    const map = new Map<
      number,
      { id: number; folder?: string; addTag?: string; fav?: boolean; archived?: boolean }
    >();
    const activeRules = rules.filter((r) => r.enabled);
    for (const r of activeRules) {
      for (const p of photos) {
        if (!matchesRule(p, r)) continue;
        const entry = map.get(p.id) || { id: p.id };
        if (r.action === 'move_folder' && r.target.trim()) entry.folder = r.target.trim();
        if (r.action === 'add_tag' && r.target.trim()) entry.addTag = r.target.trim();
        if (r.action === 'favourite') entry.fav = true;
        if (r.action === 'archive') entry.archived = true;
        map.set(p.id, entry);
      }
    }
    const updates = Array.from(map.values());
    if (updates.length) await onApplyUpdates(updates);
    setDoneMsg(
      updates.length
        ? `Updated ${updates.length} item${updates.length === 1 ? '' : 's'} using ${activeRules.length} rule${activeRules.length === 1 ? '' : 's'}`
        : 'No matching photos needed changes'
    );
  };

  const addRule = () => {
    if (!newName.trim()) return;
    if ((newAction === 'move_folder' || newAction === 'add_tag') && !newTarget.trim()) return;
    const rule: SmartRule = {
      id: `r-${Date.now()}`,
      enabled: true,
      name: newName.trim(),
      condition: newCond,
      value: newVal.trim(),
      action: newAction,
      target: newTarget.trim(),
    };
    persist([...rules, rule]);
    setNewName('');
    setNewVal('');
    setNewTarget('');
  };

  return (
    <div
      className="fixed inset-0 z-[82] flex items-end justify-center bg-black/80 backdrop-blur-md sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-[28px] border border-white/10 bg-[#0d0e12] p-5 pb-[max(22px,env(safe-area-inset-bottom))] text-[var(--tx)] shadow-2xl sm:rounded-[28px] sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.08] ring-1 ring-white/10">
              <Wand2 className="h-5 w-5 text-[#7ab8ff]" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">Smart Auto-Rules</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                Automatic IF → THEN album &amp; tag sorting
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] hover:bg-white/[0.15] hover:text-white"
            aria-label="Close smart rules"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-4 max-h-56 space-y-2 overflow-y-auto pr-1">
          {rules.map((r) => (
            <div
              key={r.id}
              className="flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3 py-2.5"
            >
              <input
                type="checkbox"
                checked={r.enabled}
                onChange={() =>
                  persist(rules.map((x) => (x.id === r.id ? { ...x, enabled: !x.enabled } : x)))
                }
                className="h-4 w-4 accent-[#2d8cff]"
              />
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-semibold text-white">{r.name}</div>
                <div className="truncate text-[10px] text-[var(--tx2)]">
                  {r.action === 'move_folder'
                    ? `→ Move to "${r.target}"`
                    : r.action === 'add_tag'
                    ? `→ Tag #${r.target}`
                    : r.action === 'favourite'
                    ? '→ Favourite'
                    : '→ Archive'}
                  {' • '}
                  <span className="font-mono-num">{matchCounts[r.id] || 0} matches</span>
                </div>
              </div>
              <button
                onClick={() => persist(rules.filter((x) => x.id !== r.id))}
                className="rounded-lg p-1.5 text-[var(--tx2)] hover:bg-red-500/20 hover:text-red-400"
                aria-label="Delete rule"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>

        <div className="mb-4 space-y-2 rounded-2xl border border-white/[0.08] bg-black/40 p-3">
          <div className="text-[10px] font-semibold tracking-wider text-[var(--tx2)] uppercase">
            Add Custom Rule
          </div>
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Rule name (e.g. WhatsApp images)"
            className="w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-xs text-white outline-none focus:border-[#2d8cff]"
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              value={newCond}
              onChange={(e) => setNewCond(e.target.value as SmartRule['condition'])}
              className="rounded-xl border border-white/10 bg-[#14161d] px-2.5 py-2 text-xs text-white outline-none"
            >
              <option value="name_contains">Name contains</option>
              <option value="portrait_tall">Tall portrait (ratio ≤)</option>
              <option value="panorama">Wide panorama (ratio ≥)</option>
              <option value="large_mb">Size ≥ MB</option>
              <option value="night">Night shot (8pm–5am)</option>
              <option value="no_album">Unsorted album</option>
            </select>
            <input
              value={newVal}
              onChange={(e) => setNewVal(e.target.value)}
              disabled={newCond === 'night' || newCond === 'no_album'}
              placeholder={newCond === 'name_contains' ? 'wa, img-' : 'threshold'}
              className="rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-xs text-white outline-none disabled:opacity-40"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={newAction}
              onChange={(e) => setNewAction(e.target.value as SmartRule['action'])}
              className="rounded-xl border border-white/10 bg-[#14161d] px-2.5 py-2 text-xs text-white outline-none"
            >
              <option value="move_folder">Move to album</option>
              <option value="add_tag">Add tag</option>
              <option value="favourite">Favourite</option>
              <option value="archive">Archive</option>
            </select>
            <input
              value={newTarget}
              onChange={(e) => setNewTarget(e.target.value)}
              disabled={newAction === 'favourite' || newAction === 'archive'}
              placeholder={newAction === 'add_tag' ? 'tag name' : 'album name'}
              className="rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-xs text-white outline-none disabled:opacity-40"
            />
          </div>
          <button
            onClick={addRule}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.06] py-2 text-xs font-medium text-white hover:bg-white/[0.12]"
          >
            <Plus className="h-3.5 w-3.5" />
            Save Rule
          </button>
        </div>

        {doneMsg && (
          <div className="mb-3 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4" />
            {doneMsg}
          </div>
        )}

        <button
          onClick={() => void runEnabled()}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#2d8cff] py-3 text-xs font-semibold text-white transition hover:bg-[#1e7ae6]"
        >
          <Play className="h-4 w-4" />
          Run Enabled Rules Now
        </button>
      </div>
    </div>
  );
}
