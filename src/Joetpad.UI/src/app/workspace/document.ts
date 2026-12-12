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

export interface Workspace {
  revision: number;
  activeId: string | null;
  documents: Note[];
}
