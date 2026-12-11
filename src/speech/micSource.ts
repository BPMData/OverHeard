import { recognitionConstructor } from './recognition';
import type { SpeechRecognitionInstance } from './types';

/**
 * Which microphone speech recognition listens to.
 *
 * By default the browser's speech recognition picks its own mic, which is often the laptop's
 * built-in one even when a wireless receiver is plugged in. Desktop Chrome and Edge 135+ (and
 * Firefox 160+) let a page pass `recognition.start(audioTrack)` instead, so a teacher can choose
 * the mic here. Other browsers ignore the choice and keep their default mic, and the picker says so.
 *
 * The chosen mic is kept per device. While the mic is on, one track from it stays open and every
 * recognition session (including the automatic restarts after silence) starts on that track.
 * If the chosen mic is unplugged, recognition falls back to the default mic and picks the chosen
 * one up again once it is back.
 */
export const MIC_STORAGE_KEY = 'overheard.micDeviceId';

/** How long to wait before trying a missing mic again */
const RETRY_MS = 5000;

interface HeldMic {
  deviceId: string;
  track: MediaStreamTrack;
}

/** Whatever owns the mic: one per speech hook, so an idle hook's stop() can't close a running one's mic */
export type MicOwner = object;
/** Holds the permission prompt's stream until a speech hook takes it over */
const PERMISSION: MicOwner = {};
const PERMISSION_HOLD_MS = 10000;

let held: HeldMic | null = null;
let pending: Promise<void> | null = null;
let owner: MicOwner | null = null;
let lastFailedAt = 0;
let lastFailedId = '';
const listeners = new Set<() => void>();

