const test = require('node:test');
const assert = require('node:assert/strict');
const {decode,encode} = require('./file-codec.cjs');

for (const encoding of ['UTF-8','UTF-8 BOM','UTF-16 LE','UTF-16 BE','Windows-1252']) {
  for (const lineEnding of ['CRLF','LF','CR']) test(encoding+' '+lineEnding, () => {
    const markdown = 'A € café\nTest';
    const bytes = encode({markdown, encoding, lineEnding});
    const note = decode('A.md',bytes);
    assert.equal(note.markdown, markdown);
    assert.equal(note.encoding, encoding);
    assert.equal(note.lineEnding, lineEnding);
    assert.deepEqual(encode(note), bytes);
  });
}
test('reject binary input', () => assert.throws(()=>decode('picture.txt',Buffer.from([1,0,2]))));
test('do not lose Unicode', () => assert.throws(()=>encode({encoding:'Windows-1252',markdown:'猫'})));

test('files start in the formatted editor', () => {
  for (const file of ['Note.md', 'Note.txt', 'Note.markdown'])
    assert.equal(decode(file,Buffer.from('Hi')).mode,'write');
});
