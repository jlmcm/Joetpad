import test from 'node:test';
import assert from 'node:assert/strict';
import { EditorState,TextSelection } from 'prosemirror-state';
import { detectLanguage, fileLanguage, highlight, snippetLanguage, type Language } from './syntax.ts';
import { insertSnippet, snippetColors } from './snippet.ts';
import { codeForFile, parser, schema, serializer } from './markdown.ts';

const samples: [Language,string][] = [
  ['csharp','using System;\nConsole.WriteLine("Hello");'],
  ['javascript','const answer = 42; console.log(answer);'],
  ['typescript','const answer: number = 42;'],
  ['python','def hello():\n    print("Hi")'],
  ['sql','SELECT name FROM customers WHERE id = 1;'],
  ['html','<div>Hello</div>'],
  ['powershell','Get-ChildItem -Path .'],
  ['json','{"active":true}'],
  ['java','System.out.println("ok");'],
  ['cpp','#include <iostream>\nint main() { return 0; }'],
];
for (const [lang,code] of samples) {
  test('detect and color '+lang, () => {
    assert.equal(detectLanguage(code),lang);
    const tokens = highlight(code,lang);
    assert.ok(tokens.length);
    assert.ok(tokens.every(t => t.to <= code.length && t.from < t.to));
  });
}
test('unknown, explicit plain text and manual language selection', () => {
  assert.equal(detectLanguage('Buy milk, eggs and bread.'),'plaintext');
  assert.equal(snippetLanguage('txt','Console.WriteLine(42);'),'plaintext');
  assert.equal(snippetLanguage('js','print(42)'),'javascript');
  assert.equal(fileLanguage('demo.CS'),'csharp');
  assert.equal(fileLanguage('demo.md'),undefined);
  assert.equal(fileLanguage('demo.py'),'python');
  assert.equal(fileLanguage('archive.test.js'),'javascript');
});
test('insert snippet at the caret and save detected language', () => {
  let state = EditorState.create({schema,plugins:[snippetColors()]});
  assert.equal(insertSnippet(state,tr => state = state.apply(tr)),true);
  assert.equal(state.selection.$from.parent.type.name,'code_block');
  const code = 'def hello():\n    print("Hi")\n';
  state = state.apply(state.tr.insertText(code));
  const saved = serializer.serialize(state.doc);
  assert.ok(saved.startsWith('```python\n'));
  assert.equal(codeForFile(saved,'write'),code);
  assert.equal(parser.parse(saved).firstChild!.attrs['params'],'python');
});
test('convert a selection without losing adjacent text', () => {
  const doc = parser.parse('before foo after');
  let state = EditorState.create({doc,selection:TextSelection.create(doc,8,11)});
  assert.ok(insertSnippet(state,tr => state = state.apply(tr)));
  assert.equal(state.doc.child(1).textContent,'foo');
  assert.equal(state.doc.textContent,'before foo after');
});
test('do not interpret source as Markdown or drop text from mixed notes', () => {
  const mixed = 'Keep me\n\n```cs\nConsole.WriteLine(1);\n```';
  assert.equal(codeForFile(mixed,'write'),mixed);
  assert.equal(codeForFile('# heading\n**literal**','plain'),'# heading\n**literal**');
});
