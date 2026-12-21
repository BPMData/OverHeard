import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { withMicAccess, type MicBlock } from '../micPermission';
import {
  isOnDeviceTranslationSupported,
  prepareOfflineSpeechIfTranslatorsReady,
  prepareOnDeviceTranslators,
  type PackProgress,
} from '../onDevice';
import { speechLocality } from '../offline';
import type { ConversationLanguage, LanguageCode } from '../types';
import type { CleanupPlan, LectureEntry, LineHints, MicOffMarker } from './lectureState';
import {
  cleanupEffects,
  createLectureEntry,
  dropOpenedLectureOnStart,
  lectureReducer,
  loadLectureEntries,
  loadLectureSummary,
  saveLectureEntries,
  saveLectureOrigin,
  saveLectureSummary,
  type LectureOrigin,
} from './lectureState';
import { hasTeacherRoomInThisTab } from '../rooms/useTeacherRoom';
import { joinSummaryPoints, summaryPoints, type LectureSummary } from '../summary/protocol';
import {
  addCleanupRun,
  cleanupRun,
  loadCleanupLog,
  markRestored,
  saveCleanupLog,
  type CleanupRun,
} from '../summary/cleanupLog';
import { useLectureSpeech } from './useLectureSpeech';
import { useLiveTranslations } from '../useLiveTranslations';
import { speechLocale } from './locales';
import { ui } from '../i18n/ui';

/** How long a line heard in another language waits for its English before it is added as heard */
export const HEARD_ENGLISH_TIMEOUT_MS = 8000;

/** A line heard in another language, waiting for its English so lines stay in the order said */
interface HeardWaiting {
  text: string;
  lang: LanguageCode;
  at: number;
  hints?: LineHints;
  english: string | null;
  done: boolean;
}

export interface UseLectureModeOptions {
  active: boolean;
  selectedLangs: LanguageCode[];
  mtPreference: string;
  translate: (
    text: string,
    target: ConversationLanguage,
    source: ConversationLanguage,
    options?: { live?: boolean }
  ) => Promise<string>;
  onStartAttempt?: () => void;
  onPermissionDenied: (reason?: MicBlock) => void;
  onPackProgress?: PackProgress;
  /**
   * The language the speaker talks in (English by default). Any other language is heard in that
   * language and each finished line is translated into English before it is added; the other
   * caption languages then translate from that English (docs/SOURCE-LANGUAGE.md).
   */
  spokenLang?: ConversationLanguage;
}

