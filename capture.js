// Standalone screenshot capture for KeyBeat
// Run with: set KEYBEAT_CAPTURE=1 && npx electron capture.js
// Optionally: set KEYBEAT_REAL_FILE=<path> to capture a real analysis result
require('./src/main/main.js'); // registers IPC handlers + starts analyzer

const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

app.disableHardwareAcceleration();

const realFile = process.env.KEYBEAT_REAL_FILE || null;

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    show: false,
    backgroundColor: '#060709',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'src', 'preload', 'preload.js'),
    },
  });

  const indexPath = path.join(__dirname, 'src', 'renderer', 'index.html');
  const query = realFile
    ? `?real=1&file=${encodeURIComponent(realFile)}`
    : '?demo=1';
  await win.loadURL(pathToFileURL(indexPath).href + query);

  if (realFile) {
    // Wait for the real analysis + rename to finish before capturing
    const deadline = Date.now() + 180000;
    while (Date.now() < deadline) {
      const done = await win.webContents
        .executeJavaScript('!!window.__keybeatDone')
        .catch(() => false);
      if (done) break;
      await new Promise(r => setTimeout(r, 1000));
    }
  }

  // Wait for fonts and rendering to settle
  try {
    await win.webContents.executeJavaScript('document.fonts.ready.then(() => true)');
  } catch (e) { /* fonts may fail offline — fallback fonts are fine */ }
  await new Promise(r => setTimeout(r, 800));

  const image = await win.webContents.capturePage();
  const outPath = path.join(__dirname, 'keybeat-app-screenshot.png');
  fs.writeFileSync(outPath, image.toPNG());
  console.log('SCREENSHOT_SAVED:' + outPath);
  app.quit();
});

app.on('window-all-closed', () => app.quit());