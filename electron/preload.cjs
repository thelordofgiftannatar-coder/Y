const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('billWorldDesktop', {
  isDesktop: true,
  scanAllGallery: (options) => ipcRenderer.invoke('bw:scan-all-gallery', options || {}),
  readMediaFile: (filePath) => ipcRenderer.invoke('bw:read-media-file', filePath),
});
