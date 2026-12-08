// Every word the teacher page shows should come from src/i18n/en.ts, so it can be translated.
// This test reads the teacher page's components and fails on English written straight into
// JSX: text between tags, and the text attributes people read (title, aria-label, placeholder,
// alt). Brand names, keyboard keys and similar never-translated words are allowed below.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parseAst } from 'vite';
import { describe, expect, it } from 'vitest';

const SRC = join(__dirname, '..');

/** Student-page files have their own table (src/rooms/pageText.ts); the debug page is for developers. */
const NOT_TEACHER = new Set([
  'phone/StudentPhoneView.tsx',
  'rooms/StudentRoom.tsx',
  'speechDebug.tsx',
  'tour/studentSteps.tsx',
]);

/** Words that stay the same in every language */
const ALWAYS_ENGLISH = new Set([
  'OverHeard',
  'Google Drive',
  'Google',
  'JSON',
  'PDF',
  'MP3',
  'WAV',
  'RTL',
  'Space',
  'Esc',
  'Enter',
  'Shift',
  'Tab',
  'Chrome',
  'Edge',
  'Safari',
  'Firefox',
  'Piper',
  'Meta MMS',
  'Bergamot',
]);

const TEXT_ATTRIBUTES = new Set(['title', 'aria-label', 'placeholder', 'alt', 'aria-description']);

/** Tags whose contents are code or keys, not prose */
const LITERAL_TAGS = new Set(['kbd', 'code', 'samp']);

function teacherFiles(dir = SRC): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return teacherFiles(path);
    const rel = relative(SRC, path).replaceAll('\\', '/');
    return name.endsWith('.tsx') && !name.endsWith('.test.tsx') && !NOT_TEACHER.has(rel) ? [rel] : [];
  });
}

const isProse = (text: string) => {
  const trimmed = text.trim();
  return /\p{L}{2}/u.test(trimmed) && !ALWAYS_ENGLISH.has(trimmed);
};

type Node = { type: string; [key: string]: unknown };

function hardcodedText(file: string): string[] {
  const source = readFileSync(join(SRC, file), 'utf8');
  const ast = parseAst(source, { lang: 'tsx' }) as unknown as Node;
  const found: string[] = [];
  const lineOf = (node: Node) => source.slice(0, node.start as number).split('\n').length;

  const walk = (node: unknown, literal: boolean) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const child of node) walk(child, literal);
      return;
    }
    const n = node as Node;
    if (typeof n.type !== 'string') return;
    let inLiteral = literal;
    if (n.type === 'JSXElement') {
      const opening = n.openingElement as { name: { name?: string }; attributes: Node[] };
      const attrs = opening.attributes.filter((a) => a.type === 'JSXAttribute') as unknown as Array<{
        name: { name: string };
        value: Node | null;
      }>;
      const noTranslate = attrs.some(
        (a) => a.name.name === 'translate' && (a.value as { value?: string })?.value === 'no'
      );
      inLiteral ||= noTranslate || LITERAL_TAGS.has(opening.name.name ?? '');
      if (!inLiteral) {
        for (const attr of attrs) {
          const value = attr.value as { type?: string; value?: unknown } | null;
          if (TEXT_ATTRIBUTES.has(attr.name.name) && value?.type === 'Literal' && typeof value.value === 'string') {
            if (isProse(value.value))
              found.push(`${file}:${lineOf(attr as unknown as Node)} ${attr.name.name}="${value.value}"`);
          }
        }
      }
    }
    if (n.type === 'JSXText' && !literal && isProse(n.value as string)) {
      found.push(`${file}:${lineOf(n)} ${(n.value as string).trim()}`);
    }
    for (const [key, value] of Object.entries(n)) {
      if (key !== 'type' && key !== 'start' && key !== 'end') walk(value, inLiteral);
    }
  };
  walk(ast, false);
  return found;
}

describe('teacher page text', () => {
  it('comes from the translation table, not straight from the JSX', () => {
    const found = teacherFiles().flatMap(hardcodedText);
    expect(found, 'Move these into src/i18n/en.ts and show them with ui()').toEqual([]);
  });
});
