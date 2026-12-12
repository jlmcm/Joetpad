// Runs only on a disposable GitHub-hosted Windows machine. Never touches a developer's clipboard.
const { _electron: electron } = require('playwright-core');
const { join } = require('node:path');
const fs = require('node:fs/promises');
const assert = require('node:assert/strict');

async function main() {
  if (process.env.GITHUB_ACTIONS !== 'true' || process.env.RUNNER_ENVIRONMENT !== 'github-hosted')
    throw Error('This integration test requires a GitHub-hosted runner.');

  const root = process.env.RUNNER_TEMP;
  const executablePath = join(root,'Joetpad-Installed','Joetpad.exe');
  const app = await electron.launch({
    executablePath, args:['--user-data-dir='+join(root,'EditorTest')], timeout:45000,
  });
  try {
    const page = await app.firstWindow();
    page.setDefaultTimeout(12000);
    page.on('pageerror',error => console.error(error.stack));
    page.on('console',msg=>{if(msg.type()==='error')console.error(msg.text().slice(0,500));});
    const rich = page.locator('.ProseMirror:visible');
    const source = page.locator('.cm-content:visible');
    const toggle = page.locator('.mode-toggle');
    await rich.waitFor();
    const pageView = page.getByTitle('Page view (US Letter)');
    assert.equal(await pageView.getAttribute('aria-pressed'),'false');
    assert.equal(await rich.evaluate(el=>getComputedStyle(el).paddingLeft),'2px');
    assert.equal(await rich.evaluate(el=>getComputedStyle(el.querySelector('p'),'::before').content),'none');
    await pageView.click();
    await page.locator('.viewport.paper').waitFor();
    assert.equal(await rich.evaluate(el=>getComputedStyle(el).paddingLeft),'96px');
    await pageView.click();
    await page.locator('.viewport.paper').waitFor({state:'detached'});
    console.log('PASS edge-to-edge writing and optional Letter margins');
    await require('./folders.cjs').checkFolders(app,page,root);
    await require('./html.cjs').checkHtml(app,page,root);
    await require('./window-tabs.cjs').checkWindows(app,page);
    await require('./coods.cjs').checkCoods(app,page);
    await rich.waitFor();
    const example = [
      '# Weekend project',
      'Keep the **first version** simple. One command should create a note with today’s date.',
      '## A dated filename',
      '```csharp\nvar today = DateTime.Today;\nvar file = $"Notes-{today:yyyy-MM-dd}.md";\nConsole.WriteLine(file);\n```',
      '## Next steps',
      '- Try a different date format.\n- Save a sample note.\n- Add a screenshot of the result.',
    ].join('\n\n');
    await app.evaluate(({clipboard,ClipboardItem},text) =>
      clipboard.write([new ClipboardItem({'text/plain':text})]),example);
    await rich.focus();
    await page.keyboard.press('Control+v');
    await rich.locator('h1').waitFor();
    await rich.locator('.snippet code .hljs-keyword').first().waitFor();
    await page.keyboard.press('Control+Home');
    await page.screenshot({path:join(process.env.GITHUB_WORKSPACE,'artifacts','Joetpad.png'),animations:'disabled',caret:'hide'});
    await page.keyboard.press('Control+z');
    await rich.locator('h1').waitFor({state:'detached'});
    await page.locator('button[title="Settings"]').click();
    await page.getByRole('switch',{name:'Line numbers'}).click();
    await page.getByRole('button',{name:'Back to editor'}).click();
    assert.equal(await page.locator('.cm-lineNumbers:visible').count(),0);
    await toggle.click();
    await source.waitFor();
    await page.locator('.cm-lineNumbers:visible').waitFor();
    await toggle.click();
    await rich.waitFor();
    console.log('PASS line numbers apply only in source view');

    await page.locator('button.snippet').click();
    const language = page.getByLabel('Code snippet language');
    await language.waitFor();
    const sample = 'using System;\n\nConsole.WriteLine("Hello from Joetpad!");';
    await app.evaluate(({clipboard,ClipboardItem},code) =>
      clipboard.write([new ClipboardItem({'text/plain':code})]),sample);
    await page.keyboard.press('Control+v');
    await page.waitForFunction(() => document.querySelector('.snippet-bar option')?.textContent.includes('C#'));
    await page.locator('.snippet code .hljs-keyword').first().waitFor();
    await language.selectOption('plaintext');
    assert.equal(await page.locator('.snippet code .hljs-keyword').count(),0);
    await language.selectOption('csharp');
    await page.locator('.snippet code .hljs-keyword').first().waitFor();
    await page.locator('.snippet-bar button').first().click();
    await page.getByText('Code copied',{exact:true}).waitFor();
    const file = join(root,'Sample.cs');
    await app.evaluate(({dialog},file) => {
      dialog.showSaveDialog = async () => ({canceled:false,filePath:file});
    },file);
    await page.keyboard.press('Control+s');
    await source.waitFor();
    assert.equal((await fs.readFile(file,'utf8')).replace(/\r\n/g,'\n'),sample);
    await page.locator('.cm-content:visible .hljs-keyword').first().waitFor();
    console.log('PASS editable syntax, language override, clipboard and C# export');

    await page.keyboard.press('Control+n');
    await rich.waitFor();
    const icon = await fs.readFile(join(process.env.GITHUB_WORKSPACE,'src','Joetpad.Desktop','joetpad.ico'));
    const last = 6 + (icon.readUInt16LE(4)-1)*16;
    const offset = icon.readUInt32LE(last+12);
    const png = icon.subarray(offset,offset + icon.readUInt32LE(last+8));
    await app.evaluate(async ({clipboard,ClipboardItem},bytes) => {
      const blob = new Blob([Uint8Array.from(bytes)],{type:'image/png'});
      await clipboard.write([new ClipboardItem({'image/png':blob})]);
    },Array.from(png));
    await rich.focus();
    await page.keyboard.press('Control+v');
    const picture = rich.locator('.picture img');
    await picture.waitFor();
    await picture.click();
    const handle = rich.locator('.resize');
    const box = await handle.boundingBox();
    assert.ok(box);
    const before = await picture.evaluate(img => img.width);
    await page.mouse.move(box.x+5,box.y+5);
    await page.mouse.down();
    await page.mouse.move(box.x-45,box.y-45,{steps:8});
    await page.mouse.up();
    assert.ok(await picture.evaluate(img => img.width) < before);
    await app.evaluate(({clipboard,ClipboardItem}) =>
      clipboard.write([new ClipboardItem({'text/plain':'Clipboard test'})]));
    await picture.click();
    await page.keyboard.press('Control+c');
    await app.evaluate(async ({clipboard}) => {
      for (let i=0;i<50;i++) {
        const items = await clipboard.read();
        if (items.some(item => item.types.includes('image/png'))) return;
        await new Promise(resolve => setTimeout(resolve,100));
      }
      throw Error('The clipboard did not contain the copied PNG.');
    });
    await page.keyboard.press('Control+n');
    await page.locator('[role=tab]').nth(2).waitFor();
    await toggle.click();
    await source.waitFor();
    await source.focus();
    await page.keyboard.press('Control+v');
    await page.locator('jp-editor:not([hidden]) .ProseMirror:visible .picture img').waitFor();
    console.log('PASS image paste, drag resize, Ctrl+C and paste from source into a new tab');
  } catch (error) {
    console.error(error);
    throw error;
  } finally {
    // This test process only owns the disposable, isolated CI profile.
    await app.evaluate(({app})=>{setTimeout(()=>app.exit(0),20);}).catch(()=>{});
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
