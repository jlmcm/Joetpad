import {Injectable} from '@angular/core';
import type {Snapshot} from './plugin';

export interface Config {provider:string;base:string;models:Record<string,string>;ready:string[];login:string[]}
export interface Turn {role:'assistant'|'user';content:string}
export interface Answer {id?:string;text:string;before?:string;name?:string}
interface ChatBridge {
  invoke<T>(action:string,arg?:unknown):Promise<T>;
  onDraft(fn:(text:string)=>void):void;
}
declare global {interface Window {coods?:ChatBridge}}
@Injectable({providedIn:'root'})
export class ChatService {
  private readonly bridge=window.coods!;
  init(){return this.bridge.invoke<{config:Config;cat:number;draft:string}>('init');}
  draft(fn:(text:string)=>void){this.bridge.onDraft(fn);}
  target(){return this.bridge.invoke<Snapshot>('target');}
  configure(value:unknown){return this.bridge.invoke<Config>('configure',value);}
  models(){return this.bridge.invoke<string[]>('models');}
  ask(value:unknown){return this.bridge.invoke<Answer>('ask',value);}
  apply(id:string){return this.bridge.invoke('apply',id);}
  cancel(){return this.bridge.invoke('cancel');}
}
