import assert from 'node:assert/strict';
import test from 'node:test';
import {captureTab,extractTab,mainTabs,placeTab} from '../workspace/tab-layout.ts';
import {blank} from '../workspace/document.ts';

const a = blank('A'), b = blank('B'), c = {...blank('C'),path:'C:/test.html',dirty:true,markdown:'<h1>Draft</h1>'};
const folder = {id:'f',name:'Folder',path:'D:/Folder',position:1,documentIds:[c.id],selectedId:c.id};
const start = {notes:[a,b,c],folders:[folder]};
const names = (s:typeof start | ReturnType<typeof placeTab>) => mainTabs(s.notes,s.folders).map(t=>t.name);
const views = new Set([c.id]);

test('tear off a folder and return it at another position with its unsaved preview',()=>{
  const group = captureTab(start,'f',views);
  const left = extractTab(start,group);
  const other = placeTab({notes:[],folders:[]},group,0);
  assert.deepEqual(names(left),['A','B']);
  assert.deepEqual(names(other),['Folder']);
  assert.equal(other.folders[0].selectedId,c.id);
  assert.deepEqual(group.previews,[c.id]);
  assert.deepEqual(other.notes[0],c);
  assert.deepEqual(names(placeTab(left,group,0)),['Folder','A','B']);
});
test('promote a child between standalone and folder tabs without duplicating it',()=>{
  const item = captureTab(start,c.id,views);
  const after = placeTab(extractTab(start,item),item,1);
  assert.deepEqual(names(after),['A','C','Folder','B']);
  assert.deepEqual(after.folders[0].documentIds,[]);
  assert.equal(after.folders[0].selectedId,null);
  assert.equal(after.notes[1],c);
});
test('reorder across folders and reject conflicting destinations',()=>{
  const tab = captureTab(start,a.id,views);
  assert.deepEqual(names(placeTab(extractTab(start,tab),tab,2)),['Folder','B','A']);
  assert.throws(()=>placeTab(start,tab,0),/already open/);
  assert.throws(()=>placeTab({notes:[{...c,path:'c:/TEST.HTML',id:'other'}],folders:[]},
    captureTab(start,'f',views),0),/already open/);
  assert.deepEqual(names(start),['A','Folder','B']);
});
