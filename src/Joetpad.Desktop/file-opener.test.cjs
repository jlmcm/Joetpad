const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const {FileOpener,canOpenExternally} = require('./file-opener.cjs');

async function setup(t,name,bytes,response=2) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(),'joetpad-open-'));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const file = path.join(dir,name);
  await fs.writeFile(file,bytes);
  const opened = [], shown = [], prompts = [];
  const dialog = {showMessageBox:async (_,options)=>{prompts.push(options);return {response};}};
  const shell = {openPath:async value=>{opened.push(value);return '';},showItemInFolder:value=>shown.push(value)};
  return {file:await fs.realpath(file),opener:new FileOpener(null,dialog,shell),opened,shown,prompts,shell};
}

test('SVG opens in Windows and raw SVG opens as literal XML',async t=>{
  const xml = '<svg xmlns="http://www.w3.org/2000/svg"><circle r="8"/></svg>';
  const {opener,file,opened,prompts} = await setup(t,'drawing.SVG',xml);
  assert.equal(await opener.open(file),null);
  assert.deepEqual(opened,[file]);
  const raw = await opener.open(file,'raw');
  assert.equal(raw.mode,'plain');
  assert.equal(raw.markdown,xml);
  assert.equal(opened.length,1);
  assert.equal(prompts.length,0);
});
test('raw Markdown keeps the original markup',async t=>{
  const {opener,file} = await setup(t,'note.md','# Heading');
  assert.equal((await opener.open(file,'raw')).mode,'source');
  assert.equal((await opener.open(file)).mode,'write');
});
test('Windows fallback requires an explicit choice for an unsupported document',async t=>{
  const {opener,file,opened,prompts} = await setup(t,'book.pdf','%PDF',0);
  assert.equal(await opener.open(file),null);
  assert.equal(prompts[0].buttons[0],'Open in default app');
  assert.deepEqual(opened,[file]);
});
test('cancel leaves the file untouched and does not launch anything',async t=>{
  const {opener,file,opened} = await setup(t,'photo.png',Buffer.alloc(12));
  assert.equal(await opener.open(file),null);
  assert.deepEqual(opened,[]);
});
test('unreadable binary bytes are paged, read only and revocable',async t=>{
  const data=Buffer.concat([Buffer.alloc(4096),Buffer.from([0,60,65,62])]);
  const {opener,file,opened} = await setup(t,'file.bin',data,1);
  const first=await opener.open(file);
  assert.equal(first.pages,2);
  assert.match(first.text,/^00000000  00 00/);
  const second=await opener.page(first.token,1);
  assert.match(second.text,/00001000  00 3c 41 3e +\.<A>/);
  await assert.rejects(opener.page(first.token,-1));
  await assert.rejects(opener.page(first.token,2));
  opener.close(first.token);
  await assert.rejects(opener.page(first.token,0));
  assert.deepEqual(await fs.readFile(file),data);
  assert.deepEqual(opened,[]);
});
test('unavailable file association offers an alternative',async t=>{
  const {opener,file,shell,prompts} = await setup(t,'picture.svg','<svg/>');
  shell.openPath=async()=>'No application found';
  assert.equal(await opener.open(file),null);
  assert.equal(prompts[0].detail,'No application found');
});
test('programs, scripts and shortcuts are never executed',async t=>{
  for(const file of ['a.EXE','a.pdf.lnk','a.js','a.cmd','a.ps1','a.url','a.msi'])
    assert.equal(canOpenExternally(file),false);
  const {opener,file,opened,shown}=await setup(t,'file.cmd','echo sample');
  await opener.open(file,'external');
  assert.deepEqual(opened,[]);
  assert.deepEqual(shown,[file]);
});
