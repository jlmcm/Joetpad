const {test} = require('node:test');
const assert = require('node:assert/strict');
const {copyPng} = require('./image-clipboard.cjs');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');

const icon = readFileSync(join(__dirname,'joetpad.ico'));
const offset = icon.readUInt32LE(18);
const png = icon.subarray(offset,offset + icon.readUInt32LE(14));
class ClipboardItem {
  constructor(data) { this.data = data; }
}

test('copy sends the PNG bytes as an Electron clipboard item', async () => {
  const clipboard = {write:async items => {
    assert.equal(items.length,1);
    const blob = items[0].data['image/png'];
    assert.equal(blob.type,'image/png');
    assert.deepEqual(Buffer.from(await blob.arrayBuffer()),png);
  }};
  await copyPng(png, {clipboard,ClipboardItem});
});
test('rejects unsupported data before touching the clipboard', async () => {
  await assert.rejects(copyPng(Buffer.from('not an image'),{}),/Invalid clipboard image/);
});
test('propagates a failed copy so cut can preserve the selection', async () => {
  const clipboard = {write:async () => { throw Error('Clipboard busy'); }};
  await assert.rejects(copyPng(png,{clipboard,ClipboardItem}),/Clipboard busy/);
});
