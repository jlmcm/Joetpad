import { Command, EditorState, Plugin, TextSelection } from 'prosemirror-state';
import { baseKeymap, chainCommands, exitCode, setBlockType, toggleMark, wrapIn, lift } from 'prosemirror-commands';
import { history, undo, redo } from 'prosemirror-history';
import { keymap } from 'prosemirror-keymap';
import { inputRules, textblockTypeInputRule, wrappingInputRule, undoInputRule } from 'prosemirror-inputrules';
import { liftListItem, sinkListItem, splitListItem, wrapInList } from 'prosemirror-schema-list';
import { tableEditing, addRowAfter, addColumnAfter, deleteRow, deleteColumn, deleteTable, goToNextCell } from 'prosemirror-tables';
import { insertSnippet, snippetColors } from './snippet';
import { schema, newTable } from './markdown';

const n = schema.nodes;
const list = n['list_item'];
const marks = schema.marks;
const insertBreak: Command = (state, dispatch) => {
  dispatch?.(state.tr.replaceSelectionWith(n['hard_break'].create()).scrollIntoView());
  return true;
};

function inside(state: EditorState, name: string) {
  const pos = state.selection.$from;
  for (let i = pos.depth; i > 0; i--) if (pos.node(i).type.name === name) return true;
  return false;
}
const toggleList = (name: string): Command => (state, dispatch) =>
  (inside(state, name) ? liftListItem(list) : wrapInList(n[name], {tight: true}))(state, dispatch);
export const commands: Record<string, Command> = {
  undo, redo, strong: toggleMark(marks['strong']), em: toggleMark(marks['em']),
  code: toggleMark(marks['code']), strike: toggleMark(marks['strike']),
  paragraph: setBlockType(n['paragraph']), snippet: insertSnippet, pre: insertSnippet,
  quote: (state, dispatch) => (inside(state,'blockquote') ? lift : wrapIn(n['blockquote']))(state,dispatch),
  bullets: toggleList('bullet_list'), numbers: toggleList('ordered_list'),
  addRow: addRowAfter, addColumn: addColumnAfter, deleteRow, deleteColumn, deleteTable,
  table(state, dispatch) {
    dispatch?.(state.tr.replaceSelectionWith(newTable()).scrollIntoView());
    return true;
  },
  clear(state,dispatch) {
    const {from,to,empty} = state.selection;
    const tr = state.tr.removeMark(empty ? 0 : from,empty ? state.doc.content.size : to);
    tr.setBlockType(empty ? 0 : from,empty ? tr.doc.content.size : to,n['paragraph']);
    dispatch?.(tr.setStoredMarks([]));
    return true;
  },
};
for (let level=1; level<=6; level++) commands['h'+level] = setBlockType(n['heading'],{level});

export function editorPlugins(): Plugin[] {
  return [
    inputRules({rules: [
      textblockTypeInputRule(/^(#{1,6})\s$/, n['heading'], m => ({level: m[1].length})),
      textblockTypeInputRule(/^```$/, n['code_block']),
      wrappingInputRule(/^>\s$/, n['blockquote']),
      wrappingInputRule(/^\s*([-+*])\s$/, n['bullet_list'], {tight:true}),
      wrappingInputRule(/^(\d+)\.\s$/, n['ordered_list'], m => ({order:+m[1],tight:true})),
    ]}),
    history(), snippetColors(),
    keymap({
      'Mod-z': undo, 'Mod-y': redo, 'Mod-Shift-z': redo, 'Mod-b':commands['strong'],
      'Mod-i':commands['em'], 'Mod-Shift-x': commands['strike'], 'Mod-`':commands['code'],
      Enter: splitListItem(list), Backspace: undoInputRule,
      Tab: chainCommands(goToNextCell(1),sinkListItem(list),(state,dispatch) => {
        dispatch?.(state.tr.insertText('\t')); return true;
      }),
      'Shift-Tab': chainCommands(goToNextCell(-1),liftListItem(list)),
      'Shift-Enter': chainCommands(exitCode, insertBreak),
    }),
    keymap(baseKeymap), tableEditing(),
  ];
}

export function currentStyle(state: EditorState) {
  const {$from, from, to, empty} = state.selection;
  const active = Object.keys(marks).filter(name => empty
    ? marks[name].isInSet(state.storedMarks ?? $from.marks()) : state.doc.rangeHasMark(from, to, marks[name]));
  if (inside(state,'bullet_list')) active.push('bullets');
  if (inside(state,'ordered_list')) active.push('numbers');
  if (inside(state,'blockquote')) active.push('quote');
  if (inside(state,'table')) active.push('table');
  const block = $from.parent;
  if (block.type.name === 'code_block') active.push('snippet');
  const style = block.type.name === 'heading' ? 'Heading ' + block.attrs['level']
    : block.type.name === 'code_block' ? 'Code block' : 'Paragraph';
  return {active, style};
}
