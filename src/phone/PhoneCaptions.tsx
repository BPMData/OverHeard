import { useState, type ReactNode } from 'react';
import {
  BookOpen,
  Captions,
  Compass,
  HelpCircle,
  MessageSquareWarning,
  Moon,
  Pause,
  Settings,
  Sun,
  Users,
} from 'lucide-react';
import { openPastePage, PasteTextButton } from '../paste/PasteTextButton';
import { LANGUAGE_MAP, MAX_LANGUAGES } from '../constants';
import { openProblemReport } from '../report/ProblemReportModal';
import { JoinRoomForm } from '../rooms/StudentRoom';
import type { CaptionSegment, ConversationLanguage, LanguageCode } from '../types';
import { CaptionStream, type StreamLine } from './CaptionStream';
import { LanguagePills } from './LanguagePills';
import { LIVE_LINE_ID, MAIN_CAPTION_COLOR, SUB_CAPTION_COLOR } from './lectureLines';
import { MicButton, type RadialOption } from './MicButton';
import { PhoneSheet, SheetSection } from './PhoneSheet';
import { useIdleFade } from './useIdleFade';
import { savePhoneLayoutChoice } from './usePhoneLayout';
import { requestTourReplay } from '../tour/tourStorage';
import './phone.css';
import { ui, uiRich } from '../i18n/ui';

export type PhoneMode = 'captions' | 'lecture' | 'two-way';

/** The three modes the big button's wheel and the settings sheet both offer */
export function modeOptions(current: PhoneMode, choose: (mode: PhoneMode) => void, extra: RadialOption[] = []) {
  const options: RadialOption[] = [
    {
      id: 'captions',
      label: ui('phoneCaptions.captions'),
      icon: <Captions size={22} />,
      onSelect: () => choose('captions'),
    },
    {
      id: 'lecture',
      label: ui('phoneCaptions.lecture'),
      icon: <BookOpen size={22} />,
      onSelect: () => choose('lecture'),
    },
    { id: 'two-way', label: ui('phoneCaptions.convo'), icon: <Users size={22} />, onSelect: () => choose('two-way') },
    ...extra,
  ];
  return options.map((option) => ({ ...option, current: option.id === current }));
}

export function ModeButtons({ current, choose }: { current: PhoneMode; choose: (mode: PhoneMode) => void }) {
  return (
    <div className="oh-mode-buttons" data-layout-wrap-ok role="group" aria-label={ui('phoneCaptions.mode')}>
      {modeOptions(current, choose).map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={option.current}
          className={option.current ? 'is-on' : ''}
          onClick={option.onSelect}
        >
          {option.icon}
          <span>{option.label}</span>
        </button>
      ))}
    </div>
  );
}

interface PhoneCaptionsProps {
  isListening: boolean;
  canListen: boolean;
  toggleListening: () => void;
  selectedLangs: LanguageCode[];
  setSelectedLangs: (langs: LanguageCode[]) => void;
  target: LanguageCode;
  setTarget: (lang: LanguageCode) => void;
  segments: CaptionSegment[];
  /** The words still being said, in the speaker's language */
  interimTranscript: string;
  /** Their English (the words themselves when the speaker talks English) */
  liveEnglish: string;
  liveTranslations: Partial<Record<string, string>>;
  /** The language the speaker talks in; English unless swapped */
  spokenLang: ConversationLanguage;
  onSpokenLang: (lang: ConversationLanguage) => void;
  fontSize: number;
  onAdjustFont: (delta: number) => void;
  isDark: boolean;
  setIsDark: (dark: boolean) => void;
  onMode: (mode: PhoneMode) => void;
  speak: (lang: LanguageCode, text: string) => void;
  onOpenLanguages: () => void;
  onOpenSettings: () => void;
  onOpenGuide: () => void;
  /** Browser, microphone and import notices */
  banners: ReactNode;
  speechStatusNotice: string | null;
  packPanel: ReactNode;
  translatorPicker: ReactNode;
  fileMenu: ReactNode;
  clearConfirm: ReactNode;
  testInput: ReactNode;
}

/**
 * The main screen on a phone: captions fill the screen, one big button starts and stops
 * listening, and the language pair sits at the top. The rest is behind the gear.
 */
