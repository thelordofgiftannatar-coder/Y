const { app, BrowserWindow, shell, Menu, ipcMain, Tray, nativeImage, powerSaveBlocker } = require('electron');
const crypto = require('crypto');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

const APP_TITLE = 'Bill World';
const PREFERRED_PORTS = [41737, 41738, 41739, 0];

// For Portable builds, store library/data beside the .exe when writable so it moves with the USB/folder
if (process.env.PORTABLE_EXECUTABLE_DIR) {
  try {
    const portableData = path.join(process.env.PORTABLE_EXECUTABLE_DIR, 'BillWorldData');
    fs.mkdirSync(portableData, { recursive: true });
    const probe = path.join(portableData, '.write-test');
    fs.writeFileSync(probe, 'ok');
    fs.unlinkSync(probe);
    app.setPath('userData', portableData);
  } catch {
    // Read-only folder: fall back to standard %APPDATA%\Bill World
  }
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.cjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.bmp': 'image/bmp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.wasm': 'application/wasm',
  '.map': 'application/json; charset=utf-8',
};

let mainWindow = null;
let staticServer = null;
let tray = null;
let isQuitting = false;
let keepInBackground = true;
let startOnLogin = false;
let powerBlockId = null;
let uploadStatusText = '';
let trayBalloonShown = false;

function getBgSettingsPath() {
  return path.join(app.getPath('userData'), 'bg-settings.json');
}

function loadBgSettings() {
  try {
    const raw = fs.readFileSync(getBgSettingsPath(), 'utf8');
    const parsed = JSON.parse(raw);
    if (typeof parsed.keepInBackground === 'boolean') keepInBackground = parsed.keepInBackground;
    if (typeof parsed.startOnLogin === 'boolean') startOnLogin = parsed.startOnLogin;
    if (typeof parsed.autoWatchEnabled === 'boolean') autoWatchEnabled = parsed.autoWatchEnabled;
  } catch {
    // defaults apply
  }
}

function saveBgSettings() {
  try {
    fs.mkdirSync(app.getPath('userData'), { recursive: true });
    fs.writeFileSync(
      getBgSettingsPath(),
      JSON.stringify({ keepInBackground, startOnLogin, autoWatchEnabled }),
      'utf8'
    );
  } catch {
    // ignore write errors
  }
}

function resolveAppIconPath() {
  const candidates = [
    path.join(__dirname, 'build', 'icon.ico'),
    path.join(__dirname, 'dist', 'app-icon.ico'),
    path.join(__dirname, '..', 'dist', 'icon-192.png'),
    path.join(__dirname, '..', 'public', 'icon-192.png'),
  ];
  return candidates.find((p) => fs.existsSync(p));
}

function updateTrayMenu() {
  if (!tray) return;
  const tooltip = uploadStatusText ? `${APP_TITLE} — ${uploadStatusText}` : `${APP_TITLE} (Background Sync)`;
  tray.setToolTip(tooltip);
  const menu = Menu.buildFromTemplate([
    {
      label: uploadStatusText ? `Status: ${uploadStatusText}` : 'Running in background',
      enabled: false,
    },
    { type: 'separator' },
    {
      label: `Open ${APP_TITLE}`,
      click: () => {
        if (mainWindow) {
          if (mainWindow.isMinimized()) mainWindow.restore();
          mainWindow.show();
          mainWindow.focus();
        }
      },
    },
    {
      label: 'Auto-Watch Folders (Photos Only)',
      type: 'checkbox',
      checked: autoWatchEnabled,
      click: (item) => {
        setAutoWatchEnabled(item.checked);
        saveBgSettings();
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('bw:bg-setting-changed', { autoWatchEnabled });
        }
        updateTrayMenu();
      },
    },
    {
      label: 'Keep Running When Closed',
      type: 'checkbox',
      checked: keepInBackground,
      click: (item) => {
        keepInBackground = item.checked;
        saveBgSettings();
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('bw:bg-setting-changed', { keepInBackground });
        }
        updateTrayMenu();
      },
    },
    { type: 'separator' },
    {
      label: 'Quit Completely',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);
  tray.setContextMenu(menu);
}

function ensureTray() {
  if (tray) {
    updateTrayMenu();
    return tray;
  }
  try {
    const iconPath = resolveAppIconPath();
    const img = iconPath ? nativeImage.createFromPath(iconPath) : nativeImage.createEmpty();
    tray = new Tray(img.isEmpty() ? img : img.resize({ width: 16, height: 16 }));
    tray.on('double-click', () => {
      if (mainWindow) {
        if (mainWindow.isMinimized()) mainWindow.restore();
        mainWindow.show();
        mainWindow.focus();
      }
    });
    updateTrayMenu();
  } catch {
    tray = null;
  }
  return tray;
}

