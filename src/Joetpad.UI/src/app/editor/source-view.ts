import { Compartment, EditorState, type Extension } from '@codemirror/state';
import { Decoration, EditorView, keymap, lineNumbers, placeholder } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab, redo, undo, undoDepth, redoDepth } from '@codemirror/commands';
import { highlight, type Language } from './syntax';

interface SourceOptions {
  numbers: boolean;
  wrap: boolean;
  spell: boolean;
  language?: Language;
  direction: string;
}

// One source editor per tab. Only this surface has a gutter. CodeMirror aligns it
// with logical lines even when wrapping, zooming, scrolling or moving the caret.
export class SourceView {
  private readonly options = new Compartment();
  private readonly view: EditorView;
  private readonly extensions: Extension[];
  private settings = '';
  private text = '';

  constructor(parent: HTMLElement, onUpdate: (changed:boolean) => void,
              paste: (event:ClipboardEvent) => boolean, drop: (event:DragEvent) => boolean) {
    this.extensions = [
        history(), keymap.of([indentWithTab,...historyKeymap,...defaultKeymap]),
        this.options.of([]),
        EditorView.updateListener.of(update => {
          if (update.docChanged) this.text = update.state.doc.toString();
          if (update.docChanged || update.selectionSet) onUpdate(update.docChanged);
        }),
        EditorView.domEventHandlers({paste,drop}),
        placeholder('Start typing or paste text.'),
    ];
    this.view = new EditorView({parent,extensions:this.extensions});
  }

  configure(options: SourceOptions) {
    const key = JSON.stringify(options);
    if (key === this.settings) return;
    this.settings = key;
    const language = options.language;
    const code = language && language !== 'plaintext';
    const extensions: Extension[] = [
      EditorView.contentAttributes.of({
        'aria-label': 'Text editor', dir: code ? 'ltr' : options.direction,
        spellcheck: String(options.spell && !code),
      }),
    ];
    if (options.numbers) extensions.push(lineNumbers());
    if (options.wrap) extensions.push(EditorView.lineWrapping);
    if (language && code) extensions.push(EditorView.decorations.compute(['doc'],state => {
      if (state.doc.length > 200_000) return Decoration.none;
      const ranges = highlight(state.doc.toString(),language).map(token =>
        Decoration.mark({class:token.className}).range(token.from,token.to));
      return Decoration.set(ranges);
    }));
    this.view.dispatch({effects:this.options.reconfigure(extensions)});
  }

  get value() { return this.text; }
  set value(value: string) {
    this.text = value;
    const currentOptions = this.options.get(this.view.state) ?? [];
    const fresh = EditorState.create({doc:value,extensions:this.extensions});
    this.view.setState(fresh.update({effects:this.options.reconfigure(currentOptions)}).state);
  }
  get selectionStart() { return this.view.state.selection.main.from; }
  get selectionEnd() { return this.view.state.selection.main.to; }
  get focused() { return this.view.hasFocus; }
  get canUndo() { return undoDepth(this.view.state) > 0; }
  get canRedo() { return redoDepth(this.view.state) > 0; }
  setSelectionRange(anchor: number, head: number) {
    this.view.dispatch({selection:{anchor,head},scrollIntoView:true});
  }
  select() { this.setSelectionRange(0,this.text.length); }
  focus() { this.view.focus(); }
  destroy() { this.view.destroy(); }
  undo() { undo(this.view); }
  redo() { redo(this.view); }
  insert(text: string) {
    this.view.dispatch(this.view.state.replaceSelection(text),{scrollIntoView:true,userEvent:'input'});
  }
  replaceMatches(hits: {from:number;to:number}[], insert:string) {
    this.view.dispatch({changes:hits.map(({from,to}) => ({from,to,insert})),userEvent:'input'});
  }
}
