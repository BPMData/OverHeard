import { createRecognition, detachRecognition, recognitionConstructor } from '../speech/recognition';
import {
  chosenMicNeedsOpening,
  chosenMicTrack,
  ensureChosenMic,
  releaseChosenMic,
  startRecognition,
} from '../speech/micSource';
import { createMicLevelMeter, type QuietStretch } from '../speech/micLevel';
import { maskBlockedWords } from '../speech/maskWords';
import { cleanTranscript } from '../speech/transcript';
import type { SpeechRecognitionInstance } from '../speech/types';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { MicBlock } from '../micPermission';
import { prepareOnDeviceSpeech } from '../onDevice';
import { isOffline, wantsLocalSpeech, type SpeechLocality } from '../offline';
import { logSpeechEvent, logSpeechNote } from '../speechDebug';
import { createFinalDeduper } from '../speechDedupe';
import { isFailedSession, restartDelay } from '../speechRestart';
import { ui } from '../i18n/ui';
import type { LineHints, MicOffMarker } from './lectureState';

export interface LectureSpeechOptions {
  /** A finished line, its blocked words already masked, with its confidence and volume when known */
  onFinal: (text: string, hints?: LineHints) => void;
  onPermissionDenied?: (reason?: MicBlock) => void;
  /** The recognition locale, e.g. `en-US` (the default) or `pt-BR`. A change while listening restarts the mic. */
  locale?: string;
}

/**
 * Continuous single-speaker speech recognition hook for Lecture mode (English, en-US, unless
 * `locale` names another language).
 * Never hands off turns; streams interim text live and emits finalized utterances immediately.
 */
