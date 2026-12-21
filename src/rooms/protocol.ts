import type { LectureEntry, MicOffMarker } from '../conversation/lectureState.ts';
import type { LanguageCode } from '../types.ts';
import { MAX_ASIDE_LABEL_CHARS, MAX_SUMMARY_CHARS, type LectureSummary } from '../summary/protocol.ts';

export const ROOM_LANGUAGES = [
  'es',
  'pt',
  'ar',
  'zh',
  'vi',
  'ht',
  'fr',
  'uk',
  'ru',
  'so',
  'prs',
  'ps',
  'hi',
  'bn',
  'ur',
  'id',
  'ja',
  'sw',
  'tr',
] as const;
export const MAX_ROOM_ENTRIES = 2000;
export const MAX_ROOM_FILE_BYTES = 8 * 1024 * 1024;
export const normalizeRoomCode = (value: string) => value.trim().toLowerCase();
export const ROOM_CODE_MIN_LENGTH = 3;
export const ROOM_CODE_MAX_LENGTH = 40;
/** 3–40 lowercase letters, numbers, hyphens and underscores, starting with a letter or number */
export const validRoomCode = (value: string) => /^[a-z0-9][a-z0-9_-]{2,39}$/.test(value);

/** Why a typed room or link code can't be used, so the page can say so instead of doing nothing */
export type RoomCodeProblem =
  | { kind: 'characters'; characters: string[] }
  | { kind: 'length'; length: number }
  | { kind: 'start' }
  | { kind: 'reserved'; code: string };

/** The first problem with a typed code (before normalizing), or null when it can be used. */
export function roomCodeProblem(raw: string): RoomCodeProblem | null {
  const code = normalizeRoomCode(raw);
  const characters: string[] = [];
  for (const character of code) {
    if (!/[a-z0-9_-]/.test(character) && !characters.includes(character)) characters.push(character);
  }
  if (characters.length > 0) return { kind: 'characters', characters };
  const length = [...code].length;
  if (length < ROOM_CODE_MIN_LENGTH || length > ROOM_CODE_MAX_LENGTH) return { kind: 'length', length };
  if (!/^[a-z0-9]/.test(code)) return { kind: 'start' };
  if (isReservedRoomCode(code)) return { kind: 'reserved', code };
  return null;
}
// Room codes double as top-level paths here and on the GitHub Pages short-link site
// (bpmdata.github.io/<code>), so never hand out a name either site already uses.
export const RESERVED_ROOM_CODES: ReadonlySet<string> = new Set([
  // OverHeard's own paths
  'api',
  'assets',
  'ort',
  'piper',
  'index',
  // bpmdata.github.io pages and project sites
  'allaboard',
  'allhail',
  'overboard',
  'overheard',
  'proofer',
  'eomd',
  'bibleviz',
  'icons',
  'privacy',
  'terms',
  'style',
  'theme',
  'readme',
]);
export const isReservedRoomCode = (value: string) => RESERVED_ROOM_CODES.has(normalizeRoomCode(value));
export const normalizePin = (value: string) => value.trim();
export const validPin = (value: string) => {
  const pin = normalizePin(value);
  return pin.length >= 4 && pin.length <= 20;
};

/**
 * What a student join link allows. The room's own code is always `full`; a teacher can add extra
 * codes (aliases) for the same room with a limit, e.g. English audio only for an ESL3 group.
 * A nudge, not security: a student can always open a translator somewhere else.
 */
export const STUDENT_LIMITS = ['full', 'listen-english', 'english-only'] as const;
export type StudentLimit = (typeof STUDENT_LIMITS)[number];
export const isStudentLimit = (value: unknown): value is StudentLimit =>
  typeof value === 'string' && (STUDENT_LIMITS as readonly string[]).includes(value);
/** Extra student links one room can have, besides its own code */
export const MAX_ROOM_ALIASES = 5;

export interface RoomAlias {
  code: string;
  limit: StudentLimit;
}

/**
 * A lecture file's list of the room's student links and their limits (the room's own code is
 * `full`). A student who opens the file later on a link whose room has ended gets that link's
 * limit from here. Malformed or extra items are dropped, never an error: the list is optional.
 */
