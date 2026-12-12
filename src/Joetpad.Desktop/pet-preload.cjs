const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('pet',{
  cat:Number(process.argv.find(v=>v.startsWith('--cat='))?.slice(6) ?? '4'),
  send:(action,x,y)=>ipcRenderer.send('pet',action,x,y),
});
