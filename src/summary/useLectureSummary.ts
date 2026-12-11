import { useCallback, useEffect, useRef, useState } from 'react';
import type { CleanupPlan, LectureEntry } from '../conversation/lectureState';
import { MIN_SUMMARY_LINES, type LectureSummary, type SummaryLineHint, type TranscriptCleanup } from './protocol';
import { requestSummary, summariesAvailable } from './summaryApi';
import { isGoogleDriveConfigured } from '../lib/googleConfig';
import { ui } from '../i18n/ui';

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
  /** Drive saves are set up on this site (tests turn it off) */
  driveAvailable?: boolean;
  /**
   * Applies the transcript cleanup that comes back with the summary; resolves to how many lines
   * it removed. Without it the summary request asks for no cleanup.
   */
  applyCleanup?: (plan: CleanupPlan) => Promise<number>;
}

/** What the server can use to spot side talk and misheard words; undefined when no line has any */
export function summaryHints(entries: LectureEntry[]): (SummaryLineHint | null)[] | undefined {
  let any = false;
  const hints = entries.map((entry) => {
    const hint: SummaryLineHint = {};
    if (entry.confidence !== undefined) hint.confidence = entry.confidence;
    if (entry.volumeDb !== undefined) hint.volumeDb = entry.volumeDb;
    const offMs = (entry.micOffBefore ?? []).reduce((total, marker) => total + (marker.to - marker.from), 0);
    if (offMs >= 1000) hint.micOffSeconds = Math.round(offMs / 1000);
    if (!Object.keys(hint).length) return null;
    any = true;
    return hint;
  });
  return any ? hints : undefined;
}

/** The server's line numbers turned into the lines (by id) they were about */
export function cleanupPlan(entries: LectureEntry[], cleanup: TranscriptCleanup): CleanupPlan {
  const at = (line: number) => entries[line - 1];
  return {
    drops: cleanup.drops.flatMap((line) => (at(line) ? [{ id: at(line).id, english: at(line).english }] : [])),
    fixes: cleanup.fixes.flatMap(({ line, text }) =>
      at(line) ? [{ id: at(line).id, english: at(line).english, text, translations: {} }] : []
    ),
    asides: cleanup.asides
      .map(({ from, to, label }) => ({ ids: entries.slice(from - 1, to).map((entry) => entry.id), label }))
      .filter((aside) => aside.ids.length > 0),
  };
}

/**
 * The end-of-lecture summary and Drive save: whether a summary can be made, the one offer that
 * appears when a long lecture stops (summary, Drive save or both), and asking the server.
 */
export function useLectureSummary({
  entries,
  summary,
  setSummary,
  isListening,
  roomJustEnded,
  inLecture,
  driveAvailable = isGoogleDriveConfigured(),
  applyCleanup,
}: Options) {
  const [available, setAvailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // The offer shows once the lecture stops (or the room ends), until it is used or put away
  const [offerArmed, setOfferArmed] = useState(false);
  // The lecture (by its first line) and how many lines it had when last saved to Drive
  const [saved, setSaved] = useState<{ firstId: string; lineCount: number } | null>(null);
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
  const firstId = entries[0]?.id ?? '';
  // What the offer would do: a new or updated summary, and a Drive save of what changed
  const wantsSummary = available && (!summary || outOfDate);
  const wantsSave = driveAvailable && !(saved && saved.firstId === firstId && saved.lineCount === entries.length);
  // This lecture was summarized or saved before and has more lines now
  const changed = outOfDate || (!!saved && saved.firstId === firstId && saved.lineCount !== entries.length);

  /** Asks for a summary; true when one was made */
  const make = useCallback(async (): Promise<boolean> => {
    if (busy) return false;
    setOfferArmed(false);
    setBusy(true);
    setError('');
    // The lines as sent: the cleanup's line numbers refer to these
    const sent = entries;
    try {
      const { english, cleanup } = await requestSummary(
        sent.map((entry) => entry.english),
        applyCleanup ? { cleanup: true, hints: summaryHints(sent) } : {}
      );
      // Cleaned before the summary goes up, so it never counts as out of date
      const dropped = cleanup && applyCleanup ? await applyCleanup(cleanupPlan(sent, cleanup)) : 0;
      if (mounted.current)
        setSummary({ english, createdAt: Date.now(), lineCount: sent.length - dropped, translations: {} });
      return true;
    } catch (err) {
      if (mounted.current) setError(err instanceof Error ? err.message : ui('useLectureSummary.couldntMakeTheSummary'));
      return false;
    } finally {
      if (mounted.current) setBusy(false);
    }
  }, [busy, entries, setSummary, applyCleanup]);

  const remove = useCallback(() => {
    if (window.confirm(ui('useLectureSummary.removeTheLectureSummary'))) {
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
    wantsSummary,
    wantsSave,
    changed,
    offerVisible: inLecture && longEnough && !busy && offerArmed && !isListening && (wantsSummary || wantsSave),
    dismissOffer: () => setOfferArmed(false),
    /** A Drive save of this lecture finished: don't offer to save it again until it changes */
    markSaved: useCallback((lineCount: number) => setSaved(firstId ? { firstId, lineCount } : null), [firstId]),
  };
}
