// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  TOUR_REPLAY_EVENT,
  TOUR_STORAGE_KEYS,
  forgetTour,
  hasSeenTour,
  markTourSeen,
  onTourReplay,
  requestTourReplay,
  shouldAutoStartTour,
} from './tourStorage';

function memoryStorage() {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
    items,
  };
}

const brokenStorage = {
  getItem: () => {
    throw new Error('blocked');
  },
  setItem: () => {
    throw new Error('blocked');
  },
  removeItem: () => {
    throw new Error('blocked');
  },
};

afterEach(() => {
  vi.useRealTimers();
});

describe('run once', () => {
  it('starts by itself on the first visit only, separately for teachers and students', () => {
    const storage = memoryStorage();
    expect(shouldAutoStartTour('teacher', { storage, automated: false })).toBe(true);
    markTourSeen('teacher', storage);
    expect(shouldAutoStartTour('teacher', { storage, automated: false })).toBe(false);
    expect(shouldAutoStartTour('student', { storage, automated: false })).toBe(true);
    expect(storage.items.has(TOUR_STORAGE_KEYS.teacher)).toBe(true);
  });

  it('shows the new tour once to people who saw the old one, then clears the old key', () => {
    const storage = memoryStorage();
    storage.setItem('overheard.tour.teacher.v1', '2026-12-07T12:00:00.000Z');
    storage.setItem('overheard.tour.student.v1', '2026-12-07T12:00:00.000Z');
    expect(shouldAutoStartTour('teacher', { storage, automated: false })).toBe(true);
    expect(shouldAutoStartTour('student', { storage, automated: false })).toBe(true);
    markTourSeen('teacher', storage);
    expect(shouldAutoStartTour('teacher', { storage, automated: false })).toBe(false);
    expect(storage.items.has('overheard.tour.teacher.v1')).toBe(false);
    // The student page keeps its own record
    expect(storage.items.has('overheard.tour.student.v1')).toBe(true);
  });

  it('starts again after it is forgotten', () => {
    const storage = memoryStorage();
    markTourSeen('student', storage);
    forgetTour('student', storage);
    expect(hasSeenTour('student', storage)).toBe(false);
  });

  it('never starts by itself in automated browsers or tests', () => {
    expect(shouldAutoStartTour('teacher', { storage: memoryStorage(), automated: true })).toBe(false);
    // Vitest itself counts as automated when nothing is passed
    expect(shouldAutoStartTour('teacher', { storage: memoryStorage() })).toBe(false);
  });

  it("doesn't show on every visit when storage is blocked", () => {
    expect(hasSeenTour('teacher', brokenStorage)).toBe(true);
    expect(shouldAutoStartTour('teacher', { storage: brokenStorage, automated: false })).toBe(false);
    expect(() => markTourSeen('teacher', brokenStorage)).not.toThrow();
    expect(() => forgetTour('teacher', brokenStorage)).not.toThrow();
  });
});

describe('replay requests', () => {
  it('reach only listeners for the same tour', () => {
    const teacher = vi.fn();
    const student = vi.fn();
    const offTeacher = onTourReplay('teacher', teacher);
    const offStudent = onTourReplay('student', student);
    requestTourReplay('teacher');
    expect(teacher).toHaveBeenCalledTimes(1);
    expect(student).not.toHaveBeenCalled();
    offTeacher();
    offStudent();
    requestTourReplay('teacher');
    expect(teacher).toHaveBeenCalledTimes(1);
  });

  it('wait for the closing modal to step history back first', () => {
    vi.useFakeTimers();
    const listener = vi.fn();
    const off = onTourReplay('teacher', listener);
    requestTourReplay('teacher', { afterModalClose: true });
    expect(listener).not.toHaveBeenCalled();
    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(listener).not.toHaveBeenCalled();
    vi.advanceTimersByTime(0);
    expect(listener).toHaveBeenCalledTimes(1);
    // The fallback timer was cancelled, so it doesn't start a second time
    vi.advanceTimersByTime(1000);
    expect(listener).toHaveBeenCalledTimes(1);
    off();
  });

  it('start anyway when no history step comes', () => {
    vi.useFakeTimers();
    const listener = vi.fn();
    const off = onTourReplay('student', listener);
    requestTourReplay('student', { afterModalClose: true });
    vi.advanceTimersByTime(399);
    expect(listener).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(listener).toHaveBeenCalledTimes(1);
    off();
  });

  it('use one window event', () => {
    const seen = vi.fn();
    window.addEventListener(TOUR_REPLAY_EVENT, seen);
    requestTourReplay('student');
    expect((seen.mock.calls[0][0] as CustomEvent).detail).toEqual({ kind: 'student', afterModalClose: false });
    window.removeEventListener(TOUR_REPLAY_EVENT, seen);
  });
});
