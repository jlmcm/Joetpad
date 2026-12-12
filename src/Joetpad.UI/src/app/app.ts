import {PluginManager} from './plugins/plugin-manager';
import {Command,transform} from './plugins/plugin';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, viewChildren } from '@angular/core';
import { FolderTree } from './workspace/folder-tree';
import { FileActions } from './workspace/file-actions';
import { AppBar } from './workspace/app-bar';
import { TabStrip } from './workspace/tab-strip';
import { Settings } from './workspace/settings';
import { WorkspaceService } from './workspace/workspace-service';
import { UiService } from './workspace/ui-service';
import { HtmlPreview } from './editor/html-preview';
import { Editor } from './editor/editor';
import { Toolbar } from './editor/toolbar';
import { Icon } from './shared/icon';

const keys: Record<string,string> = {
  n:'new', t:'new', o:'open', 'shift+o':'folder', s:'save', 'shift+s':'saveAs', 'alt+s':'saveAll', p:'print',
  w:'close', f:'find', h:'replace', g:'goto', k:'link', 'shift+i':'image', ',':'settings',
  '=':'in', '+':'in', 'shift++':'in', '-':'out', '0':'reset', tab:'next', 'shift+tab':'previous',
  'alt+c':'snippet', 'shift+m':'toggle', 'shift+v':'plainPaste',
};

