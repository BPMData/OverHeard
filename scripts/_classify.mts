import { parseAst } from 'rolldown/parseAst';
import fs from 'node:fs';
const attrNames: Record<string, number> = {};
const other: string[] = [];
const prose = (s: string) => /[A-Za-z]{2}/.test(s) && (/\s/.test(s.trim()) || /^[A-Z][a-z]+[.…!?]?$/.test(s.trim()) || /[.…?!]$/.test(s.trim()));
for (const f of process.argv.slice(2)) {
  const src = fs.readFileSync(f, 'utf8');
  const ast = parseAst(src, { lang: 'tsx' }) as any;
  const walk = (node: any, anc: any[]) => {
    if (!node || typeof node.type !== 'string') return;
    if (node.type === 'ImportDeclaration' || node.type === 'TSTypeAnnotation' || node.type === 'TSLiteralType' || node.type === 'TSInterfaceDeclaration' || node.type === 'TSTypeAliasDeclaration') return;
    const isStr = (node.type === 'Literal' && typeof node.value === 'string') || node.type === 'TemplateLiteral';
    if (isStr) {
      const text = node.type === 'Literal' ? node.value : node.quasis.map((q: any) => q.value.cooked).join('{}');
      if (prose(text)) {
        const attr = [...anc].reverse().find((a) => a.type === 'JSXAttribute');
        if (attr) attrNames[attr.name.name] = (attrNames[attr.name.name] ?? 0) + 1;
        else {
          const p = anc[anc.length - 1];
          const ctx = p.type === 'Property' ? 'prop:' + (p.key.name ?? p.key.value) : p.type;
          const line = src.slice(0, node.start).split('\n').length;
          other.push(`${f}:${line} [${ctx}] ${JSON.stringify(text).slice(0, 90)}`);
        }
      }
    }
    for (const key of Object.keys(node)) {
      const v = node[key];
      if (Array.isArray(v)) v.forEach((c) => walk(c, [...anc, node]));
      else if (v && typeof v === 'object') walk(v, [...anc, node]);
    }
  };
  walk(ast, []);
}
console.log(Object.entries(attrNames).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n} ${k}`).join(', '));
fs.writeFileSync('/tmp/scan/other.txt', other.join('\n'));
console.log(other.length);
