// Cầu nối an toàn giữa giao diện launcher và tiến trình chính (giao diện không đụng được tới Node).
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('launcher', {
  onState: (cb) => ipcRenderer.on('state', (_e, s) => cb(s)),
  play: () => ipcRenderer.send('play'),
  update: () => ipcRenderer.send('update'),
  retry: () => ipcRenderer.send('retry'),
  minimize: () => ipcRenderer.send('minimize'),
  close: () => ipcRenderer.send('close'),
});
