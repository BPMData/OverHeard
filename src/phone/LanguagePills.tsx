import { useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { LANGUAGE_MAP, SUPPORTED_LANGUAGES } from '../constants';
import type { LanguageCode } from '../types';
import { ENGLISH_PAGE, type PageText } from '../rooms/pageText';
import { PhoneSheet } from './PhoneSheet';
import { ui } from '../i18n/ui';
import { languageName } from '../i18n/uiLanguage';

interface LanguagePillsProps {
  target: LanguageCode;
  /** Recently used languages, newest first; a sideways swipe moves between them */
  recent: LanguageCode[];
  onChange: (lang: LanguageCode) => void;
  source?: string;
}

const SWIPE_PX = 40;

/** "English → Português" at the top of the screen. Tap the language to change it. */
export function LanguagePills({ target, recent, onChange, source = ui('languagePills.english') }: LanguagePillsProps) {
  const [picking, setPicking] = useState(false);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const lang = LANGUAGE_MAP[target];
  const step = (by: number) => {
    if (recent.length < 2) return;
    const index = Math.max(0, recent.indexOf(target));
    onChange(recent[(index + by + recent.length) % recent.length]);
  };
  return (
    <>
      <div
        className="oh-pills"
        data-tour="phone-languages"
        role="group"
        aria-label={ui('languagePills.languages')}
        onTouchStart={(event) => {
          swipe.current = { x: event.touches[0].clientX, y: event.touches[0].clientY };
        }}
        onTouchEnd={(event) => {
          const start = swipe.current;
          swipe.current = null;
          if (!start) return;
          const dx = event.changedTouches[0].clientX - start.x;
          const dy = event.changedTouches[0].clientY - start.y;
          if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
        }}
      >
        <span className="oh-pill is-source">{source}</span>
        <ArrowRight size={18} aria-hidden="true" className="oh-pill-arrow" />
        <button
          type="button"
          className="oh-pill is-target"
          aria-label={ui('languagePills.translatingIntoNameChangeLanguage', { name: languageName(lang.code) })}
          onClick={() => setPicking(true)}
        >
          <span lang={lang.code} dir={lang.dir}>
            {lang.nativeName}
          </span>
        </button>
        {recent.length > 1 && (
          <span className="oh-pill-dots" aria-hidden="true">
            {recent.map((code) => (
              <i key={code} className={code === target ? 'is-on' : ''} />
            ))}
          </span>
        )}
      </div>
      <PhoneSheet open={picking} onClose={() => setPicking(false)} title={ui('languagePills.translateInto')}>
        <LanguageList
          value={target}
          onPick={(code) => {
            setPicking(false);
            if (code !== 'en') onChange(code);
          }}
        />
      </PhoneSheet>
    </>
  );
}

/** Every language as one big row, native name first */
export function LanguageList({
  value,
  onPick,
  includeEnglish = false,
  page: { t } = ENGLISH_PAGE,
}: {
  value: LanguageCode | 'en';
  onPick: (code: LanguageCode | 'en') => void;
  includeEnglish?: boolean;
  page?: PageText;
}) {
  return (
    <div className="oh-lang-list" role="radiogroup" aria-label={t('languageSection')}>
      {includeEnglish && (
        <button
          type="button"
          role="radio"
          aria-checked={value === 'en'}
          className={value === 'en' ? 'is-on' : ''}
          onClick={() => onPick('en')}
        >
          <span>{t('englishOnly')}</span>
        </button>
      )}
      {SUPPORTED_LANGUAGES.map((lang) => (
        <button
          key={lang.code}
          type="button"
          role="radio"
          aria-checked={value === lang.code}
          className={value === lang.code ? 'is-on' : ''}
          onClick={() => onPick(lang.code)}
        >
          <span lang={lang.code} dir={lang.dir}>
            {lang.nativeName}
          </span>
          <small>{languageName(lang.code, { label: true })}</small>
        </button>
      ))}
    </div>
  );
}
