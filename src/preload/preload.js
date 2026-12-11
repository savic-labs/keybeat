const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('keybeat', {
  selectFiles: () => ipcRenderer.invoke('select-files'),
  analyzeFile: (filePath) => ipcRenderer.invoke('analyze-file', filePath),
  renameFile: (payload) => ipcRenderer.invoke('rename-file', payload),
  exportCsv: (rows) => ipcRenderer.invoke('export-csv', rows),
  windowMinimize: () => ipcRenderer.invoke('window-minimize'),
  windowMaximize: () => ipcRenderer.invoke('window-maximize'),
  windowClose: () => ipcRenderer.invoke('window-close')
});