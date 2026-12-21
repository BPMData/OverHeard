import type { LectureEntry } from '../conversation/lectureState';
import type { CaptionSegment, LanguageCode } from '../types';

/** What a column shows when its translation failed; the lecture translates that line again instead */
const UNAVAILABLE = 'translation unavailable';

/** A caption's "HH:MM:SS" as a time today (or yesterday, for lines said before midnight) */
export function captionTimeToEpochMs(hhmmss: string, now = Date.now()): number {
  const match = /^(\d{2}):(\d{2}):(\d{2})$/.exec(hhmmss.trim());
  if (!match) return now;
  const d = new Date(now);
  d.setHours(Number(match[1]), Number(match[2]), Number(match[3]), 0);
  // A time later than now was said yesterday
  if (d.getTime() > now + 60_000) d.setDate(d.getDate() - 1);
  return d.getTime();
}

/**
 * Turns the lines said in Columns view into lecture lines. Finished translations come
 * along; a language that failed or hadn't come back yet is left out, so the lecture translates it.
 */
export function segmentsToLectureEntries(
  segments: CaptionSegment[],
  selectedLangs: LanguageCode[],
  now = Date.now()
): LectureEntry[] {
  const entries: LectureEntry[] = [];
  for (const seg of segments) {
    const english = seg.english.trim();
    if (!english) continue;
    const translations: Partial<Record<LanguageCode, string>> = {};
    for (const code of selectedLangs) {
      const translated = seg.translations[code]?.trim();
      if (translated && translated !== UNAVAILABLE) translations[code] = translated;
    }
    // Words said in another language come along as said
    if (seg.heard) translations[seg.heard.lang] = seg.heard.text;
    entries.push({
      id: `cols-${now}-${seg.id}`,
      timestamp: captionTimeToEpochMs(seg.timestamp, now),
      english,
      translations,
      failedLangs: {},
      ...(seg.edited ? { edited: true } : {}),
      ...(seg.heard ? { heard: seg.heard } : {}),
    });
  }
  return entries;
}

/**
 * Adds `incoming` lines to a lecture in time order: each goes before the first lecture line said
 * after it. Lines already in the lecture keep their order.
 */
export function mergeLectureEntries(existing: LectureEntry[], incoming: LectureEntry[]): LectureEntry[] {
  const merged: LectureEntry[] = [];
  let next = 0;
  const sortedIncoming = [...incoming].sort((a, b) => a.timestamp - b.timestamp);
  for (const entry of existing) {
    while (next < sortedIncoming.length && sortedIncoming[next].timestamp < entry.timestamp) {
      merged.push(sortedIncoming[next++]);
    }
    merged.push(entry);
  }
  while (next < sortedIncoming.length) merged.push(sortedIncoming[next++]);
  return merged;
}
