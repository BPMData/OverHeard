/**
 * The guided tour runs by itself once per browser: on the first visit to the teacher page, and on
 * the first visit to a student page. After that it only runs when someone asks for it again, from
 * Settings or the Guide.
 */
export type TourKind = 'teacher' | 'student';

/**
 * Bump the version to show everyone a tour again after it changes a lot. v2 (Dec 2026) is the tour
 * in Bryan's own words: people who saw the v1 tour get it once more.
 */
export const TOUR_STORAGE_KEYS: Record<TourKind, string> = {
  teacher: 'overheard.tour.teacher.v2',
  student: 'overheard.tour.student.v2',
};

/** Keys from earlier tour versions, cleared once the current tour is seen */
export const OLD_TOUR_STORAGE_KEYS: Record<TourKind, readonly string[]> = {
  teacher: ['overheard.tour.teacher.v1'],
  student: ['overheard.tour.student.v1'],
};

export const TOUR_REPLAY_EVENT = 'overheard:tour-replay';

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem' | 'removeItem'>;

function defaultStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function hasSeenTour(kind: TourKind, storage: Storage | null = defaultStorage()): boolean {
  try {
    return storage?.getItem(TOUR_STORAGE_KEYS[kind]) != null;
  } catch {
    // Storage that can't be read can't be written either, so the tour would show on every visit
    return true;
  }
}

export function markTourSeen(kind: TourKind, storage: Storage | null = defaultStorage()): void {
  try {
    storage?.setItem(TOUR_STORAGE_KEYS[kind], new Date().toISOString());
    for (const key of OLD_TOUR_STORAGE_KEYS[kind]) storage?.removeItem(key);
  } catch {
    /* Private mode or full storage: the tour may show again next visit */
  }
}

export function forgetTour(kind: TourKind, storage: Storage | null = defaultStorage()): void {
  try {
    storage?.removeItem(TOUR_STORAGE_KEYS[kind]);
  } catch {
    /* Nothing to forget */
  }
}

interface AutoStartEnv {
  storage?: Storage | null;
  /** Browser automation (Playwright) sets navigator.webdriver; tests should not meet the tour */
  automated?: boolean;
}

/** Whether the tour should start by itself on this page load. */
export function shouldAutoStartTour(kind: TourKind, env: AutoStartEnv = {}): boolean {
  const automated =
    env.automated ?? ((typeof navigator !== 'undefined' && navigator.webdriver === true) || !!import.meta.env?.VITEST);
  if (automated) return false;
  return !hasSeenTour(kind, env.storage === undefined ? defaultStorage() : env.storage);
}

interface ReplayRequest {
  kind: TourKind;
  afterModalClose: boolean;
}

/**
 * Start the tour again (the Replay tour buttons in Settings and the Guide). From inside a modal,
 * close it first and pass `afterModalClose`: closing a modal steps browser history back, and the
 * tour waits for that step so it doesn't take it as the Back button closing the tour.
 */
export function requestTourReplay(kind: TourKind, options: { afterModalClose?: boolean } = {}): void {
  const detail: ReplayRequest = { kind, afterModalClose: !!options.afterModalClose };
  window.dispatchEvent(new CustomEvent(TOUR_REPLAY_EVENT, { detail }));
}

/** Calls the listener for each replay request of this kind, after the modal it came from has closed. */
export function onTourReplay(kind: TourKind, listener: () => void): () => void {
  let cancelWait: (() => void) | null = null;
  const handle = (event: Event) => {
    const detail = (event as CustomEvent<ReplayRequest>).detail;
    if (detail?.kind !== kind) return;
    cancelWait?.();
    cancelWait = null;
    if (!detail.afterModalClose) return listener();
    const go = () => {
      cancelWait?.();
      cancelWait = null;
      listener();
    };
    const timer = window.setTimeout(go, 400);
    // The modal's own history step arrives as popstate; start just after it
    const onPop = () => window.setTimeout(go, 0);
    window.addEventListener('popstate', onPop, { once: true });
    cancelWait = () => {
      window.clearTimeout(timer);
      window.removeEventListener('popstate', onPop);
    };
  };
  window.addEventListener(TOUR_REPLAY_EVENT, handle);
  return () => {
    cancelWait?.();
    window.removeEventListener(TOUR_REPLAY_EVENT, handle);
  };
}
