import { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  Power,
  Send,
  Smartphone,
  Wifi,
  X,
} from 'lucide-react';
import { getDesktopBridge, type WifiSyncStatus } from '../utils/thaneOfJustice';

interface WifiSyncModalProps {
  open: boolean;
  onClose: () => void;
}

export function WifiSyncModal({ open, onClose }: WifiSyncModalProps) {
  const bridge = getDesktopBridge();
  const isHost = Boolean(bridge?.wifiSyncStart);

  // Host (Windows PC Electron) state
  const [status, setStatus] = useState<WifiSyncStatus>({
    running: false,
    port: 0,
    pin: '',
    urls: [],
    receivedCount: 0,
  });
  const [hostBusy, setHostBusy] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  // Client (Phone / Browser) state
  const [pcUrl, setPcUrl] = useState(() => {
    try {
      return localStorage.getItem('bw-wifi-pc-url') || '';
    } catch {
      return '';
    }
  });
  const [pin, setPin] = useState('');
  const [sending, setSending] = useState(false);
  const [clientMsg, setClientMsg] = useState<string | null>(null);
  const [clientErr, setClientErr] = useState<string | null>(null);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const pickerRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open || !isHost || !bridge?.wifiSyncStatus) return;
    let alive = true;
    const poll = () => {
      void bridge.wifiSyncStatus?.().then((s) => {
        if (alive && s) setStatus(s);
      });
    };
    poll();
    const id = window.setInterval(poll, 2500);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [bridge, isHost, open]);

  if (!open) return null;

  const toggleServer = async () => {
    if (!bridge || hostBusy) return;
    setHostBusy(true);
    try {
      if (status.running) {
        await bridge.wifiSyncStop?.();
        setStatus({ running: false, port: 0, pin: '', urls: [], receivedCount: status.receivedCount });
      } else {
        const res = await bridge.wifiSyncStart?.();
        if (res) setStatus(res);
      }
    } finally {
      setHostBusy(false);
    }
  };

  const copyText = (text: string) => {
    try {
      void navigator.clipboard?.writeText(text);
      setCopiedUrl(text);
      window.setTimeout(() => setCopiedUrl(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSendFiles = async (fileList: FileList | null) => {
    if (!fileList || !fileList.length) return;
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (!files.length) {
      setClientErr('Select photo files (images only).');
      return;
    }

    let baseUrl = pcUrl.trim().replace(/\/+$/, '');
    if (!baseUrl) {
      setClientErr('Enter the URL shown on your PC.');
      return;
    }
    if (!/^https?:\/\//i.test(baseUrl)) baseUrl = `http://${baseUrl}`;

    let token = pin.trim();
    try {
      const parsed = new URL(baseUrl);
      if (!token && parsed.searchParams.get('token')) {
        token = parsed.searchParams.get('token') || '';
        setPin(token);
      }
      baseUrl = `${parsed.protocol}//${parsed.host}`;
    } catch {
      setClientErr('Invalid PC address. Example: http://192.168.1.25:41748');
      return;
    }

    if (token.length < 4) {
      setClientErr('Enter the 6-digit pairing PIN from your PC.');
      return;
    }

    try {
      localStorage.setItem('bw-wifi-pc-url', baseUrl);
    } catch {
      // ignore
    }

    setSending(true);
    setClientErr(null);
    setClientMsg(null);
    setProgress({ done: 0, total: files.length });

    let ok = 0;
    let fail = 0;
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      try {
        const res = await fetch(`${baseUrl}/api/upload`, {
          method: 'POST',
          headers: {
            'x-sync-token': token,
            'x-filename': encodeURIComponent(f.name),
            'x-last-modified': String(f.lastModified || Date.now()),
            'content-type': f.type || 'application/octet-stream',
          },
          body: f,
        });
        if (res.ok) ok++;
        else fail++;
      } catch {
        fail++;
      }
      setProgress({ done: i + 1, total: files.length });
    }

    setSending(false);
    if (ok > 0) {
      setClientMsg(`Sent ${ok} photo${ok === 1 ? '' : 's'} to your PC${fail ? ` (${fail} failed)` : ''}!`);
    } else {
      setClientErr('Could not reach your PC. Make sure both devices are on the same Wi-Fi and the PIN matches.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[82] flex items-end justify-center bg-black/80 backdrop-blur-md sm:items-center sm:p-4"
      onClick={() => !sending && onClose()}
    >
      <div
        className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-t-[28px] border border-white/10 bg-[#0d0e12] p-5 pb-[max(22px,env(safe-area-inset-bottom))] text-[var(--tx)] shadow-2xl sm:rounded-[28px] sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2d8cff]/15 ring-1 ring-[#2d8cff]/40">
              <Wifi className="h-5 w-5 text-[#2d8cff]" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">PC-to-Phone Wi-Fi Sync</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                Direct transfer over local Wi-Fi — no cloud, no cables
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={sending}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] hover:bg-white/[0.15] hover:text-white disabled:opacity-40"
            aria-label="Close Wi-Fi Sync"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {isHost ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-white/[0.08] bg-black/50 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[var(--tx2)]">PC Receiver Status</span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    status.running
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : 'bg-white/[0.08] text-[var(--tx2)]'
                  }`}
                >
                  {status.running ? 'Listening on Wi-Fi' : 'Stopped'}
                </span>
              </div>

              {status.running ? (
                <div className="mt-4 space-y-3">
                  <div>
                    <div className="mb-1 text-[11px] text-[var(--tx2)]">Pairing PIN</div>
                    <div className="font-mono-num flex items-center justify-between rounded-xl bg-white/[0.05] px-4 py-2.5 text-xl font-bold tracking-[0.25em] text-white">
                      <span>{status.pin}</span>
                      <button
                        onClick={() => copyText(status.pin)}
                        className="rounded-lg bg-white/10 p-1.5 text-[var(--tx2)] hover:text-white"
                        aria-label="Copy PIN"
                      >
                        {copiedUrl === status.pin ? (
                          <Check className="h-4 w-4 text-emerald-400" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 text-[11px] text-[var(--tx2)]">
                      Open this link on your phone (same Wi-Fi):
                    </div>
                    <div className="space-y-1.5">
                      {status.urls.length > 0 ? (
                        status.urls.map((u) => (
                          <div
                            key={u}
                            className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.05] px-3 py-2 text-[11px] text-[#7ab8ff]"
                          >
                            <span className="font-mono-num truncate">{u}</span>
                            <button
                              onClick={() => copyText(u)}
                              className="shrink-0 rounded-lg bg-white/10 p-1 text-white hover:bg-white/20"
                              aria-label="Copy link"
                            >
                              {copiedUrl === u ? (
                                <Check className="h-3.5 w-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                        ))
                      ) : (
                        <div className="rounded-xl bg-white/[0.04] px-3 py-2 text-xs text-[var(--tx2)]">
                          No Wi-Fi network IP detected.
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="border-t border-white/[0.06] pt-2.5 text-[11px] text-[var(--tx2)]">
                    Received this session:{' '}
                    <strong className="font-mono-num text-white">{status.receivedCount}</strong>{' '}
                    {status.receivedCount === 1 ? 'photo' : 'photos'} (saved to{' '}
                    <strong className="text-white">Pictures/WiFi Sync</strong>).
                  </div>
                </div>
              ) : (
                <p className="mt-2.5 text-xs leading-relaxed text-[var(--tx2)]">
                  Turn on Wi-Fi Sync to open a private local link on this PC. Any photo sent from your phone lands straight in your gallery with its original date preserved.
                </p>
              )}
            </div>

            <button
              onClick={() => void toggleServer()}
              disabled={hostBusy}
              className={`flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-semibold text-white transition disabled:opacity-50 ${
                status.running
                  ? 'bg-rose-600/85 hover:bg-rose-600'
                  : 'bg-[#2d8cff] hover:brightness-110'
              }`}
            >
              {hostBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Power className="h-4 w-4" />
              )}
              <span>{status.running ? 'Stop Wi-Fi Sync' : 'Start Wi-Fi Sync on PC'}</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-start gap-2.5 rounded-2xl border border-white/[0.07] bg-white/[0.03] p-3.5 text-xs text-[var(--tx2)]">
              <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-[#2d8cff]" />
              <span>
                On your Windows 11 PC app, open <strong>Settings → Wi-Fi Sync</strong> and press <strong>Start</strong>, then paste the URL and 6-digit PIN below.
              </span>
            </div>

            <label className="block space-y-1 text-xs text-[var(--tx2)]">
              <span>PC Address</span>
              <input
                type="text"
                value={pcUrl}
                onChange={(e) => setPcUrl(e.target.value)}
                placeholder="http://192.168.1.25:41748"
                className="font-mono-num w-full rounded-xl border border-white/12 bg-black/50 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#2d8cff]"
              />
            </label>

            <label className="block space-y-1 text-xs text-[var(--tx2)]">
              <span>6-Digit PIN</span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                className="font-mono-num w-full rounded-xl border border-white/12 bg-black/50 px-3.5 py-2.5 text-center text-base tracking-[0.25em] text-white outline-none focus:border-[#2d8cff]"
              />
            </label>

            {sending && (
              <div className="rounded-2xl border border-[#2d8cff]/35 bg-[#2d8cff]/10 p-3 text-xs text-white">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2d8cff]" />
                    Sending photos…
                  </span>
                  <span className="font-mono-num text-[#7ab8ff]">
                    {progress.done}/{progress.total}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full bg-[#2d8cff]"
                    style={{
                      width: `${progress.total ? Math.round((progress.done / progress.total) * 100) : 0}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {clientMsg && !sending && (
              <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>{clientMsg}</span>
              </div>
            )}

            {clientErr && !sending && (
              <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
                {clientErr}
              </div>
            )}

            <button
              onClick={() => pickerRef.current?.click()}
              disabled={sending}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#2d8cff] text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              <span>Choose &amp; Send Photos to PC</span>
            </button>

            <input
              ref={pickerRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                void handleSendFiles(e.target.files);
                e.target.value = '';
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
