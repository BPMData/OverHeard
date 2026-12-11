import { SUPPORTED_LANGUAGES } from '../constants';
import type { LanguageCode } from '../types';
import { parseLineHints, parseSummary } from '../rooms/protocol';
import type { LectureSummary } from '../summary/protocol';

export const LECTURE_STORAGE_KEY = 'overheard.lecture';

export interface LectureEntry {
  id: string;
  timestamp: number;
  english: string;
  translations: Partial<Record<LanguageCode, string>>;
  failedLangs: Partial<Record<LanguageCode, boolean>>;
  /** The teacher corrected the English after it was spoken */
  edited?: boolean;
  /** Speech recognition's confidence in the line, 0 to 1 (spoken lines only, when the browser gives one) */
  confidence?: number;
  /** How loud the line was on the chosen mic, in dBFS (0 = loudest; room voices come out lower) */
  volumeDb?: number;
  /**
   * Times the mic was off since the line before: the teacher paused it in the app ('paused'), or
   * the chosen mic sent only silence, e.g. a wireless transmitter switched off ('silent').
   */
  micOffBefore?: MicOffMarker[];
}

export interface MicOffMarker {
  kind: 'paused' | 'silent';
  /** Epoch milliseconds, like a line's timestamp */
  from: number;
  to: number;
}

/** What the speech hook knows about a spoken line besides its words */
export type LineHints = Pick<LectureEntry, 'confidence' | 'volumeDb' | 'micOffBefore'>;

const VALID_CODES = new Set<string>(SUPPORTED_LANGUAGES.map((l) => l.code));

let nextLectureId = 0;

export function createLectureEntry(english: string, timestamp = Date.now(), hints?: LineHints): LectureEntry {
  return {
    id: `lec-${timestamp}-${++nextLectureId}`,
    timestamp,
    english: english.trim(),
    translations: {},
    failedLangs: {},
    ...parseLineHints(hints),
  };
}

export type LectureAction =
  | { type: 'replace'; entries: LectureEntry[] }
  | { type: 'add'; entry: LectureEntry }
  | { type: 'edit'; id: string; english: string }
  /** The teacher deleted a line, e.g. something said that should not have been recorded */
  | { type: 'remove'; id: string }
  /** `english` is the text that was translated: a result for text since edited is dropped */
  | { type: 'resolve'; id: string; lang: LanguageCode; english?: string; translation: string | null }
  | { type: 'clear' };

export function lectureReducer(entries: LectureEntry[], action: LectureAction): LectureEntry[] {
  switch (action.type) {
    case 'replace':
      return action.entries;
    case 'clear':
      return [];
    case 'add':
      return action.entry.english ? [...entries, action.entry] : entries;
    case 'remove':
      return entries.some((entry) => entry.id === action.id)
        ? entries.filter((entry) => entry.id !== action.id)
        : entries;
    case 'edit': {
      const english = action.english.trim().slice(0, 500);
      if (!english) return entries;
      let changed = false;
      const next = entries.map((entry) => {
        if (entry.id !== action.id || entry.english === english) return entry;
        changed = true;
        // Clearing the translations makes the lecture translate the corrected line again
        return { ...entry, english, translations: {}, failedLangs: {}, edited: true };
      });
      return changed ? next : entries;
    }
    case 'resolve':
      // A result for English the teacher has since corrected changes nothing
      if (
        action.english !== undefined &&
        !entries.some((entry) => entry.id === action.id && entry.english === action.english)
      )
        return entries;
      return entries.map((entry) => {
        if (entry.id !== action.id) return entry;
        if (action.translation === null) {
          return {
            ...entry,
            failedLangs: { ...entry.failedLangs, [action.lang]: true },
          };
        }
        const nextFailed = { ...entry.failedLangs };
        delete nextFailed[action.lang];
        return {
          ...entry,
          translations: { ...entry.translations, [action.lang]: action.translation },
          failedLangs: nextFailed,
        };
      });
  }
}

