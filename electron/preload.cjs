const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('billWorldDesktop', {
  isDesktop: true,
  scanAllGallery: (options) => ipcRenderer.invoke('bw:scan-all-gallery', options || {}),
  readMediaFile: (filePath) => ipcRenderer.invoke('bw:read-media-file', filePath),
  setAutoWatch: (enabled) => ipcRenderer.invoke('bw:set-auto-watch', Boolean(enabled)),
  getAutoWatch: () => ipcRenderer.invoke('bw:get-auto-watch'),
  setBackgroundMode: (enabled) => ipcRenderer.invoke('bw:set-background-mode', Boolean(enabled)),
  getBackgroundMode: () => ipcRenderer.invoke('bw:get-background-mode'),
  setStartOnLogin: (enabled) => ipcRenderer.invoke('bw:set-start-on-login', Boolean(enabled)),
  setUploadActive: (payload) => ipcRenderer.invoke('bw:set-upload-active', payload || {}),
  onBackgroundSettingChanged: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = (_event, patch) => callback(patch);
    ipcRenderer.on('bw:bg-setting-changed', handler);
    return () => ipcRenderer.removeListener('bw:bg-setting-changed', handler);
  },
  onNewPhotosDetected: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = (_event, items) => callback(items);
    ipcRenderer.on('bw:new-photos-detected', handler);
    return () => ipcRenderer.removeListener('bw:new-photos-detected', handler);
  },
  wifiSyncStart: () => ipcRenderer.invoke('bw:wifi-sync-start'),
  wifiSyncStop: () => ipcRenderer.invoke('bw:wifi-sync-stop'),
  wifiSyncStatus: () => ipcRenderer.invoke('bw:wifi-sync-status'),
  onWifiPhotoReceived: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = (_event, item) => callback(item);
    ipcRenderer.on('bw:wifi-photo-received', handler);
    return () => ipcRenderer.removeListener('bw:wifi-photo-received', handler);
  },
});
