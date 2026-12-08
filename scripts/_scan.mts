import { parseAst } from 'rolldown/parseAst';
import fs from 'node:fs';
const files = process.argv.slice(2);
let total = 0;
const rows: string[] = [];
const SKIP_ATTR = new Set(['className','id','href','type','role','d','viewBox','fill','stroke','key','src','rel','target','lang','dir','htmlFor','name','autoComplete','inputMode','method','accept','strokeWidth','strokeLinecap','strokeLinejoin','xmlns','data-testid','data-tour','variant','size','tone','mode','value','sizes','to','as']);
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  const ast = parseAst(src, { lang: 'tsx' }) as any;
  let n = 0;
  const walk = (node: any, parent: any) => {
    if (!node || typeof node.type !== 'string') return;
    if (node.type === 'ImportDeclaration' || node.type === 'ExportAllDeclaration') return;
    if (node.type === 'JSXText' && /[A-Za-z]{2}/.test(node.value)) { n++; rows.push(`${f}:${node.value.trim().slice(0,60)}`); }
    if (node.type === 'Literal' && typeof node.value === 'string' && /[A-Za-z]{2,}[^\n]* [a-z]|^[A-Z][a-z]+$/.test(node.value)) {
      if (!(parent?.type === 'JSXAttribute' && SKIP_ATTR.has(parent.name?.name))) { n++; rows.push(`${f}:'${node.value.slice(0,60)}'`); }
    }
    if (node.type === 'TemplateLiteral' && node.quasis.some((q: any) => / [a-z]+ /.test(q.value.cooked ?? ''))) { n++; rows.push(`${f}:\`${node.quasis.map((q:any)=>q.value.cooked).join('{}').slice(0,60)}\``); }
    for (const key of Object.keys(node)) {
      if (key === 'parent') continue;
      const v = node[key];
      if (Array.isArray(v)) v.forEach((c) => walk(c, node));
      else if (v && typeof v === 'object') walk(v, node);
    }
  };
  walk(ast, null);
  total += n;
}
fs.writeFileSync('/tmp/scan/rows.txt', rows.join('\n'));
console.log(total);
