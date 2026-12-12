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
  readonly groups = ['File','Edit','View'];
  readonly tools: Item[] = [
    ['strong','Bold','Ctrl+B'],['em','Italic','Ctrl+I'],['strike','Strikethrough','Ctrl+Shift+X'],
    ['code','Inline code'],['snippet','Insert code snippet','Ctrl+Alt+C'],['bullets','Bulleted list'],['numbers','Numbered list'],['quote','Block quote'],
    ['link','Insert link','Ctrl+K'],['image','Insert image','Ctrl+Shift+I'],['table','Table'],
  ];
  readonly menus: Record<string,Item[]> = {
    File:[['new','New tab','Ctrl+N'],['open','Open…','Ctrl+O'],['folder','Open folder…','Ctrl+Shift+O'],['recent','Open recent','›'],['',''],
      ['save','Save','Ctrl+S'],['saveAs','Save as…','Ctrl+Shift+S'],['saveAll','Save all','Ctrl+Alt+S'],
      ['',''],['print','Print…','Ctrl+P'],['',''],['close','Close tab','Ctrl+W'],['exit','Exit','Alt+F4']],
    Edit:[['undo','Undo','Ctrl+Z'],['redo','Redo','Ctrl+Y'],['',''],['cut','Cut','Ctrl+X'],
      ['copy','Copy','Ctrl+C'],['paste','Paste','Ctrl+V'],['selectAll','Select all','Ctrl+A'],
      ['',''],['find','Find','Ctrl+F'],['replace','Replace','Ctrl+H'],['goto','Go to line','Ctrl+G'],
      ['time','Time and date','F5'],['',''],['clear','Clear formatting'],['snippet','Insert code snippet','Ctrl+Alt+C'],['image','Insert image…','Ctrl+Shift+I']],
    View:[['write','Formatted Markdown'],['source','Markdown source'],['plain','Plain text'],['',''],
      ['in','Zoom in','Ctrl++'],['out','Zoom out','Ctrl+−'],['reset','Reset zoom','Ctrl+0'],['',''],
      ['wrap','Word wrap'],['lineNumbers','Line numbers'],['status','Status bar'],['center','Centered page'],['spell','Spell check'],
      ['',''],['settings','Settings','Ctrl+,'],['swagger','Swagger API']],
    styles:[['paragraph','Paragraph'],['h1','Heading 1'],['h2','Heading 2'],['h3','Heading 3'],
      ['h4','Heading 4'],['h5','Heading 5'],['h6','Heading 6'],['snippet','Code snippet'],['clear','Clear formatting']],
    grid:[['table','Insert table'],['addRow','Add row'],['addColumn','Add column'],
      ['deleteRow','Delete row'],['deleteColumn','Delete column'],['deleteTable','Delete table']],
  };
  items(): Item[] {
    const name = this.ui.menu();
    if (name==='recent') return this.ui.recent().length
      ? this.ui.recent().map(path => ['recent:'+path, path]) : [['empty','No recent files']];
    const items = this.menus[name] ?? [];
    return this.ui.prefs().recentFiles ? items : items.filter(item => item[0] !== 'recent');
  }
  checked(action: string) {
    return action === this.workspace.current().mode ||
      this.ui.prefs()[action as keyof ReturnType<typeof this.ui.prefs>] === true;
  }
  execute(action: string) {
    if (action==='recent') this.ui.menu.set('recent');
    else this.action.emit(action);
  }
}
