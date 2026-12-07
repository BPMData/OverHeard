import { useEffect, useState } from 'react';
import { applyPatch, isStudentLimit, type RoomSnapshot, type StudentLimit } from './protocol';
import type { PageTextKey } from './pageText';
import { loadReaderId } from './readerId';

/** How often a student page checks whether the teacher has opened the room. */
export const ROOM_WAIT_POLL_MS = 4000;

/** Which message to show, not its wording, so it follows the page language. */
export type StudentRoomNotice = Extract<
  PageTextKey,
  'connecting' | 'waitingForRoom' | 'connectionLost' | 'streamUnreadable' | 'updateUnreadable'
>;

export function useStudentRoom(code: string) {
  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null);
  const [connected, setConnected] = useState(false);
  const [waiting, setWaiting] = useState(false);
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

    // The room is not open yet (the student link was posted ahead of class) or it expired and
    // the teacher may reopen the same code: keep checking with a cheap status request.
    const waitForTeacher = () => {
      events.close();
      setConnected(false);
      setWaiting(true);
      setError('waitingForRoom');
      const poll = () => {
        pollTimer = setTimeout(() => {
          void fetch(path, { cache: 'no-store' }).then(
            (response) => {
              if (!disposed) {
                if (response.ok) setAttempt((value) => value + 1);
                else poll();
              }
            },
            () => {
              if (!disposed) poll();
            }
          );
        }, ROOM_WAIT_POLL_MS);
      };
      poll();
    };

    events.addEventListener('access', (event) => {
      if (disposed) return;
      try {
        const value = JSON.parse((event as MessageEvent).data)?.limit;
        if (isStudentLimit(value)) setLimit(value);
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
      events.close();
    };
  }, [code, attempt]);
  return { snapshot, connected, error, waiting, limit };
}
