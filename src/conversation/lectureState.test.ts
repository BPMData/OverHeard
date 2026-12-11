// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  LECTURE_STORAGE_KEY,
  createLectureEntry,
  lectureReducer,
  loadLectureEntries,
  saveLectureEntries,
} from './lectureState';

beforeEach(() => {
  localStorage.clear();
});

describe('lectureState', () => {
  it('adds, resolves, marks failures, and clears lecture entries', () => {
    const entry = createLectureEntry('Hello class', 1_700_000_000_000);
    let list = lectureReducer([], { type: 'add', entry });
    expect(list).toHaveLength(1);

    list = lectureReducer(list, {
      type: 'resolve',
      id: entry.id,
      lang: 'es',
      translation: 'Hola clase',
    });
    list = lectureReducer(list, {
      type: 'resolve',
      id: entry.id,
      lang: 'pt',
      translation: null,
    });

    expect(list[0].translations.es).toBe('Hola clase');
    expect(list[0].failedLangs.pt).toBe(true);

    // Resolving a previously failed language clears the failure flag
    list = lectureReducer(list, {
      type: 'resolve',
      id: entry.id,
      lang: 'pt',
      translation: 'Olá turma',
    });
    expect(list[0].translations.pt).toBe('Olá turma');
    expect(list[0].failedLangs.pt).toBeUndefined();

    expect(lectureReducer(list, { type: 'clear' })).toEqual([]);
  });

  it('persists entries in localStorage until cleared and ignores corrupt entries', () => {
    const first = createLectureEntry('First sentence', 1_700_000_000_000);
    const resolved = lectureReducer([first], {
      type: 'resolve',
      id: first.id,
      lang: 'es',
      translation: 'Primera oración',
    });
    saveLectureEntries(resolved);

    const loaded = loadLectureEntries();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].english).toBe('First sentence');
    expect(loaded[0].translations.es).toBe('Primera oración');

    saveLectureEntries([]);
    expect(localStorage.getItem(LECTURE_STORAGE_KEY)).toBeNull();

    localStorage.setItem(
      LECTURE_STORAGE_KEY,
      JSON.stringify([{ english: '  ' }, { id: 'ok', timestamp: 123, english: 'Valid line' }])
    );
    expect(loadLectureEntries()).toHaveLength(1);
    expect(loadLectureEntries()[0].english).toBe('Valid line');
  });

  it('replaces corrected English, clears its translations, and drops results for the old text', () => {
    const entry = createLectureEntry('The quiz is at noun', 1_700_000_000_000);
    let list = lectureReducer([entry], { type: 'resolve', id: entry.id, lang: 'es', translation: 'viejo' });
    list = lectureReducer(list, { type: 'edit', id: entry.id, english: '  The quiz is at noon ' });
    expect(list[0]).toMatchObject({ english: 'The quiz is at noon', translations: {}, failedLangs: {}, edited: true });
    expect(list[0].id).toBe(entry.id);

    // A late result for the old English does not land on the corrected line
    const stale = lectureReducer(list, {
      type: 'resolve',
      id: entry.id,
      lang: 'es',
      english: 'The quiz is at noun',
      translation: 'sustantivo',
    });
    expect(stale).toBe(list);
    list = lectureReducer(list, {
      type: 'resolve',
      id: entry.id,
      lang: 'es',
      english: 'The quiz is at noon',
      translation: 'mediodía',
    });
    expect(list[0].translations.es).toBe('mediodía');

    // Empty or unchanged corrections change nothing
    expect(lectureReducer(list, { type: 'edit', id: entry.id, english: '   ' })).toBe(list);
    expect(lectureReducer(list, { type: 'edit', id: entry.id, english: 'The quiz is at noon' })).toBe(list);

    saveLectureEntries(list);
    expect(loadLectureEntries()[0].edited).toBe(true);

    // Removing deletes the whole line; an unknown id changes nothing
    const other = createLectureEntry('Keep this one', 2000);
    const two = [...list, other];
    expect(lectureReducer(two, { type: 'remove', id: 'missing' })).toBe(two);
    expect(lectureReducer(two, { type: 'remove', id: entry.id })).toEqual([other]);
  });
});

describe('opened lecture files', () => {
  it('drops an opened lecture on start, but keeps a recorded one', async () => {
    const { dropOpenedLectureOnStart, saveLectureOrigin, loadLectureOrigin } = await import('./lectureState');
    saveLectureEntries([createLectureEntry('Recorded line')]);
    expect(dropOpenedLectureOnStart(false)).toBe('recorded');
    expect(loadLectureEntries()).toHaveLength(1);

    saveLectureOrigin('opened');
    expect(dropOpenedLectureOnStart(true)).toBe('opened');
    expect(loadLectureEntries()).toHaveLength(1);

    expect(dropOpenedLectureOnStart(false)).toBe('recorded');
    expect(loadLectureEntries()).toHaveLength(0);
    expect(loadLectureOrigin()).toBe('recorded');
  });
});

describe('line confidence and volume', () => {
  it('keeps real values on a new line and drops ones the browser left empty', () => {
    expect(createLectureEntry('hello', 1, { confidence: 0.9123, volumeDb: -23.4 })).toMatchObject({
      confidence: 0.912,
      volumeDb: -23,
    });
    const empty = createLectureEntry('hello', 1, { confidence: 0, volumeDb: undefined });
    expect('confidence' in empty).toBe(false);
    expect('volumeDb' in empty).toBe(false);
  });

  it('survives a save and reload, and older saves without them still load', () => {
    const spoken = createLectureEntry('spoken', 1, { confidence: 0.5, volumeDb: -40 });
    saveLectureEntries([spoken]);
    expect(loadLectureEntries()[0]).toMatchObject({ confidence: 0.5, volumeDb: -40 });
    localStorage.setItem(
      LECTURE_STORAGE_KEY,
      JSON.stringify([{ id: 'a', timestamp: 1, english: 'old line', translations: {}, failedLangs: {} }])
    );
    const [old] = loadLectureEntries();
    expect(old.english).toBe('old line');
    expect('confidence' in old).toBe(false);
  });

  it('keeps them when the teacher corrects the line', () => {
    const spoken = createLectureEntry('get cunt X', 1, { confidence: 0.4, volumeDb: -30 });
    const [edited] = lectureReducer([spoken], { type: 'edit', id: spoken.id, english: 'get current X' });
    expect(edited).toMatchObject({ english: 'get current X', edited: true, confidence: 0.4, volumeDb: -30 });
  });
});
