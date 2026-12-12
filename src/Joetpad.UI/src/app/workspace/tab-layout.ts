import type {FolderTab, MainTab, Note} from './document';

export function mainTabs(notes: Note[], folders: FolderTab[]): MainTab[] {
  const children = new Set(folders.flatMap(folder => folder.documentIds));
  const dirty = new Set(notes.filter(note => note.dirty).map(note => note.id));
  const main: MainTab[] = notes.filter(note => !children.has(note.id))
    .map(({id,name,path,dirty}) => ({id,name,path,dirty,folder:false}));
  for (const folder of [...folders].sort((a,b) => a.position-b.position)) {
    main.splice(folder.position,0,{id:folder.id,name:folder.name,path:folder.path,folder:true,
      dirty:folder.documentIds.some(id => dirty.has(id))});
  }
  return main;
}

export function withoutChild(folder:FolderTab,id:string): FolderTab {
  const index = folder.documentIds.indexOf(id);
  if (index < 0) return folder;
  const ids = folder.documentIds.filter(child => id !== child);
  const next = ids[Math.min(index,ids.length-1)] ?? null;
  return {...folder,documentIds:ids,selectedId:folder.selectedId === id ? next : folder.selectedId};
}

export function ownerOf(folders:FolderTab[],id:string) {
  return folders.find(folder => folder.id === id || folder.documentIds.includes(id));
}

export function promoteFile(notes:Note[],folders:FolderTab[],id:string) {
  const note = notes.find(item => item.id === id);
  if (!note || !folders.some(folder => folder.documentIds.includes(id))) return;
  // Retain the very same document and editor instance, including its undo stack.
  return {
    notes:[...notes.filter(item => item.id !== id),note],
    folders:folders.map(folder => withoutChild(folder,id)),
  };
}

export interface Layout { notes:Note[]; folders:FolderTab[] }
export interface TabBundle {
  id:string;
  notes:Note[];
  folder?:FolderTab;
  previews:string[];
}
export interface DropPoint { x:number; y:number }

export function captureTab(layout:Layout,id:string,views:ReadonlySet<string>):TabBundle {
  const folder = layout.folders.find(f=>f.id===id);
  const ids = new Set(folder?.documentIds ?? [id]);
  const notes = layout.notes.filter(note=>ids.has(note.id));
  if (notes.length!==ids.size) throw Error('This tab has already moved.');
  return {id,notes,folder,previews:notes.filter(note=>views.has(note.id)).map(note=>note.id)};
}

export function extractTab(layout:Layout,tab:TabBundle):Layout {
  const ids = new Set(tab.notes.map(note=>note.id));
  const index = mainTabs(layout.notes,layout.folders).findIndex(item=>item.id===tab.id);
  const folders = layout.folders.filter(f=>f.id!==tab.id).map(f=>{
    const next = withoutChild(f,tab.id);
    return index>=0 && next.position>index ? {...next,position:next.position-1} : next;
  });
  return {notes:layout.notes.filter(note=>!ids.has(note.id)),folders};
}

// The insertion index counts visible main tabs, including folders but excluding their files.
export function placeTab(layout:Layout,tab:TabBundle,index:number):Layout {
  const existing = [...layout.notes,...layout.folders];
  const ids = new Set(existing.map(t=>t.id));
  const paths = new Set(existing.map(t=>t.path?.toLowerCase()));
  for (const item of [...tab.notes,...(tab.folder ? [tab.folder] : [])]) {
    if (ids.has(item.id) || (item.path && paths.has(item.path.toLowerCase())))
      throw Error(item.name+' is already open in that window.');
  }
  const main = mainTabs(layout.notes,layout.folders);
  const at = Math.max(0,Math.min(index,main.length));
  const folders = layout.folders.map(f=>f.position>=at ? {...f,position:f.position+1} : f);
  const notes = [...layout.notes];
  if (tab.folder) {
    folders.push({...tab.folder,position:at});
    notes.push(...tab.notes);
  } else {
    const before = main.slice(at).find(t=>!t.folder);
    notes.splice(before ? notes.findIndex(t=>t.id===before.id) : notes.length,0,...tab.notes);
  }
  return {notes,folders};
}
