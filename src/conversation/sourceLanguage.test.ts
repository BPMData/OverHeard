// @vitest-environment jsdom
// A lecture whose speaker talks another language than English (docs/SOURCE-LANGUAGE.md)
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createLectureEntry, lectureReducer, loadLectureEntries, saveLectureEntries } from './lectureState';
import { useLectureMode } from './useLectureMode';
import { parseEntries } from '../rooms/protocol';
import { parseConversationSettings } from '../components/conversationSettings';
import { fromEnglish } from '../translation/useLanguagesNeedingOnline';
import { lectureStreamLines, liveStreamLine } from '../phone/lectureLines';
import type { ConversationLanguage } from '../types';

const recognizers: FakeRecognition[] = [];
class FakeRecognition {
  lang = '';
  continuous = false;
  interimResults = false;
  processLocally = false;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  onresult: ((event: unknown) => void) | null = null;
  start = vi.fn(() => this.onstart?.());
  stop = vi.fn();
  abort = vi.fn();
  constructor() {
    recognizers.push(this);
  }
}

/** A finished line heard by the newest recognizer */
const hear = (text: string) => {
  const result = Object.assign([{ transcript: text, confidence: 0.9 }], { isFinal: true });
  recognizers[recognizers.length - 1].onresult?.({ resultIndex: 0, results: [result] });
};

