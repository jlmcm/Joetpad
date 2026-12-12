import { Injectable, computed, inject, signal } from '@angular/core';
import { fileLanguage } from '../editor/syntax';
import { blank, Note } from './document';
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
  readonly current = computed(() => this.tabs().find(tab => tab.id === this.activeId()) ?? this.tabs()[0]);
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
      if (state.documents.length && state.activeId) {
        // Source view is a temporary inspection mode, never the launch default.
        this.tabs.set(state.documents.map(note => this.forEditing(note)));
        this.activeId.set(state.activeId);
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
          revision: this.revision, activeId: this.activeId(), documents: this.tabs(),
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
  activate(id: string) {
    if (id !== this.activeId()) { this.activeId.set(id); this.schedule(); }
  }
  cycle(offset: number) {
    const tabs = this.tabs();
    this.activate(tabs[(tabs.indexOf(this.current()) + tabs.length + offset) % tabs.length].id);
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
      else if (this.ui.prefs().opening === 'reuse' && !this.current().path && !this.current().dirty && !this.current().markdown) {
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
  async close(id: string) {
    const note = this.tabs().find(item => item.id === id);
    if (!note) return true;
    if (note.dirty) {
      const choice = await this.desktop.confirmClose(note.name);
      if (choice === 'cancel' || (choice === 'save' && !await this.save(false, note))) return false;
    }
    const index = this.tabs().findIndex(tab => tab.id === id);
    const remaining = this.tabs().filter(tab => tab.id !== id);
    if (!remaining.length) remaining.push(this.forEditing(blank()));
    this.tabs.set(remaining);
    if (this.activeId() === id) this.activeId.set(remaining[Math.min(index, remaining.length - 1)].id);
    this.schedule();
    return true;
  }
  async exit() {
    if (!this.ready()) return;
    if (!this.ui.prefs().restore || !await this.flush()) {
      for (const note of this.tabs()) if (!await this.close(note.id)) return;
      await this.flush();
    }
    this.desktop.bridge?.command('quit');
  }
}
