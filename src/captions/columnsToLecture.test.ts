import { describe, expect, it } from 'vitest';
import type { LectureEntry } from '../conversation/lectureState';
import type { CaptionSegment } from '../types';
import { captionTimeToEpochMs, mergeLectureEntries, segmentsToLectureEntries } from './columnsToLecture';

const now = new Date(2026, 11, 3, 10, 0, 0).getTime();
const at = (h: number, m: number) => new Date(2026, 11, 3, h, m, 0).getTime();

function segment(id: number, english: string, translations: Record<string, string>, timestamp = '09:30:00') {
  return { id, timestamp, english, translations, status: 'done' } as CaptionSegment;
}

function entry(id: string, timestamp: number): LectureEntry {
  return { id, timestamp, english: id, translations: {}, failedLangs: {} };
}

describe('segmentsToLectureEntries', () => {
  it('keeps finished translations and leaves failed or missing ones for the lecture to redo', () => {
    const [line] = segmentsToLectureEntries(
      [segment(1, ' Open your books ', { es: 'Abran sus libros', pt: 'translation unavailable' })],
      ['es', 'pt', 'fr'],
      now
    );
    expect(line.english).toBe('Open your books');
    expect(line.translations).toEqual({ es: 'Abran sus libros' });
    expect(line.failedLangs).toEqual({});
    expect(line.timestamp).toBe(at(9, 30));
  });

  it('skips empty lines and keeps a corrected line marked as corrected', () => {
    const lines = segmentsToLectureEntries(
      [segment(1, '  ', {}), { ...segment(2, 'Fixed line', {}), edited: true }],
      ['es'],
      now
    );
    expect(lines).toHaveLength(1);
    expect(lines[0].edited).toBe(true);
  });
});

describe('captionTimeToEpochMs', () => {
  it('reads a time after now as yesterday', () => {
    const yesterday = new Date(2026, 11, 2, 23, 59, 0).getTime();
    expect(captionTimeToEpochMs('23:59:00', now)).toBe(yesterday);
  });
});

describe('mergeLectureEntries', () => {
  it('puts brought-over lines in time order among the lecture lines', () => {
    const existing = [entry('old', at(8, 0)), entry('later', at(9, 45))];
    const incoming = [entry('col-b', at(9, 40)), entry('col-a', at(9, 30))];
    expect(mergeLectureEntries(existing, incoming).map((e) => e.id)).toEqual(['old', 'col-a', 'col-b', 'later']);
  });

  it('adds to an empty lecture', () => {
    expect(mergeLectureEntries([], [entry('col', at(9, 0))]).map((e) => e.id)).toEqual(['col']);
  });
});
