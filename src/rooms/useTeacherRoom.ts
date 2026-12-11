import { useCallback, useEffect, useRef, useState } from 'react';
import {
  normalizePin,
  normalizeRoomCode,
  roomCodeProblem,
  validPin,
  type LectureState,
  type RoomAlias,
  type RoomEndResponse,
  type RoomPatch,
  type RoomPublishResponse,
  type RoomReaders,
  type RoomRejoinResponse,
  type StudentLimit,
} from './protocol';

import { recordRoomHistory } from './roomHistory';
import { roomCodeProblemText } from './roomCodeText';
import { ui, uiPlural } from '../i18n/ui';

const STORAGE_KEY = 'overheard.teacherRoom';
const RETRY_DELAYS_MS = [500, 1000] as const;

interface Credential {
  code: string;
  token: string;
}
type FailedAction = { kind: 'create' | 'rejoin'; code: string; pin: string };
type RoomRequestError = Error & { status?: number; retryable?: boolean };

function loadCredential(): Credential | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
    return value && typeof value.code === 'string' && typeof value.token === 'string' ? value : null;
  } catch {
    return null;
  }
}

/** This tab still holds a teacher room (it survives a refresh, not a closed tab) */
export function hasTeacherRoomInThisTab(): boolean {
  return loadCredential() !== null;
}

function createRequestSignal(timeoutMs: number): { signal: AbortSignal; cleanup: () => void } {
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    return { signal: AbortSignal.timeout(timeoutMs), cleanup: () => {} };
  }
  const controller = new AbortController();
  const timer = window.setTimeout(
    () => controller.abort(new DOMException('Request timed out', 'TimeoutError')),
    timeoutMs
  );
  return { signal: controller.signal, cleanup: () => window.clearTimeout(timer) };
}

function isTransientRoomError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as RoomRequestError;
  if (err.retryable === true) return true;
  if (typeof err.status === 'number') return [502, 503, 504].includes(err.status);
  if (error instanceof TypeError) return true;
  if (error instanceof Error) {
    return (
      error.name === 'TimeoutError' ||
      error.name === 'AbortError' ||
      /failed to fetch|load failed|networkerror|network request failed/i.test(error.message)
    );
  }
  return false;
}

function formatRoomError(error: unknown, fallback: string): string {
  const err = error as RoomRequestError | undefined;
  if (typeof err?.status === 'number') {
    if ([502, 503, 504].includes(err.status)) {
      return ui('useTeacherRoom.theOverheardServerIsTemporarily');
    }
    return err.message || fallback;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return ui('useTeacherRoom.youAppearToBeOffline');
  }
  if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
    return ui('useTeacherRoom.theServerTookTooLong');
  }
  if (isTransientRoomError(error)) {
    return ui('useTeacherRoom.couldNotReachTheOverheard');
  }
  return error instanceof Error && error.message ? error.message : fallback;
}

