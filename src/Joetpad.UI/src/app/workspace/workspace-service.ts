import { Injectable, computed, inject, signal } from '@angular/core';
import { captureTab, extractTab, placeTab, type TabBundle, type Layout, type DropPoint, mainTabs, ownerOf, promoteFile, withoutChild } from './tab-layout';
import { blank, Note, FolderTab, supportsMarkdown, openingMode, isHtml } from './document';
import { WorkspaceApi } from './workspace-api';
import { Desktop, type RawPage, type OpenIntent } from './desktop';
import { UiService } from './ui-service';

type FileTarget = {id:string} | {folder:FolderTab; parts:string[]};
interface FileMenu { x:number; y:number; target:FileTarget; saved:boolean }

@Injectable({providedIn: 'root'})
export class WorkspaceService {
  private readonly api = inject(WorkspaceApi);
  private readonly desktop = inject(Desktop);
  private readonly ui = inject(UiService);
  readonly tabs = signal<Note[]>([blank()]);
  readonly activeId = signal(this.tabs()[0].id);
  readonly folders = signal<FolderTab[]>([]);
  readonly mainTabs = computed(() => mainTabs(this.tabs(),this.folders()));
  readonly activeFolder = computed(() => ownerOf(this.folders(),this.activeId()));
  readonly activeMainId = computed(() => this.activeFolder()?.id ?? this.activeId());
  readonly childTabs = computed(() => {
    const byId = new Map(this.tabs().map(tab => [tab.id,tab]));
    return (this.activeFolder()?.documentIds ?? []).map(id => byId.get(id)!);
  });
  readonly hasDocument = computed(() => this.tabs().some(note => note.id === this.activeId()));
  private readonly empty = blank();
  readonly current = computed(() => this.tabs().find(tab => tab.id === this.activeId()) ??
    {...this.empty,name:this.activeFolder()?.name ?? 'Joetpad'});
  private readonly previewsById = signal<ReadonlySet<string>>(new Set());
  readonly html = computed(() => this.hasDocument() && isHtml(this.current().path));
  readonly viewingHtml = computed(() => this.html() && this.previewsById().has(this.activeId()));
  readonly canFormat = computed(() => this.hasDocument() && supportsMarkdown(this.current().path));
  readonly ready = signal(false);
  readonly fileMenu = signal<FileMenu | null>(null);
  readonly previews = signal<RawPage[]>([]);
  readonly preview = computed(() => this.previews()[0]);
  readonly sidebarHidden = signal(false);
  readonly recoveryError = signal('');
  private revision = 0;
  private change = 0;
  private committed = 0;
  private timer = 0;
  private pending?: Promise<boolean>;
  private loaded = false;
  private saving = false;

  // A preview belongs to one tab. Changing the default never switches an open file.
  setHtmlView(visible:boolean,id=this.activeId()) {
    this.previewsById.update(ids => {
      const next = new Set(ids);
      if (visible) next.add(id);
      else next.delete(id);
      return next;
    });
  }
  private forEditing(note: Note): Note {
    if (isHtml(note.path)) this.setHtmlView(this.ui.prefs().htmlPreview,note.id);
    return {...note,mode:openingMode(note,this.ui.prefs().formatting)};
  }

