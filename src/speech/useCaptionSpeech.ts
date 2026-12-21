import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { createFinalDeduper } from '../speechDedupe';
import { logSpeechEvent } from '../speechDebug';
import { withMicAccess } from '../micPermission';
import { isFailedSession, restartDelay } from '../speechRestart';
import {
  isOnDeviceTranslationSupported,
  prepareOfflineSpeechIfTranslatorsReady,
  prepareOnDeviceSpeech,
  prepareOnDeviceTranslators,
} from '../onDevice';
import type { MtPreference } from '../app/settings';
import { isOffline, speechLocality, wantsLocalSpeech } from '../offline';
import type { ConversationLanguage, LanguageCode } from '../types';
import { speechLocale } from '../conversation/locales';
import { createRecognition, detachRecognition, recognitionConstructor } from './recognition';
import { chosenMicNeedsOpening, ensureChosenMic, releaseChosenMic, startRecognition } from './micSource';
import { cleanTranscript } from './transcript';
import { maskBlockedWords } from './maskWords';
import type { SpeechRecognitionInstance } from './types';
import { ui } from '../i18n/ui';

interface CaptionSpeechOptions {
  onFinal: (phrase: string) => void;
  onInterim: (text: string) => void;
  clearLiveTranslation: () => void;
  onPermissionChange: (denied: boolean) => void;
  setMicInsecure: (insecure: boolean) => void;
  setHasSpeechApi: (available: boolean) => void;
  mtPreferenceRef: RefObject<MtPreference>;
  selectedLangsRef: RefObject<LanguageCode[]>;
  reportPack: (key: string, fraction: number | null) => void;
  /** The language the speaker talks in (English unless set); read at every (re)start of the mic */
  spokenLangRef?: RefObject<ConversationLanguage>;
}

