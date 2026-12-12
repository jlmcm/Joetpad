const crypto = require('node:crypto');
const path = require('node:path');

const languages = require('node:fs').existsSync(path.join(__dirname,'languages.json'))
  ? require('./languages.json') : require('../Joetpad.UI/src/app/editor/languages.json');
const extensions = new Set(Object.entries(languages).flatMap(([name, values]) => [name, ...values.slice(1)]));
const isSourceFile = file => extensions.has(path.extname(file).slice(1).toLowerCase());
const isMarkdown = file => /\.(md|markdown|mdown)$/i.test(file);
function forSave(file, note, codeText) {
  if (isMarkdown(file)) return note;
  if (!isSourceFile(file)) return {...note,mode:'plain'};
  return {...note,mode:'plain',markdown:typeof codeText === 'string' ? codeText : note.markdown};
}

const fingerprint = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const cp1252 = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008DŽ\u008F\u0090‘’“”•–—˜™š›œ\u009DžŸ';
function decode(file, bytes) {
  let encoding = 'UTF-8';
  let markdown;
  if (bytes[0] === 255 && bytes[1] === 254) {
    encoding = 'UTF-16 LE';
    markdown = bytes.subarray(2).toString('utf16le');
  } else if (bytes[0] === 254 && bytes[1] === 255) {
    encoding = 'UTF-16 BE';
    markdown = Buffer.from(bytes.subarray(2)).swap16().toString('utf16le');
  } else {
    if (bytes.includes(0)) throw Error('This appears to be a binary file.');
    try {
      markdown = new TextDecoder('utf-8', {fatal:true}).decode(bytes);
      if (bytes.subarray(0,3).toString('hex') === 'efbbbf') encoding = 'UTF-8 BOM';
    } catch {
      encoding = 'Windows-1252';
      markdown = bytes.toString('latin1').replace(/[\x80-\x9f]/g, c => cp1252[c.charCodeAt(0)-128]);
    }
  }
  const lineEnding = markdown.includes('\r\n') ? 'CRLF' : markdown.includes('\r') ? 'CR' : 'LF';
  return {
    id:crypto.randomUUID(),name:path.basename(file),path:file,dirty:false,fingerprint:fingerprint(bytes),
    markdown:markdown.replace(/\r\n?/g,'\n'), mode:isMarkdown(file) ? 'write' : 'plain',
    encoding,lineEnding,
  };
}
function encode({markdown, encoding, lineEnding}) {
  const text = markdown.replace(/\r\n?|\n/g, {CRLF:'\r\n',LF:'\n',CR:'\r'}[lineEnding] || '\n');
  if (encoding==='UTF-16 BE') return Buffer.from('\ufeff'+text,'utf16le').swap16();
  if (encoding==='UTF-16 LE') return Buffer.from('\ufeff'+text,'utf16le');
  if (encoding==='Windows-1252') {
    const bytes = Array.from(text, char => {
      const code = char.codePointAt(0);
      if (code<=127 || (code>=160 && code<=255)) return code;
      const i = cp1252.indexOf(char);
      if (i===-1) throw Error('Some characters need Unicode. Select UTF-8 in Settings.');
      return i+128;
    });
    return Buffer.from(bytes);
  }
  return Buffer.from((encoding==='UTF-8 BOM'?'\ufeff':'')+text,'utf8');
}
module.exports = {encode,decode,fingerprint,forSave,isSourceFile};