// Allowed root directories discovered by the latest gallery scan (defends against arbitrary file reads)
const allowedMediaRoots = new Set();

const IMAGE_EXT_SET = new Set([
  '.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif', '.bmp', '.svg', '.heic', '.heif', '.tif', '.tiff',
]);
const VIDEO_EXT_SET = new Set([
  '.mp4', '.webm', '.mov', '.m4v', '.mkv', '.ogv', '.ogg', '.avi', '.3gp',
]);
const EXT_TO_MIME = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.bmp': 'image/bmp',
  '.svg': 'image/svg+xml',
  '.heic': 'image/heic',
  '.heif': 'image/heif',
  '.tif': 'image/tiff',
  '.tiff': 'image/tiff',
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.mkv': 'video/x-matroska',
  '.ogv': 'video/ogg',
  '.ogg': 'video/ogg',
  '.avi': 'video/x-msvideo',
  '.3gp': 'video/3gpp',
};
const SKIP_DIR_NAMES = new Set([
  '.thumbnails',
  '.trash',
  '.trashed',
  '.git',
  'node_modules',
  '$recycle.bin',
  'system volume information',
  'appdata',
  'program files',
  'program files (x86)',
  'windows',
]);
const MAX_SCAN_FILES = 50000;
const MAX_READ_BYTES = 150 * 1024 * 1024; // 150 MB safety cap per individual file

function normalizeFolderLabel(raw, isVideo) {
  const clean = (raw || '').trim();
  if (!clean || clean === '.' || clean === '/') return isVideo ? 'Videos' : 'Pictures';
  if (/^camera(\s*roll)?$/i.test(clean)) return 'Camera Roll';
  if (/^screenshots?$/i.test(clean)) return 'Screenshots';
  if (/^saved\s*pictures$/i.test(clean)) return 'Saved Pictures';
  if (/^downloads?$/i.test(clean)) return 'Downloads';
  if (/^desktop$/i.test(clean)) return 'Desktop';
  if (/^whatsapp\s*(images|video)?$/i.test(clean)) return 'WhatsApp';
  return clean.slice(0, 48);
}

function getGalleryRootCandidates(includeVideos) {
  const home = os.homedir();
  const raw = [];
  const tryAppPath = (name) => {
    try {
      const p = app.getPath(name);
      if (p) raw.push({ dir: p, label: name });
    } catch {
      // path unavailable on this OS
    }
  };
  tryAppPath('pictures');
  if (includeVideos) tryAppPath('videos');
  tryAppPath('downloads');
  tryAppPath('desktop');

  // Common extra media libraries (OneDrive / manual DCIM folders)
  const extras = [
    path.join(home, 'Pictures'),
    ...(includeVideos ? [path.join(home, 'Videos')] : []),
    path.join(home, 'DCIM'),
    path.join(home, 'OneDrive', 'Pictures'),
    ...(includeVideos ? [path.join(home, 'OneDrive', 'Videos')] : []),
    path.join(home, 'OneDrive', 'Desktop'),
  ];
  for (const dir of extras) {
    raw.push({ dir, label: path.basename(dir) });
  }

  const seenReal = new Set();
  const roots = [];
  for (const entry of raw) {
    try {
      if (!entry.dir || !fs.existsSync(entry.dir)) continue;
      const stat = fs.statSync(entry.dir);
      if (!stat.isDirectory()) continue;
      const real = fs.realpathSync(entry.dir);
      const normKey = real.toLowerCase();
      if (seenReal.has(normKey)) continue;
      seenReal.add(normKey);
      roots.push({ real, name: path.basename(real) || entry.label });
    } catch {
      // skip inaccessible directory
    }
  }
  return roots;
}

function isPathInsideRoot(targetReal, rootReal) {
  const t = process.platform === 'win32' ? targetReal.toLowerCase() : targetReal;
  const r = process.platform === 'win32' ? rootReal.toLowerCase() : rootReal;
  if (t === r) return true;
  const sep = r.endsWith(path.sep) ? '' : path.sep;
  return t.startsWith(r + sep);
}

