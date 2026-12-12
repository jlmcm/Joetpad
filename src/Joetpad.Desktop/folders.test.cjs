const {test} = require('node:test');
const assert = require('node:assert/strict');
const {join} = require('node:path');
const fs = require('node:fs/promises');
const {tmpdir} = require('node:os');
const {Folders} = require('./folders.cjs');

test('load folders one level at a time, remember access and revoke it on close', async t => {
  const temp = await fs.mkdtemp(join(tmpdir(),'joetpad-folders-'));
  t.after(() => fs.rm(temp,{recursive:true,force:true}));
  const root = join(temp,'Demo');
  const saved = join(temp,'permissions.json');
  const folders = new Folders(saved);
  await fs.mkdir(join(root,'src','pages'),{recursive:true});
  await fs.writeFile(join(root,'README.md'),'# Demo');
  await fs.writeFile(join(root,'src','pages','Hello.cs'),'class Hello {}');
  await assert.rejects(folders.list(root,[]),/reconnect/);
  const selected = await folders.allow(root);
  const allowed = selected.path;
  assert.equal(selected.name,'Demo');
  assert.deepEqual(await folders.list(allowed,[]),[
    {name:'src',directory:true},{name:'README.md',directory:false},
  ]);
  const restored = new Folders(saved);
  await restored.init();
  const cs = await restored.file(allowed,['src','pages','Hello.cs']);
  assert.equal(await fs.readFile(cs,'utf8'),'class Hello {}');
  await assert.rejects(restored.file(allowed,['..','permissions.json']),/Invalid/);
  await assert.rejects(restored.file(allowed,['src/pages/Hello.cs']),/Invalid/);
  await assert.rejects(restored.file(allowed,['README.md:stream']),/Invalid/);
  await restored.forget(allowed);
  await assert.rejects(restored.list(allowed,[]),/reconnect/);
});
