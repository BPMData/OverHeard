import type { AppliedCleanup, LectureEntry } from '../conversation/lectureState';
import { parseAside, parseEntries } from '../rooms/protocol';
import type { LanguageCode } from '../types';

// The teacher's record of what the end-of-lecture cleanup changed, with what each line said
// before, so any change can be undone. It stays on this computer: lecture files, Drive saves and
// student pages get only the cleaned lecture.

export const CLEANUP_LOG_STORAGE_KEY = 'overheard.lectureCleanup';
/** Older runs fall off the log after this many */
const MAX_RUNS = 10;

export type CleanupChange =
  /** A line the cleanup removed, whole, so it can go back where it was */
  | { kind: 'drop'; entry: LectureEntry; restored?: boolean }
  /** A misheard line it corrected; `before` and `translations` are what it was */
  | {
      kind: 'fix';
      id: string;
      before: string;
      after: string;
      translations: Partial<Record<LanguageCode, string>>;
      edited?: boolean;
      restored?: boolean;
    }
  /** Lines it folded away as an aside */
  | { kind: 'aside'; label: string; ids: string[]; restored?: boolean };

export interface CleanupRun {
  createdAt: number;
  changes: CleanupChange[];
}

/** One run's log entries for the changes the cleanup made */
export function cleanupRun(applied: AppliedCleanup, createdAt = Date.now()): CleanupRun {
  return {
    createdAt,
    changes: [
      ...applied.asides.map((a): CleanupChange => ({ kind: 'aside', label: a.label, ids: a.ids })),
      ...applied.fixed.map(
        ({ before, after }): CleanupChange => ({
          kind: 'fix',
          id: before.id,
          before: before.english,
          after,
          translations: before.translations,
          ...(before.edited ? { edited: true } : {}),
        })
      ),
      ...applied.dropped.map((entry): CleanupChange => ({ kind: 'drop', entry })),
    ],
  };
}

/** Adds a run to the log, newest first */
export function addCleanupRun(runs: CleanupRun[], run: CleanupRun): CleanupRun[] {
  return run.changes.length ? [run, ...runs].slice(0, MAX_RUNS) : runs;
}

/** The log with one change marked as undone */
export function markRestored(runs: CleanupRun[], runIndex: number, changeIndex: number): CleanupRun[] {
  return runs.map((run, r) =>
    r !== runIndex
      ? run
      : {
          ...run,
          changes: run.changes.map((change, c) => (c === changeIndex ? { ...change, restored: true } : change)),
        }
  );
}

function strings(value: unknown): Partial<Record<LanguageCode, string>> {
  const out: Partial<Record<string, string>> = {};
  if (value && typeof value === 'object')
    for (const [key, text] of Object.entries(value)) if (typeof text === 'string') out[key] = text;
  return out as Partial<Record<LanguageCode, string>>;
}

function parseChange(value: unknown): CleanupChange | null {
  if (!value || typeof value !== 'object') return null;
  const item = value as Record<string, unknown>;
  const restored = item.restored === true ? { restored: true } : {};
  if (item.kind === 'drop') {
    try {
      const [entry] = parseEntries([item.entry], 'file');
      return entry ? { kind: 'drop', entry, ...restored } : null;
    } catch {
      return null;
    }
  }
  if (item.kind === 'fix' && typeof item.id === 'string' && typeof item.before === 'string') {
    if (typeof item.after !== 'string') return null;
    return {
      kind: 'fix',
      id: item.id,
      before: item.before,
      after: item.after,
      translations: strings(item.translations),
      ...(item.edited === true ? { edited: true } : {}),
      ...restored,
    };
  }
  if (item.kind === 'aside' && Array.isArray(item.ids)) {
    const { aside } = parseAside({ aside: item.label });
    const ids = item.ids.filter((id): id is string => typeof id === 'string');
    return aside && ids.length ? { kind: 'aside', label: aside, ids, ...restored } : null;
  }
  return null;
}

export function loadCleanupLog(): CleanupRun[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(CLEANUP_LOG_STORAGE_KEY) ?? '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, MAX_RUNS).flatMap((raw) => {
      if (!raw || typeof raw !== 'object' || typeof raw.createdAt !== 'number' || !Array.isArray(raw.changes))
        return [];
      const changes = (raw.changes as unknown[]).map(parseChange).filter((c): c is CleanupChange => c !== null);
      return changes.length ? [{ createdAt: raw.createdAt, changes }] : [];
    });
  } catch {
    return [];
  }
}

export function saveCleanupLog(runs: CleanupRun[]): void {
  try {
    if (runs.length) localStorage.setItem(CLEANUP_LOG_STORAGE_KEY, JSON.stringify(runs));
    else localStorage.removeItem(CLEANUP_LOG_STORAGE_KEY);
  } catch {
    /* Storage quota or private mode: the log still works until the page closes. */
  }
}