function registerDesktopIpcHandlers() {
  ipcMain.handle('bw:scan-all-gallery', async (_event, options = {}) => {
    const includeVideos = options.includeVideos !== false;
    const roots = getGalleryRootCandidates(includeVideos);
    allowedMediaRoots.clear();
    for (const r of roots) allowedMediaRoots.add(r.real);

    const items = [];
    const albums = new Set();
    const seenFiles = new Set();
    const visitedDirs = new Set();

    const walk = async (dirPath, rootName, depth) => {
      if (items.length >= MAX_SCAN_FILES || depth > 12) return;
      let realDir;
      try {
        realDir = fs.realpathSync(dirPath);
      } catch {
        return;
      }
      const dirKey = realDir.toLowerCase();
      if (visitedDirs.has(dirKey)) return;
      visitedDirs.add(dirKey);

      let entries;
      try {
        entries = await fs.promises.readdir(realDir, { withFileTypes: true });
      } catch {
        return;
      }

      const subDirs = [];
      const candidateFiles = [];
      for (const entry of entries) {
        if (items.length + candidateFiles.length >= MAX_SCAN_FILES) break;
        const name = entry.name;
        if (!name || (name.startsWith('.') && name.length > 1)) continue;
        const fullPath = path.join(realDir, name);

        if (entry.isDirectory()) {
          if (SKIP_DIR_NAMES.has(name.toLowerCase())) continue;
          subDirs.push(fullPath);
        } else if (entry.isFile()) {
          const ext = path.extname(name).toLowerCase();
          const isImg = IMAGE_EXT_SET.has(ext);
          const isVid = VIDEO_EXT_SET.has(ext);
          if (!isImg && !isVid) continue;
          if (isVid && !includeVideos) continue;
          candidateFiles.push({ fullPath, name, ext, isVid });
        }
      }

      const folderLabel = normalizeFolderLabel(path.basename(realDir) || rootName, false);
      const STAT_BATCH = 32;
      for (let i = 0; i < candidateFiles.length; i += STAT_BATCH) {
        if (items.length >= MAX_SCAN_FILES) return;
        const slice = candidateFiles.slice(i, i + STAT_BATCH);
        const results = await Promise.all(
          slice.map(async (f) => {
            try {
              const stat = await fs.promises.stat(f.fullPath);
              if (!stat.isFile() || stat.size <= 0) return null;
              return { f, stat };
            } catch {
              return null;
            }
          })
        );
        for (const r of results) {
          if (!r || items.length >= MAX_SCAN_FILES) continue;
          const fileKey = r.f.fullPath.toLowerCase();
          if (seenFiles.has(fileKey)) continue;
          seenFiles.add(fileKey);

          const folder = r.f.isVid
            ? normalizeFolderLabel(path.basename(realDir) || rootName, true)
            : folderLabel;
          albums.add(folder);

          const mtimeMs = Number.isFinite(r.stat.mtimeMs) ? Math.round(r.stat.mtimeMs) : 0;
          const birthtimeMs = Number.isFinite(r.stat.birthtimeMs) ? Math.round(r.stat.birthtimeMs) : 0;

          items.push({
            path: r.f.fullPath,
            name: r.f.name,
            size: r.stat.size,
            mtimeMs,
            birthtimeMs,
            folder,
            isVideo: r.f.isVid,
            mimeType: EXT_TO_MIME[r.f.ext] || (r.f.isVid ? 'video/mp4' : 'image/jpeg'),
          });
        }
      }

      for (const sub of subDirs) {
        if (items.length >= MAX_SCAN_FILES) return;
        await walk(sub, rootName, depth + 1);
      }
    };

    for (const r of roots) {
      await walk(r.real, r.name, 0);
    }

    // Sort newest first using the earliest valid filesystem date before EXIF extraction
    const bestFsTs = (it) => {
      const floor = 631152000000; // 1990-01-01
      const cands = [it.mtimeMs, it.birthtimeMs].filter((t) => t > floor);
      return cands.length ? Math.min(...cands) : 0;
    };
    items.sort((a, b) => bestFsTs(b) - bestFsTs(a));

    return {
      items,
      albums: Array.from(albums).sort(),
      roots: roots.map((r) => r.name),
    };
  });

  ipcMain.handle('bw:read-media-file', async (_event, filePath) => {
    if (typeof filePath !== 'string' || !filePath) {
      return { error: 'Invalid file path' };
    }
    let realFile;
    try {
      realFile = fs.realpathSync(filePath);
    } catch {
      return { error: 'File not found' };
    }

    let allowed = false;
    for (const root of allowedMediaRoots) {
      if (isPathInsideRoot(realFile, root)) {
        allowed = true;
        break;
      }
    }
    if (!allowed) {
      return { error: 'Access denied outside scanned gallery folders' };
    }

    const ext = path.extname(realFile).toLowerCase();
    if (!IMAGE_EXT_SET.has(ext) && !VIDEO_EXT_SET.has(ext)) {
      return { error: 'Unsupported media format' };
    }

    try {
      const stat = await fs.promises.stat(realFile);
      if (!stat.isFile()) return { error: 'Not a file' };
      if (stat.size > MAX_READ_BYTES) {
        return { skippedTooLarge: true, size: stat.size };
      }
      const data = await fs.promises.readFile(realFile);
      const exactBytes = new Uint8Array(
        data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)
      );
      return {
        bytes: exactBytes,
        mimeType: EXT_TO_MIME[ext] || (VIDEO_EXT_SET.has(ext) ? 'video/mp4' : 'image/jpeg'),
        name: path.basename(realFile),
        mtimeMs: Math.round(stat.mtimeMs || 0),
        birthtimeMs: Math.round(stat.birthtimeMs || 0),
      };
    } catch {
      return { error: 'Failed to read file' };
    }
  });

  // ---- Auto-Watch Folders (Live Sync on PC, photos only) ----
  ipcMain.handle('bw:set-auto-watch', (_event, enabled) => {
    setAutoWatchEnabled(Boolean(enabled));
    saveBgSettings();
    updateTrayMenu();
    return { enabled: autoWatchEnabled, roots: Array.from(activeWatchRoots) };
  });

  ipcMain.handle('bw:get-auto-watch', () => ({
    enabled: autoWatchEnabled,
    roots: Array.from(activeWatchRoots),
  }));

  // ---- Background Upload Mode, System Tray & Start on Login ----
  ipcMain.handle('bw:set-background-mode', (_event, enabled) => {
    keepInBackground = Boolean(enabled);
    saveBgSettings();
    if (keepInBackground) ensureTray();
    else updateTrayMenu();
    return { keepInBackground, startOnLogin };
  });

  ipcMain.handle('bw:get-background-mode', () => {
    try {
      const loginSettings = app.getLoginItemSettings();
      if (typeof loginSettings?.openAtLogin === 'boolean') {
        startOnLogin = loginSettings.openAtLogin;
      }
    } catch {
      // ignore unsupported platforms
    }
    return { keepInBackground, startOnLogin };
  });

  ipcMain.handle('bw:set-start-on-login', (_event, enabled) => {
    startOnLogin = Boolean(enabled);
    try {
      if (process.platform === 'win32' || process.platform === 'darwin') {
        app.setLoginItemSettings({
          openAtLogin: startOnLogin,
          args: startOnLogin ? ['--hidden'] : [],
        });
      }
    } catch {
      // ignore unsupported platforms
    }
    saveBgSettings();
    return { startOnLogin };
  });

  ipcMain.handle('bw:set-upload-active', (_event, payload = {}) => {
    const active = Boolean(payload.active);
    const done = Number(payload.done) || 0;
    const total = Number(payload.total) || 0;
    if (active) {
      uploadStatusText = total > 0 ? `Uploading ${done}/${total} photos…` : 'Scanning photos…';
      if (powerBlockId === null || !powerSaveBlocker.isStarted(powerBlockId)) {
        try {
          powerBlockId = powerSaveBlocker.start('prevent-app-suspension');
        } catch {
          powerBlockId = null;
        }
      }
    } else {
      uploadStatusText = '';
      if (powerBlockId !== null) {
        try {
          if (powerSaveBlocker.isStarted(powerBlockId)) powerSaveBlocker.stop(powerBlockId);
        } catch {
          // ignore
        }
        powerBlockId = null;
      }
    }
    updateTrayMenu();
    return { active, blocked: powerBlockId !== null };
  });

  // ---- PC-to-Phone LAN Wi-Fi Sync Server ----
  ipcMain.handle('bw:wifi-sync-start', async () => startWifiSyncServer());
  ipcMain.handle('bw:wifi-sync-stop', () => {
    stopWifiSyncServer();
    return { running: false };
  });
  ipcMain.handle('bw:wifi-sync-status', () => getWifiSyncStatus());
}

