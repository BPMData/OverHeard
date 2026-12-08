import { useState, type ReactNode } from 'react';
import { ChevronRight, LogOut, Settings as SettingsIcon } from 'lucide-react';
import { LANGUAGE_MAP } from '../constants';
import type { LectureEntry } from '../conversation/lectureState';
import type { PageText } from '../rooms/pageText';
import type { useLecturePlayback } from '../tts/useSpeechPlayback';
import type { LanguageCode } from '../types';
import { AskAiButtons } from '../rooms/AskAiButtons';
import type { AskAiKind } from '../rooms/askAiMode';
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
  /** The page's own words, separate from the caption language */
  page: PageText;
  code: string;
  isDark: boolean;
  /** The caption language (English when the teacher's link is English only) */
  language: LanguageCode | 'en';
  /** The language tapped lines are read aloud in (English on a limited link) */
  speechLanguage?: LanguageCode | 'en';
  /** The teacher's link fixes the language: no picker */
  languageLocked?: boolean;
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
  /** Gold Paste text icon beside the gear (left out on English-only links) */
  pasteButton?: ReactNode;
  settings: {
    pageLanguageButton: ReactNode;
    translateSelect: ReactNode;
    readAloudToggle: ReactNode;
    /** Show or hide the Ask AI buttons under each line */
    askAiToggle: ReactNode;
    voiceSelect: ReactNode;
    settingsButton: ReactNode;
    fontButtons: ReactNode;
    themeButton: ReactNode;
    pipButton: ReactNode;
    exportButton: ReactNode;
    /** Open a saved lecture file while the room is open */
    openButton?: ReactNode;
    reportButton: ReactNode;
    translatedBy: ReactNode;
  };
  voiceSettingsModal: ReactNode;
  /** Ask AI study buttons under each finished line. Must open its tab synchronously. */
  onAskAi?: (entryId: string, kind: AskAiKind) => void;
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
  page,
  code,
  isDark,
  language,
  speechLanguage = language,
  languageLocked = false,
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
  pasteButton,
  settings,
  voiceSettingsModal,
  onAskAi,
}: StudentPhoneViewProps) {
  const { t } = page;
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
  const languageName = language === 'en' ? t('english') : LANGUAGE_MAP[language].nativeName;
  const lines = lectureStreamLines(entries, {
    language,
    showEnglish,
    onTap: STUDENT_PHONE.tapLineToRead ? (id) => playback.playFrom(id, speechLanguage) : undefined,
    tapLabel: t('readLineTip'),
  });
  const liveLine = connected
    ? liveStreamLine(interim, language === 'en' ? undefined : liveTranslations[language], { language, showEnglish })
    : null;

  return (
    <main
      lang={page.lang}
      className={`conversation-mode oh-phone oh-student ${isDark ? 'conversation-dark' : 'oh-phone-light'}`}
    >
      <div className="oh-top">
        <p className={`oh-status${live ? ' is-live' : ''}${ended ? ' is-ended' : ''}`} aria-live="polite">
          <span className="oh-status-dot" aria-hidden="true" />
          <span>{status}</span>
        </p>
        {pasteButton}
        <button
          type="button"
          className="oh-phone-icon-btn oh-gear"
          data-tour="phone-settings"
          aria-label={t('settings')}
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
        page={page}
        lines={lines}
        live={liveLine}
        fontSize={fontSize}
        onFontSize={onFontSize}
        isDark={isDark}
        activeId={playback.activePlayback?.entryId}
        label={t('lectureCaptions')}
        lineActions={
          onAskAi && ((id) => <AskAiButtons page={page} className="oh-ask-ai" onAsk={(kind) => onAskAi(id, kind)} />)
        }
        empty={
          <>
            <p>{t('waitingForTeacher')}</p>
            <p>{t('captionsAppearIn', { language: languageName })}</p>
          </>
        }
      />
      {playback.status !== 'idle' && (
        <div className="oh-playback" role="group" aria-label={t('readingAloud')}>
          {playbackControls}
        </div>
      )}
      {tip && (
        <button type="button" className="oh-tip" onClick={dismissTip}>
          {t('phoneTip')}
          <span className="oh-tip-ok">{t('ok')}</span>
        </button>
      )}

      <PhoneSheet
        open={open}
        onClose={() => setOpen(false)}
        title={t('settings')}
        closeLabel={t('closeSettings')}
        keepMounted
      >
        <SheetSection title={t('languageSection')}>
          <button
            type="button"
            className="oh-sheet-pick"
            disabled={languageLocked}
            title={languageLocked ? t('setByTeacher') : undefined}
            onClick={() => setPicking(true)}
          >
            <span>
              <small>{t('myLanguage')}</small>
              <strong
                lang={language === 'en' ? page.lang : language}
                dir={language === 'en' ? 'ltr' : LANGUAGE_MAP[language].dir}
              >
                {languageName}
              </strong>
            </span>
            {!languageLocked && <ChevronRight size={20} aria-hidden="true" />}
          </button>
          {settings.pageLanguageButton}
          {language !== 'en' && (
            <label className="oh-check">
              <input type="checkbox" checked={showEnglish} onChange={(event) => onShowEnglish(event.target.checked)} />
              {t('showEnglishToo')}
            </label>
          )}
          {settings.translateSelect}
          {settings.translatedBy}
        </SheetSection>
        <SheetSection title={t('textSection')}>
          <span className="oh-size">
            {settings.fontButtons}
            <span aria-live="polite">{fontSize}px</span>
          </span>
          {settings.themeButton}
          {settings.askAiToggle}
        </SheetSection>
        <SheetSection title={t('soundSection')}>
          {settings.readAloudToggle}
          {settings.voiceSelect}
          {settings.settingsButton}
        </SheetSection>
        <SheetSection title={t('roomSection')}>
          <span className="oh-room-code">{t('room', { code })}</span>
          {settings.pipButton}
          {settings.exportButton}
          {settings.openButton}
          {settings.reportButton}
          <a href="/" className="oh-leave">
            <LogOut size={16} aria-hidden="true" /> {t('leaveRoom')}
          </a>
          <button
            type="button"
            className="oh-link-btn"
            data-layout-wrap-ok
            onClick={() => savePhoneLayoutChoice('full')}
          >
            {t('useFullLayout')}
          </button>
        </SheetSection>
      </PhoneSheet>
      <PhoneSheet
        open={picking}
        onClose={() => setPicking(false)}
        title={t('myLanguage')}
        closeLabel={t('closeMyLanguage')}
      >
        <LanguageList
          page={page}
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
