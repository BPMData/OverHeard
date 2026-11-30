import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { Languages, MessageSquareWarning, Moon, Settings, Sun } from 'lucide-react';
import { applyTheme } from '../app/useTheme';
import { setReportContext } from '../report/diagnostics';
import { openProblemReport } from '../report/ProblemReportModal';
import { LectureTranscript } from '../components/LectureTranscript';
import { VoiceSettingsModal } from '../components/VoiceSettingsModal';
import { WhiteboatIcon } from '../components/WhiteboatIcon';
import { SUPPORTED_LANGUAGES } from '../constants';
import {
  PACK_NEEDS_CLICK,
  getChromeAvailability,
  isOnDeviceTranslationSupported,
  getOnDeviceAvailability,
  prepareOnDeviceTranslators,
  startWaitingPack,
  waitingPackSize,
} from '../onDevice';
import { BERGAMOT_APPROXIMATE, bergamotDownloadLabel } from '../translation/bergamot/models';
import { hasBergamotModel } from '../translation/bergamot/engine';
import { piperClient } from '../tts/piperClient';
import { TranslatedByBadge } from '../header/TranslatorPicker';
import { fromEnglish, useLanguagesNeedingOnline } from '../translation/useLanguagesNeedingOnline';
import { useLecturePlayback } from '../tts/useSpeechPlayback';
import { BROWSER_VOICE_ID, resolveVoiceId, useVoicePreferences } from '../tts/voices';
import { PlaybackToolbar, VoiceSelect } from '../tts/VoiceSelect';
import type { ConversationLanguage, LanguageCode } from '../types';
import { ExportLectureButton } from './LectureFiles';
import { LecturePip } from './LecturePip';
import { useStudentRoom } from './useStudentRoom';
import { useStudentTranslations } from './useStudentTranslations';
import { emptyLecture, normalizeRoomCode, validRoomCode } from './protocol';
import { ENGLISH_PAGE, isPageLanguageOffered, pageTextFor, type PageText } from './pageText';
import { studentRoomUrl } from './roomLink';
import { loadStudentPrefs, saveStudentPrefs } from './studentPrefs';
import '../components/ConversationMode.css';

export function JoinRoomForm({ page: { t } = ENGLISH_PAGE }: { page?: PageText }) {
  const [code, setCode] = useState('');
  return (
    <form
      className="room-join"
      onSubmit={(event) => {
        event.preventDefault();
        const normalized = normalizeRoomCode(code);
        if (!validRoomCode(normalized)) return;
        window.location.assign(studentRoomUrl(normalized));
      }}
    >
      <input
        aria-label={t('roomCodeLabel')}
        placeholder={t('roomCodePlaceholder')}
        value={code}
        maxLength={40}
        onChange={(event) => setCode(event.target.value)}
      />
      <button type="submit" disabled={!validRoomCode(normalizeRoomCode(code))}>
        {t('joinRoom')}
      </button>
    </form>
  );
}

