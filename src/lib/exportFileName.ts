/** Which screen a JSON export came from; it leads the file name so saved files group by mode. */
export type ExportKind = 'lecture' | 'columns' | 'subtitle' | 'conversation';

/**
 * Names an exported JSON file: overheard_<mode>[_<room>]_<YYYY-MM-DD>.json, for example
 * overheard_lecture_cs-1_2026-12-03.json or overheard_columns_2026-12-03.json. The date comes
 * last in year-month-day order (local time), so a folder sorted by name keeps each mode's files
 * in date order. Room codes keep only letters, digits, dashes and underscores.
 */
export function exportFileName(kind: ExportKind, roomCode?: string | null, date: Date = new Date()): string {
  const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part, index) => String(part).padStart(index === 0 ? 4 : 2, '0'))
    .join('-');
  const room = (roomCode ?? '')
    .trim()
    .replace(/[^A-Za-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return ['overheard', kind, room, day].filter(Boolean).join('_') + '.json';
}
