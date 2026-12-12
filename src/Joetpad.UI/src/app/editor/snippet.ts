import type { Node as DocNode } from 'prosemirror-model';
import { Plugin, TextSelection, type Command } from 'prosemirror-state';
import { Decoration, DecorationSet } from 'prosemirror-view';
import { highlight, snippetLanguage, type Token } from './syntax.ts';

export const insertSnippet: Command = (state, dispatch) => {
  const {from,to,$from} = state.selection;
  if ($from.parent.type.spec.code) return true;
  let containsImage = false;
  state.doc.nodesBetween(from,to,node => {
    if (node.type.name === 'image') containsImage = true;
  });
  if (containsImage || $from.parent.type.spec.isolating) return false;
  const code = state.doc.textBetween(from,to,'\n','\n');
  const block = state.schema.nodes['code_block'].create(null,code ? state.schema.text(code) : null);
  const tr = state.tr.replaceSelectionWith(block,false);
  let start = -1;
  tr.doc.descendants((node,pos) => {
    if (node === block) start = pos;
    return start < 0 && !node.isTextblock;
  });
  if (start < 0) return false;
  dispatch?.(tr.setSelection(TextSelection.create(tr.doc,start + 1 + code.length)).scrollIntoView());
  return true;
};

export function snippetColors() {
  const cache = new WeakMap<DocNode,Token[]>();
  function decorations(doc: DocNode) {
    const marks: Decoration[] = [];
    doc.descendants((node,pos) => {
      if (node.type.name !== 'code_block') return !node.isTextblock;
      let tokens = cache.get(node);
      if (!tokens) {
        tokens = highlight(node.textContent,snippetLanguage(node.attrs['params'],node.textContent));
        cache.set(node,tokens);
      }
      for (const token of tokens)
        marks.push(Decoration.inline(pos+1+token.from,pos+1+token.to,{class:token.className}));
      return false;
    });
    return DecorationSet.create(doc,marks);
  }
  return new Plugin<DecorationSet>({
    state: {
      init: (_,state) => decorations(state.doc),
      apply: (tr,current) => tr.docChanged ? decorations(tr.doc) : current,
    },
    props: {decorations(state) { return this.getState(state); }},
  });
}
