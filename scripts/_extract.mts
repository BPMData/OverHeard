// One-off: moves the teacher page's English words into src/i18n/en.ts. Deleted after use.
import { parseAst } from 'rolldown/parseAst';
import MagicString from 'magic-string';
import fs from 'node:fs';
import path from 'node:path';

const write = process.argv.includes('--write');
const files = process.argv.slice(2).filter((a) => !a.startsWith('--'));

const TEXT_ATTRS = new Set([
  'aria-label', 'title', 'placeholder', 'alt', 'label', 'panelLabel', 'startLabel', 'stopLabel', 'ariaLabel',
  'pickerTitle', 'intro', 'tapLabel', 'empty', 'aria-description', 'aria-valuetext', 'confirmLabel', 'tip', 'hint',
  'description', 'heading', 'emptyLabel', 'buttonLabel', 'busyLabel', 'subtitle', 'caption', 'message',
]);
const SKIP_ATTRS = new Set(['className', 'labelClassName', 'style', 'transform', 'rel', 'href', 'd', 'aria-keyshortcuts', 'lang', 'translate', 'data-tour', 'id', 'role', 'type', 'name', 'value', 'key']);
const KEYS = new Set(['Escape', 'Enter', 'Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'Backspace', 'Delete', 'PageUp', 'PageDown']);

const decode = (s: string) =>
  s.replace(/&amp;/g, '&').replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, '\u00a0');

/** JSX's own whitespace rule for a text child */
function cleanJsxText(raw: string) {
  const lines = raw.split(/\r\n|\n|\r/);
  let out = '';
  lines.forEach((line, i) => {
    let t = line.replace(/\t/g, ' ');
    if (i !== 0) t = t.replace(/^[ ]+/, '');
    if (i !== lines.length - 1) t = t.replace(/[ ]+$/, '');
    if (t) {
      if (out && i !== 0) out += ' ';
      out += t;
    }
  });
  return decode(out);
}

const looksLikeCss = (s: string) =>
  /(^|\s)[a-z]+(-[a-z0-9[\]#.%/:]+)+(\s|$)/.test(s) && !/[A-Z][a-z]+ [a-z]/.test(s.replace(/[a-z-]+:[^\s]+/g, ''));
function isProse(s: string) {
  const t = s.trim();
  if (!/[A-Za-z]{2}/.test(t)) return false;
  if (KEYS.has(t)) return false;
  if (/^(https?:|mailto:|\/|\.|#|data:)/.test(t)) return false;
  if (looksLikeCss(t)) return false;
  if (/^[a-z][a-zA-Z0-9]*$/.test(t)) return false; // identifiers
  if (/^[a-z0-9]+([-_:][a-z0-9]+)+$/.test(t)) return false; // kebab ids
  if (/^[A-Z_]+$/.test(t)) return false;
  if (/\s/.test(t)) return true;
  if (/^[A-Z][a-z]+[.…!?]?$/.test(t)) return true;
  if (/[.…?!:]$/.test(t)) return true;
  return false;
}

interface Entry { key: string; text: string; file: string }
const table: Entry[] = [];
const manual: string[] = [];
const usedKeys = new Set<string>();

function namespaceOf(file: string) {
  const base = path.basename(file).replace(/\.(tsx|ts)$/, '');
  return base[0].toLowerCase() + base.slice(1);
}

function slugOf(text: string) {
  const words = text
    .replace(/<\/?\d+\/?>/g, ' ')
    .replace(/\{(\w+)\}/g, ' $1 ')
    .normalize('NFKD')
    .replace(/[^\x00-\x7f]/g, '')
    .replace(/'s\b/g, '')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .slice(0, 5);
  if (!words.length) return 'text';
  const slug = words.map((w, i) => (i === 0 ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1).toLowerCase())).join('');
  return /^[0-9]/.test(slug) ? 'n' + slug : slug;
}

function keyFor(ns: string, text: string, file: string) {
  const existing = table.find((e) => e.file === file && e.text === text);
  if (existing) return existing.key;
  const base = `${ns}.${slugOf(text)}`;
  let key = base;
  for (let n = 2; usedKeys.has(key); n++) key = `${base}${n}`;
  usedKeys.add(key);
  table.push({ key, text, file });
  return key;
}

function varName(expr: any, src: string, taken: Set<string>) {
  let name = 'value';
  let e = expr;
  if (e.type === 'TSNonNullExpression' || e.type === 'TSAsExpression') e = e.expression;
  if (e.type === 'Identifier') name = e.name;
  else if (e.type === 'MemberExpression' && !e.computed) name = e.property.name;
  else if (e.type === 'CallExpression') {
    const c = e.callee;
    name = c.type === 'Identifier' ? c.name : c.type === 'MemberExpression' && !c.computed ? c.property.name : 'value';
    if (/^(toLocaleString|toFixed|format|String|Number|round|join|toString|toUpperCase|toLowerCase|trim)$/.test(name)) {
      const inner = c.type === 'MemberExpression' ? c.object : e.arguments[0];
      if (inner) name = varName(inner, src, new Set());
    }
  }
  name = name.replace(/^(get|format)([A-Z])/, (_m: string, _p: string, c: string) => c.toLowerCase());
  let out = name;
  for (let n = 2; taken.has(out); n++) out = name + n;
  taken.add(out);
  return out;
}

const isFn = (n: any) =>
  n.type === 'FunctionDeclaration' || n.type === 'FunctionExpression' || n.type === 'ArrowFunctionExpression';

for (const file of files) {
  const src = fs.readFileSync(file, 'utf8');
  const ast = parseAst(src, { lang: file.endsWith('.tsx') ? 'tsx' : 'ts' }) as any;
  const ms = new MagicString(src);
  const ns = namespaceOf(file);
  const done = new Set<any>();
  let usesUi = false;
  let usesRich = false;
  const lineOf = (pos: number) => src.slice(0, pos).split('\n').length;
  const note = (pos: number, why: string, text: string) => manual.push(`${file}:${lineOf(pos)} ${why}: ${JSON.stringify(text).slice(0, 110)}`);

  /** Text of a child element whose children are words only, or null */
  const simpleElementText = (el: any, vars: Record<string, string>, taken: Set<string>): string | null => {
    let out = '';
    for (const c of el.children) {
      if (c.type === 'JSXText') out += cleanJsxText(c.value);
      else if (c.type === 'JSXExpressionContainer') {
        const e = c.expression;
        if (e.type === 'JSXEmptyExpression') continue;
        if (e.type === 'Literal' && typeof e.value === 'string') out += e.value;
        else {
          const name = varName(e, src, taken);
          vars[name] = src.slice(e.start, e.end);
          out += `{${name}}`;
        }
      } else return null;
    }
    return out;
  };

  const hasWords = (n: any): boolean => {
    if (!n) return false;
    if (n.type === 'JSXText') return isProse(cleanJsxText(n.value)) || /[A-Za-z]{2}/.test(cleanJsxText(n.value));
    if (n.type === 'JSXElement' || n.type === 'JSXFragment') return n.children.some(hasWords);
    if (n.type === 'JSXExpressionContainer') return n.expression.type === 'Literal' && typeof n.expression.value === 'string' && /[A-Za-z]{2}/.test(n.expression.value);
    return false;
  };

  const elementTag = (el: any) => (el.type === 'JSXElement' ? src.slice(el.openingElement.name.start, el.openingElement.name.end) : '');
  const hasNoTranslate = (el: any) =>
    el.type === 'JSXElement' &&
    el.openingElement.attributes.some((a: any) => a.type === 'JSXAttribute' && a.name.name === 'translate');

  const processChildren = (el: any) => {
    if (hasNoTranslate(el) || ['code', 'kbd', 'svg', 'style', 'script'].includes(elementTag(el))) return;
    const kids = el.children as any[];
    const directText = kids.some((k) => k.type === 'JSXText' && /[A-Za-z]{2}/.test(cleanJsxText(k.value)));
    if (!directText) return;
    // Split into runs at children that carry no words (icons and the like)
    const runs: any[][] = [];
    let cur: any[] = [];
    for (const k of kids) {
      const breaker =
        (k.type === 'JSXElement' || k.type === 'JSXFragment') && !hasWords(k);
      if (breaker) {
        if (cur.length) runs.push(cur);
        cur = [];
      } else cur.push(k);
    }
    if (cur.length) runs.push(cur);
    for (const run of runs) {
      if (!run.some((k) => k.type === 'JSXText' && /[A-Za-z]{2}/.test(cleanJsxText(k.value)))) {
        for (const k of run) if (k.type === 'JSXElement' || k.type === 'JSXFragment') visit(k, []);
        continue;
      }
      const wsOnly = (k: any) =>
        k.type === 'JSXExpressionContainer' &&
        ((k.expression.type === 'Literal' && typeof k.expression.value === 'string' && !k.expression.value.trim()) ||
          k.expression.type === 'JSXEmptyExpression');
      while (run.length && (wsOnly(run[0]) || (run[0].type === 'JSXText' && !run[0].value.trim()))) run.shift();
      while (run.length && (wsOnly(run[run.length - 1]) || (run[run.length - 1].type === 'JSXText' && !run[run.length - 1].value.trim()))) run.pop();
      if (!run.length) continue;
      const vars: Record<string, string> = {};
      const taken = new Set<string>();
      const tags: string[] = [];
      let text = '';
      let ok = true;
      for (const k of run) {
        if (k.type === 'JSXText') text += cleanJsxText(k.value);
        else if (k.type === 'JSXExpressionContainer') {
          const e = k.expression;
          if (e.type === 'JSXEmptyExpression') continue;
          if (e.type === 'Literal' && typeof e.value === 'string') text += e.value;
          else {
            const name = varName(e, src, taken);
            vars[name] = src.slice(e.start, e.end);
            if (/['"`][^'"`]*[A-Za-z]{2}[^'"`]* [^'"`]*['"`]/.test(vars[name])) note(e.start, 'words inside a value', vars[name]);
            text += `{${name}}`;
          }
        } else if (k.type === 'JSXElement') {
          const inner = simpleElementText(k, vars, taken);
          if (inner === null || hasNoTranslate(k)) {
            ok = false;
            break;
          }
          const i = tags.length;
          const open = k.openingElement;
          const openSrc = src.slice(open.start, open.end);
          tags.push(open.selfClosing ? openSrc : `${openSrc}{null}</${src.slice(open.name.start, open.name.end)}>`);
          text += inner ? `<${i}>${inner}</${i}>` : `<${i}/>`;
          done.add(k);
        } else {
          ok = false;
          break;
        }
      }
      // Where JSX drops the space at a line break next to an element, keep words apart
      text = text.replace(/\s+/g, (m) => (m.includes('\u00a0') ? m : ' ')).trim();
      if (!ok) {
        note(run[0].start, 'mixed content', text);
        for (const k of run) if (k.type === 'JSXElement' || k.type === 'JSXFragment') visit(k, []);
        continue;
      }
      // Replace from the first word to the last, leaving outer spacing to JSX as before
      const first = run[0];
      const lastK = run[run.length - 1];
      let start = first.start;
      if (first.type === 'JSXText') start += first.value.length - first.value.trimStart().length;
      let end = lastK.end;
      if (lastK.type === 'JSXText') end -= lastK.value.length - lastK.value.trimEnd().length;
      const key = keyFor(ns, text, file);
      const varSrc = Object.entries(vars)
        .map(([n, v]) => (n === v ? n : `${n}: ${v}`))
        .join(', ');
      const hasVars = Object.keys(vars).length > 0;
      // A leading/trailing space inside the first/last text child that JSX keeps
      const lead = first.type === 'JSXText' && /^[ ]+\S/.test(first.value) ? "{' '}" : '';
      const trail = lastK.type === 'JSXText' && /\S[ ]+$/.test(lastK.value) ? "{' '}" : '';
      if (tags.length || hasVars) {
        usesRich = true;
        const args = [`'${key}'`, `{ ${varSrc} }`];
        if (tags.length) args.push(`[${tags.join(', ')}]`);
        if (!hasVars && tags.length) args[1] = '{}';
        ms.overwrite(start, end, `${lead}{uiRich(${args.join(', ')})}${trail}`);
      } else {
        usesUi = true;
        ms.overwrite(start, end, `${lead}{ui('${key}')}${trail}`);
      }
      for (const k of run) done.add(k);
    }
  };

  const replaceLiteral = (node: any, anc: any[]) => {
    const inFn = anc.some(isFn);
    const text = node.type === 'Literal' ? node.value : null;
    if (node.type === 'Literal') {
      if (!inFn) return note(node.start, 'module level', text);
      usesUi = true;
      ms.overwrite(node.start, node.end, `ui('${keyFor(ns, text, file)}')`);
      return;
    }
    // Template literal
    const vars: string[] = [];
    const taken = new Set<string>();
    let t = '';
    node.quasis.forEach((q: any, i: number) => {
      t += q.value.cooked;
      if (i < node.expressions.length) {
        const e = node.expressions[i];
        const name = varName(e, src, taken);
        const v = src.slice(e.start, e.end);
        vars.push(name === v ? name : `${name}: ${v}`);
        t += `{${name}}`;
      }
    });
    if (!inFn) return note(node.start, 'module level', t);
    usesUi = true;
    const key = keyFor(ns, t, file);
    ms.overwrite(node.start, node.end, vars.length ? `ui('${key}', { ${vars.join(', ')} })` : `ui('${key}')`);
  };

  const stringText = (n: any) =>
    n.type === 'Literal' && typeof n.value === 'string'
      ? n.value
      : n.type === 'TemplateLiteral'
        ? n.quasis.map((q: any) => q.value.cooked).join('{}')
        : null;

  function visit(node: any, anc: any[]) {
    if (!node || typeof node.type !== 'string' || done.has(node)) return;
    const t = node.type;
    if (t === 'ImportDeclaration' || t === 'ExportAllDeclaration' || t.startsWith('TS') && t !== 'TSAsExpression' && t !== 'TSNonNullExpression' && t !== 'TSSatisfiesExpression') return;
    if (t === 'JSXAttribute') {
      const name = node.name.name;
      if (SKIP_ATTRS.has(name) || name.startsWith('on') && /^on[A-Z]/.test(name) || name.startsWith('data-')) return;
      const v = node.value;
      if (v && v.type === 'Literal' && typeof v.value === 'string' && /[A-Za-z]{2}/.test(v.value)) {
        if (TEXT_ATTRS.has(name) || isProse(v.value)) {
          if (!TEXT_ATTRS.has(name)) note(v.start, `attr ${name}`, v.value);
          usesUi = true;
          ms.overwrite(v.start, v.end, `{ui('${keyFor(ns, decode(v.value), file)}')}`);
        }
        return;
      }
    }
    if (t === 'JSXElement' || t === 'JSXFragment') processChildren(node);
    if (t === 'BinaryExpression' && ['===', '!==', '==', '!=', 'in'].includes(node.operator)) return;
    if (t === 'BinaryExpression' && node.operator === '+') {
      const parts = [node.left, node.right].map(stringText).filter((s) => s && isProse(s));
      if (parts.length) note(node.start, 'string + concat', src.slice(node.start, node.end));
      return;
    }
    if (t === 'SwitchCase') {
      for (const c of node.consequent) visit(c, [...anc, node]);
      return;
    }
    if (t === 'Property' && !node.computed) {
      // Keys never; values follow the rules below
      visit(node.value, [...anc, node]);
      return;
    }
    if (t === 'NewExpression' || t === 'ThrowStatement') {
      const s = src.slice(node.start, node.end);
      if (/['"`][A-Z][a-z]+ /.test(s)) note(node.start, 'error text', s);
      return;
    }
    if (t === 'CallExpression') {
      const callee = src.slice(node.callee.start, node.callee.end);
      if (/^(console\.|document\.|window\.|localStorage|sessionStorage|.*\.(querySelector|getItem|setItem|addEventListener|removeEventListener|getAttribute|setAttribute|closest|matches|includes|startsWith|endsWith|replace|split|test|match|join|postMessage|fetch|open)$|fetch$|ui$|uiRich$|clsx$|cn$|track|log)/.test(callee)) return;
    }
    const s = stringText(node);
    if (s !== null && (t === 'Literal' || t === 'TemplateLiteral')) {
      const parent = anc[anc.length - 1];
      const inClass = anc.some((a) => a.type === 'JSXAttribute' && SKIP_ATTRS.has(a.name.name));
      if (!inClass && isProse(s) && parent?.type !== 'ImportExpression' && parent?.type !== 'TaggedTemplateExpression') {
        replaceLiteral(node, anc);
        return;
      }
    }
    for (const key of Object.keys(node)) {
      if (key === 'start' || key === 'end' || key === 'type') continue;
      const v = node[key];
      if (Array.isArray(v)) v.forEach((c) => visit(c, [...anc, node]));
      else if (v && typeof v === 'object') visit(v, [...anc, node]);
    }
  }
  visit(ast, []);

  if (usesUi || usesRich) {
    const rel = path.relative(path.dirname(file), 'src/i18n/ui').replace(/\\/g, '/');
    const spec = rel.startsWith('.') ? rel : './' + rel;
    const names = [usesUi && 'ui', usesRich && 'uiRich'].filter(Boolean).join(', ');
    const imports = ast.body.filter((n: any) => n.type === 'ImportDeclaration');
    const at = imports.length ? imports[imports.length - 1].end : 0;
    ms.appendLeft(at, `${at ? '\n' : ''}import { ${names} } from '${spec}';${at ? '' : '\n'}`);
    if (write) fs.writeFileSync(file, ms.toString());
  }
}

fs.writeFileSync('/tmp/scan/manual.txt', manual.join('\n'));
fs.writeFileSync('/tmp/scan/table.json', JSON.stringify(table, null, 1));
if (write) {
  const byFile = new Map<string, Entry[]>();
  for (const e of table) byFile.set(e.file, [...(byFile.get(e.file) ?? []), e]);
  let out = `/**\n * The teacher page's words in English, grouped by the file that shows them. See ui.ts for how\n * {placeholders}, <0>tags</0> and .one/.other plural lines work.\n */\nexport const ENGLISH_UI = {\n`;
  for (const [file, entries] of byFile) {
    out += `  // ${file.replace(/^src\//, '')}\n`;
    for (const e of entries) out += `  '${e.key}': ${JSON.stringify(e.text)},\n`;
    out += '\n';
  }
  out += '};\n';
  fs.writeFileSync('src/i18n/en.ts', out);
}
console.log(`${table.length} lines, ${manual.length} to do by hand`);