// ============================================================
// Auto-Watch Folders (debounced recursive photo watcher)
// ============================================================
let autoWatchEnabled = false;
const activeWatchers = [];
const activeWatchRoots = new Set();
const pendingWatchPaths = new Set();
let watchFlushTimer = null;

function stopAutoWatch() {
  for (const w of activeWatchers) {
    try {
      w.close();
    } catch {
      // ignore close errors
    }
  }
  activeWatchers.length = 0;
  activeWatchRoots.clear();
  pendingWatchPaths.clear();
  if (watchFlushTimer) {
    clearTimeout(watchFlushTimer);
    watchFlushTimer = null;
  }
}

function flushWatchedPhotos() {
  watchFlushTimer = null;
  if (!mainWindow || mainWindow.isDestroyed() || pendingWatchPaths.size === 0) {
    pendingWatchPaths.clear();
    return;
  }
  const pathsToCheck = Array.from(pendingWatchPaths);
  pendingWatchPaths.clear();
  const discovered = [];

  for (const filePath of pathsToCheck) {
    try {
      const ext = path.extname(filePath).toLowerCase();
      if (!IMAGE_EXT_SET.has(ext)) continue; // photos only
      if (!fs.existsSync(filePath)) continue;
      const stat = fs.statSync(filePath);
      if (!stat.isFile() || stat.size <= 0) continue;
      const real = fs.realpathSync(filePath);
      const folder = normalizeFolderLabel(path.basename(path.dirname(real)), false);
      discovered.push({
        path: real,
        name: path.basename(real),
        size: stat.size,
        mtimeMs: Math.round(stat.mtimeMs || 0),
        birthtimeMs: Math.round(stat.birthtimeMs || 0),
        folder,
        isVideo: false,
        mimeType: EXT_TO_MIME[ext] || 'image/jpeg',
      });
    } catch {
      // skip transient/locked file
    }
  }

  if (discovered.length > 0 && mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('bw:new-photos-detected', discovered);
  }
}

