import { parseAst } from 'rolldown/parseAst';
import fs from 'node:fs';
const counts: Record<string, number> = {};
for (const f of process.argv.slice(2)) {
  const ast = parseAst(fs.readFileSync(f, 'utf8'), { lang: 'tsx' }) as any;
  const walk = (node: any, parent: any, gp: any) => {
    if (!node || typeof node.type !== 'string') return;
    if (node.type === 'Literal' && typeof node.value === 'string' && /[A-Za-z]{2}/.test(node.value) && /\s|^[A-Z]/.test(node.value)) {
      let ctx = parent?.type;
      if (parent?.type === 'JSXAttribute') ctx = 'attr:' + parent.name?.name;
      else if (parent?.type === 'Property') ctx = 'prop:' + (parent.key?.name ?? parent.key?.value);
      else if (parent?.type === 'JSXExpressionContainer' && gp?.type === 'JSXAttribute') ctx = 'attrexpr:' + gp.name?.name;
      counts[ctx] = (counts[ctx] ?? 0) + 1;
    }
    for (const key of Object.keys(node)) {
      const v = node[key];
      if (Array.isArray(v)) v.forEach((c) => walk(c, node, parent));
      else if (v && typeof v === 'object' && key !== 'parent') walk(v, node, parent);
    }
  };
  walk(ast, null, null);
}
console.log(Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n} ${k}`).join('\n'));
