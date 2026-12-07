import {
  isStudentLimit,
  normalizeRoomCode,
  type parseRoomJson,
  type RoomSnapshot,
  type StudentLimit,
} from './protocol';

/**
 * A saved lecture opened on a student link whose room has ended. The page shows it like an ended
 * room, offline, with the limit that link had in class.
 */
export type SavedLecture = ReturnType<typeof parseRoomJson>;

const LIMITS_KEY = 'overheard.linkLimits';
const MAX_REMEMBERED = 50;

function loadLimits(): Record<string, StudentLimit> {
  try {
    const raw = JSON.parse(localStorage.getItem(LIMITS_KEY) || '{}');
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  } catch {
    return {};
  }
}

/** Remembers the limit the server gave this device for a link, for when the room is gone. */
export function rememberLinkLimit(code: string, limit: StudentLimit) {
  try {
    const clean = normalizeRoomCode(code);
    const limits = loadLimits();
    if (limits[clean] === limit) return;
    delete limits[clean];
    // Newest last; drop the oldest past the cap
    const entries = [...Object.entries(limits), [clean, limit]].slice(-MAX_REMEMBERED);
    localStorage.setItem(LIMITS_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    /* Private mode or full storage: the link's ending still decides */
  }
}

export function rememberedLinkLimit(code: string): StudentLimit | null {
  const value = loadLimits()[normalizeRoomCode(code)];
  return isStudentLimit(value) ? value : null;
}

/** The limit a link's own name gives it: the -esl1, -esl2 and -esl3 endings the teacher panel fills in. */
export function limitFromCodeEnding(code: string): StudentLimit | null {
  const ending = /-esl([123])$/.exec(normalizeRoomCode(code))?.[1];
  return ending === '1' ? 'full' : ending === '2' ? 'listen-english' : ending === '3' ? 'english-only' : null;
}

/**
 * The limit for a saved lecture opened on a link whose room has ended, in this order: the link list
 * the teacher's file carries, what the server told this device for the link in class, the link's
 * -esl ending, and otherwise full (the room's own code). A nudge, not security, like the live limit.
 */
export function savedLectureLimit(code: string, lecture: Pick<SavedLecture, 'studentLinks'>): StudentLimit {
  const clean = normalizeRoomCode(code);
  return (
    lecture.studentLinks.find((link) => link.code === clean)?.limit ??
    rememberedLinkLimit(clean) ??
    limitFromCodeEnding(clean) ??
    'full'
  );
}

/** A saved lecture as an ended room's snapshot, so the student page shows it the usual way. */
export function savedLectureSnapshot(lecture: SavedLecture): RoomSnapshot {
  const { studentLinks: _, ...file } = lecture;
  return {
    ...file,
    interim: '',
    liveTranslations: {},
    isListening: false,
    revision: 0,
    teacherOnline: false,
    ended: true,
  };
}
