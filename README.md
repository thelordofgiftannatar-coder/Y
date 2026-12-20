# Bill World — Photo & Video Gallery (Windows 11 PC & Android APK)

<p align="center">
  <img src="public/assets/aistudio/1794786385400_d20ca9b5.jpg" alt="Bill World App Icon & Cover" width="320" />
</p>

**Bill World** is a pure-black photo & video gallery, **Main Photo Opener**, installable **Windows 11 PC Desktop App**, and **Android APK** built with React 19, TypeScript, Tailwind CSS v4, Vite, and Express.

## Key Features

- **Pure-Black Gallery UI (`Photos | Albums | Tools`)**:
  - **Photos**: Edge-to-edge responsive grid (4-column on mobile, full Windows 11 widescreen grid with left Mica navigation rail on PC), newest (youngest) items strictly above and older items below, animated Day/Month zoom toggle, and video duration badges.
  - **Albums**: Borderless 3-column thumbnail grid on mobile / multi-column on PC, Favourites, Trash, Videos, Screenshots, Recently Added, Archive, Locked (PIN-protected), and Smart Album suggestions.
  - **Tools**: Ocean-banner storage usage card, **Clean photos** (duplicate finder, large files, screenshots, trash), **Compress photos** (batch local optimization skipping videos), and **Collage** builder.
- **Persistent Device Storage & Original Creation Dates**:
  - Saves every uploaded photo and video **individually and immediately** in IndexedDB v2 with persistent storage protection (`navigator.storage.persist()`) so you never need to re-upload files.
  - Automatically skips exact duplicate uploads.
  - Extracts and preserves original file creation date & time from EXIF, PNG/WebP/HEIC/MP4/MOV metadata, filenames, and original file timestamps.
- **Video Auto-Play & Main Photo Opener**:
  - Full zoom/pan (`1×`–`8×`), arrow key navigation (`←` / `→` / `Home` / `End` / `Backspace`), automatic video playback in viewer & slideshow (`S` / `Space`), and history return.
- **Two-Stage Background Analysis Worker**:
  - Local off-thread Web Worker pre-tags photos (`src/workers/objectDetection.worker.ts`) and optionally enriches them via Gemini Vision when `GEMINI_API_KEY` is configured on the server.

## Automated GitHub Workflows

This repository includes two ready-to-run GitHub Actions workflows:

### 1. Android APK (`.github/workflows/build-android-apk.yml`)
- Runs on every push to `main`/`master`, on `v*` tags, or manually from the **Actions** tab.
- Wraps the built web app using **Capacitor**, embeds the **Bill World** launcher icon across all `mipmap-*` densities, configures media/camera permissions, and compiles an installable APK.
- Download **`Bill-World-Android-APK`** (`Bill-World-Android.apk`) from the workflow run artifacts (or from GitHub **Releases** when you push a tag like `v1.0.0`).

### 2. Windows 11 PC App (`.github/workflows/build-windows11.yml`)
- Type-checks (`npm run lint`) and builds the app (`npm run build`).
- Packages **`Bill-World-Windows11.zip`** containing `dist`, `public`, `windows/`, `server.ts`, `package.json`, `.env.example`, and `README.md`.
- Download **`Bill-World-Windows11-PC`** from the workflow run artifacts (or from GitHub **Releases** on `v*` tags).

## Running Locally

```bash
npm install
cp .env.example .env
# Optional: set GEMINI_API_KEY in .env for server-side Gemini Vision search & captions
npm run dev
```

Open `http://localhost:3000`.

## Installing on Windows 11 PC

1. **Via Microsoft Edge / Chrome**: Open the running app and click **Install App** in the top bar (or address bar). Assign image/video extensions in **Settings → Apps → Default apps → Bill World**.
2. **Via Included Scripts**: Run `windows\install-windows11-app.ps1` in PowerShell to create Desktop & Start Menu shortcuts using `public\app-icon.ico`, or double-click `windows\launch-win11.bat`.

## Production Build

```bash
npm run lint
npm run build
npm start
```