@Component({
  selector:'jp-root', imports:[PluginManager,HtmlPreview, FileActions, AppBar, TabStrip, FolderTree, Settings, Editor, Toolbar, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush, templateUrl:'./app.html', styleUrl:'./app.css',
  host:{'(document:keydown)':'key($event)', '(wheel)':'wheel($event)'},
})
export class App {
  readonly arrayFiles = (files: FileList) => Array.from(files);
  readonly workspace = inject(WorkspaceService);
  readonly ui = inject(UiService);
  readonly editors = viewChildren(Editor);
  readonly editor = computed<Editor | undefined>(() => this.editors()[this.workspace.tabs().findIndex(tab => tab.id === this.workspace.activeId())]);
  readonly initial = {active: [] as string[],style:'Paragraph',undo:false,redo:false};
  readonly result = signal('');
  readonly term = signal('');
  readonly exact = signal(false);
  readonly replacing = signal(false);
  readonly line = signal('1');
  constructor() {
    window.joetpad?.onAction(action => void this.run(action));
    window.joetpad?.onEditor((id,action,payload)=>{
      const reply=(value:Parameters<NonNullable<typeof window.joetpad>['editorReply']>[1])=>window.joetpad?.editorReply(id,value);
      const ws=this.workspace;
      const note=ws.current();
      const editor=this.editor();
      if (!editor || !ws.hasDocument() || ws.moving()) return reply({error:'Select a document first.'});
      const title={id:note.id,name:note.name};
      if(action==='title') return reply(title);
      if(action==='read') return reply({...title,text:note.markdown});
      if(action==='apply' && payload) {
        if(payload.note.id!==note.id || payload.note.text!==note.markdown || payload.note.name!==note.name)
          return reply({error:'The document changed. Request a new edit to protect your work.'});
        try {
          if(ws.viewingHtml()) ws.setHtmlView(false);
          editor.applyDocument(payload.text);
          this.ui.toast('Applied Coods edit. Ctrl+Z to undo.');
          return reply(title);
        } catch {return reply({error:'Could not apply this change.'});}
      }
      return reply({error:'Unsupported editor action.'});
    });
    void this.workspace.load();
    effect(() => {
      window.joetpad?.command(this.workspace.canFormat() ? 'markdown-on' : 'markdown-off');
    });
    effect(() => {
      const current = this.workspace.current();
      document.title = (current.dirty ? '• ' : '') + current.name + ' — Joetpad';
    });
    effect(() => {
      this.workspace.activeId();
      this.workspace.activeMainId();
      requestAnimationFrame(() => {
        document.querySelectorAll('jp-tabs [aria-selected=true]').forEach(tab => tab.scrollIntoView({block:'nearest',inline:'nearest'}));
        this.editor()?.focus();
      });
    });
  }

  key(e: KeyboardEvent) {
    if (this.workspace.moving()) { e.preventDefault(); return; }
    if (e.isComposing || this.workspace.preview()) return;
    if (e.key==='Escape' && this.workspace.fileMenu()) {
      this.workspace.fileMenu.set(null);
      return;
    }
    if (e.key === 'Escape') {
      this.dismiss();
      return;
    }
    if (['plugins','settings'].includes(this.ui.panel())) {
      if (e.altKey && e.key === 'ArrowLeft') this.dismiss();
      return;
    }
    const key = (e.altKey?'alt+':'')+(e.shiftKey?'shift+':'')+e.key.toLowerCase();
    let action = e.ctrlKey ? keys[key] : ({F5:'time',F3:'forward',F2:'toggle'} as Record<string,string>)[e.key];
    if (e.ctrlKey && this.workspace.current().mode==='source' && !this.ui.panel()) {
      action ??= ({b:'strong',i:'em','shift+x':'strike'} as Record<string,string>)[key];
    }
    if (action && this.workspace.ready()) {
      e.preventDefault();
      if (action==='forward' && this.term()) this.search(e.shiftKey ? -1 : 1);
      else void this.run(action === 'forward' ? 'find' : action);
    }
  }
  wheel(event: WheelEvent) {
    if (event.ctrlKey) { event.preventDefault(); this.ui.zoom(event.deltaY < 0 ? 10 : -10); }
  }
  dismiss() { this.ui.panel.set(''); this.ui.menu.set(''); this.editor()?.focus(); }
  private show(panel: string) {
    this.ui.panel.set(panel);
    requestAnimationFrame(() => document.querySelector<HTMLInputElement>('.entry')?.select());
  }
  htmlMode(preview: boolean) {
    this.dismiss();
    this.workspace.setHtmlView(preview);
    if (!preview) requestAnimationFrame(()=>this.editor()?.focus());
  }
  async run(action: string) {
    if (this.workspace.moving()) return;
    this.ui.menu.set('');
    const e = this.editor();
    const ws = this.workspace;
    if (ws.html() && action==='toggle') {
      this.htmlMode(!ws.viewingHtml());
      return;
    }
    if (ws.viewingHtml() && ['find','replace','goto','cut','paste','time','undo','redo','plainPaste'].includes(action))
      this.htmlMode(false);
    if (!ws.canFormat() && ['write','source','toggle','clear','link','image','snippet'].includes(action)) {
      this.ui.toast('Use a Markdown note for formatting or images.');
      return;
    }
    try {
      if (!ws.hasDocument() && !(action.startsWith('recent:') || action.startsWith('close:') ||
          ['new','open','folder','next','previous','close','exit','settings','plugins','swagger','saveAll',
           'wrap','lineNumbers','spell','status','pageView','in','out','reset'].includes(action))) {
        this.ui.toast('Select a file in the folder first.');
        return;
      }
      if (action.startsWith('recent:')) await ws.open(action.slice(7));
      else if (action.startsWith('close:')) await ws.close(action.slice(6));
      else switch (action) {
        case 'new': ws.create(); break;
        case 'next': case 'previous': ws.cycle(action==='next'?1:-1); break;
        case 'folder': await ws.openFolder(); break;
        case 'open': await ws.open(); break;
        case 'save': case 'saveAs': await ws.save(action==='saveAs'); break;
        case 'saveAll': for(const note of ws.tabs()) if(note.dirty && !await ws.save(false,note)) break; break;
        case 'close': await ws.close(ws.activeId()); break;
        case 'exit': await ws.exit(); break;
        case 'image': {
          if (!window.joetpad) document.getElementById('picture-input')?.click();
          else {
            const src = await window.joetpad.image();
            if (src) await e?.addImage(src);
          }
          break;
        }
        case 'find': case 'replace':
          this.term.set(e?.selectedText().slice(0,500) || this.term());
          this.result.set('');
          this.replacing.set(action==='replace');
          this.show('find'); break;
        case 'goto': this.line.set(String(e?.stats().line || 1)); this.show('goto'); break;
        case 'plugins': case 'link': case 'settings': this.show(action); break;
        case 'in': case 'out': case 'reset': this.ui.zoom(action==='in'?10:action==='out'?-10:0); break;
        case 'lineNumbers': case 'wrap': case 'spell': case 'status': case 'pageView':
          this.ui.set({[action]: !this.ui.prefs()[action]});
          e?.focus(); break;
        case 'source': case 'plain': case 'write': ws.update({mode:action}); break;
        case 'toggle': ws.update({mode:ws.current().mode==='write'?'source':'write'}); break;
        case 'print': case 'plainPaste': case 'swagger': window.joetpad?.command(action); break;
        default: e?.action(action);
      }
    } catch (error) { this.ui.error(error); }
  }
  command(command:Command) {
    const editor=this.editor();
    this.dismiss();
    if (!editor || this.workspace.viewingHtml()) return this.ui.toast('Choose an editable tab first.');
    const selection=editor.selectedText();
    if(!selection && command.action!=='insert') return this.ui.toast('Select the text you want to change first.');
    editor.insert(transform(command,selection));
  }
  submit(value: string) {
    try {
      if (this.ui.panel()==='goto') this.editor()?.goTo(+value);
      else this.editor()?.link(value.trim());
      this.dismiss();
    } catch (error) { this.ui.error(error); }
  }
  search(step: number, replacement?: string, all = false) {
    this.result.set(this.editor()?.find(this.term(),this.exact(),step,replacement,all) ?? '');
    document.querySelector<HTMLInputElement>('.entry')?.focus();
  }
}