export function PhoneCaptions({
  isListening,
  canListen,
  toggleListening,
  selectedLangs,
  setSelectedLangs,
  target,
  setTarget,
  segments,
  interimTranscript,
  liveEnglish,
  liveTranslations,
  spokenLang,
  onSpokenLang,
  fontSize,
  onAdjustFont,
  isDark,
  setIsDark,
  onMode,
  speak,
  onOpenLanguages,
  onOpenSettings,
  onOpenGuide,
  banners,
  speechStatusNotice,
  packPanel,
  translatorPicker,
  fileMenu,
  clearConfirm,
  testInput,
}: PhoneCaptionsProps) {
  const [open, setOpen] = useState(false);
  const { faded, wake } = useIdleFade(isListening && !open);
  const heard = spokenLang === 'en' ? null : spokenLang;
  // With another spoken language, English is read big by default and the speaker's words go under it
  const readable: ConversationLanguage[] = heard
    ? ['en', ...selectedLangs.filter((code) => code !== heard)]
    : selectedLangs;
  const [shownHeard, setShownHeard] = useState<ConversationLanguage>('en');
  const view: ConversationLanguage = heard ? (readable.includes(shownHeard) ? shownHeard : 'en') : target;
  const lang = LANGUAGE_MAP[view === 'en' ? target : view];
  const chooseTarget = (code: ConversationLanguage) => {
    setShownHeard(code);
    if (code === 'en') return;
    // A new language joins the front of the list (the oldest drops off past the limit)
    if (!selectedLangs.includes(code)) setSelectedLangs([code, ...selectedLangs].slice(0, MAX_LANGUAGES));
    setTarget(code);
  };
  const chooseSpoken = (code: ConversationLanguage) => {
    onSpokenLang(code);
    setShownHeard('en');
  };
  /** The two pills trade places: English → Português becomes Português → English, and back */
  const swap = () => {
    if (view === spokenLang) return;
    const reader = spokenLang;
    onSpokenLang(view);
    if (reader === 'en') setShownHeard('en');
    else chooseTarget(reader);
  };
  const english = (text: string) => ({ text, lang: 'en', color: SUB_CAPTION_COLOR });
  const big = (text: string, code: ConversationLanguage) => ({
    text,
    lang: code,
    dir: code === 'en' ? ('ltr' as const) : LANGUAGE_MAP[code].dir,
    color: MAIN_CAPTION_COLOR,
  });
  const lines = segments.map((segment): StreamLine => {
    if (view === 'en') {
      return {
        id: String(segment.id),
        main: segment.english ? big(segment.english, 'en') : null,
        pending: segment.english ? undefined : 'translating',
        sub: segment.heard ? { text: segment.heard.text, lang: segment.heard.lang, color: SUB_CAPTION_COLOR } : null,
      };
    }
    const translated = segment.translations[view];
    return {
      id: String(segment.id),
      main: translated ? big(translated, view) : null,
      pending: translated ? undefined : segment.status === 'error' ? 'error' : 'translating',
      sub: segment.english ? english(segment.english) : null,
      tapLabel: ui('phoneCaptions.readAloud'),
      onTap: translated ? () => speak(view, translated) : undefined,
    };
  });
  const speaking = interimTranscript.trim().length > 0;
  const liveMain = view === 'en' ? liveEnglish : liveTranslations[view];
  const live: StreamLine | null = speaking
    ? {
        id: LIVE_LINE_ID,
        main: liveMain ? big(liveMain, view) : null,
        pending: liveMain ? undefined : 'translating',
        sub:
          view === 'en'
            ? heard
              ? { text: interimTranscript, lang: heard, color: SUB_CAPTION_COLOR }
              : null
            : liveEnglish
              ? english(liveEnglish)
              : null,
      }
    : null;
  const options = modeOptions(
    'captions',
    onMode,
    isListening
      ? [{ id: 'pause', label: ui('phoneCaptions.pause'), icon: <Pause size={22} />, onSelect: toggleListening }]
      : []
  );

  return (
    <div
      className={`conversation-mode oh-phone oh-captions ${isDark ? 'conversation-dark' : 'oh-phone-light'}${faded ? ' is-faded' : ''}`}
      onPointerDown={wake}
    >
      <div className="oh-top">
        <LanguagePills
          target={view}
          recent={readable}
          onChange={chooseTarget}
          spoken={spokenLang}
          onSpoken={chooseSpoken}
          onSwap={swap}
        />
        <PasteTextButton onClick={openPastePage} className="oh-phone-icon-btn" labelClassName="hidden" iconSize={22} />
        <button
          type="button"
          className="oh-phone-icon-btn oh-gear"
          data-tour="phone-settings"
          aria-label={ui('phoneCaptions.settingsAndMore')}
          aria-expanded={open}
          onClick={() => setOpen(true)}
        >
          <Settings size={22} aria-hidden="true" />
        </button>
      </div>
      <div className="oh-banners">
        {banners}
        {packPanel}
        {speechStatusNotice && <p role="status">{speechStatusNotice}</p>}
        {clearConfirm}
      </div>
      <CaptionStream
        lines={lines}
        live={live}
        fontSize={fontSize}
        onFontSize={(size) => onAdjustFont(size - fontSize)}
        isDark={isDark}
        label={ui('phoneCaptions.captions')}
        empty={
          <>
            <p>{ui('phoneCaptions.tapTheButtonAndTalk')}</p>
            <p>
              {uiRich('phoneCaptions.yourWordsAppearHereIn', { language: lang.nativeName }, [
                <span lang={lang.code} dir={lang.dir}>
                  {null}
                </span>,
              ])}
            </p>
          </>
        }
      />
      <div className="oh-bottom">
        <MicButton
          listening={isListening}
          disabled={!canListen}
          onToggle={toggleListening}
          options={options}
          startLabel={ui('phoneCaptions.startListening')}
          stopLabel={ui('phoneCaptions.stopListening')}
        />
      </div>

      <PhoneSheet open={open} onClose={() => setOpen(false)} title={ui('phoneCaptions.settingsAndMore')} keepMounted>
        <SheetSection title={ui('phoneCaptions.mode')}>
          <ModeButtons
            current="captions"
            choose={(mode) => {
              setOpen(false);
              onMode(mode);
            }}
          />
        </SheetSection>
        <SheetSection title={ui('phoneCaptions.languages')}>
          <button type="button" onClick={onOpenLanguages}>
            {uiRich('phoneCaptions.chooseUpToMaxLanguages', { MAX_LANGUAGES })}
          </button>
          {translatorPicker}
        </SheetSection>
        <SheetSection title={ui('phoneCaptions.text')}>
          <span className="oh-size">
            <button type="button" aria-label={ui('phoneCaptions.smallerText')} onClick={() => onAdjustFont(-4)}>
              A−
            </button>
            <span aria-live="polite">{uiRich('phoneCaptions.fontsizePx', { fontSize })}</span>
            <button type="button" aria-label={ui('phoneCaptions.largerText')} onClick={() => onAdjustFont(4)}>
              A+
            </button>
          </span>
          <button
            type="button"
            className="inline-flex items-center gap-1.5"
            aria-label={isDark ? ui('phoneCaptions.switchToLightMode') : ui('phoneCaptions.switchToDarkMode')}
            onClick={() => setIsDark(!isDark)}
          >
            {isDark ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
            {isDark ? ui('phoneCaptions.light') : ui('phoneCaptions.dark')}
          </button>
        </SheetSection>
        <SheetSection title={ui('phoneCaptions.captions')}>
          {fileMenu}
          <div className="oh-sheet-wide">{testInput}</div>
        </SheetSection>
        <SheetSection title={ui('phoneCaptions.joinAStudentRoom')}>
          <JoinRoomForm />
        </SheetSection>
        <SheetSection title={ui('phoneCaptions.help')}>
          <button type="button" className="inline-flex items-center gap-1.5" onClick={onOpenSettings}>
            <Settings size={16} aria-hidden="true" /> {ui('phoneCaptions.voicesAndSettings')}
          </button>
          <button type="button" className="inline-flex items-center gap-1.5" onClick={onOpenGuide}>
            <HelpCircle size={16} aria-hidden="true" /> {ui('phoneCaptions.guide')}
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-1.5"
            onClick={() => {
              setOpen(false);
              requestTourReplay('teacher', { afterModalClose: true });
            }}
          >
            <Compass size={16} aria-hidden="true" /> {ui('phoneCaptions.replayTour')}
          </button>
          <button type="button" className="inline-flex items-center gap-1.5" onClick={() => openProblemReport()}>
            <MessageSquareWarning size={16} aria-hidden="true" /> {ui('phoneCaptions.reportAProblem')}
          </button>
          <button
            type="button"
            className="oh-link-btn"
            data-layout-wrap-ok
            onClick={() => savePhoneLayoutChoice('full')}
          >
            {ui('phoneCaptions.useTheFullLayoutOn')}
          </button>
        </SheetSection>
      </PhoneSheet>
    </div>
  );
}
