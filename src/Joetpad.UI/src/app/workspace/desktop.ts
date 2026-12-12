import type {Catalog,Snapshot} from '../plugins/plugin';
import type { DropPoint, TabBundle } from './tab-layout';
import { Injectable } from '@angular/core';
import { codeForFile } from '../editor/markdown';
import { Note, FolderLocation, FolderEntry } from './document';

export type OpenIntent = 'open' | 'raw' | 'external';
export interface RawPage {
  token: string;
  name: string;
  index: number;
  pages: number;
  size: number;
  text: string;
}
export type OpenResult = Note | RawPage;

export interface DesktopBridge {
  plugins(action:string,value?:string|number|boolean):Promise<Catalog>;
  onEditor(fn:(id:string,action:string,data?:{note:Snapshot;text:string})=>void):void;
  editorReply(id:string,value:Partial<Snapshot>&{error?:string}):void;
  preferences?: string;
  detached: boolean;
  ready(): void;
  hoverTab(point: DropPoint | null): void;
  onTabHover(callback: (point:DropPoint|null)=>void): void;
  moveTab(tab: TabBundle, point: DropPoint|null): Promise<void>;
  onTab(callback: (token:string,tab:TabBundle,point:DropPoint|null)=>void): void;
  answerTab(token:string, error:string): void;
  onPreferences(callback: (json:string)=>void): void;
  chooseFolder(): Promise<FolderLocation | null>;
  listFolder(root: string, parts: string[]): Promise<FolderEntry[]>;
  readFolderFile(root: string, parts: string[], intent: OpenIntent): Promise<OpenResult | null>;
  rawPage(token: string, index: number): Promise<RawPage>;
  closeRaw(token: string): Promise<void>;
  closeFolder(root: string): Promise<void>;
  open(path?: string, intent?: OpenIntent): Promise<OpenResult[]>;
  save(note: Note, saveAs: boolean, codeText?: string): Promise<Note | null>;
  recent(): Promise<string[]>;
  command(action: string): void;
  copyText(text: string): Promise<void>;
  copyImage(png: Uint8Array): Promise<void>;
  confirmClose(name: string): Promise<'save' | 'discard' | 'cancel'>;
  onAction(callback: (action: string) => void): void;
  image(): Promise<string | null>;
}

declare global { interface Window { joetpad?: DesktopBridge; } }

@Injectable({providedIn: 'root'})
export class Desktop {
  readonly bridge = window.joetpad;
  private native() {
    if (!this.bridge) throw new Error('Use the desktop app to browse folders.');
    return this.bridge;
  }
  chooseFolder() { return this.native().chooseFolder(); }
  listFolder(root:string, parts:string[]) { return this.native().listFolder(root,parts); }
  readFolderFile(root:string, parts:string[], intent:OpenIntent) { return this.native().readFolderFile(root,parts,intent); }
  rawPage(token:string,index:number) { return this.native().rawPage(token,index); }
  closeRaw(token:string) { return this.native().closeRaw(token); }
  closeFolder(root:string) { return this.native().closeFolder(root); }

  async open(path?: string, intent:OpenIntent = 'open') {
    if (!this.bridge) throw new Error('Open files in the desktop app.');
    return this.bridge.open(path,intent);
  }
  async save(note: Note, saveAs: boolean) {
    if (!this.bridge) throw new Error('Save files in the desktop app.');
    const codeText = note.mode !== 'plain' && (saveAs || !note.path)
      ? codeForFile(note.markdown,note.mode) : undefined;
    return this.bridge.save(note,saveAs,codeText);
  }
  async confirmClose(name: string) {
    return this.bridge ? this.bridge.confirmClose(name) : (confirm('Discard changes?') ? 'discard' : 'cancel');
  }
}