/** The saved mic's deviceId, or '' for the browser's default mic */
export function savedMicId(): string {
  try {
    return localStorage.getItem(MIC_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

function writeMicId(id: string) {
  try {
    if (id) localStorage.setItem(MIC_STORAGE_KEY, id);
    else localStorage.removeItem(MIC_STORAGE_KEY);
  } catch {
    // Storage unavailable: the choice lasts until the page closes
  }
}

/** Chromium's major version (Chrome, Edge and Opera all report it), or Firefox's */
function engineVersion(userAgent: string, name: 'Chrome' | 'Firefox'): number {
  const match = userAgent.match(new RegExp(`${name}/(\\d+)`));
  return match ? Number(match[1]) : 0;
}

/**
 * Whether this browser's speech recognition can listen to a chosen mic
 * (`SpeechRecognition.start(audioTrack)`: desktop Chromium 135+, Firefox 160+).
 * Mobile browsers and Safari always use their own default mic.
 */
export function recognitionCanUseChosenMic(nav: Navigator | undefined = globalThis.navigator): boolean {
  if (!nav || !recognitionConstructor() || typeof MediaStreamTrack === 'undefined') return false;
  if (!nav.mediaDevices?.getUserMedia) return false;
  const ua = nav.userAgent || '';
  const mobile = (nav as Navigator & { userAgentData?: { mobile?: boolean } }).userAgentData?.mobile;
  if (mobile || /Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return false;
  if (/Firefox\//.test(ua)) return engineVersion(ua, 'Firefox') >= 160;
  return engineVersion(ua, 'Chrome') >= 135;
}

/** Whether a chosen (non-default) mic is in force for speech recognition */
function usingChosenMic(): string {
  const id = savedMicId();
  return id && recognitionCanUseChosenMic() ? id : '';
}

function liveTrack(id: string): MediaStreamTrack | null {
  return held && held.deviceId === id && held.track.readyState === 'live' ? held.track : null;
}

function hold(deviceId: string, track: MediaStreamTrack) {
  if (held && held.track !== track) held.track.stop();
  held = { deviceId, track };
  track.addEventListener('ended', () => {
    // Unplugged: fall back to the default mic until it comes back
    if (held?.track === track) held = null;
  });
}

function dropHeld() {
  held?.track.stop();
  held = null;
}

/**
 * Opens the chosen mic, if one is chosen and this browser can use it. Resolves once the track is
 * open (or the attempt failed). Needs the mic permission already granted, as it is once the
 * teacher has pressed Start.
 */
export function ensureChosenMic(who: MicOwner): Promise<void> {
  const id = usingChosenMic();
  if (!id) {
    if (owner === who || owner === PERMISSION) dropHeld();
    return Promise.resolve();
  }
  owner = who;
  if (liveTrack(id)) return Promise.resolve();
  if (pending) return pending;
  if (lastFailedId === id && Date.now() - lastFailedAt < RETRY_MS) return Promise.resolve();
  pending = navigator.mediaDevices
    .getUserMedia({ audio: { deviceId: { exact: id } } })
    .then(
      (stream) => {
        const track = stream.getAudioTracks()[0];
        stream.getTracks().forEach((other) => other !== track && other.stop());
        if (!track) return;
        // Stopped, or a different mic chosen, while it opened
        if (owner !== who || savedMicId() !== id) {
          track.stop();
          return;
        }
        lastFailedId = '';
        hold(id, track);
      },
      () => {
        lastFailedId = id;
        lastFailedAt = Date.now();
      }
    )
    .finally(() => {
      pending = null;
    });
  return pending;
}

/** Whether the chosen mic still has to be opened before recognition can start on it */
export function chosenMicNeedsOpening(): boolean {
  const id = usingChosenMic();
  return Boolean(id) && !liveTrack(id);
}

/**
 * The mic permission prompt: asks for the chosen mic when there is one, so the prompt names it.
 * `ideal`, not `exact`: if that mic is gone the prompt still opens the default one.
 */
export function permissionConstraints(): MediaStreamConstraints {
  const id = usingChosenMic();
  return id ? { audio: { deviceId: { ideal: id } } } : { audio: true };
}

/**
 * Keeps the permission prompt's stream if it is the chosen mic, so recognition can start on it
 * without opening the mic a second time. Returns false when the caller should close it.
 */
export function adoptPermissionStream(stream: MediaStream): boolean {
  const id = usingChosenMic();
  const track = stream.getAudioTracks?.()[0];
  if (!id || !track || track.readyState !== 'live' || track.getSettings?.().deviceId !== id) return false;
  stream.getTracks().forEach((other) => other !== track && other.stop());
  if (owner === null) owner = PERMISSION;
  hold(id, track);
  // Nothing took it over (the mic never started): close it
  setTimeout(() => {
    if (owner === PERMISSION) releaseChosenMic(PERMISSION);
  }, PERMISSION_HOLD_MS);
  return true;
}

/**
 * Starts recognition on the chosen mic when it is open, otherwise on the browser's default mic.
 * Throws whatever `start()` throws (InvalidStateError while already running), like `start()`.
 */
export function startRecognition(recognition: SpeechRecognitionInstance, who: MicOwner) {
  const id = usingChosenMic();
  const track = id ? liveTrack(id) : null;
  if (!track) {
    // Not open yet (or unplugged): use the default mic for this session and open the chosen one
    // for the next. Recognition restarts every few seconds of silence anyway.
    if (id && owner === who) void ensureChosenMic(who);
    recognition.start();
    return;
  }
  try {
    recognition.start(track);
  } catch (error) {
    if ((error as { name?: string })?.name === 'InvalidStateError') throw error;
    // This browser turned the track down after all: listen on the default mic
    recognition.start();
  }
}

/**
 * The open track of the chosen mic, the same one speech recognition listens to, or null when
 * recognition is on the browser's default mic. Used to measure how loud each line was.
 */
export function chosenMicTrack(): MediaStreamTrack | null {
  const id = usingChosenMic();
  return id ? liveTrack(id) : null;
}

/** Closes the chosen mic if `who` is using it. Call when the teacher stops the mic. */
export function releaseChosenMic(who: MicOwner) {
  if (owner !== who) return;
  owner = null;
  dropHeld();
}

/** Saves the mic to use on this device ('' = default). Takes effect from the next session. */
export function chooseMic(id: string) {
  writeMicId(id);
  lastFailedId = '';
  const user = owner;
  dropHeld();
  if (user && user !== PERMISSION) void ensureChosenMic(user);
  else owner = null;
  listeners.forEach((listener) => listener());
}

/** Whether the mic is on (a session is using, or waiting for, the chosen mic) */
export function chosenMicInUse() {
  return owner !== null && owner !== PERMISSION;
}

export function onMicChoiceChange(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Test hook */
export function resetMicSourceForTests() {
  dropHeld();
  pending = null;
  owner = null;
  lastFailedAt = 0;
  lastFailedId = '';
  listeners.clear();
}
