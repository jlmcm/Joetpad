import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { UiService } from './ui-service';
import { WorkspaceService } from './workspace-service';
import { Encoding, LineEnding } from './document';
import { Icon } from '../shared/icon';

@Component({
  selector: 'jp-settings', imports:[Icon], changeDetection:ChangeDetectionStrategy.OnPush,
  templateUrl: './settings.html',
})
export class Settings {
  readonly ui = inject(UiService);
  readonly workspace = inject(WorkspaceService);
  readonly choices = [
    ['wrap','Word wrap'], ['spell','Spell check'], ['center','Center writing area'],
    ['status','Show status bar'], ['restore','Restore open tabs and drafts on launch'],
  ] as const;
  toggle(key: (typeof this.choices)[number][0]) { this.ui.set({[key]: !this.ui.prefs()[key]}); }
  setText(key: string, value: string) { this.ui.set({[key]: value}); }
  encoding(value:string) { this.workspace.update({encoding:value as Encoding,dirty:true}); }
  endings(value:string) { this.workspace.update({lineEnding:value as LineEnding,dirty:true}); }
}
