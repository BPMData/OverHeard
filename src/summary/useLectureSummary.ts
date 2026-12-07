import { useCallback, useEffect, useRef, useState } from 'react';
import type { LectureEntry } from '../conversation/lectureState';
import { MIN_SUMMARY_LINES, type LectureSummary } from './protocol';
import { requestSummary, summariesAvailable } from './summaryApi';

interface Options {
  entries: LectureEntry[];
  summary: LectureSummary | null;
  setSummary: (summary: LectureSummary | null) => void;
  /** The microphone is on: the lecture is still going */
  isListening: boolean;
  /** The teacher just ended the room */
  roomJustEnded: boolean;
  /** Lecture is on screen */
  inLecture: boolean;
}

/**
 * The end-of-lecture summary: whether one can be made, the offer that appears when a long lecture
 * stops, and asking the server for it.
 */
export function useLectureSummary({ entries, summary, setSummary, isListening, roomJustEnded, inLecture }: Options) {
  const [available, setAvailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // The offer shows once the lecture stops (or the room ends), until it is used or put away
  const [offerArmed, setOfferArmed] = useState(false);
  const wasListening = useRef(isListening);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    void summariesAvailable().then((value) => {
      if (mounted.current) setAvailable(value);
    });
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (wasListening.current && !isListening) setOfferArmed(true);
    if (isListening) setOfferArmed(false);
    wasListening.current = isListening;
  }, [isListening]);
  useEffect(() => {
    if (roomJustEnded) setOfferArmed(true);
  }, [roomJustEnded]);

  const longEnough = entries.length >= MIN_SUMMARY_LINES;
  // Lines were added or deleted after the summary was made
  const outOfDate = !!summary && summary.lineCount !== entries.length;
  const canMake = available && longEnough && !busy;

  const make = useCallback(async () => {
    if (busy) return;
    setOfferArmed(false);
    setBusy(true);
    setError('');
    const lineCount = entries.length;
    try {
      const english = await requestSummary(entries.map((entry) => entry.english));
      if (mounted.current) setSummary({ english, createdAt: Date.now(), lineCount, translations: {} });
    } catch (err) {
      if (mounted.current) setError(err instanceof Error ? err.message : 'Couldn’t make the summary.');
    } finally {
      if (mounted.current) setBusy(false);
    }
  }, [busy, entries, setSummary]);

  const remove = useCallback(() => {
    if (window.confirm('Remove the lecture summary? You can make a new one from the File menu.')) {
      setSummary(null);
      setError('');
    }
  }, [setSummary]);

  return {
    available,
    longEnough,
    outOfDate,
    canMake,
    busy,
    error,
    clearError: () => setError(''),
    make,
    remove,
    offerVisible: inLecture && canMake && offerArmed && !isListening && (!summary || outOfDate),
    dismissOffer: () => setOfferArmed(false),
  };
}
