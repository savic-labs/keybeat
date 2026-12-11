# KeyBeat

Desktop application for musical key and BPM detection. Drop in audio files; KeyBeat detects
each file's key and tempo and renames it in place with the detected values. Runs offline
on Windows and Linux.

![KeyBeat](screenshots/keybeat-analyzed.png)

## Features

- Key detection in Camelot, OpenKey, and standard musical notation
- BPM detection via beat tracking
- In-place renaming — `track [Am] [120bpm].wav`; files are renamed, never copied
- Batch queue with per-file status and CSV export
- Fully offline after install

## Architecture

Electron shell (`src/main`, `src/preload`, `src/renderer`) plus a frozen Python analyzer
subprocess. The shell sends `{"id","path"}` requests over stdin; the analyzer returns NDJSON
results carrying the detected key, BPM, and confidence. The analyzer ships as an extra
resource inside the packaged app.

The key-detection model and analyzer server originate from OpenKeyScan (MIT, Alexander Sommer)
via the rekordcloud fork. The complete analyzer source is vendored under `analyzer/`, modified
only for packaging and the frozen-bundle fixes noted in its header. Component list:
THIRD-PARTY-LICENSES.md.

## Building

The frozen analyzer bundle (PyInstaller onedir) is not committed to this repo. Build it from the
PyInstaller spec in `analyzer/` — Windows via `analyzer/build.bat`, Linux via
`analyzer/build-linux-x64.sh` (runs PyInstaller inside an x64 Debian container) — then place the
result at:

- Windows: `build-resources/analyzer/`
- Linux: `build-resources/analyzer-linux/`

Then:

```bash
npm install
npx electron-builder --win
npx electron-builder --linux AppImage
```

## Development

```bash
npm install
npm run dev
```

Headless end-to-end check against a single file:

```bash
KEYBEAT_TEST_FILE=/path/to/file.wav npx electron .
```

UI screenshot capture (used for the image above):

```bash
KEYBEAT_CAPTURE=1 KEYBEAT_REAL_FILE=/path/to/file.wav npx electron capture.js
```

## License

MIT — see LICENSE. Third-party components and their licenses: THIRD-PARTY-LICENSES.md.