export function parseStudentLinks(value: unknown): RoomAlias[] {
  if (!Array.isArray(value)) return [];
  const links: RoomAlias[] = [];
  for (const item of value.slice(0, MAX_ROOM_ALIASES + 1)) {
    if (!item || typeof item !== 'object') continue;
    const { code, limit } = item as Record<string, unknown>;
    if (typeof code !== 'string' || !isStudentLimit(limit)) continue;
    const clean = normalizeRoomCode(code);
    if (validRoomCode(clean) && !links.some((link) => link.code === clean)) links.push({ code: clean, limit });
  }
  return links;
}

/** Sent to one student before their first snapshot: the limit of the code they joined with. */
export interface RoomAccess {
  limit: StudentLimit;
}

export interface LectureState {
  entries: LectureEntry[];
  selectedLangs: LanguageCode[];
  interim: string;
  liveTranslations: Partial<Record<LanguageCode, string>>;
  isListening: boolean;
  /** An AI summary of the lecture, shown above its first line. Absent or null: none. */
  summary?: LectureSummary | null;
}

export interface RoomSnapshot extends LectureState {
  revision: number;
  teacherOnline: boolean;
  ended: boolean;
}

/**
 * Students connected to a room, for the teacher only. Each student browser sends a random reader
 * ID (`src/rooms/readerId.ts`), so a reconnect or a second tab counts once. A student counts while
 * a page is open, even in a background tab; phones drop and reopen the stream when the screen locks.
 */
export interface RoomReaders {
  /** Students connected right now, on every link */
  now: number;
  /** The most students connected at once since the room was created */
  peak: number;
  /** Different students that have joined since the room was created */
  joined: number;
  /** Students connected right now on each link: the room's own code and every extra link (0 if none) */
  byLink: Record<string, number>;
}

/** A reader ID as a student page sends it: random letters, digits and hyphens */
export const validReaderId = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9-]{8,64}$/.test(value);

/** The server's answer to a teacher update (PUT) */
export interface RoomPublishResponse {
  revision: number;
  readers: RoomReaders;
}

/** The server's answer to End room (DELETE) */
export interface RoomEndResponse {
  ok: true;
  readers: RoomReaders;
}

export interface RoomRejoinResponse {
  code: string;
  token: string;
  snapshot: RoomSnapshot;
  aliases: RoomAlias[];
}

export interface RoomPatch extends Omit<LectureState, 'entries'> {
  reset?: boolean;
  /** Sent only when it changed: absent keeps the summary students have, null removes it */
  summary?: LectureSummary | null;
  entries: LectureEntry[];
  removedIds: string[];
}

export const emptyLecture = (): LectureState => ({
  entries: [],
  selectedLangs: [],
  interim: '',
  liveTranslations: {},
  isListening: false,
});

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid room data.');
  return value as Record<string, unknown>;
}

function boundedText(value: unknown, max: number): string {
  if (typeof value !== 'string' || value.length > max) throw new Error('Invalid or oversized room text.');
  return value;
}

export function parseLanguages(value: unknown): LanguageCode[] {
  if (
    !Array.isArray(value) ||
    value.length > ROOM_LANGUAGES.length ||
    value.some((code) => !ROOM_LANGUAGES.includes(code))
  )
    throw new Error('Invalid room languages.');
  return [...new Set(value)] as LanguageCode[];
}

function parseTranslations(value: unknown): Partial<Record<LanguageCode, string>> {
  const input = record(value);
  const output: Partial<Record<LanguageCode, string>> = {};
  for (const code of ROOM_LANGUAGES) {
    if (input[code] !== undefined) output[code] = boundedText(input[code], 4000);
  }
  return output;
}

