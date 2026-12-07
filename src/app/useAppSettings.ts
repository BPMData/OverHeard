import { useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_FONT_SIZE, DEFAULT_LANGUAGES, MAX_FONT_SIZE, MAX_LANGUAGES, MIN_FONT_SIZE } from '../constants';
import type { DisplayMode, LanguageCode } from '../types';
import { langsParam, parseInitialLanguages } from './settings';

/**
 * @param phone The phone layout is showing. Its captions always need a language, so "English only"
 *   is a choice on a larger screen.
 * @param lectureOpen Conversation mode is on Lecture. Its transcript can be English only too; Two-way
 *   always needs a language.
 */
export function useAppSettings(phone = false, lectureOpen = false) {
  // Language selection state hydrated from ?langs=
  const [chosenLangs, setSelectedLangs] = useState<LanguageCode[]>(() => parseInitialLanguages());
  const [subtitleLang, setSubtitleLang] = useState<LanguageCode>(() => parseInitialLanguages()[0] || 'es');

  // Display & typography controls
  const [fontSize, setFontSize] = useState<number>(DEFAULT_FONT_SIZE);
  const [showPreviousLine, setShowPreviousLine] = useState<boolean>(true);
  const [displayMode, setDisplayMode] = useState<DisplayMode>('columns');

  // Columns view and Lecture may have no translation languages (English only). Every other view
  // needs one, so leaving them with none brings back the last language that was unticked.
  const canChooseNoLanguages = !phone && (displayMode === 'columns' || (displayMode === 'conversation' && lectureOpen));
  const lastLangRef = useRef<LanguageCode>(chosenLangs[0] ?? DEFAULT_LANGUAGES[0]);
  const needsLanguage = !canChooseNoLanguages && chosenLangs.length === 0;
  // The restored language shows from this render on, so no view ever renders without one
  const selectedLangs = useMemo(
    () => (needsLanguage ? [lastLangRef.current] : chosenLangs),
    [needsLanguage, chosenLangs]
  );
  useEffect(() => {
    if (needsLanguage) setSelectedLangs([lastLangRef.current]);
  }, [needsLanguage]);

  // What the views that always need a language see (Conversation, a live room's students): the
  // last language unticked stands in while Columns shows English only, so a room keeps translating
  const languagesOrLast = useMemo(
    () => (selectedLangs.length > 0 ? selectedLangs : [lastLangRef.current]),
    [selectedLangs]
  );

  const selectedLangsRef = useRef<LanguageCode[]>(selectedLangs);

  useEffect(() => {
    selectedLangsRef.current = selectedLangs;
    if (!selectedLangs.includes(subtitleLang) && selectedLangs.length > 0) {
      setSubtitleLang(selectedLangs[0]);
    }
    const url = new URL(window.location.href);
    url.searchParams.set('langs', langsParam(selectedLangs));
    // Keep the entry's state: an open modal marks it so the Back button can close the modal
    window.history.replaceState(window.history.state, '', url.toString());
  }, [selectedLangs, subtitleLang]);

  // Toggle a target language (maximum 3; minimum 1, or 0 in Columns view and Lecture)
  const handleToggleLanguage = (code: LanguageCode) => {
    setSelectedLangs((prev) => {
      if (prev.includes(code)) {
        if (prev.length <= 1) {
          if (!canChooseNoLanguages) return prev;
          lastLangRef.current = code;
        }
        return prev.filter((c) => c !== code);
      }
      if (prev.length >= MAX_LANGUAGES) return prev;
      return [...prev, code];
    });
  };

  // Font size adjustment (20px to 56px)
  const handleAdjustFont = (delta: number) => {
    setFontSize((prev) => Math.max(MIN_FONT_SIZE, Math.min(MAX_FONT_SIZE, prev + delta)));
  };

  return {
    selectedLangs,
    setSelectedLangs,
    selectedLangsRef,
    subtitleLang,
    setSubtitleLang,
    fontSize,
    handleAdjustFont,
    handleToggleLanguage,
    displayMode,
    setDisplayMode,
    showPreviousLine,
    setShowPreviousLine,
    canChooseNoLanguages,
    languagesOrLast,
  };
}
