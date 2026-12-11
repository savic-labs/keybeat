const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const log = require('electron-log');

let mainWindow;
let analyzerProcess;
let pendingRequests = new Map();
let analyzerReady = false;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    frame: false,
    backgroundColor: '#060709',
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  
  if (process.env.NODE_ENV === 'development') {
    mainWindow.webContents.openDevTools();
  }
}

// Analyzer process management
function startAnalyzer() {
  const analyzerBin = process.platform === 'win32' ? 'openkeyscan-analyzer.exe' : 'openkeyscan-analyzer';
  const analyzerDir = app.isPackaged
    ? path.join(process.resourcesPath, 'analyzer')
    : path.join(__dirname, '../../build-resources', process.platform === 'win32' ? 'analyzer' : 'analyzer-linux');
  const analyzerPath = path.join(analyzerDir, analyzerBin);

  analyzerProcess = spawn(analyzerPath, ['--workers', '2'], {
    stdio: ['pipe', 'pipe', 'pipe']
  });

  analyzerProcess.stdout.on('data', (data) => {
    const lines = data.toString().split('\n').filter(l => l.trim());
    for (const line of lines) {
      try {
        const response = JSON.parse(line);
        handleAnalyzerResponse(response);
      } catch (e) {
        log.warn('Non-JSON output from analyzer:', line);
      }
    }
  });

  analyzerProcess.stderr.on('data', (data) => {
    log.info('Analyzer stderr:', data.toString());
  });

  analyzerProcess.on('error', (err) => {
    log.error('Analyzer process error:', err);
  });

  analyzerProcess.on('exit', (code) => {
    log.info('Analyzer exited with code:', code);
    analyzerProcess = null;
  });
}

function handleAnalyzerResponse(response) {
  if (response.type === 'ready') {
    analyzerReady = true;
    log.info('Analyzer ready');
    return;
  }
  
  if (response.id && pendingRequests.has(response.id)) {
    const { resolve, reject } = pendingRequests.get(response.id);
    pendingRequests.delete(response.id);
    
    if (response.status === 'success') {
      resolve(response);
    } else {
      reject(new Error(response.error || 'Analysis failed'));
    }
  }
}

function analyzeFile(filePath) {
  return new Promise((resolve, reject) => {
    if (!analyzerProcess) {
      reject(new Error('Analyzer not running'));
      return;
    }

    const id = Date.now().toString();
    pendingRequests.set(id, { resolve, reject });

    const request = JSON.stringify({ id, path: filePath }) + '\n';
    analyzerProcess.stdin.write(request);
  });
}

// Rename in place — never copies, never duplicates.
// Target name: "<original base> [Key] [BPMbpm].ext". Skips if target exists.
function renameForFile(filePath, key, bpm) {
  try {
    const dir = path.dirname(filePath);
    const ext = path.extname(filePath);
    const base = path.basename(filePath, ext);
    const shortKey = String(key).replace(' minor', 'm').replace(' major', '');
    const bpmPart = bpm ? ` [${Math.round(bpm)}bpm]` : '';
    const target = path.join(dir, `${base} [${shortKey}]${bpmPart}${ext}`);
    if (fs.existsSync(target)) {
      return { renamed: false, reason: 'target-exists', target };
    }
    fs.renameSync(filePath, target);
    return { renamed: true, target };
  } catch (error) {
    return { renamed: false, reason: error.message };
  }
}

// IPC handlers
ipcMain.handle('select-files', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: 'Audio', extensions: ['mp3', 'm4a', 'flac', 'wav', 'ogg', 'aac'] }
    ]
  });
  return result.filePaths;
});

ipcMain.handle('analyze-file', async (event, filePath) => {
  try {
    return await analyzeFile(filePath);
  } catch (error) {
    log.error('Analysis error:', error);
    throw error;
  }
});

ipcMain.handle('rename-file', async (event, { filePath, key, bpm }) => {
  return renameForFile(filePath, key, bpm);
});

ipcMain.handle('export-csv', async (event, rows) => {
  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: 'Export results',
    defaultPath: 'keybeat-results.csv',
    filters: [{ name: 'CSV files', extensions: ['csv'] }],
  });
  if (canceled || !filePath) return { exported: false };
  const esc = (v) => {
    const s = v == null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = ['File,Key,BPM,Camelot'];
  for (const r of rows) {
    lines.push([esc(r.name), esc(r.key), esc(r.bpm), esc(r.camelot)].join(','));
  }
  fs.writeFileSync(filePath, lines.join('\n') + '\n', 'utf8');
  return { exported: true, path: filePath };
});

ipcMain.handle('window-minimize', () => mainWindow.minimize());
ipcMain.handle('window-maximize', () => {
  if (mainWindow.isMaximized()) {
    mainWindow.unmaximize();
  } else {
    mainWindow.maximize();
  }
});
ipcMain.handle('window-close', () => mainWindow.close());

// Headless end-to-end test: KEYBEAT_TEST_FILE=<path> runs the real
// analyze + rename code path and prints TEST_RESULT as JSON.
async function runHeadlessTest() {
  const testFile = process.env.KEYBEAT_TEST_FILE;
  const deadline = Date.now() + 90000;
  while (!analyzerReady && Date.now() < deadline) {
    await new Promise(r => setTimeout(r, 250));
  }
  if (!analyzerReady) {
    console.log('TEST_ERROR: analyzer did not become ready');
    app.quit();
    return;
  }
  try {
    const result = await analyzeFile(testFile);
    const key = result.key || result.camelot || null;
    const rename = renameForFile(testFile, key, result.bpm || null);
    console.log('TEST_RESULT:' + JSON.stringify({ result, rename }));
  } catch (error) {
    console.log('TEST_ERROR:' + error.message);
  } finally {
    if (analyzerProcess) analyzerProcess.kill();
    app.quit();
  }
}

app.whenReady().then(() => {
  if (process.env.KEYBEAT_TEST_FILE) {
    startAnalyzer();
    runHeadlessTest();
    return;
  }
  if (process.env.KEYBEAT_CAPTURE) {
    // capture.js owns the window; we only provide IPC + analyzer
    startAnalyzer();
    return;
  }
  createWindow();
  startAnalyzer();
});

app.on('window-all-closed', () => {
  if (analyzerProcess) {
    analyzerProcess.kill();
  }
  app.quit();
});