export function parseEntries(value: unknown, source: 'live' | 'file' = 'live'): LectureEntry[] {
  if (!Array.isArray(value)) throw new Error('Invalid lecture entries.');
  if (source === 'live' && value.length > MAX_ROOM_ENTRIES) {
    throw new Error(`A room can contain up to ${MAX_ROOM_ENTRIES} lines.`);
  }
  const ids = new Set<string>();
  return value
    .map((raw) => {
      const item = record(raw);
      const id = boundedText(item.id, 100);
      const english = boundedText(item.english, 500).trim();
      if (
        !id ||
        ids.has(id) ||
        !english ||
        typeof item.timestamp !== 'number' ||
        !Number.isFinite(item.timestamp) ||
        Math.abs(item.timestamp) > 8.64e15
      )
        throw new Error('Invalid lecture entry.');
      ids.add(id);
      const failed = record(item.failedLangs ?? {});
      const failedLangs: LectureEntry['failedLangs'] = {};
      for (const code of ROOM_LANGUAGES) if (failed[code] === true) failedLangs[code] = true;
      return {
        id,
        english,
        timestamp: item.timestamp,
        translations: parseTranslations(item.translations ?? {}),
        failedLangs,
        ...(item.edited === true ? { edited: true } : {}),
        ...parseLineHints(item),
        ...parseAside(item),
        ...parseHeard(item),
      };
    })
    .map((entry) =>
      entry.heard ? { ...entry, translations: { ...entry.translations, [entry.heard.lang]: entry.heard.text } } : entry
    );
}

/**
 * The words as said, for a line spoken in another language than English (its `english` is then a
 * translation). Missing or malformed: left out, so older files and rooms still open.
 */
export function parseHeard(value: unknown): Pick<LectureEntry, 'heard'> {
  if (!value || typeof value !== 'object') return {};
  const heard = (value as Record<string, unknown>).heard;
  if (!heard || typeof heard !== 'object') return {};
  const { lang, text } = heard as Record<string, unknown>;
  if (typeof lang !== 'string' || !(ROOM_LANGUAGES as readonly string[]).includes(lang)) return {};
  if (typeof text !== 'string') return {};
  const words = text.trim().slice(0, 500);
  return words ? { heard: { lang: lang as LanguageCode, text: words } } : {};
}

/** The name of the aside a line belongs to (folded away on screen), if any */
export function parseAside(value: unknown): Pick<LectureEntry, 'aside'> {
  if (!value || typeof value !== 'object') return {};
  const aside = (value as Record<string, unknown>).aside;
  if (typeof aside !== 'string') return {};
  const label = aside.replace(/\s+/g, ' ').trim().slice(0, MAX_ASIDE_LABEL_CHARS);
  return label ? { aside: label } : {};
}

const MAX_MIC_OFF_MARKERS = 20;

function isTime(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= 8.64e15;
}

/**
 * A spoken line's optional confidence (0 to 1), volume (dBFS, -100 to 0) and mic-off markers.
 * Anything missing or malformed is left out, so older files without them still open.
 */
export function parseLineHints(value: unknown): Pick<LectureEntry, 'confidence' | 'volumeDb' | 'micOffBefore'> {
  if (!value || typeof value !== 'object') return {};
  const input = value as Record<string, unknown>;
  const hints: Pick<LectureEntry, 'confidence' | 'volumeDb' | 'micOffBefore'> = {};
  const { confidence, volumeDb, micOffBefore } = input;
  if (Array.isArray(micOffBefore)) {
    const markers: MicOffMarker[] = [];
    for (const raw of micOffBefore.slice(0, MAX_MIC_OFF_MARKERS)) {
      if (!raw || typeof raw !== 'object') continue;
      const { kind, from, to } = raw as Record<string, unknown>;
      if ((kind === 'paused' || kind === 'silent') && isTime(from) && isTime(to) && to >= from)
        markers.push({ kind, from, to });
    }
    if (markers.length) hints.micOffBefore = markers;
  }
  if (typeof confidence === 'number' && Number.isFinite(confidence) && confidence > 0 && confidence <= 1)
    hints.confidence = Math.round(confidence * 1000) / 1000;
  if (typeof volumeDb === 'number' && Number.isFinite(volumeDb) && volumeDb >= -100 && volumeDb <= 0)
    hints.volumeDb = Math.round(volumeDb);
  return hints;
}

