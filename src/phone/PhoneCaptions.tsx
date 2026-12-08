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
import type { CaptionSegment, LanguageCode } from '../types';
import { CaptionStream, type StreamLine } from './CaptionStream';
import { LanguagePills } from './LanguagePills';
import { LIVE_LINE_ID, MAIN_CAPTION_COLOR, SUB_CAPTION_COLOR } from './lectureLines';
import { MicButton, type RadialOption } from './MicButton';
import { PhoneSheet, SheetSection } from './PhoneSheet';
import { useIdleFade } from './useIdleFade';
import { savePhoneLayoutChoice } from './usePhoneLayout';
import { requestTourReplay } from '../tour/tourStorage';
import './phone.css';

export type PhoneMode = 'captions' | 'lecture' | 'two-way';

/** The three modes the big button's wheel and the settings sheet both offer */
export function modeOptions(current: PhoneMode, choose: (mode: PhoneMode) => void, extra: RadialOption[] = []) {
  const options: RadialOption[] = [
    { id: 'captions', label: 'Captions', icon: <Captions size={22} />, onSelect: () => choose('captions') },
    { id: 'lecture', label: 'Lecture', icon: <BookOpen size={22} />, onSelect: () => choose('lecture') },
    { id: 'two-way', label: 'Convo', icon: <Users size={22} />, onSelect: () => choose('two-way') },
    ...extra,
  ];
  return options.map((option) => ({ ...option, current: option.id === current }));
}

export function ModeButtons({ current, choose }: { current: PhoneMode; choose: (mode: PhoneMode) => void }) {
  return (
    <div className="oh-mode-buttons" role="group" aria-label="Mode">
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
  interimTranscript: string;
  liveTranslations: Partial<Record<string, string>>;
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
  liveTranslations,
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
  const lang = LANGUAGE_MAP[target];
  const chooseTarget = (code: LanguageCode) => {
    // A new language joins the front of the list (the oldest drops off past the limit)
    if (!selectedLangs.includes(code)) setSelectedLangs([code, ...selectedLangs].slice(0, MAX_LANGUAGES));
    setTarget(code);
  };
  const english = (text: string) => ({ text, lang: 'en', color: SUB_CAPTION_COLOR });
  const lines = segments.map((segment): StreamLine => {
    const translated = segment.translations[target];
    return {
      id: String(segment.id),
      main: translated ? { text: translated, lang: target, dir: lang.dir, color: MAIN_CAPTION_COLOR } : null,
      pending: translated ? undefined : segment.status === 'error' ? 'error' : 'translating',
      sub: english(segment.english),
      tapLabel: 'Read aloud',
      onTap: translated ? () => speak(target, translated) : undefined,
    };
  });
  const liveText = liveTranslations[target];
  const live: StreamLine | null = interimTranscript.trim()
    ? {
        id: LIVE_LINE_ID,
        main: liveText ? { text: liveText, lang: target, dir: lang.dir, color: MAIN_CAPTION_COLOR } : null,
        pending: liveText ? undefined : 'translating',
        sub: english(interimTranscript),
      }
    : null;
  const options = modeOptions(
    'captions',
    onMode,
    isListening ? [{ id: 'pause', label: 'Pause', icon: <Pause size={22} />, onSelect: toggleListening }] : []
  );

  return (
    <div
      className={`conversation-mode oh-phone oh-captions ${isDark ? 'conversation-dark' : 'oh-phone-light'}${faded ? ' is-faded' : ''}`}
      onPointerDown={wake}
    >
      <div className="oh-top">
        <LanguagePills target={target} recent={selectedLangs} onChange={chooseTarget} />
        <PasteTextButton onClick={openPastePage} className="oh-phone-icon-btn" labelClassName="hidden" iconSize={22} />
        <button
          type="button"
          className="oh-phone-icon-btn oh-gear"
          data-tour="phone-settings"
          aria-label="Settings and more"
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
        label="Captions"
        empty={
          <>
            <p>Tap the button and talk.</p>
            <p>
              Your words appear here in{' '}
              <span lang={lang.code} dir={lang.dir}>
                {lang.nativeName}
              </span>
              .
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
          startLabel="Start listening"
          stopLabel="Stop listening"
        />
      </div>

      <PhoneSheet open={open} onClose={() => setOpen(false)} title="Settings and more" keepMounted>
        <SheetSection title="Mode">
          <ModeButtons
            current="captions"
            choose={(mode) => {
              setOpen(false);
              onMode(mode);
            }}
          />
        </SheetSection>
        <SheetSection title="Languages">
          <button type="button" onClick={onOpenLanguages}>
            Choose up to {MAX_LANGUAGES} languages
          </button>
          {translatorPicker}
        </SheetSection>
        <SheetSection title="Text">
          <span className="oh-size">
            <button type="button" aria-label="Smaller text" onClick={() => onAdjustFont(-4)}>
              A−
            </button>
            <span aria-live="polite">{fontSize}px</span>
            <button type="button" aria-label="Larger text" onClick={() => onAdjustFont(4)}>
              A+
            </button>
          </span>
          <button
            type="button"
            className="inline-flex items-center gap-1.5"
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={() => setIsDark(!isDark)}
          >
            {isDark ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
            {isDark ? 'Light' : 'Dark'}
          </button>
        </SheetSection>
        <SheetSection title="Captions">
          {fileMenu}
          <div className="oh-sheet-wide">{testInput}</div>
        </SheetSection>
        <SheetSection title="Join a student room">
          <JoinRoomForm />
        </SheetSection>
        <SheetSection title="Help">
          <button type="button" className="inline-flex items-center gap-1.5" onClick={onOpenSettings}>
            <Settings size={16} aria-hidden="true" /> Voices and settings
          </button>
          <button type="button" className="inline-flex items-center gap-1.5" onClick={onOpenGuide}>
            <HelpCircle size={16} aria-hidden="true" /> Guide
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-1.5"
            onClick={() => {
              setOpen(false);
              requestTourReplay('teacher', { afterModalClose: true });
            }}
          >
            <Compass size={16} aria-hidden="true" /> Replay tour
          </button>
          <button type="button" className="inline-flex items-center gap-1.5" onClick={() => openProblemReport()}>
            <MessageSquareWarning size={16} aria-hidden="true" /> Report a problem
          </button>
          <button type="button" className="oh-link-btn" onClick={() => savePhoneLayoutChoice('full')}>
            Use the full layout on this phone
          </button>
        </SheetSection>
      </PhoneSheet>
    </div>
  );
}
