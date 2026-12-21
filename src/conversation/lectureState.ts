import { SUPPORTED_LANGUAGES } from '../constants';
import type { LanguageCode } from '../types';
import { parseAside, parseHeard, parseLineHints, parseSummary } from '../rooms/protocol';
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
  /**
   * The name of the aside this line is part of: a stretch where the teacher left the lesson for a
   * while, marked by the end-of-lecture cleanup. The lines stay, folded under one row.
   */
  aside?: string;
  /**
   * The words as they were said, when the speaker used another language than English: `english`
   * is then their translation. The same words stay in `translations[heard.lang]`, even after the
   * English is corrected, so readers of that language always see what was really said.
   */
  heard?: HeardLine;
}

export interface HeardLine {
  lang: LanguageCode;
  text: string;
}

/** A line's translations with the words as heard put back in their own language */
export function withHeard(
  translations: Partial<Record<LanguageCode, string>>,
  heard: HeardLine | undefined
): Partial<Record<LanguageCode, string>> {
  return heard ? { ...translations, [heard.lang]: heard.text } : translations;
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

export function createLectureEntry(
  english: string,
  timestamp = Date.now(),
  hints?: LineHints,
  heard?: HeardLine
): LectureEntry {
  const words = heard && { lang: heard.lang, text: heard.text.trim().slice(0, 500) };
  return {
    id: `lec-${timestamp}-${++nextLectureId}`,
    timestamp,
    english: english.trim(),
    translations: withHeard({}, words?.text ? words : undefined),
    failedLangs: {},
    ...parseLineHints(hints),
    ...(words?.text ? { heard: words } : {}),
  };
}

/**
 * The end-of-lecture cleanup, matched to lines by id. Each change also names the English it was
 * made for, so a line the teacher changed meanwhile is left alone.
 */
export interface CleanupPlan {
  drops: { id: string; english: string }[];
  /** `translations`: the corrected line already translated; missing languages translate after */
  fixes: { id: string; english: string; text: string; translations: Partial<Record<LanguageCode, string>> }[];
  asides: { ids: string[]; label: string }[];
}

export type LectureAction =
  | { type: 'replace'; entries: LectureEntry[] }
  | { type: 'add'; entry: LectureEntry }
  | { type: 'edit'; id: string; english: string }
  /** The teacher deleted a line, e.g. something said that should not have been recorded */
  | { type: 'remove'; id: string }
  /** `english` is the text that was translated: a result for text since edited is dropped */
  | { type: 'resolve'; id: string; lang: LanguageCode; english?: string; translation: string | null }
  | { type: 'clear' }
  | { type: 'cleanup'; plan: CleanupPlan }
  /** Puts back a line the cleanup dropped, in time order */
  | { type: 'restore-line'; entry: LectureEntry }
  /** Puts a line the cleanup corrected back to what was heard (the teacher asked, so even if edited since) */
  | {
      type: 'restore-fix';
      id: string;
      english: string;
      translations: Partial<Record<LanguageCode, string>>;
      edited?: boolean;
    }
  /** Unfolds an aside for good: its lines become ordinary lines */
  | { type: 'remove-aside'; ids: string[]; label: string };

/** Changes `cleanup` actually made, for the teacher's log */
export interface AppliedCleanup {
  dropped: LectureEntry[];
  fixed: { before: LectureEntry; after: string }[];
  asides: { ids: string[]; label: string }[];
}

/** What applying the plan to these lines would change (only lines still as the plan saw them) */
export function cleanupEffects(entries: LectureEntry[], plan: CleanupPlan): AppliedCleanup {
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  const matches = (id: string, english: string) => byId.get(id)?.english === english;
  const dropped = plan.drops.filter((d) => matches(d.id, d.english)).map((d) => byId.get(d.id)!);
  const droppedIds = new Set(dropped.map((entry) => entry.id));
  const fixed = plan.fixes
    .filter((f) => !droppedIds.has(f.id) && matches(f.id, f.english))
    .map((f) => ({ before: byId.get(f.id)!, after: f.text.trim().slice(0, 500) }))
    .filter((f) => f.after && f.after !== f.before.english);
  const asides = plan.asides
    .map((a) => ({ ids: a.ids.filter((id) => byId.has(id) && !droppedIds.has(id)), label: a.label }))
    .filter((a) => a.ids.length > 0 && a.label);
  return { dropped, fixed, asides };
}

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
        return { ...entry, english, translations: withHeard({}, entry.heard), failedLangs: {}, edited: true };
      });
      return changed ? next : entries;
    }
    case 'cleanup': {
      const effects = cleanupEffects(entries, action.plan);
      if (!effects.dropped.length && !effects.fixed.length && !effects.asides.length) return entries;
      const dropped = new Set(effects.dropped.map((entry) => entry.id));
      const fixes = new Map(action.plan.fixes.map((f) => [f.id, f]));
      const fixed = new Map(effects.fixed.map((f) => [f.before.id, f.after]));
      const asides = new Map(effects.asides.flatMap((a) => a.ids.map((id) => [id, a.label] as const)));
      return entries
        .filter((entry) => !dropped.has(entry.id))
        .map((entry) => {
          const text = fixed.get(entry.id);
          const label = asides.get(entry.id);
          if (text === undefined && label === undefined) return entry;
          const next: LectureEntry = { ...entry };
          if (text !== undefined) {
            next.english = text;
            next.translations = withHeard({ ...fixes.get(entry.id)?.translations }, entry.heard);
            next.failedLangs = {};
          }
          if (label !== undefined) next.aside = label;
          return next;
        });
    }
    case 'restore-line': {
      if (entries.some((entry) => entry.id === action.entry.id)) return entries;
      const at = entries.findIndex((entry) => entry.timestamp > action.entry.timestamp);
      const next = [...entries];
      next.splice(at < 0 ? next.length : at, 0, { ...action.entry, failedLangs: {} });
      return next;
    }
    case 'restore-fix': {
      let changed = false;
      const next = entries.map((entry) => {
        if (entry.id !== action.id) return entry;
        changed = true;
        const restored: LectureEntry = {
          ...entry,
          english: action.english,
          translations: withHeard({ ...action.translations }, entry.heard),
          failedLangs: {},
        };
        if (action.edited) restored.edited = true;
        else delete restored.edited;
        return restored;
      });
      return changed ? next : entries;
    }
    case 'remove-aside': {
      const ids = new Set(action.ids);
      let changed = false;
      const next = entries.map((entry) => {
        if (!ids.has(entry.id) || entry.aside !== action.label) return entry;
        changed = true;
        const { aside: _, ...rest } = entry;
        return rest;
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
        // The words as heard are never replaced by a translation back into their own language
        if (entry.heard?.lang === action.lang) return entry;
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
        ...parseAside(item),
        ...parseHeard(item),
      });
      const added = valid[valid.length - 1];
      added.translations = withHeard(added.translations, added.heard);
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
