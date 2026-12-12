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
  readonly themes = [['light','Light'],['dark','Dark'],['system','System']];
  readonly fonts = ['Segoe UI','Calibri','Consolas','Georgia','Arial','Cambria','Courier New','Verdana'];
  readonly switches = [
    ['wrap','Word wrap','Wrap long lines to fit the window.'],
    ['lineNumbers','Line numbers','Show line numbers in text, code and Markdown source.'],
    ['formatting','Formatting','Open Markdown notes in the formatted editor.'],
    ['spell','Spell check','Underline misspelled words as you type.'],
    ['pageView','Page view','Center the page with one-inch margins on US Letter paper.'],
    ['status','Status bar','Show the cursor position, word count and zoom controls.'],
  ] as const;

  setSize(value: string) {
    this.ui.set({size: Math.max(10, Math.min(60, Math.round(Number(value)) || 15))});
  }
  toggle(key: 'lineNumbers'|'wrap'|'formatting'|'pageView'|'status'|'spell'|'recentFiles'|'restore') {
    this.ui.set({[key]: !this.ui.prefs()[key]});
  }
  encoding(value: string) { this.workspace.update({encoding:value as Encoding, dirty:true}); }
  endings(value: string) { this.workspace.update({lineEnding:value as LineEnding, dirty:true}); }
}