async function request(path: string, method: string, body?: unknown, token?: string) {
  const { signal, cleanup } = createRequestSignal(15_000);
  try {
    const response = await fetch(`/api/rooms${path}`, {
      method,
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
    let data: { error?: unknown } | null = null;
    if (typeof response.text === 'function') {
      const raw = await response.text();
      if (raw) {
        try {
          data = JSON.parse(raw) as { error?: unknown };
        } catch {
          data = null;
        }
      }
    } else if (typeof response.json === 'function') {
      try {
        data = (await response.json()) as { error?: unknown };
      } catch {
        data = null;
      }
    }
    if (!response.ok) {
      const serverMsg = typeof data?.error === 'string' && data.error.trim() ? data.error : '';
      const error: RoomRequestError = Object.assign(
        new Error(serverMsg || `Room request failed (HTTP ${response.status}).`),
        {
          status: response.status,
          retryable: [502, 503, 504].includes(response.status),
        }
      );
      throw error;
    }
    if (data === null) {
      const error: RoomRequestError = Object.assign(new Error('Unexpected response from server.'), { retryable: true });
      throw error;
    }
    return data;
  } finally {
    cleanup();
  }
}

export function useTeacherRoom(
  state: LectureState,
  onRestore?: (restored: Pick<LectureState, 'entries' | 'selectedLangs' | 'summary'>) => void
) {
  const latest = useRef(state);
  latest.current = state;
  const [room, setRoom] = useState<Credential | null>(loadCredential);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [canRetry, setCanRetry] = useState(false);
  // Extra student links for this room, each with a limit (the server keeps the real list)
  const [aliases, setAliases] = useState<RoomAlias[]>([]);
  const [aliasStatus, setAliasStatus] = useState('');
  // Student pages connected now and at most, from the server's answer to each update (≤10 s old)
  const [readers, setReaders] = useState<RoomReaders | null>(null);
  const awaitingRestoreRef = useRef(false);
  const rejoinedBaselineRef = useRef<{ token: string; state: LectureState } | null>(null);
  const lastFailedActionRef = useRef<FailedAction | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    try {
      if (room) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(room));
      else sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      /* in-memory room still works */
    }
    if (room?.code) recordRoomHistory(room.code);
  }, [room]);

  // Load this room's student links after create, rejoin or a reload of this tab
  useEffect(() => {
    setAliases([]);
    setAliasStatus('');
    if (!room) return;
    let current = true;
    void request(`/${room.code}/aliases`, 'GET', undefined, room.token).then(
      (data) => {
        if (current) setAliases(((data as { aliases?: RoomAlias[] }).aliases ?? []).slice());
      },
      () => {
        /* The list stays empty; adding a link still works */
      }
    );
    return () => {
      current = false;
    };
  }, [room]);

  const addAlias = useCallback(
    async (code: string, limit: StudentLimit) => {
      if (!room) return false;
      const clean = normalizeRoomCode(code);
      const problem = roomCodeProblem(clean);
      if (problem) {
        setAliasStatus(roomCodeProblemText(problem));
        return false;
      }
      setAliasStatus('');
      try {
        const data = (await request(`/${room.code}/aliases`, 'POST', { code: clean, limit }, room.token)) as {
          aliases: RoomAlias[];
        };
        if (mountedRef.current) setAliases(data.aliases);
        return true;
      } catch (error) {
        if (mountedRef.current) setAliasStatus(formatRoomError(error, ui('useTeacherRoom.couldNotAddTheStudent')));
        return false;
      }
    },
    [room]
  );

  const removeAlias = useCallback(
    async (code: string) => {
      if (!room) return;
      setAliasStatus('');
      try {
        const data = (await request(
          `/${room.code}/aliases/${encodeURIComponent(code)}`,
          'DELETE',
          undefined,
          room.token
        )) as { aliases: RoomAlias[] };
        if (mountedRef.current) setAliases(data.aliases);
      } catch (error) {
        if (mountedRef.current) setAliasStatus(formatRoomError(error, ui('useTeacherRoom.couldNotRemoveTheStudent')));
      }
    },
    [room]
  );

  useEffect(() => {
    setReaders(null);
    if (!room) return;
    let disposed = false;
    let previous: LectureState | null =
      rejoinedBaselineRef.current?.token === room.token ? rejoinedBaselineRef.current.state : null;
    rejoinedBaselineRef.current = null;
    let lastSent = 0;
    let pending = false;
    let retryAt = 0;
    const sync = async () => {
      if (pending || disposed || Date.now() < retryAt) return;
      const current = latest.current;
      if (awaitingRestoreRef.current) {
        if (current.entries.length === 0) return;
        awaitingRestoreRef.current = false;
      }
      if (
        previous &&
        previous.entries === current.entries &&
        previous.selectedLangs === current.selectedLangs &&
        previous.interim === current.interim &&
        previous.liveTranslations === current.liveTranslations &&
        previous.isListening === current.isListening &&
        (previous.summary ?? null) === (current.summary ?? null) &&
        Date.now() - lastSent < 10_000
      )
        return;
      const old = new Map(previous?.entries.map((entry) => [entry.id, entry]));
      const ids = new Set(current.entries.map((entry) => entry.id));
      const { summary, ...rest } = current;
      const patch: RoomPatch = {
        ...rest,
        reset: !previous,
        entries: current.entries.filter((entry) => old.get(entry.id) !== entry),
        removedIds: [...old.keys()].filter((id) => !ids.has(id)),
        // The summary goes out only when it changed, not with every update
        ...(!previous || (previous.summary ?? null) !== (summary ?? null) ? { summary: summary ?? null } : {}),
      };
      pending = true;
      try {
        const data = (await request(`/${room.code}`, 'PUT', patch, room.token)) as Partial<RoomPublishResponse>;
        if (!disposed) {
          if (data.readers) setReaders(data.readers);
          previous = current;
          lastSent = Date.now();
          setStatus(ui('useTeacherRoom.sharingLive'));
          setUnavailable(false);
        }
      } catch (error) {
        retryAt = Date.now() + 3000;
        if (!disposed) {
          const fatal = [403, 404, 410].includes((error as { status?: number }).status ?? 0);
          setUnavailable(fatal);
          setStatus(
            fatal
              ? formatRoomError(error, ui('useTeacherRoom.thisRoomIsNoLonger'))
              : ui('useTeacherRoom.connectionInterruptedRetrying')
          );
          if (fatal) disposed = true;
        }
      } finally {
        pending = false;
      }
    };
    // Closing or reloading this tab tells the server right away. keepalive lets the request outlive
    // the page. The server waits a few seconds, and the next update from this teacher cancels it.
    const onPageHide = () => {
      if (disposed) return;
      void fetch(`/api/rooms/${room.code}/leave`, {
        method: 'POST',
        keepalive: true,
        headers: { Authorization: `Bearer ${room.token}` },
      }).catch(() => {
        /* The server still notices within a minute when updates stop. */
      });
    };
    // Back/Forward can restore this page as it was: send an update now instead of in up to 10 s
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      lastSent = 0;
      void sync();
    };
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onPageShow);
    void sync();
    const timer = window.setInterval(() => void sync(), 300);
    return () => {
      disposed = true;
      window.clearInterval(timer);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, [room]);

  const requestWithRetry = useCallback(async (path: string, method: string, body?: unknown, token?: string) => {
    let attempt = 0;
    while (true) {
      try {
        return await request(path, method, body, token);
      } catch (error) {
        if (!isTransientRoomError(error) || attempt >= RETRY_DELAYS_MS.length) {
          throw error;
        }
        const delayMs = RETRY_DELAYS_MS[attempt];
        attempt += 1;
        if (mountedRef.current) {
          setStatus(
            ui('useTeacherRoom.connectionInterruptedRetryingAttemptLength', { attempt, length: RETRY_DELAYS_MS.length })
          );
        }
        await new Promise<void>((resolve) => window.setTimeout(resolve, delayMs));
        if (!mountedRef.current) throw error;
      }
    }
  }, []);

  const clearRetry = useCallback(() => {
    lastFailedActionRef.current = null;
    setCanRetry(false);
  }, []);

  const rejoin = useCallback(
    async (code: string, pin: string, options?: { afterConflict?: boolean }) => {
      const cleanCode = normalizeRoomCode(code);
      clearRetry();
      if (!cleanCode) {
        setStatus(ui('useTeacherRoom.enterTheRoomCodeYou'));
        return;
      }
      const problem = roomCodeProblem(cleanCode);
      if (problem) {
        setStatus(roomCodeProblemText(problem));
        return;
      }
      const cleanPin = normalizePin(pin);
      if (!validPin(cleanPin)) {
        setStatus(ui('useTeacherRoom.enterTheRoomPin420'));
        return;
      }
      setBusy(true);
      setStatus('');
      try {
        const result = (await requestWithRetry(`/${encodeURIComponent(cleanCode)}/rejoin`, 'POST', {
          pin: cleanPin,
        })) as RoomRejoinResponse;
        if (!mountedRef.current) return;
        const localEmpty = latest.current.entries.length === 0;
        if (localEmpty && (result.snapshot.entries.length > 0 || result.snapshot.selectedLangs.length > 0)) {
          awaitingRestoreRef.current = result.snapshot.entries.length > 0;
          rejoinedBaselineRef.current = {
            token: result.token,
            state: {
              entries: result.snapshot.entries,
              selectedLangs: result.snapshot.selectedLangs,
              interim: '',
              liveTranslations: {},
              isListening: false,
              summary: result.snapshot.summary ?? null,
            },
          };
          onRestore?.({
            entries: result.snapshot.entries,
            selectedLangs: result.snapshot.selectedLangs,
            summary: result.snapshot.summary ?? null,
          });
        } else {
          awaitingRestoreRef.current = false;
          rejoinedBaselineRef.current = null;
        }
        setRoom({ code: result.code, token: result.token });
        setUnavailable(false);
        setStatus(ui('useTeacherRoom.rejoining'));
      } catch (error) {
        if (!mountedRef.current) return;
        if (isTransientRoomError(error)) {
          lastFailedActionRef.current = { kind: 'rejoin', code, pin };
          setCanRetry(true);
        }
        setStatus(
          options?.afterConflict && (error as RoomRequestError).status === 403
            ? ui('useTeacherRoom.thatRoomCodeIsAlready')
            : formatRoomError(error, ui('useTeacherRoom.couldNotRejoinRoom'))
        );
      } finally {
        if (mountedRef.current) setBusy(false);
      }
    },
    [clearRetry, onRestore, requestWithRetry]
  );

  const create = useCallback(
    async (code: string, pin: string) => {
      const cleanPin = normalizePin(pin);
      clearRetry();
      const problem = code.trim() ? roomCodeProblem(code) : null;
      if (problem) {
        setStatus(roomCodeProblemText(problem));
        return;
      }
      if (!validPin(cleanPin)) {
        setStatus(ui('useTeacherRoom.enterARoomPin420'));
        return;
      }
      awaitingRestoreRef.current = false;
      rejoinedBaselineRef.current = null;
      setBusy(true);
      setStatus('');
      try {
        const result = (await requestWithRetry('', 'POST', {
          code: code.trim() || undefined,
          pin: cleanPin,
        })) as Credential;
        if (!mountedRef.current) return;
        setRoom(result);
        setUnavailable(false);
        setStatus(ui('useTeacherRoom.connecting'));
      } catch (error) {
        if (!mountedRef.current) return;
        // A class code reused every day: if the room still exists, reopen it with the same PIN
        if ((error as RoomRequestError).status === 409 && code.trim()) {
          setBusy(false);
          await rejoin(code, pin, { afterConflict: true });
          return;
        }
        if (isTransientRoomError(error)) {
          lastFailedActionRef.current = { kind: 'create', code, pin };
          setCanRetry(true);
        }
        setStatus(formatRoomError(error, ui('useTeacherRoom.couldNotCreateRoom')));
      } finally {
        if (mountedRef.current) setBusy(false);
      }
    },
    [clearRetry, rejoin, requestWithRetry]
  );

  const retryLast = useCallback(async () => {
    const action = lastFailedActionRef.current;
    if (!action || busy) return;
    if (action.kind === 'create') {
      await create(action.code, action.pin);
    } else {
      await rejoin(action.code, action.pin);
    }
  }, [busy, create, rejoin]);

  const end = useCallback(async () => {
    if (!room) return;
    setBusy(true);
    try {
      const data = unavailable
        ? null
        : ((await requestWithRetry(`/${room.code}`, 'DELETE', undefined, room.token)) as Partial<RoomEndResponse>);
      awaitingRestoreRef.current = false;
      rejoinedBaselineRef.current = null;
      clearRetry();
      setRoom(null);
      // A first end-of-lecture summary: how many students joined, and the most at once
      const summary = data?.readers;
      setStatus(
        summary && typeof summary.peak === 'number' && typeof summary.joined === 'number'
          ? uiPlural('useTeacherRoom.roomEndedJoined', summary.joined, { code: room.code, peak: summary.peak })
          : ''
      );
      setUnavailable(false);
    } catch (error) {
      if (mountedRef.current) setStatus(formatRoomError(error, ui('useTeacherRoom.couldNotEndRoom')));
    } finally {
      if (mountedRef.current) setBusy(false);
    }
  }, [clearRetry, requestWithRetry, room, unavailable]);

  return {
    room,
    status,
    busy,
    unavailable,
    canRetry,
    create,
    rejoin,
    end,
    retryLast,
    clearRetry,
    aliases,
    aliasStatus,
    addAlias,
    removeAlias,
    readers,
  };
}
