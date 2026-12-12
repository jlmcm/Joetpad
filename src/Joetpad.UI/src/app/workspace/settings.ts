import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { UiService } from './ui-service';
import { WorkspaceService } from './workspace-service';
import { Encoding, LineEnding } from './document';
import { Icon } from '../shared/icon';

@Component({
  selector: 'jp-settings',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './settings.html',
  styleUrl: './settings.css',
})
export class Settings {
  readonly ui = inject(UiService);
  readonly workspace = inject(WorkspaceService);
  readonly back = output<void>();
  readonly themes = [['light','Light'],['dark','Dark'],['system','Use system setting']];
  readonly fonts = ['Segoe UI','Calibri','Consolas','Georgia','Arial','Cambria','Courier New','Verdana'];
  readonly textChoices = [
    ['wrap','wrap','Word wrap','Fit text within the window by default'],
    ['formatting','format','Formatting','Open documents in the formatted editor'],
  ] as const;
  readonly viewChoices = [
    ['lineNumbers','numbersMargin','Line numbers','Only in text and code files or Markdown source view'],
    ['center','center','Center writing area','Keep lines at a comfortable reading width'],
    ['status','status','Status bar','Show the cursor position, word count and zoom controls'],
  ] as const;

  setSize(value: string) {
    this.ui.set({size: Math.max(10, Math.min(60, Math.round(Number(value)) || 17))});
  }
  toggle(key: 'lineNumbers'|'wrap'|'formatting'|'center'|'status'|'spell'|'recentFiles') {
    this.ui.set({[key]: !this.ui.prefs()[key]});
  }
  encoding(value: string) { this.workspace.update({encoding:value as Encoding, dirty:true}); }
  endings(value: string) { this.workspace.update({lineEnding:value as LineEnding, dirty:true}); }
}
