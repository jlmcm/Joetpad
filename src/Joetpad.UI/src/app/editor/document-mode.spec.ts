import test from 'node:test';
import assert from 'node:assert/strict';
import { blank, isHtml, openingMode, supportsMarkdown } from '../workspace/document.ts';

test('new notes allow Markdown and respect the formatting setting', () => {
  assert.equal(openingMode(blank(),true),'write');
  assert.equal(openingMode(blank(),false),'plain');
});

test('only Markdown extensions enable formatting after opening or saving', () => {
  for (const path of ['Note.md','demo.MD','a.b.markdown','a.mdown']) {
    assert.equal(supportsMarkdown(path),true);
    assert.equal(openingMode({...blank(),path},true),'write');
    assert.equal(openingMode({...blank(),path},false),'source');
  }
  for (const path of ['a.md.txt','File.cs','demo.svg','src.js','README','data.other']) {
    assert.equal(supportsMarkdown(path),false);
    assert.equal(openingMode({...blank(),path,markdown:'# source'},true),'plain');
  }
});

test('HTML display applies to .html and .htm, never to Markdown or template source', () => {
  for (const path of ['A.html','B.HTM','index.test.HTML']) assert.equal(isHtml(path),true);
  for (const path of [null,'file.cshtml','demo.html.txt','a.md']) assert.equal(isHtml(path),false);
});
