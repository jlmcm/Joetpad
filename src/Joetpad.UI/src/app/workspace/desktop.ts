import { Injectable } from '@angular/core';
import { Note } from './document';

export interface DesktopBridge {
  preferences?: string;
  open(path?: string): Promise<Note[]>;
  save(note: Note, saveAs: boolean): Promise<Note | null>;
  recent(): Promise<string[]>;
  command(action: string): void;
  copyImage(png: Uint8Array): Promise<void>;
  confirmClose(name: string): Promise<'save' | 'discard' | 'cancel'>;
  onAction(callback: (action: string) => void): void;
  image(): Promise<string | null>;
}

declare global { interface Window { joetpad?: DesktopBridge; } }

@Injectable({providedIn: 'root'})
export class Desktop {
  readonly bridge = window.joetpad;
  async open(path?: string) {
    if (!this.bridge) throw new Error('Open files in the desktop app.');
    return this.bridge.open(path);
  }
  async save(note: Note, saveAs: boolean) {
    if (!this.bridge) throw new Error('Save files in the desktop app.');
    return this.bridge.save(note, saveAs);
  }
  async confirmClose(name: string) {
    return this.bridge ? this.bridge.confirmClose(name) : (confirm('Discard changes?') ? 'discard' : 'cancel');
  }
}
