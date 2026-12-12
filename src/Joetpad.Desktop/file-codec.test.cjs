const test = require('node:test');
const assert = require('node:assert/strict');
const {decode,encode,forSave} = require('./file-codec.cjs');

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
  for (const file of ['Note.md', 'Note.markdown'])
    assert.equal(decode(file,Buffer.from('Hi')).mode,'write');
});

for (const file of ['Hello.cs','app.js','main.py','main.TS','query.sql','note.txt']) {
  test('opens and saves '+file+' as source without fences', () => {
    const code = 'print("Hi")\n    # Preserve indent\n';
    const tab = decode('Note.md',Buffer.from('```python\n'+code+'\n```'));
    const saved = forSave(file,tab,code);
    assert.equal(saved.mode,'plain');
    assert.equal(encode(saved).toString(),code);
    const reopened = decode(file,encode(saved));
    assert.equal(reopened.mode,'plain');
    assert.equal(reopened.markdown,code);
  });
}
test('Markdown output retains the language and fences', () => {
  const note = decode('demo.md',Buffer.from('```js\nlet x = 0\n```'));
  assert.deepEqual(forSave('demo.md',note,'let x = 0'),note);
});
