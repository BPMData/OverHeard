import { describe, expect, it } from 'vitest';
import {
  applyPatch,
  emptyLecture,
  MAX_ROOM_ENTRIES,
  MAX_ROOM_FILE_BYTES,
  parsePatch,
  parseRoomJson,
  roomJson,
} from './protocol';

const entry = { id: 'one', timestamp: 100, english: 'Hello', translations: { es: 'Hola' }, failedLangs: {} };
describe('portable lecture data', () => {
  it('keeps the room student links and their limits, and drops broken ones', () => {
    const studentLinks = [
      { code: 'murphy-p3', limit: 'full' as const },
      { code: 'murphy-p3-esl3', limit: 'english-only' as const },
    ];
    const json = roomJson({ entries: [entry], selectedLangs: ['es'], studentLinks });
    // Before the lines, so a teacher reading the file sees them
    expect(json.indexOf('studentLinks')).toBeLessThan(json.indexOf('"entries"'));
    expect(parseRoomJson(json).studentLinks).toEqual(studentLinks);
    const messy = JSON.parse(json);
    messy.studentLinks = [
      { code: 'Murphy-P3-ESL2', limit: 'listen-english' },
      { code: 'x', limit: 'full' },
      { code: 'murphy-p4', limit: 'everything' },
      'murphy-p5',
      { code: 'murphy-p3-esl2', limit: 'full' },
    ];
    expect(parseRoomJson(JSON.stringify(messy)).studentLinks).toEqual([
      { code: 'murphy-p3-esl2', limit: 'listen-english' },
    ]);
    messy.studentLinks = 'murphy-p3';
    expect(parseRoomJson(JSON.stringify(messy)).studentLinks).toEqual([]);
    // Nothing to list: no field at all
    expect(roomJson({ entries: [entry], selectedLangs: [], studentLinks: [] })).not.toContain('studentLinks');
  });
  it('round trips English, translations, timestamps and languages without room credentials', () => {
    const state = {
      ...emptyLecture(),
      entries: [entry],
      selectedLangs: ['es' as const],
      token: 'secret',
      code: 'classroom',
    };
    const json = roomJson(state);
    expect(json).not.toContain('secret');
    expect(json).not.toContain('classroom');
    expect(parseRoomJson(json)).toEqual({ entries: [entry], selectedLangs: ['es'], summary: null, studentLinks: [] });
  });
  it('reopens a 2,001-line file while live rooms still stop at 2,000', () => {
    const entries = Array.from({ length: MAX_ROOM_ENTRIES + 1 }, (_, i) => ({ ...entry, id: String(i) }));
    const file = { entries, selectedLangs: ['es' as const] };
    expect(parseRoomJson(roomJson(file))).toEqual({ ...file, summary: null, studentLinks: [] });

    const patch = { ...emptyLecture(), entries, removedIds: [] };
    expect(() => parsePatch(patch)).toThrow(/2000/);
    const last = entries.at(-1)!;
    const fullRoom = applyPatch(emptyLecture(), parsePatch({ ...patch, entries: entries.slice(0, -1) }));
    expect(() => applyPatch(fullRoom, parsePatch({ ...patch, entries: [last] }))).toThrow(/2000/);
  });
  it('uses compact JSON when indentation alone exceeds the file limit and checks UTF-8 bytes', () => {
    const entries = Array.from({ length: 5800 }, (_, i) => ({
      ...entry,
      id: String(i),
      english: '語'.repeat(440),
    }));
    const file = { entries, selectedLangs: ['es' as const] };
    expect(new TextEncoder().encode(JSON.stringify(file, null, 2)).length).toBeGreaterThan(MAX_ROOM_FILE_BYTES);
    const json = roomJson(file);
    expect(parseRoomJson(json).entries).toHaveLength(entries.length);
    const oversized = { ...file, entries: entries.map((e) => ({ ...e, english: '語'.repeat(500) })) };
    expect(() => roomJson(oversized)).toThrow(/8 MB/);
    expect(() => parseRoomJson(JSON.stringify(oversized))).toThrow(/8 MB/);
  });
  it('rejects wrong formats, duplicate IDs, invalid languages and oversized lines', () => {
    expect(() => parseRoomJson('{}')).toThrow();
    expect(() => parseRoomJson(roomJson({ entries: [entry, entry], selectedLangs: [] }))).toThrow();
    expect(() =>
      parseRoomJson(JSON.stringify({ format: 'overheard-lecture', version: 1, entries: [], selectedLangs: ['xx'] }))
    ).toThrow();
    expect(() =>
      parseRoomJson(roomJson({ entries: [{ ...entry, english: 'x'.repeat(501) }], selectedLangs: [] }))
    ).toThrow();
  });
  it('applies ordered updates, removal and resets without losing existing translations', () => {
    const start = { ...emptyLecture(), entries: [entry] };
    const patch = parsePatch({ ...emptyLecture(), entries: [{ ...entry, id: 'two' }], removedIds: [] });
    expect(applyPatch(start, patch).entries.map((row) => row.id)).toEqual(['one', 'two']);
    expect(applyPatch(start, { ...patch, reset: true }).entries.map((row) => row.id)).toEqual(['two']);
    expect(applyPatch(start, { ...patch, entries: [], removedIds: ['one'] }).entries).toEqual([]);
    expect(() => parsePatch({ ...patch, entries: [{ ...entry, timestamp: 1e99 }] })).toThrow();
  });
});

