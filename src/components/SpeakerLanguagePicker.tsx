import { useId, useState } from 'react';
import { Info, Mic } from 'lucide-react';
import { MAX_LANGUAGES, SUPPORTED_LANGUAGES } from '../constants';
import type { ConversationLanguage, LanguageCode } from '../types';
import { ui } from '../i18n/ui';
import { languageName } from '../i18n/uiLanguage';

/**
 * The caption languages once `spoken` is the speaker's language: another language joins them
 * first (past the limit the last one drops off), so its column shows the words as said.
 */
export function languagesWithSpoken(langs: LanguageCode[], spoken: ConversationLanguage): LanguageCode[] {
  return spoken === 'en' || langs.includes(spoken) ? langs : [spoken, ...langs].slice(0, MAX_LANGUAGES);
}

/** What the setting does, in words: shown on hover, on focus, and when the ⓘ is tapped */
export function speakerLanguageTip(spoken: ConversationLanguage): string {
  return spoken === 'en'
    ? ui('speakerLanguage.tipEnglish')
    : ui('speakerLanguage.tipOther', { language: languageName(spoken, { label: true }) });
}

/**
 * "Speaker: English ▾ ⓘ" — the language the person at the microphone talks in, for Lecture and
 * Columns (docs/SOURCE-LANGUAGE.md). The ⓘ opens a short explanation; hovering the control shows
 * it too.
 */
export function SpeakerLanguagePicker({
  value,
  onChange,
  className = '',
  selectClassName = '',
  textClassName = '',
}: {
  value: ConversationLanguage;
  onChange: (lang: ConversationLanguage) => void;
  className?: string;
  selectClassName?: string;
  /** e.g. hides the word "Speaker" on narrower screens; the mic icon stays */
  textClassName?: string;
}) {
  const tipId = useId();
  const [open, setOpen] = useState(false);
  return (
    <div className={`oh-speaker ${className}`.trim()} onMouseLeave={() => setOpen(false)}>
      <label className="oh-speaker-label">
        <Mic size={14} aria-hidden="true" className="oh-speaker-mic" />
        <span className={`oh-speaker-text ${textClassName}`.trim()}>{ui('speakerLanguage.speaker')}</span>
        <select
          aria-label={ui('speakerLanguage.speakerLanguage')}
          aria-describedby={tipId}
          value={value}
          className={selectClassName}
          onChange={(event) => onChange(event.target.value as ConversationLanguage)}
        >
          <option value="en">{languageName('en', { label: true })}</option>
          {SUPPORTED_LANGUAGES.map((lang) => (
            <option key={lang.code} value={lang.code}>
              {languageName(lang.code, { label: true })}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        className="oh-speaker-info"
        aria-label={ui('speakerLanguage.whatIsThis')}
        aria-expanded={open}
        aria-controls={tipId}
        onClick={() => setOpen((shown) => !shown)}
        onBlur={() => setOpen(false)}
      >
        <Info size={14} aria-hidden="true" />
      </button>
      <div id={tipId} role="tooltip" className={`oh-speaker-tip${open ? ' is-open' : ''}`}>
        {speakerLanguageTip(value)}
      </div>
    </div>
  );
}
