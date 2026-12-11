// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useLectureMode } from './useLectureMode';

class FakeRecognition {
  lang = '';
  continuous = false;
  interimResults = false;
  processLocally = false;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  onresult: ((event: unknown) => void) | null = null;
  start = vi.fn(() => this.onstart?.());
  stop = vi.fn();
  abort = vi.fn();
}

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('webkitSpeechRecognition', FakeRecognition);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('records a pause of the mic on the next line, with when it started and ended', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(1_000_000);
  const { result } = renderHook(() =>
    useLectureMode({
      active: true,
      selectedLangs: [],
      mtPreference: 'online',
      translate: async () => '',
      onPermissionDenied: vi.fn(),
    })
  );
  await act(async () => {
    result.current.start();
    await Promise.resolve();
  });
  expect(result.current.speech.isListening).toBe(true);
  act(() => result.current.addLine('before the pause'));
  vi.setSystemTime(1_010_000);
  act(() => result.current.stop());
  vi.setSystemTime(1_370_000);
  await act(async () => {
    result.current.start();
    await Promise.resolve();
  });
  act(() => result.current.addLine('after the pause'));
  const [before, after] = result.current.entries;
  expect(before.micOffBefore).toBeUndefined();
  expect(after.micOffBefore).toEqual([{ kind: 'paused', from: 1_010_000, to: 1_370_000 }]);
});
