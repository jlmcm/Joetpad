const path = require('node:path');
const fs = require('node:fs/promises');
const {randomUUID} = require('node:crypto');
const {decode} = require('./file-codec.cjs');

const editorLimit = 64 * 1024 * 1024;
const pageLength = 4096;
const extension = file => path.extname(file).toLowerCase().slice(1);
const types = list => new Set(list.split(' '));
const media = types('png jpg jpeg gif webp avif bmp tiff tif heic ico pdf doc docx xls xlsx ppt pptx odt ods odp pages zip 7z rar tar gz bz2 xz mp3 m4a wav flac ogg aac wma mp4 webm mov avi mkv wmv mpeg mpg woff woff2 ttf otf');
// Never pass arbitrary file associations (programs, shortcuts or scripts) to the shell.
const documents = types('svg svgz txt text log md markdown mdown csv tsv rtf json xml yaml yml css html htm ini toml cs cpp h hpp rs go java ts tsx jsx sql epub mobi parquet bin dat');
const canOpenExternally = file => documents.has(extension(file)) || media.has(extension(file));

function hexDump(bytes,start) {
  const lines = [];
  for (let i=0;i<bytes.length;i+=16) {
    const row = bytes.subarray(i,i+16);
    const offset = (start+i).toString(16).padStart(8,'0');
    const hex = Array.from(row,byte=>byte.toString(16).padStart(2,'0')).join(' ');
    const text = Array.from(row,byte=>byte>=32 && byte<127 ? String.fromCharCode(byte) : '.').join('');
    lines.push(offset+'  '+hex.padEnd(47)+'  '+text);
  }
  return lines.join('\n');
}

class FileOpener {
  #previews = new Map();
  constructor(window,dialog,shell) {
    this.window = window;
    this.dialog = dialog;
    this.shell = shell;
  }

  async open(file,intent='open') {
    let actual, info;
    try {
      actual = await fs.realpath(file);
      info = await fs.stat(actual);
    } catch (error) {
      if (intent==='raw' || !['EACCES','EBUSY','EPERM'].includes(error.code)) throw error;
      return this.#fallback(file,'Windows could not read the file. It may be locked.');
    }
    if (!info.isFile()) throw Error('Select a file.');
    const raw = intent === 'raw';
    const ext = extension(actual);
    if (intent === 'external' || (!raw && (ext==='svg' || ext==='svgz'))) {
      const error = await this.#external(actual);
      if (!error) return null;
      return this.#fallback(actual,error,false);
    }
    if (info.size > editorLimit || media.has(ext) || ext==='svgz') {
      const message = info.size > editorLimit ? 'This file is too large for the text editor.' : 'This file uses a different format.';
      return raw ? this.#preview(actual) : this.#fallback(actual,message);
    }
    try {
      const bytes = await fs.readFile(actual);
      const note = decode(actual,bytes);
      if (/[\x00-\x08\x0b\x0e-\x1f]/.test(note.markdown.slice(0,4096))) return raw
        ? this.#preview(actual) : this.#fallback(actual,'This looks like a binary file.');
      if (raw && note.mode==='write') note.mode='source';
      return note;
    } catch (error) {
      if (raw) return this.#preview(actual);
      return this.#fallback(actual,error.message);
    }
  }

  async #external(file) {
    if (!canOpenExternally(file)) {
      this.shell.showItemInFolder(file);
      return '';
    }
    return this.shell.openPath(file);
  }

  async #fallback(file,detail,offerDefault=true) {
    const canLaunch = offerDefault && canOpenExternally(file);
    const buttons = [canLaunch ? 'Open in default app' : 'Show in File Explorer','View raw data','Cancel'];
    const {response} = await this.dialog.showMessageBox(this.window,{
      type:'question',message:'How would you like to open '+path.basename(file)+'?',
      detail,buttons,defaultId:0,cancelId:2,noLink:true,
    });
    if (response===1) return this.open(file,'raw');
    if (response===0) {
      if (!canLaunch) this.shell.showItemInFolder(file);
      else {
        const error = await this.#external(file);
        if (error) return this.#fallback(file,error,false);
      }
    }
    return null;
  }

  async #preview(file) {
    const token = randomUUID();
    // Retain only a small number of opaque references, never the file contents.
    if (this.#previews.size>=32) this.#previews.delete(this.#previews.keys().next().value);
    this.#previews.set(token,file);
    try { return await this.page(token,0); }
    catch (error) { this.close(token); throw error; }
  }

  close(token) { this.#previews.delete(token); }

  async page(token,index) {
    const file = this.#previews.get(token);
    if (!file || !Number.isSafeInteger(index) || index<0) throw Error('Reopen the raw data view.');
    const handle = await fs.open(file,'r');
    try {
      const {size} = await handle.stat();
      const pages = Math.max(1,Math.ceil(size/pageLength));
      if (index>=pages) throw Error('That page is no longer available.');
      const start = index*pageLength;
      const {buffer,bytesRead} = await handle.read(Buffer.alloc(pageLength),0,pageLength,start);
      return {token,name:path.basename(file),size,index,pages,text:hexDump(buffer.subarray(0,bytesRead),start)};
    } finally { await handle.close(); }
  }
}
module.exports = {FileOpener,canOpenExternally,hexDump};
