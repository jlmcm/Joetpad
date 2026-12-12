const {contextBridge,ipcRenderer} = require('electron');
contextBridge.exposeInMainWorld('joetpad', {
  preferences: ipcRenderer.sendSync('preferences'),
  chooseFolder: () => ipcRenderer.invoke('folder-pick'),
  listFolder: (root,parts) => ipcRenderer.invoke('folder-list',root,parts),
  readFolderFile: (root,parts) => ipcRenderer.invoke('folder-read',root,parts),
  closeFolder: root => ipcRenderer.invoke('folder-close',root),
  open: path => ipcRenderer.invoke('open',path),
  recent: () => ipcRenderer.invoke('recent'),
  save: (note,saveAs,codeText) => ipcRenderer.invoke('save',note,saveAs,codeText),
  image: () => ipcRenderer.invoke('image'),
  copyText: text => ipcRenderer.invoke('copy-text',text),
  copyImage: png => ipcRenderer.invoke('copy-image',png),
  confirmClose: name => ipcRenderer.invoke('confirm-close',name),
  command: action => ipcRenderer.send('command', action),
  onAction: fn => ipcRenderer.on('action',(_,name) => fn(name)),
});
