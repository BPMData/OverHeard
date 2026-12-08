import { cloneElement, Fragment, createElement, isValidElement, useSyncExternalStore } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { ENGLISH_UI } from './en';

/**
 * The teacher page's own words. Every line lives in ENGLISH_UI (src/i18n/en.ts), keyed by
 * "area.name". The student room keeps its own table (src/rooms/pageText.ts).
 *
 * In a line:
 * - {name} is filled in by the app; a translation must keep every one.
 * - <0>…</0> wraps words in a link, bold text or similar; <0/> stands for an icon or line break.
 *   A translation keeps the numbers but may move them.
 * - Lines whose keys end in .one and .other are picked by count (see uiPlural). A translation
 *   may add the other plural forms its language needs: .zero, .two, .few, .many.
 */
export type UiKey = keyof typeof ENGLISH_UI;
export type UiStrings = Partial<Record<string, string>>;
type Values = Record<string, string | number>;
export type PluralKey = UiKey extends infer K ? (K extends `${infer Base}.other` ? Base : never) : never;

let language = 'en';
let translated: UiStrings = {};
let version = 0;
const listeners = new Set<() => void>();
const english = ENGLISH_UI as Record<string, string>;

/** Switch the teacher page's words. Lines a translation leaves out stay in English. */
export function setUiLanguage(lang: string, strings: UiStrings = {}) {
  language = lang;
  translated = strings;
  version++;
  listeners.forEach((listener) => listener());
}

export function uiLanguage() {
  return language;
}

/** Re-renders the component when the page's language changes */
export function useUiLanguage() {
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => version
  );
  return language;
}

function line(key: string) {
  const value = translated[key];
  return value?.trim() ? value : (english[key] ?? key);
}

function fill(text: string, values: Values) {
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in values ? String(values[name]) : match));
}

/** One line of the page's words, with any {placeholders} filled in */
export function ui(key: UiKey, values: Values = {}): string {
  return fill(line(key), values);
}

/** The line for this count: key.one, key.other, or the form the language needs. {count} is filled in. */
export function uiPlural(key: PluralKey, count: number, values: Values = {}): string {
  let form = 'other';
  try {
    form = new Intl.PluralRules(language).select(count);
  } catch {
    // An unknown language code still gets a line
  }
  const pick = translated[`${key}.${form}`]?.trim()
    ? `${key}.${form}`
    : english[`${key}.${form}`] !== undefined
      ? `${key}.${form}`
      : `${key}.other`;
  return fill(line(pick), { count, ...values });
}

/**
 * A line with parts of the page inside it: {name} takes any text or element, and <0>words</0> or
 * <0/> takes the matching element of `tags`, with the line's words placed inside it.
 */
export function uiRich(key: UiKey, values: Record<string, ReactNode> = {}, tags: ReactElement[] = []): ReactNode {
  const text = line(key);
  const parts = splitRich(text, values, tags);
  return createElement(Fragment, null, ...parts);
}

function splitRich(text: string, values: Record<string, ReactNode>, tags: ReactElement[]): ReactNode[] {
  const out: ReactNode[] = [];
  const pattern = /<(\d+)\/>|<(\d+)>([\s\S]*?)<\/\2>|\{(\w+)\}/g;
  let last = 0;
  let index = 0;
  for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
    if (match.index > last) out.push(text.slice(last, match.index));
    last = pattern.lastIndex;
    const key = `rich-${index++}`;
    if (match[1] !== undefined || match[2] !== undefined) {
      const tag = tags[Number(match[1] ?? match[2])];
      if (!isValidElement(tag)) continue;
      const inner = match[3] === undefined ? [] : splitRich(match[3], values, tags);
      out.push(match[3] === undefined ? cloneElement(tag, { key }) : cloneElement(tag, { key }, ...inner));
    } else if (match[4] in values) {
      const value = values[match[4]];
      out.push(isValidElement(value) ? cloneElement(value, { key }) : value);
    } else {
      out.push(match[0]);
    }
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
