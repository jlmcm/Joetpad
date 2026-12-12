const {test} = require('node:test');
const assert = require('node:assert/strict');
const {EventEmitter} = require('node:events');
const {destination,windowBounds,TabWindows} = require('./tab-windows.cjs');

function frame(x,y) {
  const win=new EventEmitter();
  win.webContents=new EventEmitter();
  win.webContents.send=(...args)=>win.webContents.emit(...args);
  win.getContentBounds=()=>({x,y,width:800,height:600});
  win.isVisible=()=>true;
  win.isMinimized=win.isDestroyed=()=>false;
  win.show=win.focus=()=>{};
  return {win};
}

test('drop coordinates work across negative screens and skip minimized windows',()=>{
  const source=frame(-900,200), target=frame(10,50);
  assert.deepEqual(destination(source,{x:935,y:-85},[source,target]),{item:target,point:{x:25,y:65}});
  target.win.isMinimized=()=>true;
  assert.equal(destination(source,{x:935,y:-85},[source,target]).item,null);
  const bounds=windowBounds({x:-10,y:900},{x:-1920,y:0,width:1920,height:900});
  assert.equal(bounds.x+bounds.width,0);
  assert.equal(bounds.y+bounds.height,900);
});

test('acknowledgment belongs to the receiving window and rejection keeps the source',async()=>{
  const windows=new TabWindows(()=>assert.fail('unexpected window'));
  const bind=x=>{
    const {win}=frame(x,0);
    const api={};
    windows.attach(win,(name,fn)=>api[name]=fn);
    api['tabs-ready']();
    return {api,win};
  };
  const from=bind(0), to=bind(900);
  const move=()=>from.api['tab-move']({id:'document'},{x:930,y:70});
  to.win.webContents.once('receive-tab',(token,tab,point)=>{
    assert.equal(tab.id,'document');
    assert.deepEqual(point,{x:30,y:70});
    from.api['tab-answer'](token,'');
    to.api['tab-answer'](token,'Duplicate');
  });
  await assert.rejects(move,/Duplicate/);
  to.win.webContents.once('receive-tab',token=>to.api['tab-answer'](token,''));
  await move();
  to.win.webContents.once('receive-tab',()=>to.win.emit('closed'));
  await assert.rejects(move,/receiving window closed/);
});
