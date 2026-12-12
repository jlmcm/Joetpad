const assert=require('node:assert/strict');
const http=require('node:http');
const {join}=require('node:path');

async function checkCoods(app,page) {
  const windows=async suffix=>{
    for(let i=0;i<100;i++){
      const found=app.windows().find(w=>w.url().endsWith(suffix));
      if(found){found.setDefaultTimeout(11000);return found;}
      await new Promise(r=>setTimeout(r,120));
    }
    throw Error('Missing window '+suffix);
  };
  const pet=await windows('/pet.html');
  await pet.getByRole('button',{name:/Mango/}).waitFor();
  const rich=page.locator('.ProseMirror:visible');
  await rich.focus();
  await page.keyboard.insertText('Original note');
  await page.getByTitle('Plugins',{exact:true}).click();
  const plugin=join(process.env.GITHUB_WORKSPACE,'examples','writing-tools.joetpad.json');
  await app.evaluate(({dialog},file)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[file]});},plugin);
  await page.getByText('Install from file',{exact:true}).click();
  const installed=page.getByRole('switch',{name:'Writing tools'});
  await installed.or(page.getByRole('alert')).first().waitFor();
  if(!await installed.isVisible())throw Error(await page.getByRole('alert').innerText());
  await installed.click();
  await page.getByText('Uppercase selection').waitFor({state:'detached'});
  await installed.click();
  await page.getByText('Uppercase selection').waitFor();
  await page.getByLabel('Desktop cat').selectOption('0');
  await pet.waitForEvent('close',{timeout:1000}).catch(()=>{});
  const pepper=await windows('/pet.html');
  const face=pepper.getByRole('button',{name:/Pepper/});
  await face.waitFor();
  await page.getByRole('button',{name:'Back to editor'}).click();
  await rich.focus();
  await page.keyboard.press('Control+a');
  await page.getByTitle('Plugins',{exact:true}).click();
  await page.getByText('Uppercase selection').click();
  await rich.getByText('ORIGINAL NOTE').waitFor();
  console.log('PASS installing and running a community command and selecting a different cat');

  const server=http.createServer(async(req,res)=>{
    res.setHeader('Content-Type','application/json');
    if(req.url==='/v1/models')return res.end(JSON.stringify({data:[{id:'test-model'}]}));
    let body='';
    for await(const chunk of req)body+=chunk;
    const data=JSON.parse(body);
    const edit=data.messages[0].content.startsWith('Edit');
    const content=edit && body.includes('ORIGINAL NOTE')?'Revised note':body.includes('ORIGINAL NOTE')?'Unexpected context':'Hello from a local test';
    res.end(JSON.stringify({choices:[{finish_reason:'stop',message:{content}}]}));
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try{
    await face.click();
    const chat=await windows('/?coods');
    chat.on('pageerror',error=>console.error(error.message));
    chat.on('console',entry=>{if(entry.type()==='error') console.error(entry.text().slice(0,200));});
    await chat.getByLabel('Local API base').fill('http://127.0.0.1:'+server.address().port+'/v1');
    await chat.getByText('Load models').click();
    await chat.getByText('Save connection').click();
    const box=chat.getByLabel('Message Coods');
    await box.fill('Hello');
    await chat.getByText('Send',{exact:true}).click();
    await chat.getByText('Hello from a local test').waitFor();
    await face.click();
    const win=await app.browserWindow(chat);
    assert.equal(await win.evaluate(w=>w.isVisible()),false);
    await face.click();
    await chat.getByText('Edit',{exact:true}).click();
    await box.fill('Revise the note');
    await chat.getByText('Preview edit').click();
    await chat.getByText('Revised note',{exact:true}).waitFor();
    assert.equal(await rich.innerText(),'ORIGINAL NOTE');
    await chat.screenshot({path:join(process.env.GITHUB_WORKSPACE,'artifacts','Coods.png'),animations:'disabled'});
    await chat.getByText('Apply edit').click();
    await rich.getByText('Revised note').waitFor();
    await rich.focus();
    await page.keyboard.press('Control+z');
    await rich.getByText('ORIGINAL NOTE').waitFor();
    await box.fill('Edit again');
    await chat.getByText('Preview edit').click();
    await chat.getByText('Apply edit').waitFor();
    await rich.focus();
    await page.keyboard.press('Control+End');
    await page.keyboard.insertText(' changed');
    await chat.getByText('Apply edit').click();
    await chat.getByRole('alert').getByText(/document changed/).waitFor();
    assert.match(await rich.innerText(),/changed/);
    await chat.close();
    await page.keyboard.press('Control+w');
    await page.locator('.ProseMirror:visible p:empty,.ProseMirror:visible p:has(.ProseMirror-trailingBreak)').first().waitFor();
    console.log('PASS chat toggle, local endpoint, explicit document attachment, preview, apply, undo, stale edit protection');
  } catch(error) {
    const chat=app.windows().find(w=>w.url().endsWith('/?coods'));
    if(chat)console.error('Chat state',await chat.locator('body').innerText({timeout:1500}));
    throw error;
  } finally {server.closeAllConnections();server.close();}
}
module.exports={checkCoods};
