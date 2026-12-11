// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useLectureSpeech } from './useLectureSpeech';

type Alternative = { transcript: string; confidence?: number };
type Result = { isFinal: boolean; 0: Alternative };

const mics: FakeRecognition[] = [];

class FakeRecognition {
  lang = '';
  continuous = false;
  interimResults = false;
  processLocally = false;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  onresult: ((event: { resultIndex: number; results: Result[] }) => void) | null = null;
  start = vi.fn(() => this.onstart?.());
  stop = vi.fn();
  abort = vi.fn();
  constructor() {
    mics.push(this);
  }
  say(transcript: string, isFinal: boolean, confidence?: number) {
    this.onresult?.({ resultIndex: 0, results: [{ isFinal, 0: { transcript, confidence } }] });
  }
}

beforeEach(() => {
  mics.length = 0;
  localStorage.clear();
  vi.stubGlobal('webkitSpeechRecognition', FakeRecognition);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function startLecture(onFinal: (text: string, hints?: unknown) => void) {
  const { result } = renderHook(() => useLectureSpeech({ onFinal }));
  await act(async () => {
    result.current.start();
    await Promise.resolve();
  });
  const mic = mics.at(-1);
  if (!mic) throw new Error('recognition did not start');
  return { result, mic };
}

describe('useLectureSpeech', () => {
  it('masks blocked words in live text and finished lines', async () => {
    const onFinal = vi.fn();
    const { result, mic } = await startLecture(onFinal);
    act(() => mic.say('get cunt', false));
    expect(result.current.interim).toBe('get c***');
    act(() => mic.say('get cunt X', true, 0.62));
    expect(onFinal).toHaveBeenCalledWith('get c*** X', expect.objectContaining({ confidence: 0.62 }));
  });

  it("passes on the browser's confidence for each finished line", async () => {
    const onFinal = vi.fn();
    const { mic } = await startLecture(onFinal);
    act(() => mic.say('open MIT App Inventor', true, 0.91));
    expect(onFinal.mock.calls[0][1]).toEqual({ confidence: 0.91, volumeDb: undefined });
  });

  it('has no volume on the default mic, where there is no track to measure', async () => {
    const onFinal = vi.fn();
    const { mic } = await startLecture(onFinal);
    act(() => mic.say('turn the page', true, 0.8));
    expect(onFinal.mock.calls[0][1].volumeDb).toBeUndefined();
  });
});