  async load() {
    try {
      const state = await this.api.load();
      this.revision = state.revision;
      this.folders.set(state.folders ?? []);
      if ((state.documents.length || this.folders().length) && state.activeId) {
        // Source view is a temporary inspection mode, never the launch default.
        this.tabs.set(state.documents.map(note => this.forEditing(note)));
        this.activate(state.activeId,false);
      }
      if (!state.documents.length) this.tabs.update(tabs => tabs.map(note => this.forEditing(note)));
      this.loaded = true;
      await this.refreshRecent();
    } catch {
      this.recoveryError.set('Recovery unavailable. Use Save As to keep your work.');
    } finally { this.ready.set(true); }
  }
  async refreshRecent() {
    this.ui.recent.set(await this.desktop.bridge?.recent() ?? []);
  }
  private schedule() {
    this.change++;
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.flush(), 750);
  }

  // Serialize writes so a slow response can never roll a newer edit back.
  async flush(): Promise<boolean> {
    clearTimeout(this.timer);
    if (!this.loaded) return false;
    if (this.pending) await this.pending;
    if (this.committed === this.change) return true;
    this.pending ??= this.drain().finally(() => this.pending = undefined);
    return this.pending;
  }
  private async drain() {
    try {
      while (this.committed < this.change) {
        const version = this.change;
        this.revision = await this.api.save({
          revision: this.revision, activeId: this.mainTabs().length ? this.activeId() : null, documents: this.tabs(), folders:this.folders(),
        });
        this.committed = version;
      }
      this.recoveryError.set('');
      return true;
    } catch {
      this.recoveryError.set('Could not back up tabs. Save your files before closing.');
      return false;
    }
  }
  update(changes: Partial<Note>, id = this.activeId()) {
    this.tabs.update(tabs => tabs.map(tab => tab.id === id ? {...tab, ...changes} : tab));
    this.schedule();
  }
  activate(id:string, persist = true) {
    const folder = ownerOf(this.folders(),id);
    const target = folder?.id === id ? folder.selectedId ?? id : id;
    if (!folder && !this.tabs().some(note => note.id === target)) return;
    if (target !== this.activeId()) {
      if (folder && target !== folder.id && folder.selectedId !== target)
        this.folders.update(items => items.map(f => f.id === folder.id ? {...f,selectedId:target} : f));
      this.activeId.set(target);
      this.fileMenu.set(null);
      this.ui.panel.set('');
      this.ui.menu.set('');
      if (persist) this.schedule();
    }
  }
  cycle(offset: number) {
    const order = this.mainTabs().flatMap(tab => {
      const folder = this.folders().find(f => f.id === tab.id);
      return folder?.documentIds.length ? folder.documentIds : [tab.id];
    });
    this.activate(order[(order.indexOf(this.activeId()) + order.length + offset) % order.length]);
  }

  async openFolder() {
    const selected = await this.desktop.chooseFolder();
    if (!selected) return;
    this.sidebarHidden.set(false);
    const existing = this.folders().find(f => f.path.toLowerCase() === selected.path.toLowerCase());
    if (existing) {
      this.activate(existing.id);
      this.folders.update(items => items.map(f => f === existing ? {...f} : f));
      return;
    }
    const folder: FolderTab = {...selected,id:crypto.randomUUID(),position:this.mainTabs().length,
      documentIds:[],selectedId:null};
    this.folders.update(items => [...items,folder]);
    this.activate(folder.id);
  }
  showFileMenu(event: MouseEvent, target: FileTarget) {
    event.preventDefault();
    event.stopPropagation();
    this.ui.menu.set('');
    const saved = 'folder' in target || !!this.tabs().find(t=>t.id===target.id)?.path;
    this.fileMenu.set({x:event.clientX,y:event.clientY,target,saved});
  }

  async fileAction(intent: 'raw' | 'external') {
    const target = this.fileMenu()?.target;
    this.fileMenu.set(null);
    if (!target) return;
    try {
      if ('folder' in target) await this.openChild(target.folder,target.parts,intent);
      else {
        const note = this.tabs().find(t=>t.id===target.id);
        if (note && intent==='raw') this.showSource(note);
        else if (note?.path) await this.open(note.path,'external');
      }
    } catch (error) { this.ui.error(error); }
  }

  private showSource(note:Note) {
    this.activate(note.id);
    if (isHtml(note.path)) this.setHtmlView(false,note.id);
    if (note.mode==='write') this.update({mode:'source'},note.id);
  }

  private showBytes(page:RawPage) {
    this.previews.update(items=>[...items,page]);
  }
  async changePage(index:number) {
    const current = this.preview();
    if (!current) return;
    try {
      const page = await this.desktop.rawPage(current.token,index);
      this.previews.update(items=>items.map(item=>item.token===page.token ? page : item));
    } catch (error) { this.ui.error(error); }
  }
  closePreview() {
    const page = this.preview();
    if (page) {
      this.previews.update(items=>items.slice(1));
      void this.desktop.closeRaw(page.token).catch(error=>this.ui.error(error));
    }
  }

  async openChild(folder: FolderTab, parts: string[], intent: OpenIntent = 'open') {
    const name = [...parts].join('\\');
    const path = folder.path.replace(/[\\/]+$/,'') + '\\' + name;
    const open = this.tabs().find(note => note.path?.toLowerCase() === path.toLowerCase());
    if (open && intent!=='external' && !(intent==='open' && /\.svgz?$/i.test(path))) {
      if (intent==='raw') this.showSource(open);
      else {
        this.activate(open.id);
        if (supportsMarkdown(path) && open.mode==='source' && this.ui.prefs().formatting)
          this.update({mode:'write'},open.id);
      }
      return;
    }
    const result = await this.desktop.readFolderFile(folder.path,parts,intent);
    if (!result) return;
    if ('token' in result) { this.showBytes(result); return; }
    const note = intent==='raw' ? result : this.forEditing(result);
    const parent = this.folders().find(item => item.id === folder.id);
    if (!parent) return;
    const duplicate = this.tabs().find(item => item.path?.toLowerCase() === note.path?.toLowerCase());
    if (duplicate) { this.activate(duplicate.id); return; }
    this.folders.update(items => items.map(item => item.id === folder.id
      ? {...item,documentIds:[...item.documentIds,note.id],selectedId:note.id} : item));
    this.add(note);
    await this.refreshRecent();
  }
  promote(id:string) {
    const moved = promoteFile(this.tabs(),this.folders(),id);
    if (!moved) return;
    this.folders.set(moved.folders);
    this.tabs.set(moved.notes);
    this.activate(id);
    this.schedule();
  }
  create() {
    let i = 1;
    while (this.tabs().some(t => t.name === (i === 1 ? 'Untitled' : 'Untitled ' + i))) i++;
    this.add(this.forEditing(blank(i === 1 ? 'Untitled' : 'Untitled ' + i)));
  }
  private add(note: Note) {
    this.tabs.update(items => [...items, note]);
    this.activate(note.id);
  }
  async open(path?: string,intent:OpenIntent='open') {
    const files = await this.desktop.open(path,intent);
    for (const opened of files) {
      if ('token' in opened) { this.showBytes(opened); continue; }
      const file = this.forEditing(opened);
      const existing = this.tabs().find(tab => tab.path?.toLowerCase() === file.path?.toLowerCase());
      if (existing) this.activate(existing.id);
      else if (!this.activeFolder() && this.ui.prefs().opening === 'reuse' && !this.current().path && !this.current().dirty && !this.current().markdown) {
        this.tabs.update(tabs => tabs.map(t => t.id === this.activeId() ? file : t));
        this.activate(file.id);
      } else this.add(file);
    }
    await this.refreshRecent();
  }
  async save(saveAs = false, original = this.current()): Promise<boolean> {
    if (this.saving) return false;
    this.saving = true;
    try {
      const hasImage = /<img src="data:image\//i.test(original.markdown);
      const needsMarkdown = hasImage && original.mode !== 'plain' && !!original.path && !/\.(md|markdown|mdown)$/i.test(original.path);
      if (needsMarkdown) this.ui.toast('Save as Markdown to keep the image. Your text file will stay unchanged.');
      const saved = await this.desktop.save(original, saveAs || needsMarkdown);
      if (!saved) return false;
      const newest = this.tabs().find(tab => tab.id === original.id);
      const changed = newest?.markdown !== original.markdown;
      if (isHtml(original.path)!==isHtml(saved.path))
        this.setHtmlView(isHtml(saved.path) && this.ui.prefs().htmlPreview,original.id);
      const mode = !supportsMarkdown(saved.path) ? 'plain' :
        original.mode === 'plain' ? openingMode(saved,this.ui.prefs().formatting) : original.mode;
      this.update({...saved, mode, markdown: changed && newest ? newest.markdown : saved.markdown, dirty: changed}, original.id);
      this.ui.toast('Saved ' + saved.name);
      await this.refreshRecent();
      return !changed;
    } finally { this.saving = false; }
  }
  private closing = false;
  private async confirm(notes: Note[]) {
    for (const note of notes) {
      if (!note.dirty) continue;
      const choice = await this.desktop.confirmClose(note.name);
      if (choice === 'cancel' || (choice === 'save' && !await this.save(false,note))) return false;
    }
    return true;
  }

  async close(id: string) {
    if (this.closing) return false;
    this.closing = true;
    try {
      const owner = ownerOf(this.folders(),id);
      const group = owner?.id === id;
      const ids = new Set(group ? owner!.documentIds : [id]);
      const notes = this.tabs().filter(item => ids.has(item.id));
      if (!group && notes.length === 0) return true;
      // Do not discard any child until all outstanding prompts have been accepted.
      if (!await this.confirm(notes)) return false;
      const top = this.mainTabs();
      const index = top.findIndex(item => item.id === id);
      const wasActive = id === this.activeMainId() || id === this.activeId();
      const folders = this.folders().filter(item => item.id !== id).map(item => {
        const next = withoutChild(item,id);
        return index >= 0 && item.position > index ? {...next,position:item.position-1} : next;
      });
      this.folders.set(folders);
      this.tabs.update(items => items.filter(item => !ids.has(item.id)));
      this.previewsById.update(views=>new Set([...views].filter(id=>!ids.has(id))));
      const remaining = this.mainTabs();
      if (!remaining.length) this.create();
      else if (wasActive) {
        const next = owner && !group ? owner.id : remaining[Math.min(index,remaining.length-1)].id;
        this.activate(next);
      }
      this.schedule();
      if (group) await this.desktop.closeFolder(owner!.path);
      return true;
    } finally { this.closing = false; }
  }

  readonly moving = signal(false);
  private layout():Layout { return {notes:this.tabs(),folders:this.folders()}; }
  private apply(layout:Layout,id:string) {
    this.folders.set(layout.folders);
    this.tabs.set(layout.notes);
    this.activate(id);
    this.schedule();
  }

  reposition(id:string,index:number) {
    if (this.moving()) return;
    const layout = this.layout();
    const tab = captureTab(layout,id,this.previewsById());
    this.apply(placeTab(extractTab(layout,tab),tab,index),id);
  }

  private get busy() { return this.moving() || this.saving || this.closing || !!this.preview(); }

  async acceptTab(tab:TabBundle,index:number,fresh:boolean) {
    if (this.busy || !this.loaded) throw Error('The other window is busy. Try again.');
    const old = this.layout();
    const active = this.activeId();
    const before = this.previewsById();
    const next = placeTab(fresh ? {notes:[],folders:[]} : old,tab,index);
    this.moving.set(true);
    try {
      this.ui.panel.set('');
      this.fileMenu.set(null);
      this.previewsById.set(new Set([...before,...tab.previews]));
      this.apply(next,tab.id);
      if (!await this.flush()) {
        this.previewsById.set(before);
        this.apply(old,active);
        throw Error('Could not back up the tab in the other window.');
      }
    } finally { this.moving.set(false); }
  }

  async moveToWindow(id:string,point:DropPoint|null = null) {
    const bridge = this.desktop.bridge;
    if (this.busy || !bridge) return;
    this.fileMenu.set(null);
    this.moving.set(true);
    try {
      if (!await this.flush()) throw Error('Back up your work before moving tabs.');
      const layout = this.layout();
      const tab = captureTab(layout,id,this.previewsById());
      const main = this.mainTabs();
      const index = main.findIndex(t=>t.id===id);
      const owner = ownerOf(layout.folders,id);
      const wasActive = id===this.activeMainId() || id===this.activeId();
      // The receiver acknowledges only after its own recovery file is durable.
      await bridge.moveTab(tab,point);
      if (layout.notes!==this.tabs() || layout.folders!==this.folders())
        throw Error('This window changed during the move. Both copies were kept.');
      const left = extractTab(layout,tab);
      const rest = mainTabs(left.notes,left.folders);
      const next = index<0 ? owner?.id : rest[Math.min(index,rest.length-1)]?.id;
      this.apply(left,wasActive && next ? next : this.activeId());
      for (const preview of tab.previews) this.setHtmlView(false,preview);
      if (!rest.length && !bridge.detached) this.create();
      const saved = await this.flush();
      if (saved && !rest.length && bridge.detached) bridge.command('quit');
      else if (!this.mainTabs().length) this.create();
    } catch (error) { this.ui.error(error); }
    finally { this.moving.set(false); }
  }

  async exit() {
    if (this.moving()) return;
    if (!this.ready()) return;
    if (!this.ui.prefs().restore || !await this.flush()) {
      if (!await this.confirm(this.tabs())) return;
      const roots = this.folders();
      this.folders.set([]);
      this.tabs.set([this.forEditing(blank())]);
      this.activeId.set(this.tabs()[0].id);
      this.schedule();
      await this.flush();
      await Promise.all(roots.map(root => this.desktop.closeFolder(root.path)));
    }
    this.desktop.bridge?.command('quit');
  }
}
