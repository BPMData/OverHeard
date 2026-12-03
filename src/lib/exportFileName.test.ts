import { expect, it } from 'vitest';
import { exportFileName } from './exportFileName';

const day = new Date(2026, 11, 3, 23, 30);

it('names each export by mode, room, and a year-month-day date that sorts', () => {
  expect(exportFileName('lecture', 'cs-1', day)).toBe('overheard_lecture_cs-1_2026-12-03.json');
  expect(exportFileName('lecture', null, day)).toBe('overheard_lecture_2026-12-03.json');
  expect(exportFileName('columns', undefined, day)).toBe('overheard_columns_2026-12-03.json');
  expect(exportFileName('subtitle', undefined, day)).toBe('overheard_subtitle_2026-12-03.json');
  expect(exportFileName('conversation', undefined, day)).toBe('overheard_conversation_2026-12-03.json');
});

it('uses the local date, not UTC, so a late-evening export keeps that day', () => {
  expect(exportFileName('columns', undefined, new Date(2026, 0, 9, 23, 59))).toBe('overheard_columns_2026-01-09.json');
});

it('keeps room codes safe for file names', () => {
  expect(exportFileName('lecture', '  Period 3/Chem: "A" ', day)).toBe(
    'overheard_lecture_Period-3-Chem-A_2026-12-03.json'
  );
  expect(exportFileName('lecture', '***', day)).toBe('overheard_lecture_2026-12-03.json');
});