export function loadLectureEntries(): LectureEntry[] {
  try {
    const raw = localStorage.getItem(LECTURE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid: LectureEntry[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const english = typeof item.english === 'string' ? item.english.trim() : '';
      if (!english) continue;
      const timestamp =
        typeof item.timestamp === 'number' && Number.isFinite(item.timestamp) ? item.timestamp : Date.now();
      const translations: Partial<Record<LanguageCode, string>> = {};
      if (item.translations && typeof item.translations === 'object') {
        for (const [code, value] of Object.entries(item.translations)) {
          if (VALID_CODES.has(code) && typeof value === 'string' && value.trim()) {
            translations[code as LanguageCode] = value;
          }
        }
      }
      const failedLangs: Partial<Record<LanguageCode, boolean>> = {};
      if (item.failedLangs && typeof item.failedLangs === 'object') {
        for (const [code, value] of Object.entries(item.failedLangs)) {
          if (VALID_CODES.has(code) && value === true) {
            failedLangs[code as LanguageCode] = true;
          }
        }
      }
      valid.push({
        id: typeof item.id === 'string' && item.id ? item.id : `lec-${timestamp}-${++nextLectureId}`,
        timestamp,
        english,
        translations,
        failedLangs,
        ...(item.edited === true ? { edited: true } : {}),
        ...parseLineHints(item),
      });
    }
    return valid;
  } catch {
    return [];
  }
}

export function saveLectureEntries(entries: LectureEntry[]): void {
  try {
    if (entries.length === 0) {
      localStorage.removeItem(LECTURE_STORAGE_KEY);
    } else {
      localStorage.setItem(LECTURE_STORAGE_KEY, JSON.stringify(entries));
    }
  } catch {
    /* Storage quota or private mode: keep in-memory session functional. */
  }
}

export const LECTURE_SUMMARY_STORAGE_KEY = 'overheard.lectureSummary';

/** The lecture's AI summary, kept with the lecture until it is cleared or replaced */
export function loadLectureSummary(): LectureSummary | null {
  try {
    const raw = localStorage.getItem(LECTURE_SUMMARY_STORAGE_KEY);
    return raw ? parseSummary(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function saveLectureSummary(summary: LectureSummary | null): void {
  try {
    if (summary) localStorage.setItem(LECTURE_SUMMARY_STORAGE_KEY, JSON.stringify(summary));
    else localStorage.removeItem(LECTURE_SUMMARY_STORAGE_KEY);
  } catch {
    /* Storage quota or private mode: the summary still shows until the page closes. */
  }
}

export const LECTURE_ORIGIN_STORAGE_KEY = 'overheard.lectureOrigin';

/**
 * Where the lecture on screen came from. `opened`: a lecture file the teacher opened (JSON, Drive).
 * `recorded`: one made here (spoken, typed, brought over from Columns, or a room's own copy).
 */
export type LectureOrigin = 'recorded' | 'opened';

export function saveLectureOrigin(origin: LectureOrigin): void {
  try {
    if (origin === 'opened') localStorage.setItem(LECTURE_ORIGIN_STORAGE_KEY, 'opened');
    else localStorage.removeItem(LECTURE_ORIGIN_STORAGE_KEY);
  } catch {
    /* Storage quota or private mode */
  }
}

export function loadLectureOrigin(): LectureOrigin {
  try {
    return localStorage.getItem(LECTURE_ORIGIN_STORAGE_KEY) === 'opened' ? 'opened' : 'recorded';
  } catch {
    return 'recorded';
  }
}

/**
 * Runs once as Lecture starts, before the saved lecture is read. A recorded lecture comes back
 * after a refresh or crash; an opened file does not, so the next visit starts blank. The one
 * exception is a tab that still has its live room (`keepForLiveRoom`): a refresh mid-class keeps
 * the opened file, or the next room update would empty the students' screens.
 */
export function dropOpenedLectureOnStart(keepForLiveRoom: boolean): LectureOrigin {
  const origin = loadLectureOrigin();
  if (origin !== 'opened' || keepForLiveRoom) return origin;
  saveLectureEntries([]);
  saveLectureSummary(null);
  saveLectureOrigin('recorded');
  return 'recorded';
}
