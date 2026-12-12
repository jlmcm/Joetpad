import test from 'node:test';
import { Slice, Fragment } from 'prosemirror-model';
import assert from 'node:assert/strict';
import { imageTag, parser, serializer, linkAllowed, prepareImagePaste, schema } from './markdown.ts';
import { matches, richMatches } from './search.ts';

for (const markdown of ['# A heading','**bold** *italic* ~~removed~~','> A quote',
  '| a | b |\n| --- | --- |\n| x | y |',imageTag('data:image/png;base64,abcd',420,'Trip & map')]) {
  test('round-trip: ' + markdown.slice(0,20), () => {
    assert.equal(serializer.serialize(parser.parse(markdown)),markdown);
  });
}
test('restricted images and links', () => {
  assert.throws(()=>imageTag('javascript:void(0)',128));
  assert.equal(linkAllowed('file:///C:/private'),false);
  assert.equal(parser.parse('<script>1</script>').textContent,'<script>1</script>');
});
test('find across format boundaries', () => {
  assert.equal(richMatches(parser.parse('**Blue** Lake'),'blue lake',false).length,1);
  assert.equal(matches('A.b a.b aXb','a.b',true).length,1);
});

for (const [source,start,end] of [['',0,0],['Hello Joe',6,9],['# Trip',6,6],['- Blue sky',6,6],['Cats 🐱',7,7]] as const) {
  test('image at the source cursor: ' + source, () => {
    const paste = prepareImagePaste(source,start,end);
    const picture = schema.nodes['image'].create({src:'data:image/png;base64,abcd',width:230,alt:'Map'});
    const changed = paste.doc.replace(paste.from,paste.to,new Slice(Fragment.from(picture),0,0));
    assert.equal(changed.nodeAt(paste.from)?.type.name,'image');
    const saved = serializer.serialize(changed);
    assert.equal(parser.parse(saved).nodeAt(paste.from)?.attrs['width'],230);
    assert.ok(!saved.includes('JP'));
    if (end > start) assert.equal(paste.doc.textContent,source);
  });
}