describe('corrected lines', () => {
  it('carries the edited mark to students and files, and leaves unedited lines unmarked', () => {
    const edited = { ...entry, id: 'two', english: 'Corrected', edited: true };
    const parsed = parseRoomJson(roomJson({ entries: [entry, edited], selectedLangs: ['es'] }));
    expect(parsed.entries[0]).not.toHaveProperty('edited');
    expect(parsed.entries[1].edited).toBe(true);
    const patch = parsePatch({ ...emptyLecture(), entries: [edited], removedIds: [] });
    expect(
      applyPatch({ ...emptyLecture(), entries: [{ ...edited, english: 'Before', edited: undefined }] }, patch).entries
    ).toEqual([edited]);
  });
});

describe('lecture summaries', () => {
  const summary = {
    english: '- Plants make food from sunlight.\n- This is called photosynthesis.',
    createdAt: 1_700_000_000_000,
    lineCount: 24,
    translations: { es: '- Las plantas hacen comida con la luz del sol.\n- Esto se llama fotosíntesis.' },
  };

  it('puts the summary at the top of the file and reads it back', () => {
    const json = roomJson({ entries: [entry], selectedLangs: ['es'], summary });
    expect(Object.keys(JSON.parse(json))).toEqual([
      'format',
      'version',
      'summary',
      'exportedAt',
      'selectedLangs',
      'entries',
    ]);
    expect(parseRoomJson(json)).toEqual({ entries: [entry], selectedLangs: ['es'], summary, studentLinks: [] });
  });

  it('still opens files from before summaries, and leaves no summary key when there is none', () => {
    const old = JSON.stringify({ format: 'overheard-lecture', version: 1, entries: [entry], selectedLangs: ['es'] });
    expect(parseRoomJson(old).summary).toBeNull();
    expect(JSON.parse(roomJson({ entries: [entry], selectedLangs: ['es'], summary: null }))).not.toHaveProperty(
      'summary'
    );
  });

  it('rejects a malformed summary and drops languages it does not know', () => {
    const file = (value: unknown) =>
      JSON.stringify({ format: 'overheard-lecture', version: 1, entries: [], selectedLangs: [], summary: value });
    expect(() => parseRoomJson(file({ ...summary, english: '' }))).toThrow(/summary/);
    expect(() => parseRoomJson(file({ ...summary, lineCount: 2.5 }))).toThrow(/summary/);
    expect(() => parseRoomJson(file({ ...summary, english: 'x'.repeat(5000) }))).toThrow();
    expect(parseRoomJson(file({ ...summary, translations: { xx: 'nope', es: 'sí' } })).summary?.translations).toEqual({
      es: 'sí',
    });
  });

  it('sends a summary in a room update only when it is there, and null removes it', () => {
    const base = { ...emptyLecture(), entries: [], removedIds: [] };
    expect(parsePatch(base)).not.toHaveProperty('summary');
    const withSummary = applyPatch(emptyLecture(), parsePatch({ ...base, summary }));
    expect(withSummary.summary).toEqual(summary);
    expect(applyPatch(withSummary, parsePatch(base)).summary).toEqual(summary);
    expect(applyPatch(withSummary, parsePatch({ ...base, summary: null })).summary).toBeNull();
  });
});

