import catalog from './languages.json' with {type:'json'};
import { common, createLowlight } from 'lowlight';
import powershell from 'highlight.js/lib/languages/powershell';

export type Language = keyof typeof catalog;
export const languages = Object.keys(catalog) as Language[];
export const label = (language: Language) => catalog[language][0];
const highlighter = createLowlight(common);
highlighter.register('powershell',powershell);
const aliases = new Map<string, Language>();
for (const language of languages) {
  for (const name of [language, ...catalog[language].slice(1)]) aliases.set(name, language);
}
export function languageNamed(value: string) {
  return aliases.get(value.trim().toLowerCase().split(/\s+/,1)[0]);
}
export function fileLanguage(path: string | null) {
  return path ? languageNamed(/\.([a-z0-9+#]+)$/i.exec(path)?.[1] ?? '') : undefined;
}

// Prefer a few distinctive patterns over highlighting ordinary prose as a program.
const signatures: [Language,RegExp][] = [
  ['php', /<\?php\b/],
  ['xml', /<\?xml\b|<(?:Project|Window|configuration|svg)\b/],
  ['html', /<!doctype\s+html|<\/?(?:html|head|body|div|span|a|button|section|input|script|style|h[1-6]|p|ul|li|form|table|br)\b[^>]*>/i],
  ['java', /\b(?:System\.out\.print|import\s+java[x]?\.|public\s+static\s+void\s+main\s*\(|implements\s+\w+|package\s+[\w.]+;)/],
  ['csharp', /\b(?:using\s+[\w.]+\s*;|Console\.Write(?:Line)?\s*\(|(?:public|internal)\s+(?:async\s+)?(?:Task|IActionResult|ActionResult)\b|namespace\s+[\w.]+\s*[;{]|(?:string|int|bool)\s+\w+\s*\{\s*get\s*;|var\s+\w+\s*=\s*new\s+\w+|async\s+Task\b|builder\.Services\.)|\[(?:ApiController|HttpGet|HttpPost)\]/],
  ['cpp', /#\s*include\s*<(?:iostream|vector|string|memory)>|\b(?:std::|using\s+namespace\s+std\b|cout\s*<<)/],
  ['c', /#\s*include\s*<\w+\.h>|\b(?:printf|scanf|malloc)\s*\(/],
  ['rust', /\b(?:fn\s+\w+\s*\(|let\s+mut\s+|use\s+std::|println!\s*\()/],
  ['go', /^\s*(?:package\s+\w+\s*$|func\s+\w+\s*\(|\w+\s*:=)|\bfmt\.Print/m],
  ['powershell', /\b(?:Get|Set|New|Write|Remove|Select|Invoke|ForEach|Where|Start|Test|Import)-[A-Z]\w+|\$(?:env:|PSVersionTable\b)|\[\w+\]::/],
  ['bash', /^#!.*\b(?:bash|sh|zsh)\b|^\s*(?:export\s+\w+=|(?:sudo|echo|chmod|grep|curl)\s+\S)|\bthen\s*\n/m],
  ['python', /^\s*(?:(?:async\s+)?def\s+\w+\s*\(|(?:if|while|for|class|elif)\s+[^:\n]+:\s*$|from\s+[\w.]+\s+import\s+|import\s+[\w.]+(?:\s+as\s+\w+)?\s*$|print\s*\(|if\s+__name__)/m],
  ['ruby', /^\s*(?:puts\s+|require\s+['"]|def\s+\w+\s*$)|\bdo\s+\|\w+\|/m],
  ['sql', /\b(?:select\s+(?:\*|\d+)|select\b[^;]{1,400}\bfrom\s+\S|insert\s+into\s+|update\s+\S+\s+set\s+|delete\s+from\s+|create\s+(?:table|view|procedure)\s+|alter\s+table\s+|with\s+\w+\s+as\s*\()/i],
  ['typescript', /(?:@(?:Component|Injectable|Input)\(|\b(?:export\s+)?(?:interface|enum)\s+\w+\s*\{|\btype\s+\w+\s*=|\b(?:const|let|var)\s+\w+\s*:\s*[\w{]|\b\w+\s*:\s*(?:string|boolean|number|unknown|any)\b|\)\s*:\s*\w+\s*(?:=>|\{))/],
  ['javascript', /\b(?:console\.(?:log|error|warn)\(|(?:const|let|var)\s+[\w$]+\s*=|function\s+\w+\s*\(|document\.\w+\(|(?:import|export)\s+(?:default|\{)|require\(['"])|=>\s*\{/],
  ['css', /(?:^|\n)\s*(?:[.#][\w-]+|body|html|:root|\w+)\s*\{\s*[\w-]+\s*:/],
  ['yaml', /^(?:---\s*\n)?[\w-]+:\s*[^\n]*\n\s*(?:[\w-]+:|-\s+\S)/m],
  ['xml', /<([a-z][\w.-]*)\b[^>]*>[\s\S]{0,800}<\/\1>/i],
];

export function detectLanguage(source: string): Language {
  const sample = source.slice(0,8192).trim();
  if (sample.startsWith('{') || sample.startsWith('[')) {
    try { JSON.parse(sample); return 'json'; } catch { /* Incomplete or non-JSON input. */ }
    if (/^\{\s*"[^"]+"\s*:/.test(sample)) return 'json';
  }
  return signatures.find(([,signature]) => signature.test(sample))?.[0] ?? 'plaintext';
}

export function snippetLanguage(params: string, code: string): Language {
  return params.trim() ? languageNamed(params) ?? 'plaintext' : detectLanguage(code);
}

export interface Token {from:number;to:number;className:string}

// Only return character ranges. The editor never interprets pasted markup as HTML.
export function highlight(code: string, id: Language): Token[] {
  if (id === 'plaintext' || code.length > 200_000) return [];
  const tokens: Token[] = [];
  const grammar = id === 'html' ? 'xml' : id;
  let offset = 0;
  try {
    const tree = highlighter.highlight(grammar,code);
    function visit(child: (typeof tree.children)[number], inherited: string) {
      if (child.type === 'text') {
        const end = offset + child.value.length;
        if (end > offset && inherited) tokens.push({from:offset,to:end,className:inherited});
        offset = end;
      } else if (child.type === 'element') {
        const names = child.properties.className;
        const kind = Array.isArray(names) ? names.join(' ') : inherited;
        child.children.forEach(item => visit(item,kind));
      }
    }
    tree.children.forEach(item => visit(item,''));
  } catch { return []; }
  return offset === code.length ? tokens : [];
}
