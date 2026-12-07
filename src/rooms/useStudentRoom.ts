import { useEffect, useState } from 'react';
import { applyPatch, isStudentLimit, type RoomSnapshot, type StudentLimit } from './protocol';
import type { PageTextKey } from './pageText';
import { loadReaderId } from './readerId';
import { rememberLinkLimit } from './offlineLecture';

/** How often a student page checks whether the teacher has opened the room, at first. */
export const ROOM_WAIT_POLL_MS = 4000;
const MINUTE = 60_000;

/**
 * How long a waiting page waits before its next check, by how long it has been waiting; null means
 * stop checking. A student who opens the link just before class joins within seconds; a Chromebook
 * left open after school checks every 2 minutes for a while and then stops for the night.
 * Teachers reuse one room code every class, so stopping never retires the link: a reload, a fresh
 * visit, or coming back to a hidden tab starts this schedule again.
 */
export function waitPollDelay(waitedMs: number): number | null {
  if (waitedMs < 10 * MINUTE) return ROOM_WAIT_POLL_MS;
  if (waitedMs < 60 * MINUTE) return 30_000;
  if (waitedMs < 3 * 60 * MINUTE) return 2 * MINUTE;
  return null;
}

const pageHidden = () => typeof document !== 'undefined' && document.visibilityState === 'hidden';

/** Which message to show, not its wording, so it follows the page language. */
export type StudentRoomNotice = Extract<
  PageTextKey,
  'connecting' | 'waitingForRoom' | 'connectionLost' | 'streamUnreadable' | 'updateUnreadable'
>;

export function useStudentRoom(code: string) {
  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null);
  const [connected, setConnected] = useState(false);
  const [waiting, setWaiting] = useState(false);
  // Waited so long that the page stopped checking (see waitPollDelay)
  const [stoppedChecking, setStoppedChecking] = useState(false);
  const [error, setError] = useState<StudentRoomNotice | null>('connecting');
  // What the teacher allows on the link this page joined (the server says, before the first
  // snapshot). Read by every part of the page that translates or reads aloud.
  const [limit, setLimit] = useState<StudentLimit>('full');
  // Bumped to open a fresh event stream once the room exists again
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let disposed = false;
    let pollTimer: ReturnType<typeof setTimeout> | undefined;
    const path = `/api/rooms/${encodeURIComponent(code)}`;
    const events = new EventSource(`${path}/events?reader=${encodeURIComponent(loadReaderId())}`);
    const accept = () => {
      setConnected(true);
      setWaiting(false);
      setError(null);
    };

    // The room is not open yet (the student link was posted ahead of class) or it ended and the
    // teacher will reopen the same code next class: keep checking with a cheap status request,
    // less and less often (waitPollDelay), and never while the tab is hidden.
    let waitingNow = false;
    let waitStart = 0;
    const check = () => {
      void fetch(path, { cache: 'no-store' }).then(
        (response) => {
          if (disposed) return;
          if (response.ok) setAttempt((value) => value + 1);
          else schedule();
        },
        () => {
          if (!disposed) schedule();
        }
      );
    };
    const schedule = () => {
      clearTimeout(pollTimer);
      // A hidden tab waits for the student to come back (onVisible)
      if (pageHidden()) return;
      const delay = waitPollDelay(Date.now() - waitStart);
      if (delay === null) setStoppedChecking(true);
      else pollTimer = setTimeout(check, delay);
    };
    const waitForTeacher = () => {
      events.close();
      setConnected(false);
      setWaiting(true);
      setError('waitingForRoom');
      setStoppedChecking(false);
      waitingNow = true;
      waitStart = Date.now();
      schedule();
    };
    // Back on the page (say, a Chromebook opened the next morning): check now and start over
    const onVisible = () => {
      if (disposed || !waitingNow || pageHidden()) return;
      clearTimeout(pollTimer);
      waitStart = Date.now();
      setStoppedChecking(false);
      check();
    };
    document.addEventListener('visibilitychange', onVisible);

    events.addEventListener('access', (event) => {
      if (disposed) return;
      try {
        const value = JSON.parse((event as MessageEvent).data)?.limit;
        if (isStudentLimit(value)) {
          setLimit(value);
          // So a saved lecture opened on this link after the room is gone keeps the same limit
          rememberLinkLimit(code, value);
        }
      } catch {
        /* Keep the last limit this link was given */
      }
    });
    events.addEventListener('snapshot', (event) => {
      if (disposed) return;
      try {
        setSnapshot(JSON.parse((event as MessageEvent).data));
        accept();
      } catch {
        setError('streamUnreadable');
      }
    });
    events.addEventListener('patch', (event) => {
      if (disposed) return;
      try {
        const patch = JSON.parse((event as MessageEvent).data);
        setSnapshot((previous) =>
          previous && patch.revision > previous.revision
            ? { ...applyPatch(previous, patch), revision: patch.revision, teacherOnline: true, ended: false }
            : previous
        );
        accept();
      } catch {
        setError('updateUnreadable');
      }
    });
    events.addEventListener('expired', () => {
      if (!disposed) waitForTeacher();
    });
    events.onerror = () => {
      if (disposed) return;
      setConnected(false);
      setError('connectionLost');
      void fetch(path, { cache: 'no-store', signal: AbortSignal.timeout(10_000) })
        .then((response) => {
          if (disposed) return;
          if (response.status === 404) waitForTeacher();
          // A refused stream (e.g. the room was full) is not retried by EventSource itself
          else if (events.readyState === 2 /* CLOSED */) {
            pollTimer = setTimeout(() => {
              if (!disposed) setAttempt((value) => value + 1);
            }, ROOM_WAIT_POLL_MS);
          }
        })
        .catch(() => {
          /* EventSource will reconnect and receive a fresh snapshot. */
        });
    };
    return () => {
      disposed = true;
      clearTimeout(pollTimer);
      document.removeEventListener('visibilitychange', onVisible);
      events.close();
    };
  }, [code, attempt]);
  return { snapshot, connected, error, waiting, stoppedChecking, limit };
}
