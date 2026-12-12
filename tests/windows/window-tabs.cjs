const assert = require('node:assert/strict');

async function checkWindows(app,page) {
  const name='Untitled 3';
  const tab=w=>w.getByRole('tab',{name,exact:true});
  const text='Unsaved across windows';
  const main=await app.browserWindow(page);
  const original=await main.evaluate(win=>win.getBounds());
  await main.evaluate(win=>win.setBounds({x:0,y:0,width:760,height:600}));
  await page.keyboard.press('Control+n');
  await page.keyboard.press('Control+n');
  await tab(page).waitFor();
  await page.locator('.ProseMirror:visible').focus();
  await page.keyboard.insertText(text);
  const drag=async(w,x,y)=>{
    const box=await tab(w).boundingBox();
    assert.ok(box);
    await w.mouse.move(box.x+20,box.y+12);
    await w.mouse.down();
    await w.mouse.move(x,y,{steps:15});
    await w.locator('.drag-ghost').waitFor({state:'attached'});
    await w.mouse.up();
  };
  await drag(page,850,65);
  await tab(page).waitFor({state:'detached',timeout:35000});
  const detached=app.windows().find(w=>w!==page && w.url().startsWith('http:'));
  assert.ok(detached);
  detached.setDefaultTimeout(15000);
  await tab(detached).waitFor();
  assert.equal(await detached.getByRole('tab').count(),1);
  assert.equal(await detached.locator('.ProseMirror:visible').innerText(),text);
  await detached.reload();
  await tab(detached).waitFor();
  assert.equal(await detached.locator('.ProseMirror:visible').innerText(),text);
  console.log('PASS tearing off a dirty tab and restoring its unsaved contents in a second window');

  const second=await app.browserWindow(detached);
  await second.evaluate(win=>win.setBounds({x:360,y:0,width:740,height:600}));
  const src=await second.evaluate(win=>win.getContentBounds());
  const target=await main.evaluate(win=>win.getContentBounds());
  const next=await page.getByRole('tab',{name:'Untitled 2',exact:true}).boundingBox();
  const closed=detached.waitForEvent('close',{timeout:20000});
  await drag(detached,target.x+next.x+6-src.x,target.y+next.y+10-src.y);
  await tab(page).waitFor();
  await closed;
  assert.deepEqual(await page.getByRole('tab').allTextContents(),['Untitled',name,'Untitled 2']);
  assert.equal(await page.locator('.ProseMirror:visible').innerText(),text);
  assert.equal(await page.locator('.tab.active .close.dirty').count(),1);
  await page.getByTitle('Close '+name,{exact:true}).click();
  await tab(page).waitFor({state:'detached'});
  await page.getByTitle('Close Untitled 2',{exact:true}).click();
  await main.evaluate((win,bounds)=>win.setBounds(bounds),original);
  console.log('PASS dragging back between existing tabs and closing the empty detached window');
}
module.exports={checkWindows};
