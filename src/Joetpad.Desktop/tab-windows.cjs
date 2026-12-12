const {randomUUID} = require('node:crypto');

// BrowserWindow bounds and the pointer are both in device-independent pixels at 100% page zoom.
function destination(source,point,windows) {
  const bounds=source.win.getContentBounds();
  const x=bounds.x+point.x, y=bounds.y+point.y;
  for (const item of windows) {
    if (item===source || !item.win.isVisible() || item.win.isMinimized()) continue;
    const target=item.win.getContentBounds();
    const dx=x-target.x, dy=y-target.y;
    if (dx>=0 && dy>=0 && dx<target.width && dy<target.height)
      return {item,point:{x:dx,y:dy}};
  }
  return {item:null,point:{x,y}};
}

function windowBounds(point,area) {
  const width=Math.max(710,Math.min(950,area.width-40));
  const height=Math.max(480,Math.min(720,area.height-40));
  const x=Math.max(area.x,Math.min(point.x-100,area.x+area.width-width));
  const y=Math.max(area.y,Math.min(point.y-60,area.y+area.height-height));
  return {x:Math.round(x),y:Math.round(y),width,height};
}

class TabWindows {
  items=new Set();
  #hover;
  #busy=false;
  constructor(create) { this.create=create; }

  attach(win,handle) {
    const item={win,ready:false};
    this.items.add(item);
    win.on('focus',()=>{this.items.delete(item);this.items.add(item);});
    win.once('closed',()=>{
      this.items.delete(item);
      if (this.#hover===item) this.#hover=null;
      item.waiting?.finish('The receiving window closed.');
      item.pending?.finish('The receiving window closed.');
    });
    win.webContents.on('did-start-navigation',(_event,details)=>{
      if (details.isMainFrame && !details.isSameDocument) item.ready=false;
    });
    handle('tabs-ready',()=>{
      item.ready=true;
      item.waiting?.finish();
    });
    handle('tab-answer',(token,reason)=>{
      if (item.pending?.token===token) item.pending.finish(reason);
    });
    handle('tab-hover',point=>this.#highlight(point && this.#locate(item,point)));
    handle('tab-move',(tab,point)=>this.#move(item,tab,point));
    return item;
  }

  #locate(source,point) {
    if (![point.x,point.y].every(Number.isFinite)) throw Error('Invalid drop location.');
    return destination(source,point,[...this.items].reverse());
  }
  #highlight(target) {
    const item=target?.item;
    if (this.#hover && this.#hover!==item && !this.#hover.win.isDestroyed())
      this.#hover.win.webContents.send('tab-hover',null);
    this.#hover=item;
    if (item?.ready) item.win.webContents.send('tab-hover',target.point);
  }
  #wait(item,key,send) {
    return new Promise((resolve,reject)=>{
      const token=randomUUID();
      const finish=reason=>{
        clearTimeout(timer);
        delete item[key];
        if (reason) reject(Error(reason));
        else resolve();
      };
      const timer=setTimeout(()=>finish('The other window did not respond. Your original tab is still here.'),30000);
      item[key]={token,finish};
      try { send?.(token); } catch (error) { finish(error.message); }
    });
  }
  async #move(source,tab,point) {
    this.#highlight(null);
    if (this.#busy) throw Error('Finish the other tab move first.');
    const drop=point && this.#locate(source,point);
    this.#busy=true;
    let target;
    try {
      target=drop?.item ?? await this.create(randomUUID(),drop?.point,true);
      if (!target.ready) await this.#wait(target,'waiting');
      if (source.win.isDestroyed()) throw Error('The original window closed.');
      await this.#wait(target,'pending',token=>{
        target.win.webContents.send('receive-tab',token,tab,drop?.item ? drop.point : null);
      });
      target.win.show();
      target.win.focus();
    } catch (error) {
      if (!drop?.item && target && !target.win.isDestroyed()) target.win.destroy();
      throw error;
    } finally { this.#busy=false; }
  }
}
module.exports={TabWindows,destination,windowBounds};