beforeEach(() => {
  localStorage.clear();
  recognizers.length = 0;
  vi.stubGlobal('webkitSpeechRecognition', FakeRecognition);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('a line heard in another language', () => {
  const heard = () =>
    createLectureEntry('Good morning, class', 1_000, undefined, { lang: 'pt', text: 'Bom dia, turma' });

  it('keeps the words as said in their own language column', () => {
    const entry = heard();
    expect(entry.english).toBe('Good morning, class');
    expect(entry.heard).toEqual({ lang: 'pt', text: 'Bom dia, turma' });
    expect(entry.translations.pt).toBe('Bom dia, turma');
  });

  it('keeps them when the English is corrected, cleaned up or a translation comes back', () => {
    const entry = heard();
    let list = lectureReducer([entry], { type: 'edit', id: entry.id, english: 'Good morning, everyone' });
    expect(list[0].translations).toEqual({ pt: 'Bom dia, turma' });
    list = lectureReducer(list, {
      type: 'resolve',
      id: entry.id,
      lang: 'pt',
      english: 'Good morning, everyone',
      translation: 'Bom dia a todos',
    });
    expect(list[0].translations.pt).toBe('Bom dia, turma');
    list = lectureReducer(list, {
      type: 'cleanup',
      plan: {
        drops: [],
        fixes: [
          { id: entry.id, english: 'Good morning, everyone', text: 'Good morning, all', translations: { pt: 'x' } },
        ],
        asides: [],
      },
    });
    expect(list[0].english).toBe('Good morning, all');
    expect(list[0].translations.pt).toBe('Bom dia, turma');
  });

  it('travels through rooms, files and a refresh', () => {
    const entry = heard();
    const [parsed] = parseEntries(JSON.parse(JSON.stringify([{ ...entry, translations: {} }])));
    expect(parsed.heard).toEqual({ lang: 'pt', text: 'Bom dia, turma' });
    expect(parsed.translations.pt).toBe('Bom dia, turma');
    const [noHeard] = parseEntries([{ ...entry, heard: { lang: 'xx', text: 'oi' } }]);
    expect(noHeard.heard).toBeUndefined();
    saveLectureEntries([entry]);
    expect(loadLectureEntries()[0].heard).toEqual({ lang: 'pt', text: 'Bom dia, turma' });
  });

  it('shows on the teacher phone under its English', () => {
    const [line] = lectureStreamLines([heard()], { language: 'en', showEnglish: true, showHeard: true });
    expect(line.main?.text).toBe('Good morning, class');
    expect(line.sub).toMatchObject({ text: 'Bom dia, turma', lang: 'pt' });
    const [student] = lectureStreamLines([heard()], { language: 'en', showEnglish: true });
    expect(student.sub).toBeNull();
    const live = liveStreamLine('', undefined, {
      language: 'en',
      showEnglish: true,
      heard: { lang: 'pt', text: 'Olá' },
    });
    expect(live).toMatchObject({ main: null, pending: 'translating', sub: { text: 'Olá' } });
  });
});

describe('settings and offline checks', () => {
  it('saves the speaker language, English by default', () => {
    expect(parseConversationSettings(null).spokenLang).toBe('en');
    expect(parseConversationSettings(JSON.stringify({ spokenLang: 'pt' })).spokenLang).toBe('pt');
    expect(parseConversationSettings(JSON.stringify({ spokenLang: 'xx' })).spokenLang).toBe('en');
    // Its name before Columns had it too
    expect(parseConversationSettings(JSON.stringify({ lectureSpoken: 'es' })).spokenLang).toBe('es');
  });

  it('checks the pair into English, and no pair for the spoken language itself', () => {
    expect(fromEnglish(['es', 'pt'], 'pt')).toEqual([
      { source: 'pt', target: 'en' },
      { source: 'en', target: 'es' },
    ]);
    expect(fromEnglish(['es'])).toEqual([{ source: 'en', target: 'es' }]);
  });
});

describe('useLectureMode with another spoken language', () => {
  function setup(
    spokenLang: ConversationLanguage,
    translate: (text: string, target: string, source: string) => Promise<string>
  ) {
    return renderHook(
      ({ spoken }) =>
        useLectureMode({
          active: true,
          selectedLangs: ['es', 'pt'],
          mtPreference: 'online',
          translate,
          onPermissionDenied: vi.fn(),
          spokenLang: spoken,
        }),
      { initialProps: { spoken: spokenLang } }
    );
  }

  it('listens in that language and adds each line once its English is back, in the order said', async () => {
    const waiting = new Map<string, (english: string) => void>();
    const translate = vi.fn((text: string, target: string, source: string) => {
      if (target === 'en') return new Promise<string>((resolve) => waiting.set(text, resolve));
      return Promise.resolve(`${target}<${source}:${text}`);
    });
    const { result } = setup('pt', translate);
    await act(async () => {
      result.current.start();
      await Promise.resolve();
    });
    expect(recognizers.at(-1)?.lang).toBe('pt-BR');
    act(() => {
      hear('Bom dia');
      hear('Abram o livro');
    });
    expect(result.current.entries).toHaveLength(0);
    expect(result.current.heardLive).toBe('Bom dia Abram o livro');
    expect(translate).toHaveBeenCalledWith('Bom dia', 'en', 'pt');
    // The second line's English comes first, but it waits for the first
    await act(async () => waiting.get('Abram o livro')!('Open the book'));
    expect(result.current.entries).toHaveLength(0);
    await act(async () => waiting.get('Bom dia')!('Good morning'));
    expect(result.current.entries.map((entry) => entry.english)).toEqual(['Good morning', 'Open the book']);
    expect(result.current.entries[0].heard).toEqual({ lang: 'pt', text: 'Bom dia' });
    expect(result.current.heardLive).toBe('');
    // Spanish translates from the English; Portuguese is the words as said, never translated
    await act(async () => Promise.resolve());
    expect(result.current.entries[0].translations).toEqual({ es: 'es<en:Good morning', pt: 'Bom dia' });
    expect(translate).not.toHaveBeenCalledWith(expect.anything(), 'pt', expect.anything());
  });

  it('keeps a line whose English never comes, as it was said', async () => {
    const translate = vi.fn((_text: string, target: string) =>
      target === 'en' ? Promise.reject(new Error('offline')) : Promise.resolve('x')
    );
    const { result } = setup('pt', translate);
    await act(async () => {
      result.current.start();
      await Promise.resolve();
    });
    await act(async () => hear('Bom dia'));
    expect(result.current.entries[0]).toMatchObject({ english: 'Bom dia', heard: { lang: 'pt', text: 'Bom dia' } });
  });

  it('starts a recognizer for the new language when the speaker changes mid-lecture', async () => {
    const { result, rerender } = setup('en', async () => 'x');
    await act(async () => {
      result.current.start();
      await Promise.resolve();
    });
    expect(recognizers.at(-1)?.lang).toBe('en-US');
    await act(async () => {
      rerender({ spoken: 'es' });
      await Promise.resolve();
    });
    expect(recognizers.at(-1)?.lang).toBe('es-US');
    // English lines still go straight in
    await act(async () => {
      rerender({ spoken: 'en' });
      await Promise.resolve();
    });
    act(() => hear('Hello'));
    expect(result.current.entries.map((entry) => entry.english)).toEqual(['Hello']);
  });
});
