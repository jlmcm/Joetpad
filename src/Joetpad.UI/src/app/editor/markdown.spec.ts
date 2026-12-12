import test from 'node:test';
import assert from 'node:assert/strict';
import { imageTag, parser, serializer, linkAllowed } from './markdown.ts';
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
