const {app,nativeTheme,BrowserWindow,Menu,clipboard,ClipboardItem,dialog,ipcMain,shell} = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const {startApi} = require('./api-process.cjs');
const {copyPng} = require('./image-clipboard.cjs');
const {Documents} = require('./documents.cjs');

app.setName('Joetpad');
app.setAppUserModelId('Joetpad.Editor');
let win, api, docs, quitting=false;
const colors = dark => ({color:dark?'#10151e':'#e8eff9',symbolColor:dark?'#f6f6f6':'#1c2636',height:44});
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance',()=>{ if (win?.isMinimized()) win.restore(); win?.focus(); });
  app.whenReady().then(start).catch(e=>{dialog.showErrorBox('Joetpad could not start',e.message);app.quit();});
}
app.on('before-quit',()=>api?.stop());
app.on('window-all-closed',()=>app.quit());

async function start() {
  Menu.setApplicationMenu(null);
  const userData=app.getPath('userData');
  const settings=path.join(userData,'preferences.json');
  let preferences='{}';
  try { preferences=fs.readFileSync(settings,'utf8'); JSON.parse(preferences); } catch { preferences='{}'; }
  const theme = JSON.parse(preferences).theme;
  const dark = theme==='dark' || ((!theme || theme==='system') && nativeTheme.shouldUseDarkColors);
  api=startApi(path.join(__dirname,'api'),path.join(userData,'Recovery'));
  const base=await api.ready;
  win=new BrowserWindow({
    title:'Joetpad',width:1140,height:790,minWidth:710,minHeight:480,
    show:false,backgroundColor:dark?'#272727':'#ffffff',icon:path.join(__dirname,'joetpad.ico'),
    titleBarStyle:'hidden',titleBarOverlay:colors(dark),
    webPreferences:{preload:path.join(__dirname,'preload.cjs'),nodeIntegration:false,
      contextIsolation:true,sandbox:true,spellcheck:true,webSecurity:true},
  });
  const web=win.webContents;
  web.session.setPermissionRequestHandler((_web,_type,callback)=>callback(false));
  web.session.webRequest.onBeforeSendHeaders((request,callback)=>{
    if (!request.url.startsWith(base+'/')) return callback({cancel:true});
    const requestHeaders = {...request.requestHeaders,'X-Joetpad-Session':api.key};
    callback({requestHeaders});
  });
  function secure(contents) {
    contents.setWindowOpenHandler(()=>({action:'deny'}));
    contents.on('will-navigate',event=>event.preventDefault());
    contents.on('will-attach-webview',event=>event.preventDefault());
  }
  secure(web);
  docs=new Documents(win);
  await docs.init();
  let markdown = false;
  const trusted = event => event.sender===web && event.senderFrame===web.mainFrame &&
    event.senderFrame.url===base+'/';
  const handle=(channel,fn)=>ipcMain.handle(channel,(event,...args)=>{
    if (!trusted(event)) throw Error('Untrusted window.');
    return fn(...args);
  });
  handle('folder-pick',()=>docs.chooseFolder());
  handle('folder-list',(root,parts)=>docs.folders.list(root,parts));
  handle('folder-read',(root,parts,intent)=>docs.openFromFolder(root,parts,intent));
  handle('folder-close',root=>docs.folders.forget(root));
  handle('open',(file,intent)=>docs.open(file,intent));
  handle('raw-page',(token,index)=>docs.opener.page(token,index));
  handle('raw-close',token=>docs.opener.close(token));
  handle('copy-text', text => {
    if (typeof text !== 'string') throw Error('Expected plain text.');
    return clipboard.write([new ClipboardItem({'text/plain':text})]);
  });
  handle('copy-image', png => copyPng(png,{clipboard,ClipboardItem}));
  handle('image',()=>docs.image());
  handle('recent',()=>docs.recent());
  handle('save',(note,saveAs,codeText)=>docs.save(note,saveAs,codeText));
  handle('confirm-close',async name=>{
    const result=await dialog.showMessageBox(win,{message:'Save changes to '+name+'?',
      buttons:['Save','Don’t save','Cancel'],defaultId:0,cancelId:2,type:'question'});
    return ['save','discard','cancel'][result.response];
  });
  ipcMain.on('preferences',event=>{event.returnValue=trusted(event)?preferences:'{}';});
  ipcMain.on('command',(event,action)=>{
    if (!trusted(event) || typeof action!=='string') return;
    if (action==='markdown-on'||action==='markdown-off') markdown=action==='markdown-on';
    else if (['copy','cut','paste','selectAll','pasteAndMatchStyle'].includes(action)) web[action]();
    else if (action==='plainPaste') web.pasteAndMatchStyle();
    else if (action==='print') web.print({printBackground:true});
    else if (action==='quit') { quitting=true; win.close(); }
    else if (action==='dark'||action==='light') win.setTitleBarOverlay(colors(action==='dark'));
    else if (action==='settings-dark'||action==='settings-light') {
      const darkSettings = action==='settings-dark';
      win.setTitleBarOverlay({...colors(darkSettings),color:darkSettings?'#181818':'#ffffff'});
    } else if (action==='spelling-on'||action==='spelling-off') {
      web.session.setSpellCheckerEnabled(action==='spelling-on');
    }
    else if (action.startsWith('preferences:') && action.length<4096) {
      const next = action.slice('preferences:'.length);
      if (next !== preferences) {
        try {
          JSON.parse(next);
          fs.writeFileSync(settings,next);
          preferences = next;
        } catch (error) { console.error('Could not save preferences', error.message); }
      }
    } else if (/^link:https?:\/\//i.test(action) || /^link:mailto:/i.test(action)) {
      void shell.openExternal(action.slice(5));
    } else if (action==='swagger') {
      const inspector=new BrowserWindow({parent:win,width:960,height:750,title:'Joetpad API',
        webPreferences:{sandbox:true,nodeIntegration:false,contextIsolation:true}});
      secure(inspector.webContents);
      void inspector.loadURL(base+'/swagger/index.html');
    }
  });
  web.on('context-menu',(_,info)=>{
    if (!info.isEditable && !info.selectionText) return;
    const items=info.dictionarySuggestions.slice(0,5).map(word=>({label:word,click:()=>web.replaceMisspelling(word)}));
    if (items.length) items.push({type:'separator'});
    const command = (label,name)=>({label,click:()=>web.send('action',name)});
    items.push(command('Undo','undo'),command('Redo','redo'),{type:'separator'}, {role:'cut'},{role:'copy'},
      {role:'paste'},{role:'pasteAndMatchStyle'},{role:'selectAll'});
    if (markdown && info.isEditable) items.push({type:'separator'},command('Insert image…','image'));
    Menu.buildFromTemplate(items).popup({window:win});
  });
  win.on('close',event=>{
    if (!quitting && !web.isCrashed()) { event.preventDefault();web.send('action','exit'); }
  });
  win.once('ready-to-show',()=>win.show());
  await win.loadURL(base+'/');
}
