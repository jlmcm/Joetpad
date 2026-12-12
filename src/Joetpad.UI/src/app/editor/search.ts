import type { Node as DocNode } from 'prosemirror-model';

export interface Hit {from: number; to: number}

export function matches(text: string, term: string, matchCase: boolean, offset = 0): Hit[] {
  const hits: Hit[] = [];
  if (term) {
    const find = new RegExp(term.replace(/[.*+?^`{}()|[\]\\$]/g, '\\$&'), matchCase ? 'gu' : 'giu');
    for (const match of text.matchAll(find))
      hits.push({from: offset + match.index, to: offset + match.index + match[0].length});
  }
  return hits;
}
export function richMatches(doc: DocNode, term: string, matchCase: boolean) {
  const hits: Hit[] = [];
  doc.descendants((node, pos) => {
    if (node.isTextblock) {
      hits.push(...matches(node.textBetween(0, node.content.size, '', '\uFFFC'), term, matchCase, pos + 1));
      return false;
    }
    return true;
  });
  return hits;
}
