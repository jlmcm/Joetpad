import {Component,ChangeDetectionStrategy,inject,signal} from '@angular/core';
import {ChatService,Config,Turn,Answer} from './chat-service';
import {cats,Snapshot} from './plugin';
import {Icon} from '../shared/icon';

@Component({selector:'jp-root',imports:[Icon],templateUrl:'./chat.html',styleUrl:'./chat.css',
  changeDetection:ChangeDetectionStrategy.OnPush,host:{'(window:focus)':'refresh()'}})
export class Chat {
  readonly service=inject(ChatService);
  readonly config=signal<Config|null>(null);
  readonly target=signal<Snapshot|null>(null);
  readonly provider=signal('local');
  readonly model=signal('');
  readonly base=signal('');
  readonly key=signal('');
  readonly choices=signal<string[]>([]);
  readonly providers:Record<string,string>={local:'Local model',openai:'OpenAI',gemini:'Gemini',anthropic:'Anthropic'};
  readonly names=Object.keys(this.providers);
  readonly cat=signal('');
  readonly settings=signal(false);
  readonly busy=signal('');
  readonly error=signal('');
  readonly message=signal('');
  readonly edit=signal(false);
  readonly attach=signal(false);
  readonly turns=signal<Turn[]>([]);
  readonly proposal=signal<Answer|null>(null);

  constructor(){
    document.title='Coods';
    document.documentElement.classList.toggle('dark',matchMedia('(prefers-color-scheme: dark)').matches);
    this.service.draft(text=>{this.message.set(text);this.edit.set(true);});
    void this.perform('Loading',async()=>{
      const {config,cat,draft}=await this.service.init();
      this.cat.set(cats[cat]);
      this.config.set(config);
      this.choose(config.provider);
      this.settings.set(!this.model());
      if(draft){this.message.set(draft);this.edit.set(true);}
      await this.refresh();
    });
  }
  async refresh(){
    try {this.target.set(await this.service.target());}
    catch {this.target.set(null);}
  }
  choose(name:string){
    this.key.set('');
    this.provider.set(name);
    this.model.set(this.config()?.models[name]||'');
    this.base.set(this.config()?.base||'');
    this.choices.set([]);
    this.error.set('');
  }
  toggle(){
    this.choose(this.config()!.provider);
    this.settings.update(v=>!v);
  }
  async perform(status:string,action:()=>Promise<void>){
    if(this.busy())return;
    this.busy.set(status);this.error.set('');
    try {await action();}
    catch(e){this.error.set(String(e).split('Error: ').at(-1) || 'Try again.');}
    finally {this.busy.set('');}
  }
  async connect(action:string){
    await this.perform(action==='login'?'Finish sign-in in your browser':'Connecting',async()=>{
      const provider=this.provider();
      const config=await this.service.configure({action,provider,key:this.key(),model:this.model(),base:this.base()});
      this.config.set(config);
      this.key.set('');
      this.clear();
      if(action==='models'||action==='login'){
        const list=await this.service.models();
        this.choices.set(list);
        if(!this.model()&&list.length)this.model.set(list[0]);
        if(!list.length)this.error.set('Enter the model ID for your account, then save.');
      }
      if(action==='save') this.settings.set(false);
    });
  }
  clear(){
    this.turns.set([]);this.proposal.set(null);this.error.set('');this.attach.set(false);
  }
  keydown(event:KeyboardEvent){
    if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();void this.send();}
  }
  async send(){
    const text=this.message().trim();
    if(!text||this.busy())return;
    const target=this.target();
    const edit=this.edit();
    await this.perform('Thinking',async()=>{
      const result=await this.service.ask({text,history:this.turns(),target:target?.id,name:target?.name,
        edit,provider:this.provider(),attach:this.attach()});
      this.message.set('');
      this.proposal.set(edit?result:null);
      this.turns.update(items=>[...items,{role:'user',content:text},
        {role:'assistant',content:edit?'Review the proposed changes to '+result.name+'.':result.text}]);
      this.attach.set(false);this.scroll();
    });
    await this.refresh();
  }
  async apply(id:string){
    await this.perform('Applying',async()=>{
      await this.service.apply(id);
      this.proposal.set(null);
      this.turns.update(items=>[...items,{role:'assistant',content:'Applied. Press Ctrl+Z in Joetpad to undo.'}]);
      this.scroll();
    });
  }
  scroll(){requestAnimationFrame(()=>{const log=document.querySelector('.log');if(log)log.scrollTop=log.scrollHeight;});}
}
