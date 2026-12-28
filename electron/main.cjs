const { app, BrowserWindow, shell, Menu, ipcMain } = require('electron');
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

function createWindow(url) {
  const iconCandidates = [
    path.join(__dirname, 'build', 'icon.ico'),
    path.join(__dirname, 'dist', 'app-icon.ico'),
  ];
  const iconPath = iconCandidates.find((p) => fs.existsSync(p));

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
    },
  });

  mainWindow.once('ready-to-show', () => {
    if (mainWindow) mainWindow.show();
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

  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null);
    app.setAppUserModelId('com.billworld.gallery');
    registerDesktopIpcHandlers();

    const distDir = resolveDistDir();
    staticServer = createStaticServer(distDir);
    const port = await listenOnStablePort(staticServer);
    const appUrl = `http://127.0.0.1:${port}/`;

    createWindow(appUrl);

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow(appUrl);
      }
    });
  });

  app.on('window-all-closed', () => {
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
