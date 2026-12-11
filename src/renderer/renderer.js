// KeyBeat renderer — premium file management

const emptyState = document.getElementById('emptyState');
const fileGrid = document.getElementById('fileGrid');
const resultsBar = document.getElementById('resultsBar');
const resultsCount = document.getElementById('resultsCount');
const exportCsvBtn = document.getElementById('exportCsvBtn');
let files = [];

// Drag and drop
document.body.addEventListener('dragover', (e) => {
  e.preventDefault();
  document.body.classList.add('drag-over');
});

document.body.addEventListener('dragleave', (e) => {
  if (e.target === document.body) {
    document.body.classList.remove('drag-over');
  }
});

document.body.addEventListener('drop', async (e) => {
  e.preventDefault();
  document.body.classList.remove('drag-over');
  
  const paths = Array.from(e.dataTransfer.files).map(f => f.path);
  await addFiles(paths);
});

async function selectFiles() {
  const paths = await window.keybeat?.selectFiles();
  if (paths?.length) await addFiles(paths);
}

async function addFiles(paths) {
  if (paths.length === 0) return;
  
  emptyState.style.display = 'none';
  fileGrid.style.display = 'grid';
  resultsBar.style.display = 'flex';
  updateResultsBar();

  for (const path of paths) {
    const file = {
      id: Date.now() + Math.random(),
      path: path,
      name: path.split(/[\\/]/).pop(),
      status: 'analyzing',
      key: null,
      bpm: null
    };
    files.push(file);
    renderCard(file);
    analyzeFile(file);
  }
}

function updateResultsBar() {
  const done = files.filter(f => f.status === 'complete').length;
  resultsCount.textContent = done
    ? `${done} of ${files.length} track${files.length === 1 ? '' : 's'} analyzed`
    : '';
}

async function exportCsv() {
  const rows = files
    .filter(f => f.status === 'complete')
    .map(f => ({ name: f.name, key: f.key, bpm: f.bpm, camelot: f.camelot }));
  if (!rows.length) return;
  const res = await window.keybeat?.exportCsv(rows);
  if (res?.exported) {
    const original = exportCsvBtn.innerHTML;
    exportCsvBtn.textContent = 'Saved';
    setTimeout(() => { exportCsvBtn.innerHTML = original; }, 1800);
  }
}

function renderCard(file) {
  const card = document.createElement('div');
  card.className = 'file-card';
  card.innerHTML = `
    <div class="file-card-header">
      <div class="file-name" id="name-${file.id}">${file.name}</div>
      <div class="file-status ${file.status}" id="status-${file.id}">Analyzing</div>
    </div>
    <div class="file-metrics">
      <div class="metric">
        <span class="metric-label">Key</span>
        <span class="metric-value pending" id="key-${file.id}">—</span>
      </div>
      <div class="metric">
        <span class="metric-label">BPM</span>
        <span class="metric-value pending" id="bpm-${file.id}">—</span>
      </div>
    </div>
  `;
  fileGrid.appendChild(card);
}

async function analyzeFile(file) {
  try {
    const result = await window.keybeat?.analyzeFile(file.path);
    
    file.status = 'complete';
    file.key = result.key || result.camelot || result.openkey;
    file.bpm = result.bpm;
    file.camelot = result.camelot;
    updateResultsBar();
    
    const statusEl = document.getElementById(`status-${file.id}`);
    statusEl.textContent = 'Complete';
    statusEl.className = `file-status ${file.status}`;
    
    const keyEl = document.getElementById(`key-${file.id}`);
    keyEl.textContent = file.key;
    keyEl.classList.remove('pending');
    
    if (file.bpm) {
      const bpmEl = document.getElementById(`bpm-${file.id}`);
      bpmEl.textContent = Math.round(file.bpm);
      bpmEl.classList.remove('pending');
    }
    
    // Rename the source file in place — key/BPM baked into the filename
    const renamed = await window.keybeat?.renameFile({
      filePath: file.path,
      key: file.key,
      bpm: file.bpm
    });
    if (renamed?.renamed) {
      file.path = renamed.target;
      file.name = renamed.target.split(/[\\/]/).pop();
      document.getElementById(`name-${file.id}`).textContent = file.name;
    }
  } catch (error) {
    file.status = 'error';
    const statusEl = document.getElementById(`status-${file.id}`);
    statusEl.textContent = 'Error';
    statusEl.className = `file-status ${file.status}`;
  }
}

// Demo mode for screenshots — load with ?demo=1
function renderDemoCard(name, status, key, bpm) {
  const card = document.createElement('div');
  card.className = 'file-card';
  const statusClass = status === 'Complete' ? 'complete' : 'analyzing';
  const keyPending = key ? '' : ' pending';
  const bpmPending = bpm ? '' : ' pending';
  card.innerHTML = `
    <div class="file-card-header">
      <div class="file-name">${name}</div>
      <div class="file-status ${statusClass}">${status}</div>
    </div>
    <div class="file-metrics">
      <div class="metric">
        <span class="metric-label">Key</span>
        <span class="metric-value${keyPending}">${key || '—'}</span>
      </div>
      <div class="metric">
        <span class="metric-label">BPM</span>
        <span class="metric-value${bpmPending}">${bpm || '—'}</span>
      </div>
    </div>
  `;
  fileGrid.appendChild(card);
}

function runDemo() {
  emptyState.style.display = 'none';
  fileGrid.style.display = 'grid';
  renderDemoCard('Queen — Bohemian Rhapsody.mp3', 'Complete', 'Bb', '72');
  renderDemoCard('Michael Jackson — Billie Jean.mp3', 'Complete', 'F#m', '117');
  renderDemoCard('Daft Punk — Instant Crush.mp3', 'Analyzing', null, null);
}

const params = new URLSearchParams(location.search);
if (params.get('demo')) {
  runDemo();
}
if (params.get('real')) {
  const realPath = params.get('file');
  if (realPath) {
    addFiles([realPath]);
    const poll = setInterval(() => {
      if (files.length && files[0].status === 'complete') {
        window.__keybeatDone = true;
        clearInterval(poll);
      }
    }, 500);
  }
}