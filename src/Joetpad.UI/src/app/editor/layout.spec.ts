import test from 'node:test';
import assert from 'node:assert/strict';
import {mainTabs, ownerOf, promoteFile, withoutChild} from '../workspace/tab-layout.ts';
import {blank, type FolderTab} from '../workspace/document.ts';

const file = blank('File.cs');
const first = blank('Readme.md');
const edited = {...blank('Program.cs'),dirty:true,markdown:'// unsaved',path:'C:\\Project\\Program.cs'};
const folder: FolderTab = {
  id:'project',name:'Project',path:'C:\\Project',position:1,
  documentIds:[first.id,edited.id],selectedId:edited.id,
};
const second: FolderTab = {...folder,id:'next',name:'Next',position:2,documentIds:[],selectedId:null};
const tabs = [file,first,edited];

test('standalone tabs never inherit the folder sidebar', () => {
  assert.equal(ownerOf([folder],file.id),undefined);
  assert.equal(ownerOf([folder],edited.id)?.id,folder.id);
  assert.equal(ownerOf([second],second.id)?.id,second.id);
  const main = mainTabs(tabs,[folder,second]);
  assert.deepEqual(main.map(tab=>tab.name),['File.cs','Project','Next']);
  assert.equal(main[1].dirty,true);
  assert.equal(main[2].dirty,false);
});
test('promoting a dirty tab preserves its object, file, history key and neighboring selection', () => {
  const result = promoteFile(tabs,[folder,second],edited.id)!;
  assert.equal(result.notes.at(-1),edited);
  assert.equal(result.folders[0].selectedId,first.id);
  assert.deepEqual(mainTabs(result.notes,result.folders).map(tab => tab.name),
    ['File.cs','Project','Next','Program.cs']);
  assert.equal(result.folders[1],second);
  assert.equal(promoteFile(result.notes,result.folders,edited.id),undefined);
});
test('closing the last child leaves an empty selected folder',()=>{
  const empty = withoutChild(withoutChild(folder,first.id),edited.id);
  assert.equal(empty.selectedId,null);
  assert.deepEqual(empty.documentIds,[]);
  assert.equal(mainTabs([file],[empty])[1].name,'Project');
});
