import { useCallback, useState } from 'react';
import { loadLectureEntries, type LectureEntry } from '../conversation/lectureState';
import type { CaptionSegment, LanguageCode } from '../types';
import { mergeLectureEntries, segmentsToLectureEntries } from './columnsToLecture';

interface Options {
  segments: CaptionSegment[];
  selectedLangs: LanguageCode[];
  /** Lecture is on screen */
  inLecture: boolean;
  /** Puts the whole lecture (its own lines plus the ones brought over) in place */
  setLecture: (entries: LectureEntry[]) => void;
}

/**
 * Offers, once, to copy the lines said in Columns or Subtitle view into Lecture. Nothing comes
 * over on its own, so an unrelated earlier session never lands in front of students. Bringing the
 * lines over, dismissing the offer, or starting the lecture all settle those lines; only lines said
 * after that are offered next time.
 */
export function useBringOverOffer({ segments, selectedLangs, inLecture, setLecture }: Options) {
  // Caption segment ids only grow during a page load (clearing the captions doesn't reset them)
  const [settledThrough, setSettledThrough] = useState(0);
  const pending = segments.filter((seg) => seg.id > settledThrough && seg.english.trim());
  const lastId = segments.length > 0 ? segments[segments.length - 1].id : 0;
  const count = inLecture ? pending.length : 0;

  const dismiss = useCallback(() => setSettledThrough(lastId), [lastId]);

  const bringOver = () => {
    // The lecture saves every change in the browser, so the saved copy is the lecture on screen
    setLecture(mergeLectureEntries(loadLectureEntries(), segmentsToLectureEntries(pending, selectedLangs)));
    dismiss();
  };

  /** Starting the lecture means the teacher has moved on: put the offer away */
  const onLectureStart = () => {
    if (count > 0) dismiss();
  };

  return { count, bringOver, dismiss, onLectureStart };
}
