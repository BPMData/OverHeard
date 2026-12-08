// Summarises the last run of the translated-UI layout test (e2e/i18nLayout.spec.ts).
//
//   node scripts/i18n-layout-report.ts                  writes i18n-layout/report.md and prints it
//   node scripts/i18n-layout-report.ts --update-known   also rewrites e2e/i18n-layout-known.txt
//                                                       with every error from the run
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

const OUT = 'i18n-layout';
const KNOWN_FILE = 'e2e/i18n-layout-known.txt';

interface Line {
  key: string;
  severity: 'error' | 'warn';
  detail: string;
  count: number;
}

const dir = `${OUT}/findings`;
if (!existsSync(dir)) {
  console.log('No layout findings yet. Run `npm run test:layout` first.');
  process.exit(0);
}
const lines: Line[] = readdirSync(dir)
  .filter((file) => file.endsWith('.json'))
  .flatMap((file) => JSON.parse(readFileSync(`${dir}/${file}`, 'utf8')) as Line[]);

const knownText = readFileSync(KNOWN_FILE, 'utf8');
const header = knownText
  .split('\n')
  .filter((line) => line.startsWith('#'))
  .join('\n');
const known = new Set(
  knownText
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
);

const errors = lines.filter((line) => line.severity === 'error');
const warnings = lines.filter((line) => line.severity === 'warn');
const errorKeys = new Set(errors.map((line) => line.key));
const fresh = errors.filter((line) => !known.has(line.key));
const fixed = [...known].filter((key) => !errorKeys.has(key));

// Counts by pass and kind
const pass = (key: string) => key.split(' | ')[2];
const kind = (key: string) => key.split(' | ')[3];
const passes = [...new Set(lines.map((line) => pass(line.key)))].sort();
const kinds = [...new Set(lines.map((line) => kind(line.key)))].sort();
const count = (list: Line[], p: string, k: string) =>
  list.filter((line) => pass(line.key) === p && kind(line.key) === k).length;

const out: string[] = ['# Translated-UI layout report', ''];
out.push(
  `${errors.length} errors (${fresh.length} new, ${errors.length - fresh.length} already known), ` +
    `${warnings.length} warnings, ${fixed.length} known errors no longer seen.`,
  ''
);
out.push(`| kind | ${passes.join(' | ')} |`, `| --- | ${passes.map(() => '---').join(' | ')} |`);
for (const k of kinds) out.push(`| ${k} | ${passes.map((p) => count(lines, p, k) || '').join(' | ')} |`);
out.push('');
const section = (title: string, list: string[]) => {
  if (list.length === 0) return;
  out.push(`## ${title}`, '', ...list.map((line) => `- ${line}`), '');
};
section(
  'New errors',
  fresh.map((line) => `${line.key} (${line.detail})`)
);
section(
  'Known errors',
  errors.filter((line) => known.has(line.key)).map((line) => `${line.key} (${line.detail})`)
);
section(
  'Warnings',
  warnings.map((line) => `${line.key} (${line.detail})`)
);
section('Fixed: delete these from e2e/i18n-layout-known.txt', fixed);

const report = out.join('\n');
writeFileSync(`${OUT}/report.md`, report);
console.log(report);

if (process.argv.includes('--update-known')) {
  writeFileSync(KNOWN_FILE, `${header}\n${[...errorKeys].sort().join('\n')}\n`);
  console.log(`Wrote ${errorKeys.size} lines to ${KNOWN_FILE}`);
}
