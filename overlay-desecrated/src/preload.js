const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('overlay', {
  onState: (fn) => ipcRenderer.on('estado', (_, s) => fn(s)),
  close: () => ipcRenderer.send('fechar'),
});
