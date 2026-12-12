const fs = require('node:fs/promises');
const path = require('node:path');

const byName = new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});

// Only roots picked in the native directory dialog can be browsed. Restored
// tabs alone never grant file access. The renderer supplies relative segments.
class Folders {
  #roots = new Set();
  #writes = Promise.resolve();
  constructor(registry) { this.registry = registry; }

  async init() {
    try {
      const paths = JSON.parse(await fs.readFile(this.registry,'utf8'));
      if (Array.isArray(paths))
        this.#roots = new Set(paths.filter(file => typeof file === 'string' && path.isAbsolute(file)));
    } catch (error) {
      if (error.code !== 'ENOENT') console.warn('Choose the folder again to restore access.');
    }
  }

  async #persist() {
    const save = async () => {
      await fs.mkdir(path.dirname(this.registry),{recursive:true});
      const temp = this.registry+'.tmp';
      await fs.writeFile(temp,JSON.stringify([...this.#roots]),{flush:true});
      await fs.rename(temp,this.registry);
    };
    this.#writes = this.#writes.then(save,save);
    await this.#writes;
  }

  async allow(selected) {
    const root = await fs.realpath(selected);
    if (!(await fs.stat(root)).isDirectory()) throw Error('Select a folder.');
    this.#roots.add(root);
    await this.#persist();
    return {path:root,name:path.basename(root) || root};
  }

  async forget(root) {
    if (this.#roots.delete(root)) await this.#persist();
  }

  async #resolve(root,parts) {
    if (!this.#roots.has(root)) throw Error('Use Open folder to reconnect this folder.');
    if (!Array.isArray(parts) || parts.some(name => typeof name !== 'string' ||
        !name || name === '.' || name === '..' || /[\\/:*\x00?<>|"]/.test(name)))
      throw Error('Invalid folder entry.');
    const requested = path.join(root,...parts);
    const resolved = await fs.realpath(requested);
    const relative = path.relative(root,resolved);
    if (relative === '..' || relative.startsWith('..'+path.sep) || path.isAbsolute(relative))
      throw Error('That entry points outside the selected folder.');
    return resolved;
  }

  async list(root,parts) {
    const directory = await this.#resolve(root,parts);
    const entries = await fs.readdir(directory,{withFileTypes:true});
    return entries.filter(item => item.isDirectory() || item.isFile())
      .map(item => ({name:item.name,directory:item.isDirectory()}))
      .sort((a,b) => Number(b.directory)-Number(a.directory) || byName.compare(a.name,b.name));
  }

  async file(root,parts) {
    const file = await this.#resolve(root,parts);
    if (!(await fs.stat(file)).isFile()) throw Error('Choose a text file.');
    return file;
  }
}
module.exports = {Folders};
