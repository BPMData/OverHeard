import { useEffect, useMemo, useRef, useState } from 'react';
import type { LanguageCode } from '../types';
import { useLiveTranslations } from '../useLiveTranslations';
import { useDeviceFirstTranslator } from '../translation/useDeviceFirstTranslator';
import { createStudentTranslator } from './translateStudent';
import type { RoomSnapshot } from './protocol';
import { joinSummaryPoints, summaryPoints, type LectureSummary } from '../summary/protocol';

export function useStudentTranslations(
  snapshot: RoomSnapshot | null,
  language: LanguageCode | 'en',
  { onDeviceOnly = false }: { onDeviceOnly?: boolean } = {}
) {
  const [translatedBy, setTranslatedBy] = useState<'on-device' | 'gtx' | null>(null);
  const tryDeviceFirst = useDeviceFirstTranslator(language + (onDeviceOnly ? ':local' : ''));
  const translate = useMemo(
    () => createStudentTranslator(tryDeviceFirst, setTranslatedBy, { onDeviceOnly }),
    [tryDeviceFirst, onDeviceOnly]
  );
  const results = useRef(new Map<string, string | null>());
  const pending = useRef(new Set<string>());
  const [version, refresh] = useState(0);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  // Switching to or from "Only on this device" retries what the other mode couldn't translate
  useEffect(() => {
    results.current.clear();
    refresh((value) => value + 1);
  }, [onDeviceOnly]);
  const keyFor = (text: string) => `${language}\0${text}`;

  // Translate the summary first (it sits above the first line), then recent lines, with a bounded
  // queue for late joins and language changes. A missing teacher translation of a line is
  // pending, not a reason to duplicate its request.
  useEffect(() => {
    if (!snapshot || language === 'en') return;
    const summary = snapshot.summary;
    const texts = summary && !summary.translations[language] ? summaryPoints(summary.english) : [];
    for (const entry of [...snapshot.entries].reverse()) {
      if (
        entry.translations[language] ||
        (snapshot.teacherOnline &&
          !snapshot.ended &&
          snapshot.selectedLangs.includes(language) &&
          !entry.failedLangs[language])
      )
        continue;
      texts.push(entry.english);
    }
    for (const text of texts) {
      if (pending.current.size >= 3) break;
      const key = keyFor(text);
      if (results.current.has(key) || pending.current.has(key)) continue;
      pending.current.add(key);
      void translate(text, language)
        .then(
          (value) => results.current.set(key, value),
          (error) => {
            if (!(error instanceof DOMException && error.name === 'AbortError')) results.current.set(key, null);
          }
        )
        .finally(() => {
          pending.current.delete(key);
          if (results.current.size > 3000) results.current.delete(results.current.keys().next().value!);
          if (mounted.current) refresh((value) => value + 1);
        });
    }
  }, [snapshot, language, translate, version]);

  const lastEntry = snapshot?.entries[snapshot.entries.length - 1];
  // The teacher's computer can have this language selected yet fail to translate it (e.g.
  // Pashto with "Only on this device"); then this page makes its own live captions too.
  const teacherSupplies =
    language !== 'en' && !!snapshot?.selectedLangs.includes(language) && !lastEntry?.failedLangs[language];
  const liveLangs = useMemo<LanguageCode[]>(
    () => (language === 'en' || teacherSupplies ? [] : [language]),
    [language, teacherSupplies]
  );
  const studentLive = useLiveTranslations(snapshot?.interim || '', liveLangs, translate, lastEntry?.id ?? '');

  const entries = useMemo(
    () =>
      snapshot?.entries.map((entry) => {
        if (language === 'en' || entry.translations[language]) return entry;
        const local = results.current.get(`${language}\0${entry.english}`);
        return {
          ...entry,
          translations: { ...entry.translations, ...(local ? { [language]: local } : {}) },
          failedLangs: { ...entry.failedLangs, [language]: local === null },
        };
      }) || [],
    [snapshot?.entries, language, version]
  );
  // The summary in this page's language: the teacher's translation, or this page's own
  const summary = useMemo((): { summary: LectureSummary | null; failed: boolean } => {
    const source = snapshot?.summary ?? null;
    if (!source || language === 'en' || source.translations[language]) return { summary: source, failed: false };
    const points = summaryPoints(source.english).map((point) => results.current.get(`${language}\0${point}`));
    if (points.some((point) => point === null)) return { summary: source, failed: true };
    if (points.some((point) => point === undefined)) return { summary: source, failed: false };
    return {
      summary: {
        ...source,
        translations: { ...source.translations, [language]: joinSummaryPoints(points as string[]) },
      },
      failed: false,
    };
  }, [snapshot?.summary, language, version]);
  const liveText = language === 'en' ? '' : snapshot?.liveTranslations[language] || studentLive[language] || '';
  return {
    translate,
    translatedBy,
    entries,
    summary: summary.summary,
    summaryFailedLangs: language !== 'en' && summary.failed ? { [language]: true } : {},
    liveTranslations: language === 'en' ? {} : { [language]: liveText },
    hasFailures:
      language !== 'en' && entries.some((entry) => !entry.translations[language] && entry.failedLangs[language]),
    retry: () => {
      for (const [key, result] of results.current) if (result === null) results.current.delete(key);
      refresh((value) => value + 1);
    },
  };
}