export function useCaptionSpeech({
  onFinal,
  onInterim,
  clearLiveTranslation,
  onPermissionChange,
  setMicInsecure,
  setHasSpeechApi,
  mtPreferenceRef,
  selectedLangsRef,
  reportPack,
  spokenLangRef,
}: CaptionSpeechOptions) {
  const [isListening, setIsListening] = useState<boolean>(false);
  const [speechStatusNotice, setSpeechStatusNotice] = useState<string | null>(null);
  // Whether speech recognition is running on this device (null = not started yet)
  const [speechIsLocal, setSpeechIsLocal] = useState<boolean | null>(null);
  // Refs for synchronous access in event callbacks & concurrency tracking
  const userStoppedRef = useRef<boolean>(true);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  // Keep-alive backoff: only failed sessions (network errors, instant ends) slow restarts down
  const restartTimerRef = useRef<number | null>(null);
  const restartFailuresRef = useRef<number>(0);
  const sessionStartedAtRef = useRef<number>(0);
  const lastSpeechErrorRef = useRef<string | null>(null);

  // Start / Stop Web Speech API with Chrome Keep-Alive Loop
  const startListening = useCallback(() => {
    const SpeechRecognitionCtor = recognitionConstructor();

    if (!SpeechRecognitionCtor) {
      setHasSpeechApi(false);
      return;
    }

    onPermissionChange(false);
    setSpeechStatusNotice(null);
    userStoppedRef.current = false;
    restartFailuresRef.current = 0;
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }

    if (!recognitionRef.current) {
      const recognition = createRecognition(SpeechRecognitionCtor, localeOf(spokenLangRef));
      let newWords = createFinalDeduper();

      recognition.onstart = () => {
        newWords = createFinalDeduper();
        sessionStartedAtRef.current = Date.now();
        lastSpeechErrorRef.current = null;
        setIsListening(true);
      };

      recognition.onresult = (event) => {
        logSpeechEvent(event);
        // Hearing speech means the service is healthy again
        restartFailuresRef.current = 0;
        setSpeechStatusNotice(null);
        // Heard while offline: it can only be running on this device, whatever Chrome's
        // availability check said (Android's system recognizer works offline on its own)
        if (isOffline()) setSpeechIsLocal(true);
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const transcriptText = maskBlockedWords(cleanTranscript(result[0]?.transcript || ''));
          if (result.isFinal) {
            onInterim('');
            clearLiveTranslation();
            const fresh = newWords(transcriptText);
            if (fresh) onFinal(fresh);
          } else {
            interim += transcriptText;
          }
        }
        onInterim(interim);
      };

      recognition.onerror = (event) => {
        const errCode = event.error;
        lastSpeechErrorRef.current = errCode;
        if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
          userStoppedRef.current = true;
          setIsListening(false);
          onInterim('');
          onPermissionChange(true);
          return;
        }

        // On 'no-speech', 'network', or 'aborted' errors, keep restarting via onend keep-alive
        if (errCode === 'no-speech' || errCode === 'network' || errCode === 'aborted') {
          if (errCode === 'network') {
            setSpeechStatusNotice(ui('useCaptionSpeech.reconnectingSpeechService'));
          }
          return;
        }
      };

      recognition.onend = () => {
        // Keep-alive: Chrome stops recognition after silence. If user has not pressed Stop, call start() again.
        // Normal ends restart immediately; repeated failures (e.g. offline) back off up to 5 s.
        if (!userStoppedRef.current) {
          const sessionMs = Date.now() - sessionStartedAtRef.current;
          if (isFailedSession(lastSpeechErrorRef.current, sessionMs)) {
            restartFailuresRef.current += 1;
          } else {
            restartFailuresRef.current = 0;
          }
          const restart = () => {
            restartTimerRef.current = null;
            if (userStoppedRef.current) return;
            const startNow = () => {
              if (userStoppedRef.current) return;
              // The speaker's language may have changed since the last session
              recognition.lang = localeOf(spokenLangRef);
              try {
                startRecognition(recognition, recognitionRef);
              } catch {
                // Ignore InvalidStateError when already running
              }
            };
            // Auto: run speech on this device while offline, and go back to Google's
            // service once the network returns. 'On this device' never changes here.
            if (mtPreferenceRef.current !== 'auto') return startNow();
            const wantLocal = isOffline();
            if (wantLocal === Boolean(recognition.processLocally)) return startNow();
            if (!wantLocal) {
              recognition.processLocally = false;
              setSpeechIsLocal(false);
              setSpeechStatusNotice(null);
              return startNow();
            }
            void prepareOnDeviceSpeech(localeOf(spokenLangRef)).then((local) => {
              recognition.processLocally = local;
              setSpeechIsLocal(local);
              setSpeechStatusNotice(local ? null : ui('useCaptionSpeech.offlineNoOnDeviceSpeech'));
              startNow();
            });
          };
          const delay = restartDelay(restartFailuresRef.current);
          if (delay === 0) {
            restart();
          } else {
            if (restartFailuresRef.current >= 3) {
              setSpeechStatusNotice(ui('useCaptionSpeech.speechServiceUnavailableRetrying'));
            }
            restartTimerRef.current = window.setTimeout(restart, delay);
          }
        } else {
          setIsListening(false);
          onInterim('');
        }
      };

      recognitionRef.current = recognition;
    }

    const recognition = recognitionRef.current;
    const begin = (local: boolean) => {
      if (userStoppedRef.current) return; // Stop was pressed while the speech pack downloaded
      recognition.processLocally = local;
      recognition.lang = localeOf(spokenLangRef);
      setSpeechIsLocal(local);
      try {
        startRecognition(recognition, recognitionRef);
      } catch {
        // Ignore InvalidStateError if already running
      }
      setIsListening(true);
    };
    // Open the mic chosen in Settings first (already open when Start asked for permission)
    const beginOnChosenMic = (local: boolean) => {
      if (!chosenMicNeedsOpening()) {
        void ensureChosenMic(recognitionRef); // claims the mic the permission prompt opened
        begin(local);
        return;
      }
      void ensureChosenMic(recognitionRef).then(() => begin(local));
    };

    if (wantsLocalSpeech(speechLocality(mtPreferenceRef.current))) {
      // 'On this device', or Auto while offline. Both downloads need a click, and this runs
      // inside the Start click.
      prepareOnDeviceTranslatorsFor(selectedLangsRef.current, spokenOf(spokenLangRef), reportPack);
      setIsListening(true);
      void prepareOnDeviceSpeech(localeOf(spokenLangRef), () => reportPack('speech', -1)).then((local) => {
        reportPack('speech', null);
        setSpeechStatusNotice(
          local
            ? null
            : isOffline()
              ? ui('useCaptionSpeech.offlineNoOnDeviceSpeech')
              : ui('useCaptionSpeech.onDeviceSpeechNotAvailable')
        );
        beginOnChosenMic(local);
      });
    } else {
      // Auto: fetch the translation packs now (this click is the gesture Chrome requires) so
      // on-device translation takes over as soon as they're ready. Captions keep flowing
      // through the online translators in the meantime. Speech stays on Google's free
      // service while online; its pack is fetched too so it can take over when offline.
      if (mtPreferenceRef.current === 'auto') {
        if (isOnDeviceTranslationSupported()) {
          prepareOnDeviceTranslatorsFor(selectedLangsRef.current, spokenOf(spokenLangRef), reportPack);
        }
        prepareOfflineSpeechIfTranslatorsReady(
          isOnDeviceTranslationSupported() ? translationPairs(selectedLangsRef.current, spokenOf(spokenLangRef)) : [],
          [{ key: 'speech', locale: localeOf(spokenLangRef) }],
          reportPack
        );
      }
      beginOnChosenMic(false);
    }
  }, [
    onFinal,
    clearLiveTranslation,
    reportPack,
    mtPreferenceRef,
    selectedLangsRef,
    setHasSpeechApi,
    onInterim,
    onPermissionChange,
    spokenLangRef,
  ]);

  const stopListening = useCallback(() => {
    userStoppedRef.current = true;
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    setIsListening(false);
    onInterim('');
    clearLiveTranslation();
    setSpeechStatusNotice(null);
    releaseChosenMic(recognitionRef);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
    }
  }, [clearLiveTranslation, onInterim]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      withMicAccess(startListening, (reason) => {
        setMicInsecure(reason === 'insecure');
        onPermissionChange(true);
      });
    }
  }, [isListening, startListening, stopListening, setMicInsecure, onPermissionChange]);

  // Cleanup recognition on unmount
  useEffect(() => {
    return () => {
      userStoppedRef.current = true;
      if (restartTimerRef.current !== null) {
        window.clearTimeout(restartTimerRef.current);
      }
      detachRecognition(recognitionRef);
    };
  }, []);

  /**
   * The speaker's language changed: a listening mic ends its session, and the keep-alive starts the
   * next one in the new language (words half heard in the old one are dropped).
   */
  const restartForNewLanguage = useCallback(() => {
    if (userStoppedRef.current || !recognitionRef.current) return;
    onInterim('');
    clearLiveTranslation();
    // A switch on purpose, not a failed session: the next one starts at once
    sessionStartedAtRef.current = 0;
    try {
      recognitionRef.current.abort();
    } catch {
      // Already ended: the next start uses the new language anyway
    }
  }, [onInterim, clearLiveTranslation]);

  return {
    isListening,
    speechIsLocal,
    speechStatusNotice,
    startListening,
    stopListening,
    toggleListening,
    restartForNewLanguage,
  };
}

const spokenOf = (ref?: RefObject<ConversationLanguage>): ConversationLanguage => ref?.current ?? 'en';
const localeOf = (ref?: RefObject<ConversationLanguage>): string => speechLocale(spokenOf(ref));

/** The translation pairs captions need: into English first when the speaker talks another language */
function translationPairs(langs: readonly LanguageCode[], spoken: ConversationLanguage) {
  return [
    ...(spoken === 'en' ? [] : [{ code: 'en', source: spoken }]),
    ...langs.filter((code) => code !== spoken).map((code) => ({ code, source: 'en' })),
  ];
}

function prepareOnDeviceTranslatorsFor(
  langs: readonly LanguageCode[],
  spoken: ConversationLanguage,
  progress: (key: string, fraction: number | null) => void
) {
  if (spoken !== 'en') prepareOnDeviceTranslators(['en'], spoken, progress);
  prepareOnDeviceTranslators(
    langs.filter((code) => code !== spoken),
    progress
  );
}