export function useLectureSpeech(options: LectureSpeechOptions) {
  const opts = useRef(options);
  opts.current = options;

  const [isListening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [speechLocal, setLocal] = useState<boolean | null>(null);

  const session = useRef({
    active: false,
    suspended: false,
    local: false as SpeechLocality,
    generation: 0,
    failures: 0,
    startedAt: 0,
    lastError: null as string | null,
    interim: '',
    /** When the line being heard began (its first result), 0 between lines */
    lineStartedAt: 0,
  });
  const meter = useRef<ReturnType<typeof createMicLevelMeter> | null>(null);
  if (!meter.current) meter.current = createMicLevelMeter();

  // Mic-off stretches found before the mic was stopped, waiting for the next line
  const pendingQuiet = useRef<QuietStretch[]>([]);

  /** Stretches where the chosen mic sent only silence, since the last line */
  function quietMarkers(): MicOffMarker[] | undefined {
    const stretches = [...pendingQuiet.current, ...(meter.current?.takeQuiet() ?? [])];
    pendingQuiet.current = [];
    return stretches.length ? stretches.map(({ from, to }) => ({ kind: 'silent', from, to })) : undefined;
  }

  /** Volume of the line that started at `lineStartedAt` and ends now */
  function lineVolume(): number | undefined {
    const end = Date.now();
    const begun = session.current.lineStartedAt;
    // The first result comes a moment after the voice starts; without one, look back 3 s
    return meter.current?.level(begun ? begun - 500 : end - 3000, end);
  }
  const recognizer = useRef<SpeechRecognitionInstance | null>(null);
  const restartTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const deduperRef = useRef(createFinalDeduper());

  function clearTimer() {
    if (restartTimer.current !== null) {
      clearTimeout(restartTimer.current);
      restartTimer.current = null;
    }
  }

  function stop() {
    session.current.active = false;
    session.current.suspended = false;
    session.current.generation++;
    session.current.interim = '';
    session.current.lineStartedAt = 0;
    clearTimer();
    detachRecognition(recognizer);
    pendingQuiet.current.push(...(meter.current?.stop() ?? []));
    setInterim('');
    setListening(false);
  }

  function suspend() {
    if (!session.current.active || session.current.suspended) return;
    session.current.suspended = true;
    session.current.generation++;
    session.current.interim = '';
    clearTimer();
    detachRecognition(recognizer);
    setInterim('');
  }

  function resume() {
    if (!session.current.suspended) return;
    session.current.suspended = false;
    if (session.current.active) void begin();
  }

  async function begin() {
    const current = session.current;
    const token = current.generation;
    if (!current.active || current.suspended) return;

    const Constructor = recognitionConstructor();
    if (!Constructor) {
      setError(ui('useLectureSpeech.speechRecognitionIsUnavailableIn'));
      stop();
      return;
    }

    const locale = opts.current.locale || 'en-US';
    const local = wantsLocalSpeech(current.local) ? await prepareOnDeviceSpeech(locale) : false;
    // Open the mic chosen in Settings; no wait when it is already open or none is chosen
    if (chosenMicNeedsOpening()) await ensureChosenMic(session);
    else void ensureChosenMic(session);
    if (token !== current.generation || !current.active || current.suspended) return;
    setLocal(local);

    const rec = createRecognition(Constructor, locale);
    recognizer.current = rec;
    rec.processLocally = local;
    deduperRef.current = createFinalDeduper();

    const valid = () =>
      token === current.generation && current.active && !current.suspended && recognizer.current === rec;

    rec.onstart = () => {
      if (!valid()) return;
      deduperRef.current = createFinalDeduper();
      current.startedAt = Date.now();
      current.lastError = null;
      setListening(true);
    };

    rec.onresult = (event) => {
      if (!valid()) return;
      logSpeechEvent(event);
      current.failures = 0;
      setError(null);
      if (isOffline()) setLocal(true); // heard while offline, so it runs on this device
      meter.current?.follow(chosenMicTrack());
      if (!current.lineStartedAt) current.lineStartedAt = Date.now();
      let live = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const transcript = maskBlockedWords(cleanTranscript(result[0]?.transcript || ''));
        if (result.isFinal) {
          current.interim = '';
          setInterim('');
          const fresh = deduperRef.current(transcript);
          if (fresh)
            opts.current.onFinal(fresh, {
              confidence: result[0]?.confidence,
              volumeDb: lineVolume(),
              micOffBefore: quietMarkers(),
            });
          current.lineStartedAt = 0;
        } else {
          live += transcript;
        }
      }
      if (live && !current.lineStartedAt) current.lineStartedAt = Date.now();
      current.interim = live;
      setInterim(live);
    };

    rec.onerror = ({ error: code }) => {
      if (!valid()) return;
      current.lastError = code;
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        setError(ui('useLectureSpeech.microphonePermissionIsRequiredYou'));
        stop();
        opts.current.onPermissionDenied?.('denied');
      } else if (code === 'network') {
        setError(ui('useLectureSpeech.reconnectingSpeechService'));
      }
    };

    const scheduleRestart = () => {
      if (!valid()) return;
      logSpeechNote(`lecture end (${current.lastError ?? 'ok'})`);
      // Preserve any trailing unfinalized clause if Chrome ended the session cleanly on silence
      const leftover = current.interim.trim();
      if (leftover && current.lastError === null) {
        const fresh = deduperRef.current(leftover);
        // Never finalized by the browser, so it has no confidence
        if (fresh) opts.current.onFinal(fresh, { volumeDb: lineVolume(), micOffBefore: quietMarkers() });
      }
      current.interim = '';
      current.lineStartedAt = 0;
      setInterim('');
      detachRecognition(recognizer);

      current.failures = isFailedSession(current.lastError, Date.now() - current.startedAt) ? current.failures + 1 : 0;

      const delay = restartDelay(current.failures);
      if (delay === 0) {
        void begin();
      } else {
        if (current.failures >= 3) {
          setError(ui('useLectureSpeech.speechServiceUnavailableRetrying'));
        }
        restartTimer.current = setTimeout(() => {
          restartTimer.current = null;
          if (token === current.generation && current.active && !current.suspended) void begin();
        }, delay);
      }
    };

    rec.onend = scheduleRestart;

    try {
      startRecognition(rec, session);
      meter.current?.follow(chosenMicTrack());
    } catch {
      current.lastError = 'network';
      scheduleRestart();
    }
  }

  function start(local: SpeechLocality = false) {
    stop();
    session.current.active = true;
    session.current.local = local;
    session.current.failures = 0;
    session.current.lastError = null;
    session.current.startedAt = Date.now();
    setError(null);
    setListening(true);
    void begin();
  }

  useEffect(
    () => () => {
      stop();
      releaseChosenMic(session);
    },
    []
  );

  // A new spoken language while listening: start a recognizer for it on the same mic. The words
  // half heard in the old language are dropped; they would be misread as the new one.
  const locale = options.locale || 'en-US';
  const lastLocale = useRef(locale);
  useEffect(() => {
    if (lastLocale.current === locale) return;
    lastLocale.current = locale;
    const current = session.current;
    if (!current.active || current.suspended) return;
    current.generation++;
    current.interim = '';
    current.lineStartedAt = 0;
    current.failures = 0;
    current.lastError = null;
    clearTimer();
    detachRecognition(recognizer);
    setInterim('');
    void begin();
  }, [locale]);

  const latest = useRef({ start, stop, suspend, resume });
  latest.current = { start, stop, suspend, resume };
  const controls = useMemo(
    () => ({
      start: (local: SpeechLocality = false) => latest.current.start(local),
      stop: () => {
        latest.current.stop();
        releaseChosenMic(session);
      },
      suspend: () => latest.current.suspend(),
      resume: () => latest.current.resume(),
    }),
    []
  );

  return {
    isListening,
    interim,
    error,
    speechLocal,
    supported: Boolean(recognitionConstructor()),
    ...controls,
  };
}
