import { useState, type ReactNode } from 'react';
import { ChevronRight, LogOut, Settings as SettingsIcon } from 'lucide-react';
import { LANGUAGE_MAP } from '../constants';
import type { LectureEntry } from '../conversation/lectureState';
import type { useLecturePlayback } from '../tts/useSpeechPlayback';
import type { LanguageCode } from '../types';
import { CaptionStream } from './CaptionStream';
import { LanguageList } from './LanguagePills';
import { lectureStreamLines, liveStreamLine } from './lectureLines';
import { PhoneSheet, SheetSection } from './PhoneSheet';
import { savePhoneLayoutChoice } from './usePhoneLayout';
import './phone.css';

/**
 * Knobs for the student phone page, in one place so they are easy to change.
 * Font sizes are clamped to 20–56px by the student settings.
 */
export const STUDENT_PHONE = {
  /** Tapping a caption reads it aloud from there */
  tapLineToRead: true,
  /** First-visit tip about pinching and the gear; shown until dismissed once */
  showFirstTip: true,
  firstTipKey: 'overheard.studentPhoneTipSeen',
};

type Playback = ReturnType<typeof useLecturePlayback>;

interface StudentPhoneViewProps {
  code: string;
  isDark: boolean;
  language: LanguageCode | 'en';
  onLanguage: (lang: LanguageCode | 'en') => void;
  fontSize: number;
  onFontSize: (size: number) => void;
  showEnglish: boolean;
  onShowEnglish: (show: boolean) => void;
  entries: LectureEntry[];
  interim: string;
  liveTranslations: Partial<Record<LanguageCode, string>>;
  connected: boolean;
  /** One line: live, paused, ended, waiting, or the connection problem */
  status: string;
  live: boolean;
  ended: boolean;
  playback: Playback;
  /** Things that need a tap or a read before the captions make sense (downloads, warnings) */
  banners: ReactNode;
  playbackControls: ReactNode;
  settings: {
    translateSelect: ReactNode;
    readAloudToggle: ReactNode;
    voiceSelect: ReactNode;
    settingsButton: ReactNode;
    fontButtons: ReactNode;
    themeButton: ReactNode;
    pipButton: ReactNode;
    exportButton: ReactNode;
    reportButton: ReactNode;
    translatedBy: ReactNode;
  };
  voiceSettingsModal: ReactNode;
}

function tipSeen(): boolean {
  try {
    return localStorage.getItem(STUDENT_PHONE.firstTipKey) === '1';
  } catch {
    return true;
  }
}

/** The student room on a phone: nothing but captions, and one gear for everything else. */
export function StudentPhoneView({
  code,
  isDark,
  language,
  onLanguage,
  fontSize,
  onFontSize,
  showEnglish,
  onShowEnglish,
  entries,
  interim,
  liveTranslations,
  connected,
  status,
  live,
  ended,
  playback,
  banners,
  playbackControls,
  settings,
  voiceSettingsModal,
}: StudentPhoneViewProps) {
  const [open, setOpen] = useState(false);
  const [picking, setPicking] = useState(false);
  const [tip, setTip] = useState(() => STUDENT_PHONE.showFirstTip && !tipSeen());
  const dismissTip = () => {
    setTip(false);
    try {
      localStorage.setItem(STUDENT_PHONE.firstTipKey, '1');
    } catch {
      /* ignore */
    }
  };
  const languageName = language === 'en' ? 'English' : LANGUAGE_MAP[language].nativeName;
  const lines = lectureStreamLines(entries, {
    language,
    showEnglish,
    onTap: STUDENT_PHONE.tapLineToRead ? (id) => playback.playFrom(id, language) : undefined,
    tapLabel: 'Read aloud from here',
  });
  const liveLine = connected
    ? liveStreamLine(interim, language === 'en' ? undefined : liveTranslations[language], { language, showEnglish })
    : null;

  return (
    <main className={`conversation-mode oh-phone oh-student ${isDark ? 'conversation-dark' : 'oh-phone-light'}`}>
      <div className="oh-top">
        <p className={`oh-status${live ? ' is-live' : ''}${ended ? ' is-ended' : ''}`} aria-live="polite">
          <span className="oh-status-dot" aria-hidden="true" />
          <span>{status}</span>
        </p>
        <button
          type="button"
          className="oh-phone-icon-btn oh-gear"
          aria-label="Settings"
          aria-expanded={open}
          onClick={() => {
            dismissTip();
            setOpen(true);
          }}
        >
          <SettingsIcon size={22} aria-hidden="true" />
        </button>
      </div>
      <div className="oh-banners">{banners}</div>
      <CaptionStream
        lines={lines}
        live={liveLine}
        fontSize={fontSize}
        onFontSize={onFontSize}
        isDark={isDark}
        activeId={playback.activePlayback?.entryId}
        label="Lecture captions"
        empty={
          <>
            <p>Waiting for your teacher.</p>
            <p>Captions appear here in {languageName}.</p>
          </>
        }
      />
      {playback.status !== 'idle' && (
        <div className="oh-playback" role="group" aria-label="Reading aloud">
          {playbackControls}
        </div>
      )}
      {tip && (
        <button type="button" className="oh-tip" onClick={dismissTip}>
          Pinch to change the text size · ⚙ for language and sound · tap a line to hear it
          <span className="oh-tip-ok">OK</span>
        </button>
      )}

      <PhoneSheet open={open} onClose={() => setOpen(false)} title="Settings" keepMounted>
        <SheetSection title="Language">
          <button type="button" className="oh-sheet-pick" onClick={() => setPicking(true)}>
            <span>
              <small>My language</small>
              <strong lang={language} dir={language === 'en' ? 'ltr' : LANGUAGE_MAP[language].dir}>
                {languageName}
              </strong>
            </span>
            <ChevronRight size={20} aria-hidden="true" />
          </button>
          {language !== 'en' && (
            <label className="oh-check">
              <input type="checkbox" checked={showEnglish} onChange={(event) => onShowEnglish(event.target.checked)} />
              Show the English too
            </label>
          )}
          {settings.translateSelect}
          {settings.translatedBy}
        </SheetSection>
        <SheetSection title="Text">
          <span className="oh-size">
            {settings.fontButtons}
            <span aria-live="polite">{fontSize}px</span>
          </span>
          {settings.themeButton}
        </SheetSection>
        <SheetSection title="Sound">
          {settings.readAloudToggle}
          {settings.voiceSelect}
          {settings.settingsButton}
        </SheetSection>
        <SheetSection title="Room">
          <span className="oh-room-code">Room {code}</span>
          {settings.pipButton}
          {settings.exportButton}
          {settings.reportButton}
          <a href="/" className="oh-leave">
            <LogOut size={16} aria-hidden="true" /> Leave room
          </a>
          <button type="button" className="oh-link-btn" onClick={() => savePhoneLayoutChoice('full')}>
            Use the full layout on this phone
          </button>
        </SheetSection>
      </PhoneSheet>
      <PhoneSheet open={picking} onClose={() => setPicking(false)} title="My language">
        <LanguageList
          value={language}
          includeEnglish
          onPick={(next) => {
            setPicking(false);
            onLanguage(next);
          }}
        />
      </PhoneSheet>
      {voiceSettingsModal}
    </main>
  );
}