export function useLectureMode({
  active,
  selectedLangs,
  mtPreference,
  translate,
  onStartAttempt,
  onPermissionDenied,
  onPackProgress,
  spokenLang = 'en',
}: UseLectureModeOptions) {
  const spokenRef = useRef(spokenLang);
  spokenRef.current = spokenLang;
  // Before the saved lecture is read: an opened lecture file is not put back on the next visit
  const [origin, setOrigin] = useState<LectureOrigin>(() => dropOpenedLectureOnStart(hasTeacherRoomInThisTab()));
  const [entries, dispatch] = useReducer(lectureReducer, undefined, loadLectureEntries);
  const [uiError, setUiError] = useState('');
  // The lecture's AI summary, shown above its first line; it travels with exports and rooms
  const [summary, setSummaryState] = useState<LectureSummary | null>(loadLectureSummary);
  const [summaryFailedLangs, setSummaryFailedLangs] = useState<Partial<Record<LanguageCode, boolean>>>({});
  const setSummary = useCallback((next: LectureSummary | null) => {
    setSummaryState(next);
    setSummaryFailedLangs({});
  }, []);

  // What the end-of-lecture cleanup changed, so the teacher can undo it (this computer only)
  const [cleanupLog, setCleanupLog] = useState<CleanupRun[]>(loadCleanupLog);
  const entriesRef = useRef(entries);
  entriesRef.current = entries;

  const inFlightRef = useRef<Set<string>>(new Set());
  const generation = useRef(0);
  // When the teacher paused the mic, and pauses since the last line, which the next line records
  const pausedAtRef = useRef(0);
  const pausesRef = useRef<MicOffMarker[]>([]);

  /** A line's hints with the mic pauses since the last line; the next line starts counting again */
  const takeHints = useCallback((hints?: LineHints): LineHints => {
    const micOffBefore = [...pausesRef.current, ...(hints?.micOffBefore ?? [])].sort((a, b) => a.from - b.from);
    pausesRef.current = [];
    return { ...hints, micOffBefore: micOffBefore.length ? micOffBefore : undefined };
  }, []);

  /** An English line: typed by the teacher, or heard while the speaker talks English */
  const addLine = useCallback(
    (rawText: string, hints?: LineHints) => {
      const phrase = rawText.trim().slice(0, 500);
      if (!phrase) return;
      // New lines spoken or typed on top of an opened file make it this class's lecture, kept like any other
      setOrigin('recorded');
      dispatch({ type: 'add', entry: createLectureEntry(phrase, Date.now(), takeHints(hints)) });
    },
    [takeHints]
  );

  // Lines heard in another language wait here, in the order said, until their English is back
  const heardQueue = useRef<HeardWaiting[]>([]);
  const [heardWaiting, setHeardWaiting] = useState<string[]>([]);
  const flushHeard = useCallback(() => {
    const queue = heardQueue.current;
    while (queue.length && queue[0].done) {
      const line = queue.shift()!;
      setOrigin('recorded');
      dispatch({
        type: 'add',
        // No English: the line is kept as heard rather than lost (its English column shows the words as said)
        entry: createLectureEntry(line.english || line.text, line.at, line.hints, { lang: line.lang, text: line.text }),
      });
    }
    setHeardWaiting(queue.map((line) => line.text));
  }, []);
  const dropHeardWaiting = useCallback(() => {
    heardQueue.current = [];
    setHeardWaiting([]);
  }, []);

  /** A finished spoken line: English goes straight in; another language is translated into English first */
  const addHeardLine = useCallback(
    (rawText: string, hints?: LineHints) => {
      const lang = spokenRef.current;
      if (lang === 'en') {
        addLine(rawText, hints);
        return;
      }
      const text = rawText.trim().slice(0, 500);
      if (!text) return;
      const line: HeardWaiting = { text, lang, at: Date.now(), hints: takeHints(hints), english: null, done: false };
      heardQueue.current.push(line);
      setHeardWaiting(heardQueue.current.map((waiting) => waiting.text));
      const startedGeneration = generation.current;
      const finish = (english: string | null) => {
        if (line.done) return;
        line.done = true;
        line.english = english?.trim().slice(0, 500) || null;
        if (generation.current === startedGeneration) flushHeard();
      };
      const timer = setTimeout(() => finish(null), HEARD_ENGLISH_TIMEOUT_MS);
      void translate(text, 'en', lang).then(
        (english) => {
          clearTimeout(timer);
          finish(english);
        },
        () => {
          clearTimeout(timer);
          finish(null);
        }
      );
    },
    [addLine, takeHints, translate, flushHeard]
  );

  const speech = useLectureSpeech({
    onFinal: addHeardLine,
    onPermissionDenied,
    locale: speechLocale(spokenLang),
  });
  const heardLang: LanguageCode | null = spokenLang === 'en' ? null : spokenLang;
  const translateLive = useCallback(
    (text: string, code: ConversationLanguage) => translate(text, code, spokenRef.current, { live: true }),
    [translate]
  );
  const lastEntryId = entries.length ? entries[entries.length - 1].id : '';
  // The words still being said, in the speaker's language: lines still waiting for their English come first
  const heardLive = active ? [...heardWaiting, speech.interim].filter((part) => part.trim()).join(' ') : '';
  const liveLangs: ConversationLanguage[] = heardLang
    ? ['en', ...selectedLangs.filter((code) => code !== heardLang)]
    : selectedLangs;
  const liveFromSpoken = useLiveTranslations<ConversationLanguage>(heardLive, liveLangs, translateLive, lastEntryId);
  /** The English of the words still being said (the words themselves when the speaker talks English) */
  const liveEnglish = heardLang ? (heardLive ? (liveFromSpoken.en ?? '') : '') : heardLive;
  const liveTranslations: Partial<Record<LanguageCode, string>> = {};
  for (const code of selectedLangs) {
    const text = code === heardLang ? heardLive : liveFromSpoken[code];
    if (text) liveTranslations[code] = text;
  }

  // Persist finalized lecture entries locally in the browser until explicitly cleared. An opened
  // file is saved too, marked as opened, so a refresh during a live room keeps it; the next
  // visit drops it (dropOpenedLectureOnStart).
  useEffect(() => {
    saveLectureEntries(entries);
    saveLectureOrigin(entries.length ? origin : 'recorded');
  }, [entries, origin]);
  useEffect(() => {
    saveLectureSummary(summary);
  }, [summary]);
  useEffect(() => {
    saveCleanupLog(cleanupLog);
  }, [cleanupLog]);

  // Stop active lecture microphone if user leaves Lecture mode or closes Conversation view
  useEffect(() => {
    if (!active) {
      speech.stop();
    }
  }, [active, speech.stop]);

  // Translate any finalized lecture entries for all active target languages (including newly added languages)
  useEffect(() => {
    if (!active) return;
    for (const entry of entries) {
      for (const code of selectedLangs) {
        if (entry.translations[code] || entry.failedLangs[code] || entry.heard?.lang === code) continue;
        // The text is part of the key, so a corrected line translates again even while the
        // original is still in flight, and the late original result is then dropped
        const key = `${entry.id}:${code}:${entry.english}`;
        if (inFlightRef.current.has(key)) continue;
        inFlightRef.current.add(key);
        const startedGeneration = generation.current;
        const { english } = entry;
        void translate(english, code, 'en').then(
          (translation) => {
            if (generation.current !== startedGeneration) return;
            inFlightRef.current.delete(key);
            dispatch({ type: 'resolve', id: entry.id, lang: code, english, translation });
          },
          () => {
            if (generation.current !== startedGeneration) return;
            inFlightRef.current.delete(key);
            dispatch({ type: 'resolve', id: entry.id, lang: code, english, translation: null });
          }
        );
      }
    }
  }, [active, entries, selectedLangs, translate]);

  // Translate the summary into every caption language, one point at a time (the translator takes
  // up to 500 characters at once), like any other line
  useEffect(() => {
    if (!active || !summary) return;
    for (const code of selectedLangs) {
      if (summary.translations[code] || summaryFailedLangs[code]) continue;
      const { english, createdAt } = summary;
      const key = `summary:${createdAt}:${code}:${english}`;
      if (inFlightRef.current.has(key)) continue;
      inFlightRef.current.add(key);
      const startedGeneration = generation.current;
      void Promise.all(summaryPoints(english).map((point) => translate(point, code, 'en'))).then(
        (points) => {
          if (generation.current !== startedGeneration) return;
          inFlightRef.current.delete(key);
          setSummaryState((current) =>
            current && current.english === english && current.createdAt === createdAt
              ? { ...current, translations: { ...current.translations, [code]: joinSummaryPoints(points) } }
              : current
          );
        },
        () => {
          if (generation.current !== startedGeneration) return;
          inFlightRef.current.delete(key);
          setSummaryFailedLangs((failed) => ({ ...failed, [code]: true }));
        }
      );
    }
  }, [active, summary, summaryFailedLangs, selectedLangs, translate]);

  const start = useCallback(() => {
    onStartAttempt?.();
    setUiError('');
    const heard = spokenLang === 'en' ? null : spokenLang;
    const fromEnglish = selectedLangs.filter((code) => code !== heard);
    if (mtPreference === 'on-device' || (mtPreference === 'auto' && isOnDeviceTranslationSupported())) {
      // Another spoken language needs its pack into English too
      if (heard) prepareOnDeviceTranslators(['en'], heard, onPackProgress);
      prepareOnDeviceTranslators(fromEnglish, onPackProgress);
    }
    if (mtPreference === 'auto') {
      // Speech stays on Google's free service while online. Fetch the on-device pack during
      // this click (installs need one) so speech can switch over if the network drops.
      prepareOfflineSpeechIfTranslatorsReady(
        isOnDeviceTranslationSupported()
          ? [...(heard ? [{ code: 'en', source: heard }] : []), ...fromEnglish.map((code) => ({ code, source: 'en' }))]
          : [],
        [{ key: 'speech', locale: speechLocale(spokenLang) }],
        onPackProgress
      );
    }
    withMicAccess(
      () => {
        // Back from a pause: the next line records how long the mic was off
        if (pausedAtRef.current) {
          pausesRef.current.push({ kind: 'paused', from: pausedAtRef.current, to: Date.now() });
          pausedAtRef.current = 0;
        }
        speech.start(speechLocality(mtPreference));
      },
      (reason) => onPermissionDenied(reason)
    );
  }, [mtPreference, selectedLangs, spokenLang, onPackProgress, onStartAttempt, onPermissionDenied, speech]);

  const stop = useCallback(() => {
    if (speech.isListening && !pausedAtRef.current) pausedAtRef.current = Date.now();
    speech.stop();
  }, [speech]);

  /** Teacher correction of a spoken line; its translations are redone and students get the new text */
  const editLine = useCallback((id: string, text: string) => {
    dispatch({ type: 'edit', id, english: text });
  }, []);

  /** Teacher deletes a whole line; a live room's students lose it with the next update */
  const deleteLine = useCallback((id: string) => {
    dispatch({ type: 'remove', id });
  }, []);

  /** Pauses the microphone while the teacher types a correction, then picks up again */
  const setEditing = useCallback(
    (editing: boolean) => {
      if (editing) {
        // Keep words spoken just before the click instead of dropping them with the pause
        if (speech.interim.trim()) addHeardLine(speech.interim);
        speech.suspend();
      } else speech.resume();
    },
    [addHeardLine, speech.interim, speech.suspend, speech.resume]
  );

  const clear = useCallback(() => {
    if (window.confirm(ui('useLectureMode.clearTheEntireLectureTranscript'))) {
      generation.current++;
      inFlightRef.current.clear();
      dropHeardWaiting();
      dispatch({ type: 'clear' });
      pausedAtRef.current = 0;
      pausesRef.current = [];
      setOrigin('recorded');
      setSummary(null);
      setCleanupLog([]);
    }
  }, [setSummary, dropHeardWaiting]);

  /**
   * Applies the end-of-lecture cleanup that came back with the summary. Corrected lines are
   * translated first, so a save straight after has them in every language. Resolves to how many
   * lines it removed.
   */
  const applyCleanup = useCallback(
    async (plan: CleanupPlan): Promise<number> => {
      const startedGeneration = generation.current;
      const fixes = await Promise.all(
        plan.fixes.map(async (fix) => {
          const results = await Promise.allSettled(selectedLangs.map((code) => translate(fix.text, code, 'en')));
          const translations: Partial<Record<LanguageCode, string>> = {};
          results.forEach((result, i) => {
            if (result.status === 'fulfilled' && result.value.trim()) translations[selectedLangs[i]] = result.value;
          });
          return { ...fix, translations };
        })
      );
      // The lecture was cleared or replaced meanwhile
      if (generation.current !== startedGeneration) return 0;
      const full = { ...plan, fixes };
      const applied = cleanupEffects(entriesRef.current, full);
      dispatch({ type: 'cleanup', plan: full });
      setCleanupLog((runs) => addCleanupRun(runs, cleanupRun(applied)));
      return applied.dropped.length;
    },
    [selectedLangs, translate]
  );

  /** Undoes one logged cleanup change */
  const restoreCleanup = useCallback(
    (runIndex: number, changeIndex: number) => {
      const change = cleanupLog[runIndex]?.changes[changeIndex];
      if (!change || change.restored) return;
      if (change.kind === 'drop') dispatch({ type: 'restore-line', entry: change.entry });
      else if (change.kind === 'fix')
        dispatch({
          type: 'restore-fix',
          id: change.id,
          english: change.before,
          translations: change.translations,
          edited: change.edited,
        });
      else dispatch({ type: 'remove-aside', ids: change.ids, label: change.label });
      setCleanupLog((runs) => markRestored(runs, runIndex, changeIndex));
    },
    [cleanupLog]
  );

  /**
   * `summary`: the new lecture's summary (null for none); leave it out to keep the current one.
   * `opened`: the lines come from a lecture file, so they don't come back on the next visit.
   */
  const replace = useCallback(
    (
      nextEntries: LectureEntry[],
      options?: { preserveIds?: boolean; summary?: LectureSummary | null; opened?: boolean }
    ) => {
      speech.stop();
      pausedAtRef.current = 0;
      pausesRef.current = [];
      setOrigin(options?.opened ? 'opened' : 'recorded');
      generation.current++;
      inFlightRef.current.clear();
      dropHeardWaiting();
      setCleanupLog([]);
      if (options?.summary !== undefined) setSummary(options.summary);
      // A summary still translating starts over (the generation changed)
      else setSummaryFailedLangs({});
      dispatch({
        type: 'replace',
        entries: options?.preserveIds
          ? nextEntries
          : nextEntries.map((entry) => ({
              ...entry,
              id: crypto.randomUUID(),
              failedLangs: {},
            })),
      });
    },
    [speech.stop, setSummary, dropHeardWaiting]
  );

  return {
    entries,
    summary,
    summaryFailedLangs,
    setSummary,
    speech,
    liveTranslations,
    liveEnglish,
    heardLive,
    heardLang,
    uiError,
    setUiError,
    addLine,
    editLine,
    deleteLine,
    setEditing,
    start,
    stop,
    clear,
    replace,
    cleanupLog,
    applyCleanup,
    restoreCleanup,
  };
}
