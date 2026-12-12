import { Component, ChangeDetectionStrategy, inject, input, output } from '@angular/core';
import { UiService } from '../workspace/ui-service';
import { WorkspaceService } from '../workspace/workspace-service';
import { Icon } from '../shared/icon';

type Item = [key: string, label: string, shortcut?: string];
@Component({
  selector:'jp-toolbar', imports:[Icon], templateUrl:'./toolbar.html', styleUrl:'./toolbar.css',
  changeDetection:ChangeDetectionStrategy.OnPush,
})
export class Toolbar {
  readonly ui = inject(UiService);
  readonly workspace = inject(WorkspaceService);
  readonly format = input.required<{style:string;active:string[];undo:boolean;redo:boolean}>();
  readonly action = output<string>();
  readonly tools: Item[] = [
    ['strong','Bold','Ctrl+B'],['em','Italic','Ctrl+I'],['strike','Strikethrough','Ctrl+Shift+X'],
    ['code','Inline code'],['snippet','Insert code snippet','Ctrl+Alt+C'],['bullets','Bulleted list'],['numbers','Numbered list'],['quote','Block quote'],
    ['link','Insert link','Ctrl+K'],['image','Insert image','Ctrl+Shift+I'],['table','Table'],
  ];
}
