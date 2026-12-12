import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Desktop } from './desktop';
import { FolderEntry, FolderTab } from './document';
import { WorkspaceService } from './workspace-service';
import { UiService } from './ui-service';
import { Icon } from '../shared/icon';

interface EntryRow extends FolderEntry {
  parts: string[];
  key: string;
  expanded: boolean;
  loading: boolean;
  error?: string;
}

@Component({
  selector:'jp-folder-tree', imports:[Icon], templateUrl:'./folder-tree.html',
  styleUrl:'./folder-tree.css', changeDetection:ChangeDetectionStrategy.OnPush,
})
export class FolderTree {
  readonly folder = input.required<FolderTab>();
  readonly workspace = inject(WorkspaceService);
  private readonly desktop = inject(Desktop);
  private readonly ui = inject(UiService);
  private readonly root = computed(() => this.folder().path);
  private readonly directories = signal(new Map<string,FolderEntry[]>());
  private readonly expanded = signal(new Set<string>());
  private readonly loading = signal(new Set<string>());
  private readonly errors = signal(new Map<string,string>());
  private generation = 0;

  readonly rootLoading = computed(() => this.loading().has(''));
  readonly error = computed(() => this.errors().get(''));
  readonly selected = computed(() => {
    const path = this.workspace.current().path?.toLowerCase() ?? '';
    return path.slice(this.root().replace(/[\\/]+$/,'').length+1).replaceAll('\\','/');
  });
  readonly rows = computed(() => {
    const result: EntryRow[] = [];
    const visit = (parent:string[]) => {
      for (const entry of this.directories().get(parent.join('/')) ?? []) {
        const parts = [...parent,entry.name];
        const key = parts.join('/');
        const expanded = this.expanded().has(key);
        result.push({...entry,parts,key,expanded,loading:this.loading().has(key),error:this.errors().get(key)});
        if (entry.directory && expanded) visit(parts);
      }
    };
    visit([]);
    return result;
  });
  constructor() {
    effect(() => {
      const active = this.workspace.activeFolder()?.id === this.folder().id;
      const path = this.root();
      if (active && path) untracked(() => {
        if (!this.directories().has('') && !this.rootLoading() && !this.error()) this.refresh();
      });
    });
  }

  refresh() {
    this.generation++;
    this.directories.set(new Map());
    this.expanded.set(new Set());
    this.errors.set(new Map());
    this.loading.set(new Set());
    void this.load([]);
  }
  async choose(row:EntryRow) {
    if (row.directory) {
      const next = new Set(this.expanded());
      if (next.has(row.key)) next.delete(row.key);
      else {
        next.add(row.key);
        if (!this.directories().has(row.key) && !row.loading) void this.load(row.parts);
      }
      this.expanded.set(next);
    } else {
      try { await this.workspace.openChild(this.folder(),row.parts); }
      catch (error) { this.ui.error(error); }
    }
  }
  private async load(parts:string[]) {
    const key = parts.join('/');
    const generation = this.generation;
    this.loading.update(old => new Set(old).add(key));
    try {
      const result = await this.desktop.listFolder(this.root(),parts);
      if (generation === this.generation) {
        this.directories.update(old => new Map(old).set(key,result));
        this.errors.update(old => { const next = new Map(old); next.delete(key); return next; });
      }
    } catch {
      if (generation === this.generation)
        this.errors.update(old => new Map(old).set(key,'Folder unavailable. Check access or open it again.'));
    } finally {
      if (generation === this.generation)
        this.loading.update(old => { const next = new Set(old); next.delete(key); return next; });
    }
  }
}
