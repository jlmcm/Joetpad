import {ChangeDetectionStrategy,Component,inject,output,signal} from '@angular/core';
import {Desktop} from '../workspace/desktop';
import {Icon} from '../shared/icon';
import {Catalog,Command,cats} from './plugin';

@Component({selector:'jp-plugin-manager',imports:[Icon],templateUrl:'./plugin-manager.html',
  styleUrls:['../workspace/settings.css','./plugin-manager.css'],changeDetection:ChangeDetectionStrategy.OnPush})
export class PluginManager {
  readonly back=output<void>();
  readonly run=output<Command>();
  readonly cats=cats;
  readonly state=signal<Catalog|null>(null);
  readonly error=signal('');
  private readonly bridge=inject(Desktop).bridge;
  constructor(){void this.change('list');}
  async change(action:string,value?:string|boolean|number) {
    try {
      this.error.set('');
      if(!this.bridge) throw Error('Open the desktop app to use plugins.');
      this.state.set(await this.bridge.plugins(action,value));
      if(action==='chat')this.back.emit();
    } catch(error){this.error.set(String(error).split('Error: ').at(-1)!);}
  }
  execute(command:Command){
    if(command.action==='prompt') void this.change('chat',command.text);
    else this.run.emit(command);
  }
}
