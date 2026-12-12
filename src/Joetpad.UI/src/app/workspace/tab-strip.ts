import { Component, ChangeDetectionStrategy, inject, output } from '@angular/core';
import { WorkspaceService } from './workspace-service';
import { Icon } from '../shared/icon';
@Component({
  selector:'jp-tabs', imports:[Icon], templateUrl:'./tab-strip.html', styleUrl:'./tab-strip.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TabStrip {
  readonly workspace = inject(WorkspaceService);
  readonly closeTab = output<string>();
}
