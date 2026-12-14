/**
 * Which button wears the breathing gold "click me" glow (.oh-beckon in src/index.css) in a lecture.
 * The glow walks a teacher through the click chain instead of sitting on every button at once:
 *
 * 1. No room yet: the button that creates a room (or the open form's Create button).
 * 2. Room made: Show join code and Start lecture glow together, each until it is clicked once.
 * 3. Lecture running: nothing glows, so nothing distracts mid-class.
 * 4. Lecture paused: Resume lecture glows (plus Show join code, if it was never opened).
 *
 * "Clicked once" is remembered per room for this page visit: a new room, or clearing the lecture,
 * starts the chain again.
 */

/** The key a lecture's start is remembered under: its room, or this device alone when there is none */
export const LOCAL_LECTURE = 'local';

export function lectureKey(roomCode: string | null): string {
  return roomCode ?? LOCAL_LECTURE;
}

export interface StartBeckonInput {
  /** Rooms need the server, so offline a lecture runs on this device alone */
  online: boolean;
  roomCode: string | null;
  listening: boolean;
  /** The room (lectureKey) whose Start lecture was last clicked */
  startClickedFor: string | null;
  /** The room (lectureKey) the lecture last listened in */
  listenedFor: string | null;
}

export interface StartBeckon {
  /** Start lecture shows as Resume lecture: it ran in this room and is now paused */
  paused: boolean;
  glow: boolean;
}

export function startLectureBeckon({
  online,
  roomCode,
  listening,
  startClickedFor,
  listenedFor,
}: StartBeckonInput): StartBeckon {
  if (listening) return { paused: false, glow: false };
  const key = lectureKey(roomCode);
  const paused = listenedFor === key;
  if (paused) return { paused, glow: true };
  // Step 1 belongs to the room button, unless rooms can't be made (offline)
  const needsRoom = online && !roomCode;
  const startedHere = startClickedFor === key || listenedFor === key;
  return { paused, glow: !needsRoom && !startedHere };
}

/** The room button (Create student room, or Create room in the room bar) glows until a room exists */
export function createRoomBeckon({
  online,
  roomCode,
  listening,
  formOpen,
}: {
  online: boolean;
  roomCode: string | null;
  listening: boolean;
  /** While the Create/Rejoin form is open, its own Create button carries the glow instead */
  formOpen: boolean;
}): boolean {
  return online && !roomCode && !listening && !formOpen;
}

/** Show join code glows once a room exists, until it is opened once for that room */
export function showJoinBeckon({
  roomCode,
  listening,
  joinShownFor,
}: {
  roomCode: string | null;
  listening: boolean;
  joinShownFor: string | null;
}): boolean {
  return Boolean(roomCode) && !listening && joinShownFor !== roomCode;
}