/** A lecture summary from a room update or a file; anything malformed is an error. */
export function parseSummary(value: unknown): LectureSummary {
  const input = record(value);
  const english = boundedText(input.english, MAX_SUMMARY_CHARS).trim();
  const { createdAt, lineCount } = input;
  if (
    !english ||
    typeof createdAt !== 'number' ||
    !Number.isFinite(createdAt) ||
    Math.abs(createdAt) > 8.64e15 ||
    typeof lineCount !== 'number' ||
    !Number.isInteger(lineCount) ||
    lineCount < 0
  )
    throw new Error('Invalid lecture summary.');
  const translations: LectureSummary['translations'] = {};
  const rawTranslations = record(input.translations ?? {});
  for (const code of ROOM_LANGUAGES) {
    const text = rawTranslations[code];
    if (text !== undefined) translations[code] = boundedText(text, MAX_SUMMARY_CHARS * 3);
  }
  return { english, createdAt, lineCount, translations };
}

export function parsePatch(value: unknown): RoomPatch {
  const input = record(value);
  if (
    !Array.isArray(input.removedIds) ||
    input.removedIds.length > MAX_ROOM_ENTRIES ||
    input.removedIds.some((id) => typeof id !== 'string' || id.length > 100) ||
    typeof input.isListening !== 'boolean'
  )
    throw new Error('Invalid room update.');
  return {
    reset: input.reset === true,
    entries: parseEntries(input.entries),
    removedIds: input.removedIds,
    selectedLangs: parseLanguages(input.selectedLangs),
    interim: boundedText(input.interim, 2000),
    liveTranslations: parseTranslations(input.liveTranslations),
    isListening: input.isListening,
    ...('summary' in input ? { summary: input.summary === null ? null : parseSummary(input.summary) } : {}),
  };
}

export function applyPatch<T extends LectureState>(state: T, patch: RoomPatch): T {
  const removed = new Set(patch.removedIds);
  const entries = new Map(
    (patch.reset ? [] : state.entries).filter((entry) => !removed.has(entry.id)).map((entry) => [entry.id, entry])
  );
  for (const entry of patch.entries) entries.set(entry.id, entry);
  if (entries.size > MAX_ROOM_ENTRIES)
    throw new Error(`Room limit reached (${MAX_ROOM_ENTRIES} lines). Export and clear to continue.`);
  const { removedIds: _, reset: __, ...rest } = patch;
  return { ...state, ...rest, entries: [...entries.values()] };
}

/** A lecture file's optional list of student links (teacher exports from a room only) */
export interface LectureFileLinks {
  studentLinks?: RoomAlias[];
}

/** What a lecture file holds */
export type LectureFile = Pick<LectureState, 'entries' | 'selectedLangs' | 'summary'> & LectureFileLinks;

// Portable data only: never export the teacher credential or a live room identity. Student link
// codes are not secret: students already have them.
export function roomJson(state: LectureFile): string {
  const file = {
    format: 'overheard-lecture',
    version: 1,
    // At the top, so anyone opening the file sees what the lecture was about first
    ...(state.summary ? { summary: state.summary } : {}),
    exportedAt: new Date().toISOString(),
    selectedLangs: state.selectedLangs,
    ...(state.studentLinks?.length ? { studentLinks: state.studentLinks } : {}),
    entries: state.entries,
  };
  const pretty = JSON.stringify(file, null, 2);
  if (new TextEncoder().encode(pretty).length <= MAX_ROOM_FILE_BYTES) return pretty;
  const compact = JSON.stringify(file);
  if (new TextEncoder().encode(compact).length <= MAX_ROOM_FILE_BYTES) return compact;
  throw new Error('This lecture exceeds the 8 MB file limit. Your transcript is still open.');
}

export function parseRoomJson(text: string): Pick<LectureState, 'entries' | 'selectedLangs'> &
  Required<LectureFileLinks> & {
    summary: LectureSummary | null;
  } {
  if (new TextEncoder().encode(text).length > MAX_ROOM_FILE_BYTES)
    throw new Error('Room file is too large (8 MB maximum).');
  const input = record(JSON.parse(text));
  if (input.format !== 'overheard-lecture' || input.version !== 1)
    throw new Error('Choose an OverHeard lecture JSON file (version 1).');
  return {
    entries: parseEntries(input.entries, 'file'),
    selectedLangs: parseLanguages(input.selectedLangs),
    // Files from before summaries have none
    summary: input.summary === undefined || input.summary === null ? null : parseSummary(input.summary),
    // Files from before student links, and files saved without a room, have none
    studentLinks: parseStudentLinks(input.studentLinks),
  };
}
