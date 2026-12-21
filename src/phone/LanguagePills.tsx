import { useRef, useState } from 'react';
import { ArrowLeftRight, ArrowRight } from 'lucide-react';
import { LANGUAGE_MAP, SUPPORTED_LANGUAGES } from '../constants';
import type { ConversationLanguage, LanguageCode } from '../types';
import { ENGLISH_PAGE, type PageText } from '../rooms/pageText';
import { PhoneSheet } from './PhoneSheet';
import { ui } from '../i18n/ui';
import { languageName } from '../i18n/uiLanguage';

interface LanguagePillsProps<L extends ConversationLanguage> {
  target: L;
  /** Recently used languages, newest first; a sideways swipe moves between them */
  recent: L[];
  onChange: (lang: L) => void;
  source?: string;
  /**
   * Lecture: the language the speaker talks in. With `onSpoken` the first pill opens a list to
   * change it, and English can be the target (the speaker's words translated into English).
   */
  spoken?: ConversationLanguage;
  onSpoken?: (lang: ConversationLanguage) => void;
  /**
   * Lecture: swaps the two languages, e.g. English → Português becomes Português → English. Offered
   * as the first row of both language lists.
   */
  onSwap?: () => void;
}

const SWIPE_PX = 40;

const pillName = (code: ConversationLanguage) =>
  code === 'en' ? (
    ui('languagePills.english')
  ) : (
    <span lang={code} dir={LANGUAGE_MAP[code].dir}>
      {LANGUAGE_MAP[code].nativeName}
    </span>
  );

/** "English → Português" at the top of the screen. Tap the language to change it. */
export function LanguagePills<L extends ConversationLanguage>({
  target,
  recent,
  onChange,
  source = ui('languagePills.english'),
  spoken = 'en',
  onSpoken,
  onSwap,
}: LanguagePillsProps<L>) {
  const [picking, setPicking] = useState(false);
  const [pickingSpoken, setPickingSpoken] = useState(false);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const targetName = target === 'en' ? ui('languagePills.english') : languageName(target);
  const step = (by: number) => {
    if (recent.length < 2) return;
    const index = Math.max(0, recent.indexOf(target));
    onChange(recent[(index + by + recent.length) % recent.length]);
  };
  // The top row has no room to spare on a small phone, so the swap is the first row of both lists
  const swapRow = (close: () => void) =>
    onSwap &&
    target !== spoken && (
      <button
        type="button"
        className="oh-swap-row"
        onClick={() => {
          close();
          onSwap();
        }}
      >
        <ArrowLeftRight size={20} aria-hidden="true" />
        <span>
          {ui('languagePills.swapLanguages')}: {pillName(target)} → {pillName(spoken)}
        </span>
      </button>
    );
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
        {onSpoken ? (
          <button
            type="button"
            className="oh-pill is-source"
            aria-label={ui('languagePills.speakerTalksNameChangeLanguage', {
              name: spoken === 'en' ? ui('languagePills.english') : languageName(spoken),
            })}
            onClick={() => setPickingSpoken(true)}
          >
            {pillName(spoken)}
          </button>
        ) : (
          <span className="oh-pill is-source">{source}</span>
        )}
        <ArrowRight size={18} aria-hidden="true" className="oh-pill-arrow" />
        <button
          type="button"
          className="oh-pill is-target"
          aria-label={ui('languagePills.translatingIntoNameChangeLanguage', { name: targetName })}
          onClick={() => setPicking(true)}
        >
          {pillName(target)}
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
        {swapRow(() => setPicking(false))}
        <LanguageList
          value={target}
          // English is a target only when the speaker talks another language
          includeEnglish={Boolean(onSpoken) && spoken !== 'en'}
          englishLabel={ui('languagePills.english')}
          onPick={(code) => {
            setPicking(false);
            if (code === spoken) return;
            if (code !== 'en' || (onSpoken && spoken !== 'en')) onChange(code as L);
          }}
        />
      </PhoneSheet>
      {onSpoken && (
        <PhoneSheet
          open={pickingSpoken}
          onClose={() => setPickingSpoken(false)}
          title={ui('languagePills.languageBeingSpoken')}
        >
          {swapRow(() => setPickingSpoken(false))}
          <LanguageList
            value={spoken}
            includeEnglish
            englishLabel={ui('languagePills.english')}
            onPick={(code) => {
              setPickingSpoken(false);
              onSpoken(code);
            }}
          />
        </PhoneSheet>
      )}
    </>
  );
}

/** Every language as one big row, native name first */
export function LanguageList({
  value,
  onPick,
  includeEnglish = false,
  englishLabel,
  page: { t } = ENGLISH_PAGE,
}: {
  value: LanguageCode | 'en';
  onPick: (code: LanguageCode | 'en') => void;
  includeEnglish?: boolean;
  /** The English row's name: "English only" unless given */
  englishLabel?: string;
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
          <span>{englishLabel ?? t('englishOnly')}</span>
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
