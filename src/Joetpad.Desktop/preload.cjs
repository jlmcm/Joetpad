const {contextBridge,ipcRenderer} = require('electron');
contextBridge.exposeInMainWorld('joetpad', {
  preferences: ipcRenderer.sendSync('preferences'),
  open: path => ipcRenderer.invoke('open',path),
  recent: () => ipcRenderer.invoke('recent'),
  save: (note,saveAs) => ipcRenderer.invoke('save',note,saveAs),
  image: () => ipcRenderer.invoke('image'),
  copyImage: png => ipcRenderer.invoke('copy-image',png),
  confirmClose: name => ipcRenderer.invoke('confirm-close',name),
  command: action => ipcRenderer.send('command', action),
  onAction: fn => ipcRenderer.on('action',(_,name) => fn(name)),
});