describe('room codes', () => {
  it('takes letters, numbers, hyphens and underscores, starting with a letter or number', async () => {
    const { validRoomCode } = await import('./protocol');
    for (const code of ['murphy_cse_4a', 'murphy-p3', 'abc', '4a_b', 'a'.repeat(40)])
      expect(validRoomCode(code)).toBe(true);
    for (const code of ['_murphy', '-murphy', 'ab', 'a'.repeat(41), 'murphy cse', 'murphy.p3', 'MURPHY'])
      expect(validRoomCode(code)).toBe(false);
  });

  it('says why a typed code cannot be used', async () => {
    const { roomCodeProblem } = await import('./protocol');
    expect(roomCodeProblem('MURPHY_CSE_4A')).toBeNull();
    expect(roomCodeProblem('  murphy-p3  ')).toBeNull();
    expect(roomCodeProblem('Murphy CSE.4a!.')).toEqual({ kind: 'characters', characters: [' ', '.', '!'] });
    expect(roomCodeProblem('señora-p3')).toEqual({ kind: 'characters', characters: ['ñ'] });
    expect(roomCodeProblem('ab')).toEqual({ kind: 'length', length: 2 });
    expect(roomCodeProblem('a'.repeat(41))).toEqual({ kind: 'length', length: 41 });
    expect(roomCodeProblem('_murphy')).toEqual({ kind: 'start' });
    expect(roomCodeProblem('OverHeard')).toEqual({ kind: 'reserved', code: 'overheard' });
  });
});

describe('line confidence and volume in lecture files', () => {
  const base = { timestamp: 1, english: 'hello', translations: {}, failedLangs: {} };

  it('round-trips through a lecture file', () => {
    const entry = { ...base, id: 'a', confidence: 0.87, volumeDb: -24 };
    expect(parseRoomJson(roomJson({ entries: [entry], selectedLangs: [] })).entries[0]).toEqual(entry);
  });

  it('opens files without them, and drops values that make no sense', () => {
    const file = {
      format: 'overheard-lecture',
      version: 1,
      selectedLangs: [],
      entries: [
        { ...base, id: 'old' },
        { ...base, id: 'bad', confidence: 7, volumeDb: 12 },
        { ...base, id: 'junk', confidence: 'high', volumeDb: null },
      ],
    };
    for (const entry of parseRoomJson(JSON.stringify(file)).entries) {
      expect('confidence' in entry).toBe(false);
      expect('volumeDb' in entry).toBe(false);
    }
  });
});

describe('mic-off markers in lecture files', () => {
  const base = { timestamp: 1, english: 'hello', translations: {}, failedLangs: {} };

  it('round-trips through a lecture file', () => {
    const entry = {
      ...base,
      id: 'a',
      micOffBefore: [
        { kind: 'paused' as const, from: 10, to: 20 },
        { kind: 'silent' as const, from: 30, to: 400 },
      ],
    };
    expect(parseRoomJson(roomJson({ entries: [entry], selectedLangs: [] })).entries[0]).toEqual(entry);
  });

  it('drops malformed markers and keeps the line', () => {
    const file = {
      format: 'overheard-lecture',
      version: 1,
      selectedLangs: [],
      entries: [
        {
          ...base,
          id: 'a',
          micOffBefore: [
            { kind: 'nap', from: 1, to: 2 },
            { kind: 'paused', from: 5, to: 1 },
            { kind: 'silent', from: 'x', to: 2 },
            null,
            { kind: 'silent', from: 3, to: 9 },
          ],
        },
        { ...base, id: 'b', micOffBefore: 'none' },
      ],
    };
    const [a, b] = parseRoomJson(JSON.stringify(file)).entries;
    expect(a.micOffBefore).toEqual([{ kind: 'silent', from: 3, to: 9 }]);
    expect('micOffBefore' in b).toBe(false);
  });
});
