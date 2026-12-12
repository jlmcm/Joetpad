const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('coods',{
  invoke:(action,arg)=>ipcRenderer.invoke('coods',action,arg),
  onDraft:fn=>ipcRenderer.on('draft',(_,text)=>fn(text)),
});
