// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { parseRoomJson, roomJson } from '../rooms/protocol';
import {
  addCleanupRun,
  cleanupRun,
  CLEANUP_LOG_STORAGE_KEY,
  loadCleanupLog,
  markRestored,
  saveCleanupLog,
} from '../summary/cleanupLog';
import { cleanupEffects, lectureReducer, type CleanupPlan, type LectureEntry } from './lectureState';

const line = (id: string, english: string, timestamp: number): LectureEntry => ({
  id,
  timestamp,
  english,
  translations: { es: `es ${english}` },
  failedLangs: {},
});

const lecture = [
  line('a', 'Open your notebooks.', 1),
  line('b', 'bro did you see that', 2),
  line('c', 'Get cunt X from the list.', 3),
  line('d', 'I went to ACE this weekend.', 4),
  line('e', 'They have a robotics lab.', 5),
  line('f', 'Back to loops.', 6),
];

const plan: CleanupPlan = {
  drops: [{ id: 'b', english: 'bro did you see that' }],
  fixes: [
    {
      id: 'c',
      english: 'Get cunt X from the list.',
      text: 'Get current X from the list.',
      translations: { es: 'Obtén X' },
    },
  ],
  asides: [{ ids: ['d', 'e'], label: 'Visiting the ACE school' }],
};

beforeEach(() => localStorage.clear());

describe('end-of-lecture cleanup', () => {
  it('drops side talk, corrects mishears with their new translations, and folds asides', () => {
    const next = lectureReducer(lecture, { type: 'cleanup', plan });
    expect(next.map((e) => e.id)).toEqual(['a', 'c', 'd', 'e', 'f']);
    const fixed = next.find((e) => e.id === 'c')!;
    expect(fixed.english).toBe('Get current X from the list.');
    expect(fixed.translations).toEqual({ es: 'Obtén X' });
    expect(next.filter((e) => e.aside).map((e) => [e.id, e.aside])).toEqual([
      ['d', 'Visiting the ACE school'],
      ['e', 'Visiting the ACE school'],
    ]);
    // Untouched lines keep their identity, so the room only sends what changed
    expect(next[0]).toBe(lecture[0]);
  });

  it('leaves a line alone when the teacher changed it after the summary was asked for', () => {
    const edited = lectureReducer(lecture, { type: 'edit', id: 'c', english: 'Get the current X.' });
    const effects = cleanupEffects(edited, plan);
    expect(effects.fixed).toEqual([]);
    expect(lectureReducer(edited, { type: 'cleanup', plan }).find((e) => e.id === 'c')!.english).toBe(
      'Get the current X.'
    );
  });

  it('undoes each change: a dropped line goes back in time order, a fix returns to what was heard', () => {
    const applied = cleanupEffects(lecture, plan);
    let next = lectureReducer(lecture, { type: 'cleanup', plan });
    next = lectureReducer(next, { type: 'restore-line', entry: applied.dropped[0] });
    expect(next.map((e) => e.id)).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
    next = lectureReducer(next, {
      type: 'restore-fix',
      id: 'c',
      english: applied.fixed[0].before.english,
      translations: applied.fixed[0].before.translations,
    });
    expect(next.find((e) => e.id === 'c')).toMatchObject({
      english: 'Get cunt X from the list.',
      translations: { es: 'es Get cunt X from the list.' },
    });
    next = lectureReducer(next, { type: 'remove-aside', ids: ['d', 'e'], label: 'Visiting the ACE school' });
    expect(next.some((e) => e.aside)).toBe(false);
  });

  it('keeps asides in lecture files, so students and saved copies see them folded', () => {
    const cleaned = lectureReducer(lecture, { type: 'cleanup', plan });
    const back = parseRoomJson(roomJson({ entries: cleaned, selectedLangs: ['es'] }));
    expect(back.entries.find((e) => e.id === 'd')!.aside).toBe('Visiting the ACE school');
    expect(back.entries.some((e) => e.english === 'bro did you see that')).toBe(false);
  });
});

describe('cleanup log', () => {
  it('records what each change replaced, saves it on this computer, and marks undone changes', () => {
    const run = cleanupRun(cleanupEffects(lecture, plan), 42);
    expect(run.changes.map((c) => c.kind)).toEqual(['aside', 'fix', 'drop']);
    let runs = addCleanupRun([], run);
    runs = markRestored(runs, 0, 1);
    saveCleanupLog(runs);
    const loaded = loadCleanupLog();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].changes[1]).toMatchObject({ kind: 'fix', before: 'Get cunt X from the list.', restored: true });
    expect(loaded[0].changes[2]).toMatchObject({ kind: 'drop', entry: { id: 'b', english: 'bro did you see that' } });
    saveCleanupLog([]);
    expect(localStorage.getItem(CLEANUP_LOG_STORAGE_KEY)).toBeNull();
  });

  it('ignores a damaged log and a run with no changes', () => {
    localStorage.setItem(CLEANUP_LOG_STORAGE_KEY, '{"nope":1}');
    expect(loadCleanupLog()).toEqual([]);
    localStorage.setItem(CLEANUP_LOG_STORAGE_KEY, JSON.stringify([{ createdAt: 1, changes: [{ kind: 'zap' }] }]));
    expect(loadCleanupLog()).toEqual([]);
    expect(addCleanupRun([], { createdAt: 1, changes: [] })).toEqual([]);
  });
});
