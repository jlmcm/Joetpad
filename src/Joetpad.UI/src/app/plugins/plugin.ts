export interface Command {action:string;label:string;text:string}
export interface Plugin {id:string;name:string;commands:Command[];enabled:boolean}
export interface Catalog {items:Plugin[];pet:{enabled:boolean;cat:number;size:number}}
export interface Snapshot {id:string;name:string;text:string}
export const cats=['Pepper','Berry','Snow','Honey','Mango','Truffle','Blue','Sunny','Smudge'];

export function transform(command:Command,selection:string) {
  switch(command.action) {
    case 'insert':case 'wrap':
      return command.text.replace(/\{\{(date|selection)\}\}/g,(_,key)=>key==='date'?new Date().toLocaleDateString():selection);
    case 'uppercase':return selection.toUpperCase();
    case 'lowercase':return selection.toLowerCase();
    case 'sortLines':return selection.split('\n').sort((a,b)=>a.localeCompare(b)).join('\n');
    case 'uniqueLines':return [...new Set(selection.split('\n'))].join('\n');
    default:throw Error('Unsupported plugin command.');
  }
}
