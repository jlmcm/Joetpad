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
