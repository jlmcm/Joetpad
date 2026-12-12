const {join} = require('node:path');
const fs = require('node:fs/promises');
const assert = require('node:assert/strict');

async function checkFolders(app,page,root) {
  const sandbox = await fs.mkdtemp(join(root,'FolderTabs-'));
  const first = join(sandbox,'Folder1');
  const second = join(sandbox,'Folder2');
  const source = join(second,'src','notes');
  await fs.mkdir(first);
  await fs.mkdir(source,{recursive:true});
  await fs.mkdir(join(second,'docs'));
  const standalone = [join(sandbox,'File.txt'),join(sandbox,'File.cs')];
  await fs.writeFile(standalone[0],'A standalone text file.');
  await fs.writeFile(standalone[1],'public class Message {}');
  await fs.writeFile(join(first,'Draft.md'),'# First folder');
  await fs.writeFile(join(second,'README.md'),'# Folder notes');
  await fs.writeFile(join(second,'src','index.ts'),'export const ready = true;');
  await fs.writeFile(join(source,'summary.md'),'# Summary');
  const file = join(source,'Program.cs');
  const original = 'using System;\n\nnamespace Notes;\n\npublic class Program\n{\n    public static void Main()\n    {\n        Console.WriteLine("Welcome to Joetpad");\n    }\n}';
  await fs.writeFile(file,original);
  await app.evaluate(({dialog},{first,second,standalone}) => {
    const folders = [first,second];
    dialog.showOpenDialog = async (_,options) => ({
      canceled:false,
      filePaths: options.properties.includes('openDirectory') ? [folders.shift()] : standalone,
    });
    dialog.showMessageBox = async () => ({response:2});
  },{first,second,standalone});
  const top = page.getByRole('tablist',{name:'Main tabs'});
  const main = name => top.getByRole('tab',{name,exact:true});
  const nested = page.locator('.children');
  const child = name => nested.getByRole('tab',{name,exact:true});
  const tree = page.locator('jp-folder-tree:visible');
  const entry = name => tree.getByRole('button',{name,exact:true});
  const raw = page.locator('.cm-content:visible');
  await page.keyboard.press('Control+o');
  await main('File.cs').waitFor();
  await top.getByTitle('Close Untitled',{exact:true}).click();
  await page.keyboard.press('Control+Shift+o');
  await entry('Draft.md').click();
  await child('Draft.md').waitFor();
  await page.getByTitle('Open folder (Ctrl+Shift+O)',{exact:true}).click();
  await entry('README.md').click();
  await entry('src').click();
  await entry('notes').click();
  await entry('Program.cs').click();
  await raw.waitFor();
  await child('Program.cs').waitFor();
  assert.deepEqual(await top.getByRole('tab').allTextContents(),['File.txt','File.cs','Folder1','Folder2']);
  assert.deepEqual(await nested.getByRole('tab').allTextContents(),['README.md','Program.cs']);
  await raw.focus();
  await page.keyboard.press('Control+End');
  await page.keyboard.insertText(' // edited');
  await raw.getByText('// edited',{exact:false}).first().waitFor();
  await page.screenshot({path:join(process.env.GITHUB_WORKSPACE,'artifacts','Folders.png'),animations:'disabled',caret:'hide'});
  await main('File.cs').click();
  await top.getByRole('tab',{name:'File.cs',selected:true,exact:true}).waitFor();
  await tree.waitFor({state:'hidden'});
  assert.equal(await tree.count(),0);
  await nested.waitFor({state:'detached'});
  assert.equal(await nested.count(),0);
  assert.match(await raw.innerText(),/class Message/);
  await main('Folder1').click();
  await child('Draft.md').waitFor();
  assert.equal(await child('Program.cs').count(),0);
  await main('Folder2').click();
  await entry('Program.cs').waitFor();
  await entry('Program.cs').click();
  assert.equal(await nested.getByRole('tab').count(),2);
  assert.match(await raw.innerText(),/edited/);
  await top.getByTitle('Close Folder2',{exact:true}).click();
  await child('Program.cs').waitFor();
  assert.equal(await nested.getByRole('tab').count(),2);
  console.log('PASS independent folder trees, nested files, unsaved edits and cancel close');

  await child('Program.cs').dragTo(main('File.cs'));
  await main('Program.cs').waitFor();
  await tree.waitFor({state:'hidden'});
  assert.equal(await tree.count(),0);
  assert.match(await raw.innerText(),/edited/);
  assert.equal(await fs.readFile(file,'utf8'),original);
  await raw.focus();
  await page.keyboard.press('Control+z');
  await raw.getByText('// edited',{exact:false}).first().waitFor({state:'hidden'});
  assert.doesNotMatch(await raw.innerText(),/edited/);
  await page.keyboard.press('Control+y');
  await raw.getByText('// edited',{exact:false}).first().waitFor();
  assert.match(await raw.innerText(),/edited/);
  await page.keyboard.press('Control+s');
  await page.getByText('Saved Program.cs',{exact:true}).waitFor();
  assert.equal(await fs.readFile(file,'utf8'),original+' // edited');
  console.log('PASS promotion retained editor history and original file location');

  const persisted = page.waitForResponse(res =>
    res.url().endsWith('/api/workspace') && res.request().method()==='PUT' &&
    res.request().postDataJSON().activeId === res.request().postDataJSON().folders.find(f => f.name==='Folder2')?.selectedId &&
    res.ok());
  await main('Folder2').click();
  await child('README.md').waitFor();
  assert.equal(await child('Program.cs').count(),0);
  await persisted;
  await page.reload();
  await child('README.md').waitFor();
  await entry('src').waitFor();
  assert.equal(await main('Program.cs').count(),1);
  await nested.getByTitle('Close README.md',{exact:true}).click();
  await page.locator('.empty-folder').waitFor();
  await entry('README.md').click();
  await child('README.md').waitFor();
  for (const name of ['Folder1','Folder2','File.txt','File.cs','Program.cs']) {
    await top.getByTitle('Close '+name,{exact:true}).click();
    await main(name).waitFor({state:'detached'});
  }
  await main('Untitled').waitFor();
  console.log('PASS restored folder layout, empty folders and independent main tab lifecycle');
}
module.exports = {checkFolders};
