import { detectLanguage } from './syntax.ts';
import MarkdownIt from 'markdown-it';
import { MarkdownParser, MarkdownSerializer, defaultMarkdownParser, defaultMarkdownSerializer, schema as common } from 'prosemirror-markdown';
import { Schema, Slice, Fragment, Node as DocNode } from 'prosemirror-model';
import { tableNodes } from 'prosemirror-tables';

export const raster = /^data:image\/(?:png|jpeg|webp|gif);base64,[a-z0-9+/]+=*$/i;
export const linkAllowed = (url: string) => /^(https?:\/\/|mailto:)/i.test(url);
export const limitWidth = (value: number) => Math.min(8192, Math.max(24, Math.round(value) || 320));

const image = common.spec.nodes.get('image')!;
const table = tableNodes({tableGroup: 'block', cellContent: 'paragraph', cellAttributes: {}});
const marks = common.spec.marks.addBefore('code', 'strike', {
  parseDOM: [{tag:'del'}, {tag:'s'}, {tag:'strike'}],
  toDOM: () => ['s', 0],
});
export const schema = new Schema({
  nodes: common.spec.nodes.update('image', {
    ...image, attrs: {...image.attrs, width: {default: null}},
    parseDOM: [{tag: 'img[src]', getAttrs: el => {
      const src = el.getAttribute('src') ?? '';
      return raster.test(src) ? {src, alt: el.getAttribute('alt'), width: el.getAttribute('width')} : false;
    }}],
    toDOM: node => ['img', {src: raster.test(node.attrs['src']) ? node.attrs['src'] : null,
      alt: node.attrs['alt'] || 'Image', width: node.attrs['width'], title: node.attrs['title']}],
  }).append(table), marks,
});

// Recognize exactly our portable image syntax. Never interpret general HTML in notes.
const tokenizer = new MarkdownIt('commonmark', {html: false}).enable(['table','strikethrough']);
tokenizer.inline.ruler.before('html_inline', 'local_picture', (state, silent) => {
  if (state.src[state.pos] !== '<') return false;
  const match = /^<img src="(data:image\/(?:png|jpeg|gif|webp);base64,[a-z0-9+/]+=*)" width="(\d{1,4})" alt="([^"]*)" ?\/?>/i.exec(state.src.slice(state.pos));
  if (!match) return false;
  if (!silent) {
    const token = state.push('local_picture', 'img', 0);
    token.attrs = [['src',match[1]],['width',match[2]],['alt',tokenizer.utils.unescapeAll(match[3])]];
  }
  state.pos += match[0].length;
  return true;
});

// GitHub pipe tables have inline cells. The editing schema wraps each cell in a paragraph.
tokenizer.core.ruler.after('inline', 'cell_paragraphs', state => {
  state.tokens = state.tokens.flatMap(token => {
    if (['td_open','th_open'].includes(token.type)) return [token, new state.Token('paragraph_open','p',1)];
    if (['td_close','th_close'].includes(token.type)) return [new state.Token('paragraph_close','p',-1), token];
    return [token];
  });
});
export const parser = new MarkdownParser(schema, tokenizer, {
  ...defaultMarkdownParser.tokens,
  softbreak: {node:'hard_break'},
  s: {mark: 'strike'}, table: {block: 'table'}, tr: {block:'table_row'},
  th: {block: 'table_header'}, td: {block:'table_cell'}, thead: {ignore:true}, tbody: {ignore:true},
  local_picture: {node: 'image', getAttrs: token => ({
    src: token.attrGet('src'), width: limitWidth(Number(token.attrGet('width'))), alt: token.attrGet('alt'),
  })},
});

export function imageTag(src: string, width: number, alt = 'Image') {
  if (!raster.test(src)) throw new Error('Choose a PNG, JPEG, GIF or WebP image.');
  return '<img src="' + src + '" width="' + limitWidth(width) + '" alt="' + tokenizer.utils.escapeHtml(alt) + '">';
}

// Use a unique text marker so headings, list syntax and multi-byte text do not
// shift the insertion point. Parse the surrounding markup only once.
export function prepareImagePaste(source: string, start: number, end: number) {
  const marker = 'JP' + crypto.randomUUID().replaceAll('-', '');
  const doc = parser.parse(source.slice(0,start) + marker + source.slice(end));
  let from = -1;
  doc.descendants((node, pos) => {
    if (node.isText && node.text?.includes(marker)) from = pos + node.text.indexOf(marker);
  });
  if (from < 0 || !doc.resolve(from).parent.type.contentMatch.matchType(schema.nodes['image'])) {
    throw new Error('Move the cursor outside a code block or link destination to insert a picture.');
  }
  const before = doc.replace(from, from + marker.length, new Slice(
    start === end ? Fragment.empty : Fragment.from(schema.text(source.slice(start,end))),0,0));
  return {doc:before, from, to:from + end - start};
}

function tableLines(node: DocNode) {
  const rows: string[] = [];
  node.forEach((row, _, index) => {
    const cells: string[] = [];
    row.forEach(cell => cells.push(serializer.serialize(cell).replace(/\|/g, '\\|').replace(/\n/g,' ')));
    rows.push('| ' + cells.join(' | ') + ' |');
    if (!index) rows.push('| ' + cells.map(() => '---').join(' | ') + ' |');
  });
  return rows.join('\n');
}

export const serializer: MarkdownSerializer = new MarkdownSerializer({
  ...defaultMarkdownSerializer.nodes,
  code_block(state, node, parent, index) {
    const detected = node.attrs['params'] ? 'plaintext' : detectLanguage(node.textContent);
    const block = detected === 'plaintext' ? node : node.type.create({params:detected},node.content);
    defaultMarkdownSerializer.nodes['code_block'](state,block,parent,index);
  },
  image(state, node, parent, index) {
    const {src, width, alt} = node.attrs;
    if (width && raster.test(src)) state.write(imageTag(src, width, alt || 'Image'));
    else defaultMarkdownSerializer.nodes['image'](state, node, parent, index);
  },
  table(state, node) { state.write(tableLines(node)); state.closeBlock(node); },
}, {
  ...defaultMarkdownSerializer.marks,
  strike: {open:'~~',close:'~~',mixable:true,expelEnclosingWhitespace:true},
});

export function newTable() {
  const n = schema.nodes;
  const rows = ['table_header','table_cell','table_cell'].map(kind =>
    n['table_row'].create(null, [1,2,3].map(index => n[kind].create(null,
      n['paragraph'].create(null,kind === 'table_header' ? schema.text('Column ' + index) : null)))));
  return n['table'].create(null, rows);
}

// A source-file export should contain the code exactly as typed. Mixed notes
// retain their Markdown so that saving never silently drops surrounding prose.
export function codeForFile(markdown: string, mode: string) {
  if (mode === 'plain' || !markdown) return markdown;
  const doc = parser.parse(markdown);
  const blocks: DocNode[] = [];
  doc.forEach(node => blocks.push(node));
  const meaningful = blocks.filter(node => node.type.name !== 'paragraph' || node.content.size);
  if (meaningful.length === 1 && meaningful[0].type.name === 'code_block')
    return meaningful[0].textContent;
  if (mode === 'write' && blocks.every(node => node.type.name === 'paragraph')) {
    let literal = true;
    doc.descendants(node => {
      if (node.marks.length || node.type.name === 'image') literal = false;
    });
    if (literal) return blocks.map(node => node.textBetween(0,node.content.size,'','\n')).join('\n');
  }
  return markdown;
}