function setAutoWatchEnabled(enabled) {
  autoWatchEnabled = Boolean(enabled);
  stopAutoWatch();
  if (!autoWatchEnabled) return;

  const roots = getGalleryRootCandidates(false);
  for (const root of roots) {
    allowedMediaRoots.add(root.real);
    activeWatchRoots.add(root.name);
    try {
      const watcher = fs.watch(
        root.real,
        { recursive: process.platform === 'win32' || process.platform === 'darwin' },
        (_eventType, filename) => {
          if (!filename) return;
          const rel = String(filename);
          const parts = rel.split(/[\\/]/);
          if (parts.some((p) => p && (SKIP_DIR_NAMES.has(p.toLowerCase()) || (p.startsWith('.') && p.length > 1)))) {
            return;
          }
          const ext = path.extname(rel).toLowerCase();
          if (!IMAGE_EXT_SET.has(ext)) return;
          pendingWatchPaths.add(path.join(root.real, rel));
          if (watchFlushTimer) clearTimeout(watchFlushTimer);
          watchFlushTimer = setTimeout(flushWatchedPhotos, 600);
        }
      );
      watcher.on('error', () => {
        // ignore transient watcher errors
      });
      activeWatchers.push(watcher);
    } catch {
      // skip unwatchable folder
    }
  }
}

// ============================================================
// PC-to-Phone LAN Wi-Fi Sync Server (PIN-protected)
// ============================================================
let wifiSyncServer = null;
let wifiSyncPort = 0;
let wifiSyncToken = '';
let wifiSyncReceivedCount = 0;

function getLanIpv4Addresses() {
  const out = [];
  const ifaces = os.networkInterfaces();
  for (const name of Object.keys(ifaces)) {
    for (const info of ifaces[name] || []) {
      if (info.family === 'IPv4' && !info.internal) {
        out.push(info.address);
      }
    }
  }
  return out;
}

