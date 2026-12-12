const {FileOpener} = require('./file-opener.cjs');
const {dialog,app,shell} = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
const {Folders} = require('./folders.cjs');
const {randomUUID} = require('node:crypto');
const {encode,fingerprint,forSave} = require('./file-codec.cjs');
const markdown = {name:'Markdown',extensions:['md','markdown','mdown']};
const plain = {name:'Text documents',extensions:['txt','log']};
const code = {name:'Source code',extensions:['cs','js','py','ts','tsx','jsx','css','html','json','sql','cpp','h','c','java','go','rs','ps1','rb','php','xml','yml','sh']};
const any = {name:'All files',extensions:['*']};

class Documents {
  static shared = {
    known:new Set(), recent:[], folders:null,
  };
  #listPath = path.join(app.getPath('userData'),'recent.json');
  folders = Documents.shared.folders ??= new Folders(path.join(app.getPath('userData'),'open-folders.json'));
  constructor(window) {
    this.window = window;
    this.opener = new FileOpener(window,dialog,shell);
  }
  async init() {
    Documents.shared.loaded ??= this.#load();
    return Documents.shared.loaded;
  }
  async #load() {
    await this.folders.init();
    try {
      const recent = JSON.parse(await fs.readFile(this.#listPath,'utf8'));
      if (Array.isArray(recent)) Documents.shared.recent = recent.filter(file=>typeof file==='string');
    } catch {}
    Documents.shared.recent.forEach(file => Documents.shared.known.add(file));
  }
  recent() { return Documents.shared.recent; }

  async remember(file) {
    Documents.shared.known.add(file);
    Documents.shared.recent = [file,...Documents.shared.recent.filter(x=>x!==file)].slice(0,12);
    await fs.writeFile(this.#listPath,JSON.stringify(Documents.shared.recent)).catch(()=>{});
    app.addRecentDocument(file);
  }

  async chooseFolder() {
    const result = await dialog.showOpenDialog(this.window,{title:'Open folder',properties:['openDirectory']});
    return result.canceled || !result.filePaths.length ? null : this.folders.allow(result.filePaths[0]);
  }

  async openFromFolder(root,parts,intent) {
    const file = await this.folders.file(root,parts);
    return this.#read(file,intent);
  }

  async #read(file,intent) {
    const item = await this.opener.open(file,intent);
    if (item?.path) await this.remember(item.path);
    return item;
  }

  async open(file,intent) {
    if (file && !Documents.shared.known.has(file)) throw Error('Use Open to select this file.');
    const paths = file ? [file] : (await dialog.showOpenDialog(this.window,{
      filters:[any,{name:'Markdown and text',extensions:[...markdown.extensions,...plain.extensions]},code],
      properties:['openFile','multiSelections'],
    })).filePaths;
    const tabs = [];
    for (const item of paths) {
      try {
        const result = await this.#read(item,intent);
        if (result) tabs.push(result);
      } catch (error) {
        await dialog.showMessageBox(this.window,{type:'warning',message:'Could not read '+path.basename(item),detail:error.message});
      }
    }
    return tabs;
  }

  async image() {
    const types = {png:'png',jpg:'jpeg',jpeg:'jpeg',webp:'webp',gif:'gif'};
    const {filePaths} = await dialog.showOpenDialog(this.window,{
      title:'Insert image',filters:[{name:'Pictures',extensions:Object.keys(types)}],properties:['openFile'],
    });
    if (!filePaths.length) return null;
    const file = filePaths[0];
    if ((await fs.stat(file)).size>20*1024*1024) throw Error('Choose an image under 20 MB.');
    const type = types[path.extname(file).toLowerCase().slice(1)];
    if (!type) throw Error('Unsupported picture format.');
    return 'data:image/'+type+';base64,'+(await fs.readFile(file)).toString('base64');
  }

  async save(note, saveAs, codeText) {
    let file = note.path;
    if (!saveAs && file && Documents.shared.known.has(file)) {
      const current = await fs.readFile(file).catch(error => {
        if (error.code!=='ENOENT') throw error;
        return null;
      });
      if (!current || fingerprint(current)!==note.fingerprint) {
        const choice = await dialog.showMessageBox(this.window,{
          type:'warning', message:'This file changed outside Joetpad.',
          detail:'Save a copy to keep both versions.', buttons:['Save a copy','Cancel','Overwrite'],
          defaultId:0,cancelId:1,
        });
        if (choice.response===1) return null;
        saveAs = choice.response===0;
      }
    }
    if (saveAs || !file || !Documents.shared.known.has(file)) {
      const embedded = /<img src="data:image\//i.test(note.markdown);
      const text = (note.mode==='plain' || /\.(txt|log)$/i.test(file || '')) && !embedded;
      const convert = embedded && file && !/\.(md|markdown|mdown)$/i.test(file);
      const target = await dialog.showSaveDialog(this.window,{
        defaultPath: Documents.shared.known.has(file)
          ? (convert ? path.join(path.dirname(file),path.parse(file).name+'.md') : file)
          : path.basename(note.name) + (text?'.txt':'.md'),
        filters:[any,markdown,plain,code], properties:['showOverwriteConfirmation'],
      });
      if (target.canceled || !target.filePath) return null;
      file=target.filePath;
    }
    if (/\.(exe|dll|cmd|bat|vbs|scr|lnk|com|msi|url|hta|reg)$/i.test(file))
      throw Error('Choose a text or Markdown document name.');
    note = forSave(file,note,codeText);
    const bytes=encode(note);
    const temp=path.join(path.dirname(file),'.joetpad-'+randomUUID()+'.tmp');
    try {
      await fs.writeFile(temp,bytes,{flag:'wx',flush:true});
      await fs.rename(temp,file);
    } finally {
      await fs.unlink(temp).catch(()=>{});
    }
    await this.remember(file);
    return {...note, name:path.basename(file), path:file, fingerprint:fingerprint(bytes), dirty:false};
  }
}
module.exports={Documents};
