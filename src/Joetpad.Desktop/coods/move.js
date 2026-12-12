let drag;
document.addEventListener('pointerdown',event=>{
  if(event.button!==0) return;
  const resize=event.target.id==='size';
  drag={x:event.screenX,y:event.screenY,id:event.pointerId,resize,moved:false};
  if(event.target.tagName!=='BUTTON') event.target.setPointerCapture(event.pointerId);
  if(resize) event.target.setPointerCapture(event.pointerId);
  window.pet.send('start');
});
document.addEventListener('pointermove',event=>{
  if(drag?.id!==event.pointerId) return;
  const x=event.screenX-drag.x,y=event.screenY-drag.y;
  if(Math.hypot(x,y)>4) drag.moved=true;
  if(drag.moved) window.pet.send(drag.resize?'resize':'move',x,y);
});
document.addEventListener('pointerup',event=>{
  if(drag?.id!==event.pointerId) return;
  window.pet.send(drag.moved||drag.resize?'end':'toggle');
  drag=null;
});
document.addEventListener('pointercancel',()=>{drag=null;window.pet.send('end');});
document.addEventListener('keydown',event=>{
  if(event.key==='Enter'||event.key===' ') window.pet.send('toggle');
});
document.addEventListener('contextmenu',event=>{event.preventDefault();window.pet.send('menu');});
