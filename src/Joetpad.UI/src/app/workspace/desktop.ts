import { Injectable } from '@angular/core';
import { codeForFile } from '../editor/markdown';
import { Note, FolderLocation, FolderEntry } from './document';

export interface DesktopBridge {
  preferences?: string;
  chooseFolder(): Promise<FolderLocation | null>;
  listFolder(root: string, parts: string[]): Promise<FolderEntry[]>;
  readFolderFile(root: string, parts: string[]): Promise<Note>;
  closeFolder(root: string): Promise<void>;
  open(path?: string): Promise<Note[]>;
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
  readFolderFile(root:string, parts:string[]) { return this.native().readFolderFile(root,parts); }
  closeFolder(root:string) { return this.native().closeFolder(root); }

  async open(path?: string) {
    if (!this.bridge) throw new Error('Open files in the desktop app.');
    return this.bridge.open(path);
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
