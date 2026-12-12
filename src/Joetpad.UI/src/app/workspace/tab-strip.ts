import { Component, ChangeDetectionStrategy, inject, output, signal } from '@angular/core';
import { WorkspaceService } from './workspace-service';
import { Icon } from '../shared/icon';
@Component({
  selector:'jp-tabs', imports:[Icon], templateUrl:'./tab-strip.html', styleUrl:'./tab-strip.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TabStrip {
  readonly workspace = inject(WorkspaceService);
  readonly closeTab = output<string>();
  readonly openFolder = output<void>();
  readonly dragging = signal('');
  readonly overTitle = signal(false);

  begin(event:DragEvent,id:string) {
    if (!event.dataTransfer) return;
    this.dragging.set(id);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('application/x-joetpad-document',id);
  }
  allow(event:DragEvent) {
    if (!event.dataTransfer || !this.dragging()) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    this.overTitle.set(true);
  }
  drop(event:DragEvent) {
    if (!this.dragging()) return;
    event.preventDefault();
    const id = event.dataTransfer?.getData('application/x-joetpad-document');
    if (id && id === this.dragging()) this.workspace.promote(id);
    this.end();
  }
  end() { this.dragging.set(''); this.overTitle.set(false); }
}
