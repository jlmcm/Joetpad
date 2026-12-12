import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, OnDestroy, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { EditorView } from 'prosemirror-view';
import { EditorState, NodeSelection, TextSelection } from 'prosemirror-state';
import { closeHistory, undoDepth, redoDepth } from 'prosemirror-history';
import { Note, Mode, supportsMarkdown } from '../workspace/document';
import { WorkspaceService } from '../workspace/workspace-service';
import { UiService } from '../workspace/ui-service';
import { editorPlugins, commands, currentStyle } from './commands';
import { SourceView } from './source-view';
import { fileLanguage } from './syntax';
import { SnippetView } from './snippet-view';
import { ImageView } from './image-view';
import { prepareImagePaste, linkAllowed, parser, raster, schema, serializer } from './markdown';
import { matches, richMatches } from './search';

@Component({
  host:{'(window:beforeprint)':'beforePrint()', '(window:afterprint)':'afterPrint()'},
  selector:'jp-editor', templateUrl:'./editor.html', changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Editor implements AfterViewInit, OnDestroy {
  readonly note = input.required<Note>();
  readonly ui = inject(UiService);
  private readonly workspace = inject(WorkspaceService);
  private readonly rich = viewChild.required<ElementRef<HTMLDivElement>>('rich');
  private readonly raw = viewChild.required<ElementRef<HTMLDivElement>>('raw');
  private readonly printed = viewChild.required<ElementRef<HTMLElement>>('printed');
  private view?: EditorView;
  private rendered = '';
  private mode?: Mode;
  private area!: SourceView;
  readonly stats = signal({line: 1, column: 1, words: 0, characters: 0, selected: 0});
  readonly formatting = signal({style:'Paragraph', active:[] as string[], undo:false, redo:false});
  private cachedText = '';
  private lastState?: EditorState;
  private get writing() { return this.note().mode === 'write'; }

  constructor() {
    effect(() => {
      const mode = this.note().mode;
      const {spell, wrap, direction, lineNumbers} = this.ui.prefs();
      const language = fileLanguage(this.note().path);
      const current = this.workspace.activeId() === this.note().id;
      untracked(() => {
        if (this.view && mode !== this.mode) this.refresh();
        if (this.view) this.view.dom.spellcheck = spell;
        if (this.area && mode !== 'write') this.area.configure({numbers:lineNumbers,wrap,spell,direction,language});
        if (current && this.view && !this.ui.panel() && !this.ui.menu() &&
            (this.mode !== mode || !this.elementHasFocus()) && document.activeElement === document.body)
          this.focus();
      });
    });
  }
  private elementHasFocus() { return this.view?.hasFocus() || this.area?.focused; }

  ngAfterViewInit() {
    this.area = new SourceView(this.raw().nativeElement,changed => {
      if (!this.view || this.writing) return;
      if (changed) this.changed(this.area.value);
      this.position();
    }, event => this.onPaste(event), event => this.onDrop(event));
    this.view = new EditorView(this.rich().nativeElement, {
      state: this.makeState(''),
      attributes: {role:'textbox', 'aria-label':'Document', 'aria-multiline':'true'},
      nodeViews: {
        image: (node,view,getPos) => new ImageView(node,view,getPos),
        code_block: (node,view,getPos) => new SnippetView(node,view,getPos,message => this.ui.toast(message)),
      },
      dispatchTransaction: tr => {
        const view = this.view!;
        const next = view.state.apply(tr);
        view.updateState(next);
        if (tr.docChanged && next.doc !== this.lastState?.doc) {
          this.rendered = serializer.serialize(next.doc);
          this.changed(this.rendered);
        }
        this.position();
      },
      handleDOMEvents: {
        paste: (_, e) => this.onPaste(e),
        drop: (_, e) => this.onDrop(e),
        copy: (_,e) => this.copyImage(e,false),
        cut: (_,e) => this.copyImage(e,true),
        click: (_, e) => {
          const anchor = (e.target as HTMLElement).closest('a');
          if (anchor) {
            e.preventDefault();
            if (e.ctrlKey && linkAllowed(anchor.href)) window.joetpad?.command('link:' + anchor.href);
            else this.ui.toast('Ctrl+click to open a web link');
          }
          return !!anchor;
        },
      },
    });
    this.refresh();
    if (!this.writing) {
      const {spell,wrap,direction,lineNumbers} = this.ui.prefs();
      this.area.configure({numbers:lineNumbers,wrap,spell,direction,language:fileLanguage(this.note().path)});
    }
  }
  ngOnDestroy() { this.view?.destroy(); this.area?.destroy(); }
  // CodeMirror virtualizes the viewport. Print a full, plain-text snapshot instead.
  beforePrint() {
    if (!this.writing && this.note().id===this.workspace.activeId()) {
      this.printed().nativeElement.textContent = this.area.value;
    }
  }
  afterPrint() { this.printed().nativeElement.textContent = ''; }

  private makeState(text: string) {
    return EditorState.create({doc: parser.parse(text), plugins: editorPlugins()});
  }
  private refresh() {
    const note = this.note();
    const changedMode = this.mode !== undefined;
    this.mode = note.mode;
    if (this.writing) {
      if (this.rendered !== note.markdown) {
        this.view!.updateState(this.makeState(note.markdown));
        this.rendered = note.markdown;
      }
    } else if (this.area.value !== note.markdown) {
      this.area.value = note.markdown;
      this.area.setSelectionRange(0,0);
    }
    this.position();
    if (this.workspace.activeId() === note.id) {
      queueMicrotask(() => this.focus());
      if (changedMode) requestAnimationFrame(() => this.focus());
    }
  }

  private changed(markdown: string) {
    this.workspace.update({markdown, dirty:true}, this.note().id);
  }
  focus() {
    if (this.workspace.viewingHtml() || this.view?.isDestroyed || this.workspace.activeId() !== this.note().id) return;
    if (this.writing) this.view?.focus();
    else this.area.focus();
  }
  focusBlank(event: MouseEvent) {
    if (event.target === event.currentTarget) this.focus();
  }

  position() {
    const state = this.view!.state;
    const rich = this.writing;
    const sel = state.selection;
    const old = this.stats();
    let prefix: string;
    let words = old.words;
    const recount = !rich || this.lastState?.doc !== state.doc || this.lastState === undefined;
    if (recount) {
      this.cachedText = rich ? state.doc.textBetween(0, state.doc.content.size, '\n','\uFFFC') : this.area.value;
      words = this.cachedText.replace(/data:image\/[^"]+/g,'').match(/[^\s\uFFFC]+/gu)?.length ?? 0;
    }
    if (rich) {
      prefix = state.doc.textBetween(0, sel.head,'\n','\uFFFC');
      this.formatting.set({...currentStyle(state), undo:undoDepth(state)>0, redo:redoDepth(state)>0});
    } else {
      prefix = this.area.value.slice(0,this.area.selectionStart);
      this.formatting.set({style:'Paragraph',active:[],undo:this.area.canUndo,redo:this.area.canRedo});
    }
    this.lastState = rich ? state : undefined;
    this.stats.set({line: prefix.split('\n').length, column: prefix.length - prefix.lastIndexOf('\n'),
      words, characters:this.cachedText.length,
      selected:rich ? sel.to-sel.from : this.area.selectionEnd-this.area.selectionStart});
  }

  action(name: string) {
    this.focus();
    if (name === 'time') {
      const now = new Date();
      this.insert(now.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'}) + ' ' + now.toLocaleDateString());
    } else if (['copy','cut','paste','selectAll'].includes(name)) {
      window.joetpad?.command(name);
    } else if (this.writing) {
      const view = this.view!;
      const command = commands[name];
      if (command && !command(view.state,view.dispatch,view)) this.ui.toast('Select text or place the cursor in a matching block.');
    } else if (name === 'undo') this.area.undo();
    else if (name === 'redo') this.area.redo();
    else this.formatSource(name);
  }

  private formatSource(name: string) {
    const area = this.area;
    const from = area.selectionStart;
    const text = this.selectedText();
    const tags: Record<string,string> = {strong:'**',em:'*',code:'`',strike:'~~'};
    const prefix: Record<string,string> = {quote:'> ',bullets:'- ',numbers:'1. ',paragraph:''};
    if (tags[name]) {
      const label = text || 'text';
      this.insert(tags[name]+label+tags[name]);
      area.setSelectionRange(from+tags[name].length,from+tags[name].length+label.length);
    } else if (name === 'pre' || name === 'snippet') this.insert('\n```\n'+text+'\n```\n');
    else if (name === 'table') this.insert('\n| Column 1 | Column 2 |\n| --- | --- |\n|  |  |\n');
    else if (/^h[1-6]$/.test(name) || name in prefix) {
      const start = area.value.lastIndexOf('\n',from-1)+1;
      const content = area.value.substring(start,area.selectionEnd);
      area.setSelectionRange(start,area.selectionEnd);
      const mark = prefix[name] ?? '#'.repeat(+name[1])+' ';
      this.insert(content.split('\n').map(line => mark + line.replace(/^(?:#{1,6}|[-*>]|\d+\.)\s+/,'')).join('\n'));
    } else if (name === 'clear') {
      if (!text) area.select();
      const doc = parser.parse(text || area.value);
      this.insert(doc.textBetween(0,doc.content.size,'\n'));
    }
  }
  selectedText() {
    const {doc,selection:s} = this.view!.state;
    return this.writing ? doc.textBetween(s.from,s.to,'\n') : this.area.value.slice(this.area.selectionStart,this.area.selectionEnd);
  }
  applyDocument(text:string) {
    if (this.writing) {
      const view=this.view!;
      const content=parser.parse(text).content;
      view.dispatch(closeHistory(view.state.tr).replaceWith(0,view.state.doc.content.size,content));
    } else {
      this.area.select();
      this.area.insert(text);
    }
  }
  insert(text: string) {
    this.focus();
    if (this.writing) this.view!.dispatch(this.view!.state.tr.insertText(text).scrollIntoView());
    else this.area.insert(text);
  }
  link(url: string) {
    if (!linkAllowed(url)) throw new Error('Use an https://, http:// or mailto: link.');
    const label = this.selectedText() || url;
    if (!this.writing) this.insert('['+label+']('+url+')');
    else {
      const v = this.view!;
      const mark = schema.marks['link'].create({href:url});
      v.dispatch(v.state.tr.replaceSelectionWith(schema.text(label, [mark]),false));
      v.focus();
    }
  }

  private copyImage(event: ClipboardEvent, cut: boolean) {
    const view = this.view!;
    const selection = view.state.selection;
    if (!(selection instanceof NodeSelection) || selection.node.type.name !== 'image' || !window.joetpad) return false;
    const src = selection.node.attrs['src'];
    if (!raster.test(src)) return false;
    event.preventDefault();
    const state = view.state;
    void this.writePicture(src).then(() => {
      // Never delete anything on a failed cut or if the user moved on during the copy.
      if (cut && !view.isDestroyed && view.state === state) view.dispatch(state.tr.deleteSelection());
    }).catch(() => this.ui.toast('Could not copy the picture. Please try again.'));
    return true;
  }

  private async writePicture(src: string) {
    // Windows clipboard images use PNG. Normalize the other supported formats here.
    const image = new Image();
    image.src = src;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    canvas.getContext('2d')!.drawImage(image,0,0);
    const png = await new Promise<Blob>((resolve,reject) =>
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG encoding failed.')), 'image/png'));
    await window.joetpad!.copyImage(new Uint8Array(await png.arrayBuffer()));
  }
  onPaste(event: ClipboardEvent) {
    const data = event.clipboardData;
    if (!data) return false;
    if (this.writing && this.view!.state.selection.$from.parent.type.spec.code) {
      const source = data.getData('text/plain');
      event.preventDefault();
      if (source) this.insert(source.replace(/\r\n?/g,'\n'));
      else this.ui.toast('Place the cursor outside the snippet to paste a picture.');
      return true;
    }
    if (!supportsMarkdown(this.note().path)) {
      if (data.files.length && !data.getData('text/plain')) {
        event.preventDefault();
        this.ui.toast('Paste pictures into a Markdown note.');
        return true;
      }
      return false;
    }
    const files = Array.from(data.files).filter(file => file.type.startsWith('image/'));
    if (files.length) {
      event.preventDefault();
      void this.addFiles(files);
      return true;
    }
    const plain = data.getData('text/plain').trim();
    const html = data.getData('text/html').trim();
    // A few clipboard producers only supply an inline image in HTML or a data URL.
    const inline = /^(?:<!--StartFragment-->\s*)?<img\b[^>]*?\bsrc=["'](data:image\/[^"']+)["'][^>]*>\s*(?:<!--EndFragment-->)?$/i.exec(html);
    const embedded = inline?.[1] ?? plain;
    if (raster.test(embedded)) {
      event.preventDefault();
      void this.addImage(embedded).catch(error => this.ui.error(error));
      return true;
    }
    if (this.writing && data.getData('text/plain') && !data.getData('text/html')) {
      const text = data.getData('text/plain');
      if (/^(?:#{1,6} |[-*] |```|> |!\[|<img src=)|\*\*.+\*\*/m.test(text)) {
        event.preventDefault();
        const doc = parser.parse(text);
        const v=this.view!;
        v.dispatch(v.state.tr.replaceSelection(doc.slice(0,doc.content.size)).scrollIntoView());
        return true;
      }
    }
    return false;
  }
  onDrop(event: DragEvent) {
    if (!event.dataTransfer?.files.length) return false;
    event.preventDefault();
    const files = Array.from(event.dataTransfer.files).filter(file => file.type.startsWith('image/'));
    if (!files.length) this.ui.toast('Use Ctrl+O to open a document.');
    else {
      if (this.writing) {
        const view = this.view!;
        const target = view.posAtCoords({left:event.clientX,top:event.clientY});
        if (target) view.dispatch(view.state.tr.setSelection(TextSelection.near(view.state.doc.resolve(target.pos))));
      }
      void this.addFiles(files);
    }
    return true;
  }
  async addFiles(files: File[]) {
    try {
      for (const file of files) {
        if (file.size > 20*1024*1024) throw new Error('Choose an image under 20 MB.');
        const src = await new Promise<string>((resolve,reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('Cannot read this image.'));
          reader.readAsDataURL(file);
        });
        await this.addImage(src, file.name);
      }
    } catch (e) { this.ui.error(e); }
  }
  async addImage(src: string, alt='Image') {
    if (!supportsMarkdown(this.note().path)) throw new Error('Insert pictures into a Markdown note.');
    if (!raster.test(src)) throw new Error('Use a PNG, JPEG, WebP or GIF image.');
    const image = new Image();
    image.src = src;
    await image.decode();
    const width = Math.max(24, Math.min(image.naturalWidth, 640));
    const view = this.view!;
    if (!this.writing) {
      // Translate the source selection to a rich-text position before changing modes.
      // The replacement transaction is undoable, including a replaced selection.
      const area = this.area;
      const paste = prepareImagePaste(area.value, area.selectionStart, area.selectionEnd);
      const state = EditorState.create({doc: paste.doc, plugins: editorPlugins()});
      view.updateState(state);
      this.lastState = state;
      const picture = schema.nodes['image'].create({src,width,alt});
      const tr = state.tr.replaceWith(paste.from, paste.to, picture);
      tr.setSelection(TextSelection.create(tr.doc, paste.from + picture.nodeSize));
      view.updateState(state.apply(tr));
      this.rendered = serializer.serialize(view.state.doc);
      this.workspace.update({mode:'write', markdown:this.rendered, dirty:true}, this.note().id);
      requestAnimationFrame(() => {
        if (!view.isDestroyed && this.workspace.activeId() === this.note().id) {
          view.focus();
          view.dispatch(view.state.tr.scrollIntoView());
        }
      });
    } else {
      view.focus();
      view.dispatch(view.state.tr.replaceSelectionWith(schema.nodes['image'].create({src,width,alt})).scrollIntoView());
    }
  }
  goTo(line: number) {
    const index = Math.max(0, Math.floor(line)-1);
    this.focus();
    if (this.writing) {
      const v=this.view!;
      const lines: number[] = [];
      v.state.doc.descendants((node,pos) => { if(node.isTextblock) lines.push(pos+1); });
      v.dispatch(v.state.tr.setSelection(TextSelection.create(v.state.doc, lines[Math.min(index,lines.length-1)] ?? 1)).scrollIntoView());
    } else {
      const lines = this.area.value.split('\n');
      const pos = lines.slice(0,Math.min(index,lines.length-1)).reduce((n,s) => n+s.length+1,0);
      this.area.setSelectionRange(pos,pos);
    }
    this.position();
  }

  find(term: string, exact: boolean, step: number, replacement?: string, all = false) {
    const v = this.view!;
    const hits = this.writing ? richMatches(v.state.doc,term,exact) : matches(this.area.value,term,exact);
    if (!hits.length) return 'No results';
    const start = this.writing ? v.state.selection.from : this.area.selectionStart;
    let index = hits.findIndex(hit => hit.from >= start);
    if (index < 0) index = 0;
    if (step < 0 || (step > 0 && hits[index].from === start)) index = (index+step+hits.length)%hits.length;
    const hit = hits[index];
    if (replacement !== undefined) {
      const changes = (all ? hits : [hit]).reverse();
      if (this.writing) {
        const tr = v.state.tr;
        for (const h of changes) tr.insertText(replacement,h.from,h.to);
        v.dispatch(tr.scrollIntoView());
      } else {
        this.area.focus();
        this.area.replaceMatches(changes,replacement);
      }
      return changes.length+' replaced';
    }
    if (this.writing) v.dispatch(v.state.tr.setSelection(TextSelection.create(v.state.doc,hit.from,hit.to)).scrollIntoView());
    else {
      this.area.focus();
      this.area.setSelectionRange(hit.from,hit.to);

    }
    return (index+1)+' of '+hits.length;
  }
}
