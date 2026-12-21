import { useEffect, useState } from 'react';
import { ON_DEVICE_TIMEOUT_MS, rejectAfter } from '../app/settings';
import { LANGUAGE_MAP } from '../constants';
import { getOnDeviceAvailability, hasOnDeviceWorked, onOnDeviceWorkedChange } from '../onDevice';
import type { ConversationLanguage, LanguageCode } from '../types';
import { hasBergamotModel } from './bergamot/engine';
import { ui, uiPlural } from '../i18n/ui';
import { languageName } from '../i18n/uiLanguage';

export interface LanguagePair {
  source: ConversationLanguage;
  target: ConversationLanguage;
}

/**
 * English to each language: what lecture captions translate. A speaker talking another language
 * (`spoken`) is translated into English first, and that language needs no translation itself.
 */
export const fromEnglish = (langs: readonly LanguageCode[], spoken: ConversationLanguage = 'en'): LanguagePair[] => [
  ...(spoken === 'en' ? [] : [{ source: spoken, target: 'en' as const }]),
  ...langs.filter((target) => target !== spoken).map((target) => ({ source: 'en' as const, target })),
];

/** Both directions of a two-way conversation. */
export const bothWays = (a: ConversationLanguage, b: ConversationLanguage): LanguagePair[] =>
  a === b
    ? []
    : [
        { source: a, target: b },
        { source: b, target: a },
      ];

/**
 * Languages that "Only on this device" can't translate here, so the page can say why their
 * captions stay untranslated. A pair names its non-English language (the target when neither is
 * English). Chrome's check can hang in a browser without its translation service; then only a
 * pair with a downloadable pack counts as translatable. A pair that has already translated on
 * this device always counts: Chrome's check misreports while offline.
 */
export function useLanguagesNeedingOnline(pairs: readonly LanguagePair[], active: boolean): LanguageCode[] {
  const [missing, setMissing] = useState<LanguageCode[]>([]);
  // Bumped when a pair is found working (or missing), so a stale warning clears at once
  const [workedVersion, setWorkedVersion] = useState(0);
  useEffect(() => onOnDeviceWorkedChange(() => setWorkedVersion((v) => v + 1)), []);
  const key = pairs.map((p) => p.source + '>' + p.target).join(',');
  useEffect(() => {
    if (!active || pairs.length === 0) {
      setMissing([]);
      return;
    }
    let cancelled = false;
    void Promise.all(
      pairs.map(({ source, target }) => {
        const named = (target === 'en' ? source : target) as LanguageCode;
        return rejectAfter(getOnDeviceAvailability(target, source), ON_DEVICE_TIMEOUT_MS).then(
          (status) => (status === 'unavailable' ? named : null),
          () => (hasBergamotModel(target, source) || hasOnDeviceWorked(target, source) ? null : named)
        );
      })
    ).then((results) => {
      if (cancelled) return;
      const found = results.filter((lang): lang is LanguageCode => lang !== null && lang in LANGUAGE_MAP);
      setMissing([...new Set(found)]);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for `pairs`
  }, [key, active, workedVersion]);
  return missing;
}

/**
 * "⚠ Haitian Creole, Pashto: need online translation" and its longer explanation. `rooms`: the
 * page can host a live student room, so say what students get.
 */
export function needOnlineText(
  langs: readonly LanguageCode[],
  { rooms = false }: { rooms?: boolean } = {}
): { names: string; label: string; title: string } {
  const names = langs.map((lang) => languageName(lang)).join(', ');
  const title = uiPlural('needOnline.cantTranslateHere', langs.length, { names });
  return {
    names,
    label: uiPlural('needOnline.label', langs.length, { names }),
    title: rooms ? `${title} ${ui('needOnline.studentsStillTranslate')}` : title,
  };
}
