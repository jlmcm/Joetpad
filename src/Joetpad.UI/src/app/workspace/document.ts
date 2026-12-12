export type Mode = 'write' | 'source' | 'plain';
export type Encoding = 'UTF-8' | 'UTF-8 BOM' | 'UTF-16 LE' | 'UTF-16 BE' | 'Windows-1252';
export type LineEnding = 'CRLF' | 'LF' | 'CR';

export interface Note {
  id: string;
  name: string;
  markdown: string;
  mode: Mode;
  dirty: boolean;
  path: string | null;
  fingerprint: string | null;
  encoding: Encoding;
  lineEnding: LineEnding;
}

export function blank(name = 'Untitled'): Note {
  return { id: crypto.randomUUID(), name, markdown: '', mode: 'write', dirty: false,
    path: null, fingerprint: null, encoding: 'UTF-8', lineEnding: 'CRLF' };
}

export interface FolderLocation {name:string; path:string}
export interface FolderEntry {name:string; directory:boolean}
export interface FolderTab extends FolderLocation {
  id: string;
  position: number;
  documentIds: string[];
  selectedId: string | null;
}
export interface MainTab {
  id:string;
  path:string | null;
  name:string;
  dirty:boolean;
  folder:boolean;
}

export interface Workspace {
  revision: number;
  activeId: string | null;
  documents: Note[];
  folders?: FolderTab[] | null;
}

/** Unsaved notes start as Markdown. Disk files opt in by their final extension. */
export function supportsMarkdown(path: string | null): boolean {
  return path === null || /\.(md|markdown|mdown)$/i.test(path);
}

export function openingMode(note: Note, formatting: boolean): Mode {
  if (!supportsMarkdown(note.path)) return 'plain';
  if (formatting || note.markdown.includes('<img src="data:image/')) return 'write';
  return note.path ? 'source' : 'plain';
}

export function isHtml(path: string | null): boolean {
  return !!path && /\.html?$/i.test(path);
}
