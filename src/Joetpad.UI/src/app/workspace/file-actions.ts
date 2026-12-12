import { ChangeDetectionStrategy, Component, effect, ElementRef, inject, viewChild } from '@angular/core';
import { Icon } from '../shared/icon';
import { WorkspaceService } from './workspace-service';

@Component({
  selector:'jp-file-actions', imports:[Icon], templateUrl:'./file-actions.html', styleUrl:'./file-actions.css',
  changeDetection:ChangeDetectionStrategy.OnPush,
})
export class FileActions {
  readonly workspace = inject(WorkspaceService);
  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('dialog');
  private readonly dump = viewChild<ElementRef<HTMLElement>>('dump');

  constructor() {
    effect(() => {
      const dialog = this.dialog()?.nativeElement;
      if (this.workspace.preview() && dialog) {
        if (!dialog.open) dialog.showModal();
        this.dump()?.nativeElement.scrollTo(0,0);
      }
    });
  }
}