function tokensMatch(provided, expected) {
  if (typeof provided !== 'string' || typeof expected !== 'string' || !expected) return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function getWifiSyncStatus() {
  const ips = getLanIpv4Addresses();
  const running = Boolean(wifiSyncServer && wifiSyncPort > 0);
  return {
    running,
    port: running ? wifiSyncPort : 0,
    pin: running ? wifiSyncToken : '',
    urls: running ? ips.map((ip) => `http://${ip}:${wifiSyncPort}/?token=${wifiSyncToken}`) : [],
    receivedCount: wifiSyncReceivedCount,
  };
}

function stopWifiSyncServer() {
  if (wifiSyncServer) {
    try {
      wifiSyncServer.close();
    } catch {
      // ignore close errors
    }
    wifiSyncServer = null;
  }
  wifiSyncPort = 0;
  wifiSyncToken = '';
}

function sanitizeUploadFilename(rawName) {
  const base = path.basename(String(rawName || 'photo.jpg')).replace(/[^\w.\- ()]/g, '_').trim();
  const safe = base || 'photo.jpg';
  const ext = path.extname(safe).toLowerCase();
  if (!IMAGE_EXT_SET.has(ext)) return null;
  return safe.slice(0, 120);
}

const WIFI_UPLOAD_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
<title>Wi-Fi Photo Sync</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;background:#050608;color:#f5f7fa;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px}
  .card{width:100%;max-width:420px;background:#0f1117;border:1px solid rgba(255,255,255,.1);border-radius:24px;padding:24px;box-shadow:0 24px 60px rgba(0,0,0,.6)}
  h1{margin:0 0 6px;font-size:20px}
  p{margin:0 0 18px;font-size:13px;color:#9aa3b2;line-height:1.45}
  .pin{width:100%;padding:12px 14px;border-radius:14px;border:1px solid rgba(255,255,255,.14);background:#07080b;color:#fff;font-size:16px;letter-spacing:.2em;text-align:center;margin-bottom:14px}
  .btn{width:100%;padding:14px;border:0;border-radius:16px;background:#2d8cff;color:#fff;font-weight:600;font-size:15px;cursor:pointer}
  .btn:disabled{opacity:.55}
  .status{margin-top:14px;font-size:13px;color:#7ab8ff;min-height:20px;text-align:center}
  .bar{height:6px;background:rgba(255,255,255,.1);border-radius:999px;overflow:hidden;margin-top:8px;display:none}
  .fill{height:100%;width:0;background:#2d8cff;transition:width .18s}
</style>
</head>
<body>
  <div class="card">
    <h1>Wi-Fi Photo Sync</h1>
    <p>Send photos straight to your Windows 11 PC over local Wi-Fi. Original dates are preserved automatically.</p>
    <input id="pin" class="pin" inputmode="numeric" maxlength="6" placeholder="6-digit PIN" />
    <input id="picker" type="file" accept="image/*" multiple hidden />
    <button id="go" class="btn">Choose &amp; Send Photos</button>
    <div class="bar" id="bar"><div class="fill" id="fill"></div></div>
    <div class="status" id="status"></div>
  </div>
<script>
const params = new URLSearchParams(location.search);
const pinEl = document.getElementById('pin');
const picker = document.getElementById('picker');
const go = document.getElementById('go');
const statusEl = document.getElementById('status');
const bar = document.getElementById('bar');
const fill = document.getElementById('fill');
if (params.get('token')) pinEl.value = params.get('token');
go.onclick = () => {
  if (pinEl.value.trim().length < 4) { statusEl.textContent = 'Enter the 6-digit PIN shown on your PC.'; return; }
  picker.click();
};
picker.onchange = async () => {
  const files = Array.from(picker.files || []).filter(f => f.type.startsWith('image/'));
  if (!files.length) return;
  const token = pinEl.value.trim();
  go.disabled = true;
  bar.style.display = 'block';
  let ok = 0, fail = 0;
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    statusEl.textContent = 'Sending ' + (i + 1) + '/' + files.length + ' · ' + f.name;
    fill.style.width = Math.round((i / files.length) * 100) + '%';
    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: {
          'x-sync-token': token,
          'x-filename': encodeURIComponent(f.name),
          'x-last-modified': String(f.lastModified || Date.now()),
          'content-type': f.type || 'application/octet-stream'
        },
        body: f
      });
      if (res.ok) ok++; else fail++;
    } catch { fail++; }
  }
  fill.style.width = '100%';
  statusEl.textContent = 'Sent ' + ok + ' photo' + (ok === 1 ? '' : 's') + (fail ? ' (' + fail + ' failed)' : '') + '!';
  go.disabled = false;
  picker.value = '';
};
</script>
</body>
</html>`;

async function startWifiSyncServer() {
  if (wifiSyncServer && wifiSyncPort > 0) {
    return getWifiSyncStatus();
  }
  wifiSyncToken = String(crypto.randomInt(100000, 999999));
  wifiSyncReceivedCount = 0;

  const wifiDir = path.join(app.getPath('pictures') || os.homedir(), 'WiFi Sync');
  try {
    fs.mkdirSync(wifiDir, { recursive: true });
    allowedMediaRoots.add(fs.realpathSync(wifiDir));
  } catch {
    // ignore if directory cannot be created yet
  }

  const MAX_WIFI_BYTES = 60 * 1024 * 1024;
  wifiSyncServer = http.createServer((req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://localhost');
    const token = req.headers['x-sync-token'] || reqUrl.searchParams.get('token') || '';

    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'x-sync-token, x-filename, x-last-modified, content-type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    if (req.method === 'GET' && reqUrl.pathname === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(WIFI_UPLOAD_HTML);
      return;
    }

    if (!tokensMatch(String(token), wifiSyncToken)) {
      res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Invalid pairing PIN' }));
      return;
    }

    if (req.method === 'GET' && reqUrl.pathname === '/api/ping') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, name: os.hostname() }));
      return;
    }

    if (req.method === 'POST' && reqUrl.pathname === '/api/upload') {
      let decodedName = 'photo.jpg';
      try {
        decodedName = decodeURIComponent(String(req.headers['x-filename'] || 'photo.jpg'));
      } catch {
        decodedName = 'photo.jpg';
      }
      const safeName = sanitizeUploadFilename(decodedName);
      if (!safeName) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Only photo files are accepted' }));
        return;
      }

      const chunks = [];
      let total = 0;
      let aborted = false;
      req.on('data', (chunk) => {
        total += chunk.length;
        if (total > MAX_WIFI_BYTES) {
          aborted = true;
          res.writeHead(413, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: 'File too large (max 60 MB)' }));
          req.destroy();
          return;
        }
        chunks.push(chunk);
      });
      req.on('end', () => {
        if (aborted) return;
        try {
          fs.mkdirSync(wifiDir, { recursive: true });
          const realWifiDir = fs.realpathSync(wifiDir);
          allowedMediaRoots.add(realWifiDir);

          let outPath = path.join(realWifiDir, safeName);
          if (fs.existsSync(outPath)) {
            const parsed = path.parse(safeName);
            outPath = path.join(realWifiDir, `${parsed.name}_${Date.now()}${parsed.ext}`);
          }
          const buf = Buffer.concat(chunks);
          fs.writeFileSync(outPath, buf);

          const lmRaw = Number(req.headers['x-last-modified'] || 0);
          if (Number.isFinite(lmRaw) && lmRaw > 631152000000 && lmRaw <= Date.now() + 2 * 86400000) {
            const d = new Date(lmRaw);
            try {
              fs.utimesSync(outPath, d, d);
            } catch {
              // ignore utimes errors
            }
          }

          const stat = fs.statSync(outPath);
          const ext = path.extname(outPath).toLowerCase();
          wifiSyncReceivedCount++;
          const payload = {
            path: outPath,
            name: path.basename(outPath),
            size: stat.size,
            mtimeMs: Math.round(stat.mtimeMs || 0),
            birthtimeMs: Math.round(stat.birthtimeMs || 0),
            folder: 'WiFi Sync',
            isVideo: false,
            mimeType: EXT_TO_MIME[ext] || 'image/jpeg',
          };
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('bw:wifi-photo-received', payload);
          }

          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: true, name: payload.name, size: payload.size }));
        } catch {
          res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: 'Failed to save photo' }));
        }
      });
      return;
    }

    res.writeHead(404);
    res.end('Not Found');
  });

  await new Promise((resolve, reject) => {
    const onErr = (err) => {
      if (err && err.code === 'EADDRINUSE') {
        wifiSyncServer.listen(0, '0.0.0.0', () => {
          const addr = wifiSyncServer.address();
          wifiSyncPort = typeof addr === 'object' && addr ? addr.port : 0;
          resolve();
        });
      } else {
        reject(err);
      }
    };
    wifiSyncServer.once('error', onErr);
    wifiSyncServer.listen(41748, '0.0.0.0', () => {
      wifiSyncServer.removeListener('error', onErr);
      const addr = wifiSyncServer.address();
      wifiSyncPort = typeof addr === 'object' && addr ? addr.port : 41748;
      resolve();
    });
  });

  return getWifiSyncStatus();
}

function resolveDistDir() {
  const candidates = [
    path.join(__dirname, 'dist'),
    path.join(process.resourcesPath || '', 'app.asar', 'dist'),
    path.join(process.resourcesPath || '', 'dist'),
  ];
  for (const dir of candidates) {
    if (dir && fs.existsSync(path.join(dir, 'index.html'))) {
      return dir;
    }
  }
  return path.join(__dirname, 'dist');
}

function createStaticServer(distDir) {
  const normalizedRoot = path.resolve(distDir);

  return http.createServer((req, res) => {
    const rawUrl = (req.url || '/').split('?')[0].split('#')[0];
    if (rawUrl === '/api/health') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, aiAvailable: false, desktop: true }));
      return;
    }

    let safePath = '/';
    try {
      safePath = decodeURIComponent(rawUrl);
    } catch {
      res.writeHead(400);
      res.end('Bad Request');
      return;
    }

    const relPath = safePath.replace(/^[/\\]+/, '');
    let targetFile = path.resolve(normalizedRoot, relPath || 'index.html');

    // Prevent directory traversal
    if (!targetFile.startsWith(normalizedRoot)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    if (!fs.existsSync(targetFile) || fs.statSync(targetFile).isDirectory()) {
      // SPA fallback for client routes
      const hasExt = path.extname(relPath).length > 0;
      if (hasExt) {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      targetFile = path.join(normalizedRoot, 'index.html');
    }

    const ext = path.extname(targetFile).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const cacheHeader = ext === '.html' ? 'no-cache' : 'public, max-age=3600';

    try {
      const stat = fs.statSync(targetFile);
      res.writeHead(200, {
        'Content-Type': contentType,
        'Content-Length': stat.size,
        'Cache-Control': cacheHeader,
      });
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      fs.createReadStream(targetFile).pipe(res);
    } catch {
      res.writeHead(500);
      res.end('Internal Server Error');
    }
  });
}

function listenOnStablePort(server) {
  return new Promise((resolve, reject) => {
    let idx = 0;
    const tryNext = () => {
      const port = PREFERRED_PORTS[idx++];
      const onError = (err) => {
        server.removeListener('listening', onListening);
        if (err && err.code === 'EADDRINUSE' && idx < PREFERRED_PORTS.length) {
          tryNext();
        } else {
          reject(err);
        }
      };
      const onListening = () => {
        server.removeListener('error', onError);
        const addr = server.address();
        resolve(typeof addr === 'object' && addr ? addr.port : port);
      };
      server.once('error', onError);
      server.once('listening', onListening);
      server.listen(port, '127.0.0.1');
    };
    tryNext();
  });
}

function createWindow(url, startHidden = false) {
  const iconPath = resolveAppIconPath();

  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 900,
    minHeight: 600,
    title: APP_TITLE,
    backgroundColor: '#000000',
    autoHideMenuBar: true,
    show: false,
    ...(iconPath ? { icon: iconPath } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      backgroundThrottling: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    if (mainWindow && !startHidden) mainWindow.show();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url: targetUrl }) => {
    if (/^https?:\/\//i.test(targetUrl) && !targetUrl.startsWith('http://127.0.0.1:')) {
      void shell.openExternal(targetUrl);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    if (!targetUrl.startsWith('http://127.0.0.1:') && /^https?:\/\//i.test(targetUrl)) {
      event.preventDefault();
      void shell.openExternal(targetUrl);
    }
  });

  mainWindow.on('close', (event) => {
    if (!isQuitting && keepInBackground) {
      event.preventDefault();
      mainWindow.hide();
      const t = ensureTray();
      if (t && !trayBalloonShown && process.platform === 'win32' && typeof t.displayBalloon === 'function') {
        trayBalloonShown = true;
        try {
          t.displayBalloon({
            title: APP_TITLE,
            content: 'Still running in the system tray for background photo uploads & Auto-Watch.',
          });
        } catch {
          // ignore balloon errors
        }
      }
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  void mainWindow.loadURL(url);
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.on('before-quit', () => {
    isQuitting = true;
    if (powerBlockId !== null) {
      try {
        if (powerSaveBlocker.isStarted(powerBlockId)) powerSaveBlocker.stop(powerBlockId);
      } catch {
        // ignore
      }
      powerBlockId = null;
    }
  });

  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null);
    app.setAppUserModelId('com.billworld.gallery');
    loadBgSettings();
    if (autoWatchEnabled) {
      setAutoWatchEnabled(true);
    }
    registerDesktopIpcHandlers();

    const distDir = resolveDistDir();
    staticServer = createStaticServer(distDir);
    const port = await listenOnStablePort(staticServer);
    const appUrl = `http://127.0.0.1:${port}/`;

    const startHidden = process.argv.includes('--hidden') && keepInBackground;
    ensureTray();
    createWindow(appUrl, startHidden);

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow(appUrl, false);
      } else if (mainWindow) {
        mainWindow.show();
        mainWindow.focus();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (!isQuitting && keepInBackground) return;
    stopAutoWatch();
    stopWifiSyncServer();
    if (tray) {
      try {
        tray.destroy();
      } catch {
        // ignore
      }
      tray = null;
    }
    if (staticServer) {
      try {
        staticServer.close();
      } catch {
        // ignore close errors
      }
      staticServer = null;
    }
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
