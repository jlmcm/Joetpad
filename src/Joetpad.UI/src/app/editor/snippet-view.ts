import type { Node as DocNode } from 'prosemirror-model';
import { TextSelection } from 'prosemirror-state';
import type { EditorView, NodeView, ViewMutationRecord } from 'prosemirror-view';
import { label, languageNamed, languages, snippetLanguage } from './syntax';

export class SnippetView implements NodeView {
  readonly dom = document.createElement('div');
  readonly contentDOM = document.createElement('code');
  private readonly header = document.createElement('div');
  private readonly select = document.createElement('select');
  private readonly automatic = new Option('Auto detect','');
  private readonly unknown = new Option('', 'other');

  constructor(node: DocNode, view: EditorView, position: () => number | undefined,
              notify: (message:string) => void) {
    this.dom.className = 'snippet';
    this.dom.dir = 'ltr';
    this.dom.spellcheck = false;
    this.header.contentEditable = 'false';
    this.header.className = 'snippet-bar';
    this.select.setAttribute('aria-label','Code snippet language');
    this.select.title = 'Language';
    this.select.append(this.automatic,...languages.map(id => new Option(label(id),id)),this.unknown);
    this.unknown.disabled = true;
    this.select.addEventListener('change',() => {
      const pos = position();
      if (pos === undefined) return;
      view.dispatch(view.state.tr.setNodeMarkup(pos,undefined,{params:this.select.value}));
      view.focus();
    });
    const copy = document.createElement('button');
    copy.type = 'button';
    copy.textContent = 'Copy';
    copy.title = 'Copy code without Markdown';
    copy.addEventListener('click',async () => {
      const pos = position();
      if (pos === undefined) return;
      const text = view.state.doc.nodeAt(pos)?.textContent ?? '';
      try {
        if (window.joetpad) await window.joetpad.copyText(text);
        else await navigator.clipboard.writeText(text);
        notify('Code copied');
      } catch { notify('Could not copy code. Select it and press Ctrl+C.'); }
    });
    const next = document.createElement('button');
    next.type = 'button';
    next.title = 'Continue below (Shift+Enter)';
    next.setAttribute('aria-label',next.title);
    next.textContent = '↵';
    next.addEventListener('click',() => {
      const pos = position();
      if (pos === undefined) return;
      const {state} = view;
      const end = pos + state.doc.nodeAt(pos)!.nodeSize;
      const tr = state.tr;
      if (state.doc.resolve(end).nodeAfter?.type !== state.schema.nodes['paragraph'])
        tr.insert(end,state.schema.nodes['paragraph'].create());
      view.dispatch(tr.setSelection(TextSelection.create(tr.doc,end+1)).scrollIntoView());
      view.focus();
    });
    this.header.append(this.select,copy,next);
    const pre = document.createElement('pre');
    pre.append(this.contentDOM);
    this.dom.append(this.header,pre);
    this.update(node);
  }

  update(node: DocNode) {
    if (node.type.name !== 'code_block') return false;
    const params = String(node.attrs['params'] ?? '').trim();
    const detected = snippetLanguage(params,node.textContent);
    this.automatic.text = params ? 'Auto detect' : 'Auto · ' + label(detected);
    this.unknown.hidden = !params || !!languageNamed(params);
    this.unknown.text = this.unknown.hidden ? '' : params;
    this.select.value = params ? languageNamed(params) ?? 'other' : '';
    this.dom.classList.toggle('blank', !node.content.size);
    return true;
  }
  stopEvent(event: Event) { return this.header.contains(event.target as Node); }
  ignoreMutation(change: ViewMutationRecord) { return this.header.contains(change.target); }
}
