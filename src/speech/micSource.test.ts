// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MIC_STORAGE_KEY,
  adoptPermissionStream,
  chooseMic,
  ensureChosenMic,
  permissionConstraints,
  recognitionCanUseChosenMic,
  releaseChosenMic,
  resetMicSourceForTests,
  startRecognition,
} from './micSource';
import type { SpeechRecognitionInstance } from './types';

const CHROME_DESKTOP =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36';
const flush = () => new Promise((r) => setTimeout(r, 0));

function fakeTrack(deviceId: string) {
  const track = {
    kind: 'audio',
    readyState: 'live' as MediaStreamTrackState,
    stop: vi.fn(() => {
      track.readyState = 'ended';
    }),
    getSettings: () => ({ deviceId }),
    addEventListener: vi.fn(),
  };
  return track;
}
const streamOf = (track: ReturnType<typeof fakeTrack>) =>
  ({ getAudioTracks: () => [track], getTracks: () => [track] }) as unknown as MediaStream;

function setBrowser(userAgent: string, getUserMedia = vi.fn()) {
  Object.defineProperty(navigator, 'userAgent', { value: userAgent, configurable: true });
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia }, configurable: true });
  return getUserMedia;
}
const recognition = () =>
  ({ start: vi.fn() }) as unknown as SpeechRecognitionInstance & { start: ReturnType<typeof vi.fn> };

describe('micSource', () => {
  const owner = {};
  beforeEach(() => {
    vi.stubGlobal('SpeechRecognition', function () {});
    vi.stubGlobal('MediaStreamTrack', function () {});
    localStorage.clear();
    resetMicSourceForTests();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    resetMicSourceForTests();
  });

  it('knows which browsers can listen to a chosen mic', () => {
    setBrowser(CHROME_DESKTOP);
    expect(recognitionCanUseChosenMic()).toBe(true);
    setBrowser(CHROME_DESKTOP.replace('Chrome/142', 'Chrome/134'));
    expect(recognitionCanUseChosenMic()).toBe(false);
    setBrowser(CHROME_DESKTOP + ' Edg/142.0.0.0');
    expect(recognitionCanUseChosenMic()).toBe(true);
    setBrowser('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/142.0.0.0 Mobile Safari/537.36');
    expect(recognitionCanUseChosenMic()).toBe(false);
    setBrowser('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15');
    expect(recognitionCanUseChosenMic()).toBe(false);
  });

  it('starts on the default mic when none is chosen', () => {
    const getUserMedia = setBrowser(CHROME_DESKTOP);
    const rec = recognition();
    startRecognition(rec, owner);
    expect(rec.start).toHaveBeenCalledWith();
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(permissionConstraints()).toEqual({ audio: true });
  });

  it('starts every session on the chosen mic once it is open, and closes it on stop', async () => {
    const track = fakeTrack('rx');
    const getUserMedia = setBrowser(CHROME_DESKTOP, vi.fn().mockResolvedValue(streamOf(track)));
    localStorage.setItem(MIC_STORAGE_KEY, 'rx');
    await ensureChosenMic(owner);
    expect(getUserMedia).toHaveBeenCalledWith({ audio: { deviceId: { exact: 'rx' } } });
    const rec = recognition();
    startRecognition(rec, owner);
    startRecognition(rec, owner); // restart after silence reuses the same track
    expect(rec.start).toHaveBeenNthCalledWith(1, track);
    expect(rec.start).toHaveBeenNthCalledWith(2, track);
    releaseChosenMic({}); // another, idle hook: no effect
    expect(track.stop).not.toHaveBeenCalled();
    releaseChosenMic(owner);
    expect(track.stop).toHaveBeenCalled();
  });

  it('falls back to the default mic when the chosen one is unplugged', async () => {
    setBrowser(CHROME_DESKTOP, vi.fn().mockRejectedValue(Object.assign(new Error('gone'), { name: 'NotFoundError' })));
    localStorage.setItem(MIC_STORAGE_KEY, 'rx');
    await ensureChosenMic(owner);
    const rec = recognition();
    startRecognition(rec, owner);
    expect(rec.start).toHaveBeenCalledWith();
  });

  it('falls back to the default mic if the browser turns the track down', async () => {
    const track = fakeTrack('rx');
    setBrowser(CHROME_DESKTOP, vi.fn().mockResolvedValue(streamOf(track)));
    localStorage.setItem(MIC_STORAGE_KEY, 'rx');
    await ensureChosenMic(owner);
    const rec = recognition();
    rec.start.mockImplementationOnce(() => {
      throw new TypeError('no track support');
    });
    startRecognition(rec, owner);
    expect(rec.start).toHaveBeenLastCalledWith();
  });

  it('ignores the chosen mic where recognition cannot use it', async () => {
    const getUserMedia = setBrowser(CHROME_DESKTOP.replace('Chrome/142', 'Chrome/120'));
    localStorage.setItem(MIC_STORAGE_KEY, 'rx');
    await ensureChosenMic(owner);
    const rec = recognition();
    startRecognition(rec, owner);
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(rec.start).toHaveBeenCalledWith();
  });

  it('keeps the permission prompt stream when it is the chosen mic', () => {
    setBrowser(CHROME_DESKTOP);
    localStorage.setItem(MIC_STORAGE_KEY, 'rx');
    expect(permissionConstraints()).toEqual({ audio: { deviceId: { ideal: 'rx' } } });
    const other = fakeTrack('laptop');
    expect(adoptPermissionStream(streamOf(other))).toBe(false);
    const track = fakeTrack('rx');
    expect(adoptPermissionStream(streamOf(track))).toBe(true);
    const rec = recognition();
    startRecognition(rec, owner);
    expect(rec.start).toHaveBeenCalledWith(track);
  });

  it('switches mics while listening', async () => {
    const first = fakeTrack('rx');
    const second = fakeTrack('usb');
    setBrowser(CHROME_DESKTOP, vi.fn().mockResolvedValueOnce(streamOf(first)).mockResolvedValueOnce(streamOf(second)));
    localStorage.setItem(MIC_STORAGE_KEY, 'rx');
    await ensureChosenMic(owner);
    chooseMic('usb');
    expect(first.stop).toHaveBeenCalled();
    await flush();
    const rec = recognition();
    startRecognition(rec, owner);
    expect(rec.start).toHaveBeenCalledWith(second);
    chooseMic('');
    expect(localStorage.getItem(MIC_STORAGE_KEY)).toBeNull();
    expect(second.stop).toHaveBeenCalled();
  });
});