export function StudentRoom({ code }: { code: string }) {
  const { snapshot, connected, error, waiting } = useStudentRoom(code);
  const [prefs] = useState(loadStudentPrefs);
  const [language, setLanguage] = useState<LanguageCode | 'en'>(prefs.language);
  const [fontSize, setFontSize] = useState(prefs.fontSize);
  const [isDark, setIsDark] = useState(prefs.isDark);
  const [onDeviceOnly, setOnDeviceOnly] = useState(prefs.onDeviceOnly);
  const [savedPageLanguage, setPageLanguage] = useState(prefs.pageLanguage);
  useEffect(
    () => saveStudentPrefs({ isDark, language, fontSize, pageLanguage: savedPageLanguage, onDeviceOnly }),
    [isDark, language, fontSize, savedPageLanguage, onDeviceOnly]
  );
  // A language no longer offered (a withdrawn translation, say) shows as English
  const pageLanguage = isPageLanguageOffered(savedPageLanguage) ? savedPageLanguage : 'en';
  const page = useMemo(() => pageTextFor(pageLanguage), [pageLanguage]);
  const { t } = page;
  // The button names the language it switches to. The way back to English never depends on the
  // caption language, and changing the caption language never changes the page.
  const otherPageLanguage =
    pageLanguage !== 'en' ? 'en' : language !== 'en' && isPageLanguageOffered(language) ? language : null;
  // Before paint, so a student who chose light does not see a dark flash
  useLayoutEffect(() => applyTheme(isDark), [isDark]);
  // Feature status for "Something not working?" reports. Never the room code.
  useEffect(
    () =>
      setReportContext({
        page: 'Student room',
        view: 'Student room',
        translator: onDeviceOnly ? 'on-device only' : 'auto',
        languages: [language],
        isDark,
      }),
    [onDeviceOnly, language, isDark]
  );
  const [voicePrefs, updateVoicePref] = useVoicePreferences();
  const [isVoiceSettingsOpen, setIsVoiceSettingsOpen] = useState(false);
  const [readAloud, setReadAloud] = useState(false);
  // A direct room link can restore a language before Chrome has a download gesture.
  const needsLocalPack = !!snapshot && language !== 'en' && (readAloud || !snapshot.selectedLangs.includes(language));
  const [downloadOffer, setDownloadOffer] = useState<LanguageCode | null>(null);
  // Percent of an on-device model download this page started, shown next to the language
  const [downloadPct, setDownloadPct] = useState<number | null>(null);
  // The offer is a Bergamot model (its size is known) rather than a Chrome pack
  const [offerIsModel, setOfferIsModel] = useState(false);
  useEffect(() => {
    let active = true;
    setDownloadOffer(null);
    setDownloadPct(null);
    if (needsLocalPack) {
      void getOnDeviceAvailability(language).then(async (status) => {
        if (!active || status !== 'downloadable') return;
        const viaChrome = (await getChromeAvailability(language)) !== 'unavailable';
        if (!active) return;
        setOfferIsModel(!viaChrome && hasBergamotModel(language));
        setDownloadOffer(language);
      });
    }
    return () => {
      active = false;
    };
  }, [language, needsLocalPack]);
  const translations = useStudentTranslations(snapshot, language, { onDeviceOnly });
  const needOnline = useLanguagesNeedingOnline(
    language === 'en' ? [] : fromEnglish([language]),
    onDeviceOnly && isOnDeviceTranslationSupported()
  );
  const studentTranslate = translations.translate;
  const translateLive = useCallback(
    (text: string, lang: ConversationLanguage) =>
      lang === 'en' ? Promise.resolve(text) : studentTranslate(text, lang),
    [studentTranslate]
  );
  const state = {
    ...(snapshot || emptyLecture()),
    entries: translations.entries,
    selectedLangs: language === 'en' ? [] : [language],
    interim: connected ? snapshot?.interim || '' : '',
    liveTranslations: connected ? translations.liveTranslations : {},
    isListening: connected && !!snapshot?.teacherOnline && !!snapshot?.isListening && !snapshot?.ended,
  };
  const playback = useLecturePlayback({
    entries: state.entries,
    voicePrefs,
    readAloud,
    liveLang: language,
    // Students listen on their own device, so read along while the teacher is still talking
    live: connected ? { interim: snapshot?.interim || '', translate: translateLive, suspendSpeech: true } : null,
  });
  const adjustFont = (delta: number) => setFontSize((value) => Math.min(56, Math.max(20, value + delta)));
  return (
    <main lang={page.lang} className={`conversation-mode student-room ${isDark ? 'conversation-dark' : ''}`}>
      <div className="conversation-settings">
        <a href="/" className="conversation-brand" aria-label={t('brandLabel')} title={t('brandTip')}>
          <WhiteboatIcon app="overheard" size={22} />
          <span>OverHeard</span>
        </a>
        <strong>{t('room', { code })}</strong>
        <label>
          {t('myLanguage')}
          <select
            aria-label={t('myLanguage')}
            value={language}
            onChange={(event) => {
              const next = event.target.value as LanguageCode | 'en';
              setLanguage(next);
              // Language selection supplies the user gesture required for model downloads.
              if (next !== 'en' && !snapshot?.selectedLangs.includes(next)) prepareOnDeviceTranslators([next]);
            }}
          >
            <option value="en">{t('englishOnly')}</option>
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.name} · {lang.nativeName}
              </option>
            ))}
          </select>
        </label>
        {otherPageLanguage && (
          <button
            type="button"
            lang={otherPageLanguage}
            className="inline-flex items-center gap-1.5"
            onClick={() => setPageLanguage(otherPageLanguage)}
          >
            <Languages className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{pageTextFor(otherPageLanguage).t('pageInThisLanguage')}</span>
          </button>
        )}
        <label title={onDeviceOnly ? t('onlyDeviceTip') : t('deviceFirstTip')}>
          {t('translate')}
          <select
            aria-label={t('translate')}
            value={onDeviceOnly ? 'on-device' : 'auto'}
            onChange={(event) => {
              const next = event.target.value === 'on-device';
              setOnDeviceOnly(next);
              // Choosing it is a click, so start this language's download now
              if (next && language !== 'en') prepareOnDeviceTranslators([language]);
            }}
          >
            <option value="auto" title={t('deviceFirstTip')}>
              {t('deviceFirst')}
            </option>
            <option value="on-device" disabled={!isOnDeviceTranslationSupported()} title={t('onlyDeviceTip')}>
              {isOnDeviceTranslationSupported() ? t('onlyDevice') : t('onlyDeviceUnsupported')}
            </option>
          </select>
        </label>
        {needsLocalPack && downloadOffer === language && (
          <button
            type="button"
            onClick={() => {
              setDownloadOffer(null);
              prepareOnDeviceTranslators([language], (code, progress) => {
                if (code !== language) return;
                // A Bergamot model waits for a click on a button that shows its size: this one.
                if (progress === PACK_NEEDS_CLICK && waitingPackSize(code)) startWaitingPack(code);
                else if (progress === null) {
                  setDownloadPct(null);
                  setDownloadOffer(language);
                } else if (progress >= 1) setDownloadPct(null);
                else if (progress >= 0) setDownloadPct(Math.round(progress * 100));
              });
            }}
          >
            {offerIsModel
              ? t('downloadLanguageSize', {
                  language: page.languageName(language),
                  size: `${BERGAMOT_APPROXIMATE[language] ? `${t('dariIsApproximate')}, ` : ''}${bergamotDownloadLabel(language)}`,
                })
              : t('downloadLanguage')}
          </button>
        )}
        {downloadPct !== null && (
          <span role="status">
            {t('downloadingLanguage', { language: page.languageName(language), percent: downloadPct })}
          </span>
        )}
        <label>
          {t('voice')}
          <VoiceSelect
            lang={language}
            ariaLabel={t('voice')}
            value={resolveVoiceId(language, voicePrefs)}
            onChange={(nextVoice) => {
              updateVoicePref(language, nextVoice);
              if (nextVoice !== BROWSER_VOICE_ID) {
                piperClient.preloadVoice(nextVoice);
              }
            }}
          />
        </label>
        <button
          type="button"
          className="inline-flex items-center gap-1.5 oh-settings-btn"
          onClick={() => setIsVoiceSettingsOpen(true)}
          title={t('settingsTip')}
        >
          <Settings className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('settings')}</span>
        </button>
        <label>
          <input
            type="checkbox"
            checked={readAloud}
            onChange={(event) => {
              const checked = event.target.checked;
              setReadAloud(checked);
              if (checked) {
                piperClient.unlockAudio();
                const activeVoice = resolveVoiceId(language, voicePrefs);
                if (activeVoice !== BROWSER_VOICE_ID) {
                  piperClient.preloadVoice(activeVoice);
                }
              }
            }}
          />
          {t('readAloud')}
        </label>
        <PlaybackToolbar
          status={playback.status}
          downloadProgress={playback.downloadProgress}
          onTogglePause={playback.togglePause}
          onStop={playback.stop}
          page={page}
        />
        <LecturePip
          page={page}
          state={state}
          isDark={isDark}
          fontSize={fontSize}
          onAdjustFont={adjustFont}
          prefsPrefix="overheard.studentPip"
        />
        <ExportLectureButton
          state={{
            entries: state.entries,
            selectedLangs: language !== 'en' ? [language] : (snapshot?.selectedLangs ?? []),
          }}
          roomCode={code}
          page={page}
        />
        <button type="button" aria-label={t('smallerText')} onClick={() => adjustFont(-4)}>
          A−
        </button>
        <button type="button" aria-label={t('largerText')} onClick={() => adjustFont(4)}>
          A+
        </button>
        <button
          type="button"
          className="student-theme-btn"
          aria-label={isDark ? t('lightMode') : t('darkMode')}
          title={isDark ? t('lightMode') : t('darkMode')}
          onClick={() => setIsDark((value) => !value)}
        >
          {isDark ? <Sun size={16} /> : <Moon size={16} />}
        </button>
        <button
          type="button"
          className="inline-flex items-center gap-1.5"
          onClick={() => openProblemReport()}
          title={t('reportProblemTip')}
        >
          <MessageSquareWarning className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('reportProblem')}</span>
        </button>
        <a href="/">{t('leaveRoom')}</a>
      </div>
      <p className="conversation-help">{t('help')}</p>
      <p aria-live="polite">
        {error
          ? t(error, { code })
          : t(
              snapshot?.ended
                ? 'lectureEnded'
                : !snapshot?.teacherOnline
                  ? 'teacherDisconnected'
                  : state.isListening
                    ? 'lectureLive'
                    : 'lecturePaused'
            )}
      </p>
      {needOnline.length > 0 && (
        <p
          role="alert"
          className="lecture-translator-warning"
          title={t('needsOnlineTip', { language: page.languageName(language) })}
        >
          ⚠ {t('needsOnline', { language: page.languageName(language) })}
        </p>
      )}
      {translations.translatedBy && language !== 'en' && (
        <p className="text-xs">
          <TranslatedByBadge provider={translations.translatedBy} page={page} />
        </p>
      )}
      {waiting && <p className="room-waiting">{t('waitingHint')}</p>}
      {error && !snapshot && <JoinRoomForm page={page} />}
      {translations.hasFailures && (
        <button type="button" onClick={translations.retry}>
          {t('retryTranslations')}
        </button>
      )}
      <LectureTranscript
        stackWhenNarrow
        page={page}
        entries={state.entries}
        selectedLangs={state.selectedLangs}
        fontSize={fontSize}
        isDark={isDark}
        isListening={state.isListening}
        speechLocal={null}
        interim={state.interim}
        liveTranslations={state.liveTranslations}
        activePlayback={playback.activePlayback}
        onPlayFrom={playback.playFrom}
        onTogglePause={playback.togglePause}
        onStopPlayback={playback.stop}
      />
      {/* The settings dialog is still in English; `contents` adds no box of its own */}
      <div lang="en" className="contents">
        <VoiceSettingsModal
          isOpen={isVoiceSettingsOpen}
          onClose={() => setIsVoiceSettingsOpen(false)}
          isDark={isDark}
        />
      </div>
    </main>
  );
}
