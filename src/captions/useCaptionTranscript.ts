import { useCallback, useMemo, useRef, useState, type FormEvent, type RefObject } from 'react';
import { formatTimestamp, LIVE_INTERIM_TRANSLATION } from '../app/settings';
import type { LectureEntry } from '../conversation/lectureState';
import { exportFileName } from '../lib/exportFileName';
import { roomJson } from '../rooms/protocol';
import type { CaptionSegment, ConversationLanguage, LanguageCode } from '../types';
import { useLiveTranslations } from '../useLiveTranslations';
import type { useTranslator } from '../translation/useTranslator';

type TranscriptOptions = Pick<ReturnType<typeof useTranslator>, 'fetchMT'> & {
  selectedLangs: LanguageCode[];
  selectedLangsRef: RefObject<LanguageCode[]>;
  stopColumnPlayback: () => void;
  /**
   * The language the speaker talks in (English by default). Another language is heard as is,
   * translated into English, and the other languages translate from that English
   * (docs/SOURCE-LANGUAGE.md).
   */
  spokenLang?: ConversationLanguage;
};

export function useCaptionTranscript({
  selectedLangs,
  selectedLangsRef,
  stopColumnPlayback,
  fetchMT,
  spokenLang = 'en',
}: TranscriptOptions) {
  const spokenRef = useRef(spokenLang);
  spokenRef.current = spokenLang;
  const heardLang: LanguageCode | null = spokenLang === 'en' ? null : spokenLang;
  const [confirmClear, setConfirmClear] = useState<boolean>(false);
  const [interimTranscript, setInterimTranscript] = useState<string>('');
  // Transcript store
  const [segments, setSegments] = useState<CaptionSegment[]>([]);
  const segmentsRef = useRef(segments);
  segmentsRef.current = segments;

  // Silent testing input
  const [manualInput, setManualInput] = useState<string>('');

  const nextIdRef = useRef<number>(1);
  const finalizedHistoryRef = useRef<string[]>([]);
  // Live (interim) translation state
  // Bumped whenever a phrase is finalized or the transcript is cleared: starts a new live utterance
  const [liveSegment, setLiveSegment] = useState(0);

  // Interim speech: translate the in-progress sentence so captions appear while the teacher is
  // still talking, even through a long run-on sentence with no pause
  const clearLiveTranslation = useCallback(() => setLiveSegment((value) => value + 1), []);
  const fetchLive = useCallback(
    (text: string, lang: ConversationLanguage) => fetchMT(text, lang, spokenRef.current, { live: true }),
    [fetchMT]
  );
  // Another spoken language: the live words go into English too, and their own column shows them as said
  const liveLangs: ConversationLanguage[] = heardLang
    ? ['en', ...selectedLangs.filter((code) => code !== heardLang)]
    : selectedLangs;
  const liveFromSpoken = useLiveTranslations<ConversationLanguage>(
    LIVE_INTERIM_TRANSLATION ? interimTranscript : '',
    liveLangs,
    fetchLive,
    String(liveSegment)
  );
  /** The English of the words still being said (the words themselves when the speaker talks English) */
  const liveEnglish = heardLang ? (interimTranscript.trim() ? (liveFromSpoken.en ?? '') : '') : interimTranscript;
  const liveTranslations: Partial<Record<string, string>> = { ...liveFromSpoken };
  delete liveTranslations.en;
  if (heardLang && interimTranscript.trim()) liveTranslations[heardLang] = interimTranscript;

  // Translate a segment's English into every selected language in parallel (each column paints as
  // soon as its translation lands). A result for English since corrected by the teacher is dropped.
  const translateSegment = useCallback(
    (segmentId: number, phrase: string, heard?: CaptionSegment['heard']) => {
      // The words as said are their own language's caption
      const langs = selectedLangsRef.current.filter((code) => code !== heard?.lang);
      const patch = (fn: (seg: CaptionSegment) => CaptionSegment) =>
        setSegments((prev) => prev.map((seg) => (seg.id === segmentId && seg.english === phrase ? fn(seg) : seg)));

      let failures = 0;
      const mtJobs = langs.map((code) =>
        fetchMT(phrase, code).then(
          (translation) =>
            patch((seg) => ({
              ...seg,
              translations: { ...seg.translations, [code]: translation },
            })),
          () => {
            failures += 1;
            patch((seg) => ({
              ...seg,
              translations: {
                ...seg.translations,
                [code]: 'translation unavailable',
              },
            }));
          }
        )
      );

      void Promise.all(mtJobs).then(() => {
        patch((seg) => ({
          ...seg,
          // With no languages chosen (English only) there is nothing to fail
          status: langs.length > 0 && failures === langs.length ? 'error' : 'done',
        }));
      });
    },
    [fetchMT, selectedLangsRef]
  );

  // Finalized phrase: add it, then translate it. Typed test lines (`typed`) are always English.
  const handleFinalizedPhrase = useCallback(
    (rawPhrase: string, { typed = false }: { typed?: boolean } = {}) => {
      const phrase = rawPhrase.trim().slice(0, 500);
      if (!phrase) return;

      const segmentId = nextIdRef.current++;
      const lang = typed ? 'en' : spokenRef.current;
      if (lang === 'en') {
        setSegments((prev) => [
          ...prev,
          { id: segmentId, timestamp: formatTimestamp(), english: phrase, translations: {}, status: 'translating' },
        ]);
        translateSegment(segmentId, phrase);
        return;
      }
      // Heard in another language: show the words as said at once, then their English, then the rest
      const heard = { lang, text: phrase };
      setSegments((prev) => [
        ...prev,
        {
          id: segmentId,
          timestamp: formatTimestamp(),
          english: '',
          translations: { [lang]: phrase },
          status: 'translating',
          heard,
        },
      ]);
      const withEnglish = (english: string) => {
        setSegments((prev) => prev.map((seg) => (seg.id === segmentId && !seg.english ? { ...seg, english } : seg)));
        translateSegment(segmentId, english, heard);
      };
      fetchMT(phrase, 'en', lang).then(
        (english) => withEnglish(english.trim().slice(0, 500) || phrase),
        // No English: the line keeps the words as said in its English place rather than nothing
        () => withEnglish(phrase)
      );
    },
    [fetchMT, translateSegment]
  );

  // Teacher correction of a finished line: replace the English and translate it again
  const editSegment = useCallback(
    (segmentId: number, rawText: string) => {
      const english = rawText.trim().slice(0, 500);
      if (!english) return;
      setSegments((prev) =>
        prev.map((seg) =>
          seg.id === segmentId
            ? {
                ...seg,
                english,
                translations: seg.heard ? { [seg.heard.lang]: seg.heard.text } : {},
                status: 'translating',
                edited: true,
              }
            : seg
        )
      );
      translateSegment(segmentId, english, segmentsRef.current.find((seg) => seg.id === segmentId)?.heard);
    },
    [translateSegment]
  );

  // Lecture-compatible JSON transcript (the same file the download and Save to Drive write)
  const exportState = useMemo(() => {
    const toEpochMs = (hhmmss: string): number => {
      const match = /^(\d{2}):(\d{2}):(\d{2})$/.exec(hhmmss.trim());
      if (!match) return Date.now();
      const d = new Date();
      d.setHours(Number(match[1]), Number(match[2]), Number(match[3]), 0);
      return d.getTime();
    };

    const entries: LectureEntry[] = [];
    for (const seg of segments) {
      const english = seg.english.trim();
      if (!english) continue;
      const translations: Partial<Record<LanguageCode, string>> = {};
      const failedLangs: Partial<Record<LanguageCode, boolean>> = {};
      for (const code of selectedLangs) {
        const translated = seg.translations[code]?.trim();
        if (translated) {
          translations[code] = translated;
        } else if (seg.status === 'error') {
          failedLangs[code] = true;
        }
      }
      if (seg.heard) translations[seg.heard.lang] = seg.heard.text;
      entries.push({
        id: `seg-${seg.id}`,
        timestamp: toEpochMs(seg.timestamp),
        english,
        translations,
        failedLangs,
        ...(seg.heard ? { heard: seg.heard } : {}),
      });
    }

    return { selectedLangs, entries };
  }, [segments, selectedLangs]);

  const handleExportJson = () => {
    if (exportState.entries.length === 0) return;
    const jsonContent = roomJson(exportState);
    const blob = new Blob([jsonContent], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = exportFileName('columns');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // Clear transcript history
  const handleClearConfirm = () => {
    stopColumnPlayback();
    setSegments([]);
    setInterimTranscript('');
    finalizedHistoryRef.current = [];
    clearLiveTranslation();
    setConfirmClear(false);
  };

  // Submit silent test sentence
  const handleManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    handleFinalizedPhrase(manualInput, { typed: true });
    setManualInput('');
  };

  // Burst test (5 rapid sentences to exercise parallel per-language translation)
  const handleBurstTest = () => {
    const burstSentences = [
      'Good morning class, today we are studying the water cycle.',
      'First, solar energy warms water on the surface of oceans and lakes.',
      'This causes evaporation, turning liquid water into invisible water vapor.',
      'As the warm air rises into the atmosphere, it cools down and condenses into clouds.',
      'Finally, precipitation returns water to the Earth as rain, snow, or sleet.',
    ];
    burstSentences.forEach((sentence) => {
      handleFinalizedPhrase(sentence, { typed: true });
    });
  };

  const currentSegment = segments.length > 0 ? segments[segments.length - 1] : null;
  const previousSegment = segments.length > 1 ? segments[segments.length - 2] : null;

  return {
    segments,
    currentSegment,
    previousSegment,
    handleFinalizedPhrase,
    editSegment,
    interimTranscript,
    setInterimTranscript,
    clearLiveTranslation,
    liveTranslations,
    liveEnglish,
    heardLang,
    confirmClear,
    setConfirmClear,
    handleClearConfirm,
    handleExportJson,
    exportState,
    manualInput,
    setManualInput,
    handleManualSubmit,
    handleBurstTest,
  };
}
