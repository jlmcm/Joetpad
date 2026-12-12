import { Injectable, computed, inject, signal } from '@angular/core';
import { fileLanguage } from '../editor/syntax';
import { mainTabs, ownerOf, promoteFile, withoutChild } from './tab-layout';
import { blank, Note, FolderTab } from './document';
import { WorkspaceApi } from './workspace-api';
import { Desktop } from './desktop';
import { UiService } from './ui-service';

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
  readonly ready = signal(false);
  readonly recoveryError = signal('');
  private revision = 0;
  private change = 0;
  private committed = 0;
  private timer = 0;
  private pending?: Promise<boolean>;
  private loaded = false;
  private saving = false;

  private forEditing(note: Note): Note {
    if (fileLanguage(note.path) && !(note.dirty && note.mode === 'write' && note.markdown.includes('<img src="data:image/')))
      return {...note,mode:'plain'};
    return {...note, mode: this.ui.prefs().formatting || note.markdown.includes('<img src="data:image/') ? 'write' : 'plain'};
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
          revision: this.revision, activeId: this.activeId(), documents: this.tabs(), folders:this.folders(),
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
  async openChild(folder: FolderTab, parts: string[]) {
    const name = [...parts].join('\\');
    const path = folder.path.replace(/[\\/]+$/,'') + '\\' + name;
    const open = this.tabs().find(note => note.path?.toLowerCase() === path.toLowerCase());
    if (open) { this.activate(open.id); return; }
    const note = this.forEditing(await this.desktop.readFolderFile(folder.path,parts));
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
  async open(path?: string) {
    const files = await this.desktop.open(path);
    for (const opened of files) {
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
      this.update({...saved, markdown: changed && newest ? newest.markdown : saved.markdown, dirty: changed}, original.id);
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

  async exit() {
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
