import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Languages, MessageSquareWarning, Moon, Settings, Sun } from 'lucide-react';
import { GuidedTour } from '../tour/GuidedTour';
import { useTour } from '../tour/useTour';
import { studentTourLabels, studentTourSteps } from '../tour/studentSteps';
import { TourReplayButton } from '../tour/TourReplayButton';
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
import { SaveLectureToDriveControl } from '../components/DriveLectureActions';
import { LecturePip } from './LecturePip';
import { useStudentRoom } from './useStudentRoom';
import { savedLectureLimit, savedLectureSnapshot, type SavedLecture } from './offlineLecture';
import { SavedLectureOpener } from './SavedLectureOpener';
import { useStudentTranslations } from './useStudentTranslations';
import { emptyLecture, normalizeRoomCode, roomCodeProblem, type RoomCodeProblem, type StudentLimit } from './protocol';
import { roomCodeProblemPageText, roomCodeProblemText } from './roomCodeText';
import { ENGLISH_PAGE, isPageLanguageOffered, pageTextFor, type PageText } from './pageText';
import { studentRoomUrl } from './roomLink';
import {
  clampStudentFontSize,
  guessDeviceLanguage,
  hasSavedStudentPrefs,
  loadStudentPrefs,
  saveStudentPrefs,
} from './studentPrefs';
import { usePhoneLayout } from '../phone/usePhoneLayout';
import { PastePage } from '../paste/PastePage';
import { PasteTextButton } from '../paste/PasteTextButton';
import { StudentPhoneView } from '../phone/StudentPhoneView';
import { PhoneLayoutReturn } from '../phone/PhoneLayoutReturn';
import { aiModeUrlForLine, openAiMode, type AskAiKind } from './askAiMode';
import '../components/ConversationMode.css';

/**
 * Join a room by its code. On the student page its words come from `page`; elsewhere (the teacher
 * page's header) a code that can't be used is explained in the teacher page's language.
 */
export function JoinRoomForm({ page }: { page?: PageText }) {
  const { t } = page ?? ENGLISH_PAGE;
  const [code, setCode] = useState('');
  // Why the typed code can't be used, shown after Join instead of doing nothing
  const [problem, setProblem] = useState<RoomCodeProblem | null>(null);
  const message = problem && (page ? roomCodeProblemPageText(problem, page) : roomCodeProblemText(problem));
  return (
    <form
      className="room-join"
      onSubmit={(event) => {
        event.preventDefault();
        const found = roomCodeProblem(code);
        setProblem(found);
        if (found) return;
        window.location.assign(studentRoomUrl(normalizeRoomCode(code)));
      }}
    >
      <input
        aria-label={t('roomCodeLabel')}
        placeholder={t('roomCodePlaceholder')}
        value={code}
        maxLength={40}
        aria-invalid={problem ? true : undefined}
        onChange={(event) => {
          const value = event.target.value;
          setCode(value);
          // Once shown, the message follows the typing and goes away when the code is fine
          if (problem) setProblem(value.trim() ? roomCodeProblem(value) : null);
        }}
      />
      <button type="submit" disabled={!code.trim()}>
        {t('joinRoom')}
      </button>
      {message && (
        <p className="room-code-problem" role="alert">
          {message}
        </p>
      )}
    </form>
  );
}

export function StudentRoom({ code }: { code: string }) {
  const live = useStudentRoom(code);
  // A lecture file opened on this link while its room isn't open: shown like an ended room,
  // offline, with this link's limit. The page keeps checking for the live room meanwhile.
  const [saved, setSaved] = useState<{ lecture: SavedLecture; name: string; limit: StudentLimit } | null>(null);
  const savedSnapshot = useMemo(() => saved && savedLectureSnapshot(saved.lecture), [saved]);
  const snapshot = savedSnapshot ?? live.snapshot;
  const connected = !saved && live.connected;
  const error = saved ? null : live.error;
  const waiting = !saved && live.waiting;
  const limit = saved?.limit ?? live.limit;
  // The class went live while the student reads a file: offer it, don't pull the file away
  const liveNow = !!saved && live.connected && !!live.snapshot && !live.snapshot.ended;
  const phone = usePhoneLayout();
  // A short tour of the page on a student's first visit (Replay tour in Settings shows it again)
  const tour = useTour('student');
  const [prefs] = useState(loadStudentPrefs);
  /** The last Save to Drive: the saved file, or that it failed (an English detail is kept for English pages) */
  const [driveNote, setDriveNote] = useState<{ name?: string; link?: string; error?: string } | null>(null);
  // A phone's first visit guesses the language from the phone itself, then remembers it
  const languageChosen = useRef(!phone || hasSavedStudentPrefs());
  const [language, setLanguage] = useState<LanguageCode | 'en'>(() =>
    languageChosen.current ? prefs.language : (guessDeviceLanguage() ?? prefs.language)
  );
  // The teacher's limit for this link wins over the student's own choice, which stays saved
  const captionLanguage: LanguageCode | 'en' = limit === 'english-only' ? 'en' : language;
  const speechLanguage: LanguageCode | 'en' = limit === 'full' ? captionLanguage : 'en';
  const [showEnglish, setShowEnglish] = useState(prefs.showEnglish);
  const [showAskAi, setShowAskAi] = useState(prefs.showAskAi);
  // A phone set to English gets the teacher's first room language instead of a fixed default
  useEffect(() => {
    if (languageChosen.current || !snapshot) return;
    languageChosen.current = true;
    if (!guessDeviceLanguage() && snapshot.selectedLangs[0]) setLanguage(snapshot.selectedLangs[0]);
  }, [snapshot]);
  const [fontSize, setFontSize] = useState(prefs.fontSize);
  const [isDark, setIsDark] = useState(prefs.isDark);
  const [onDeviceOnly, setOnDeviceOnly] = useState(prefs.onDeviceOnly);
  const [savedPageLanguage, setPageLanguage] = useState(prefs.pageLanguage);
  useEffect(() => {
    // Until a phone's language guess is settled, keep it a guess so the next visit guesses again
    if (languageChosen.current)
      saveStudentPrefs({
        isDark,
        language,
        fontSize,
        pageLanguage: savedPageLanguage,
        onDeviceOnly,
        showEnglish,
        showAskAi,
      });
  }, [isDark, language, fontSize, savedPageLanguage, onDeviceOnly, showEnglish, showAskAi]);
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
        languages: [captionLanguage],
        isDark,
      }),
    [onDeviceOnly, captionLanguage, isDark]
  );
  const [voicePrefs, updateVoicePref] = useVoicePreferences();
  const [isVoiceSettingsOpen, setIsVoiceSettingsOpen] = useState(false);
  const [isPasteOpen, setIsPasteOpen] = useState(false);
  const [readAloud, setReadAloud] = useState(false);
  // A direct room link can restore a language before Chrome has a download gesture.
  const needsLocalPack =
    !!snapshot &&
    captionLanguage !== 'en' &&
    ((readAloud && speechLanguage !== 'en') || !snapshot.selectedLangs.includes(captionLanguage));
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
      void getOnDeviceAvailability(captionLanguage).then(async (status) => {
        if (!active || status !== 'downloadable') return;
        const viaChrome = (await getChromeAvailability(captionLanguage)) !== 'unavailable';
        if (!active) return;
        setOfferIsModel(!viaChrome && hasBergamotModel(captionLanguage));
        setDownloadOffer(captionLanguage);
      });
    }
    return () => {
      active = false;
    };
  }, [captionLanguage, needsLocalPack]);
  const translations = useStudentTranslations(snapshot, captionLanguage, { onDeviceOnly });
  const needOnline = useLanguagesNeedingOnline(
    captionLanguage === 'en' ? [] : fromEnglish([captionLanguage]),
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
    selectedLangs: captionLanguage === 'en' ? [] : [captionLanguage],
    interim: connected ? snapshot?.interim || '' : '',
    liveTranslations: connected ? translations.liveTranslations : {},
    isListening: connected && !!snapshot?.teacherOnline && !!snapshot?.isListening && !snapshot?.ended,
  };
  const playback = useLecturePlayback({
    entries: state.entries,
    voicePrefs,
    readAloud,
    liveLang: speechLanguage,
    // Students listen on their own device, so read along while the teacher is still talking
    live: connected ? { interim: snapshot?.interim || '', translate: translateLive, suspendSpeech: true } : null,
  });
  const adjustFont = (delta: number) => setFontSize((value) => clampStudentFontSize(value + delta));
  const chooseLanguage = (next: LanguageCode | 'en') => {
    if (limit === 'english-only') return;
    languageChosen.current = true;
    setLanguage(next);
    // Language selection supplies the user gesture required for model downloads.
    if (next !== 'en' && !snapshot?.selectedLangs.includes(next)) prepareOnDeviceTranslators([next]);
  };
  // Read-aloud buttons on a limited link read the English line
  const playLine = playback.playFrom;
  const playFrom = useCallback(
    (entryId: string, lang: ConversationLanguage) => playLine(entryId, limit === 'full' ? lang : 'en'),
    [limit, playLine]
  );
  // Ask AI study buttons: Google AI Mode in a new tab with the lines around this one. No await
  // before the tab opens, or popup blockers stop it.
  const askAi = (entryId: string, kind: AskAiKind) => {
    const url = aiModeUrlForLine(state.entries, entryId, kind, captionLanguage, limit);
    if (url) openAiMode(url);
  };
  const askAiToggle = (
    <label title={t('showAskAiTip')}>
      <input
        type="checkbox"
        checked={showAskAi}
        onChange={(event) => {
          // A saved choice, even if a phone's caption language was still a guess
          languageChosen.current = true;
          setShowAskAi(event.target.checked);
        }}
      />
      {t('showAskAi')}
    </label>
  );
  const limitNote = limit !== 'full' && (
    <p className="room-limit-note" role="note">
      {t(limit === 'english-only' ? 'limitEnglishOnly' : 'limitListenEnglish')}
    </p>
  );
  const languageSelect = (
    <label title={limit === 'english-only' ? t('setByTeacher') : undefined} data-tour="student-language">
      {t('myLanguage')}
      <select
        aria-label={t('myLanguage')}
        value={captionLanguage}
        disabled={limit === 'english-only'}
        onChange={(event) => chooseLanguage(event.target.value as LanguageCode | 'en')}
      >
        <option value="en">{t('englishOnly')}</option>
        {SUPPORTED_LANGUAGES.map((lang) => (
          <option key={lang.code} value={lang.code}>
            {lang.name} · {lang.nativeName}
          </option>
        ))}
      </select>
    </label>
  );
  const pageLanguageButton = otherPageLanguage && (
    <button
      type="button"
      lang={otherPageLanguage}
      className="inline-flex items-center gap-1.5"
      data-tour="student-page-language"
      onClick={() => {
        // This is a saved choice too, even if a phone's caption language was still a guess
        languageChosen.current = true;
        setPageLanguage(otherPageLanguage);
      }}
    >
      <Languages className="w-3.5 h-3.5" aria-hidden="true" />
      <span>{pageTextFor(otherPageLanguage).t('pageInThisLanguage')}</span>
    </button>
  );
  const translateSelect = limit !== 'english-only' && (
    <label title={onDeviceOnly ? t('onlyDeviceTip') : t('deviceFirstTip')}>
      {t('translate')}
      <select
        aria-label={t('translate')}
        value={onDeviceOnly ? 'on-device' : 'auto'}
        onChange={(event) => {
          const next = event.target.value === 'on-device';
          setOnDeviceOnly(next);
          // Choosing it is a click, so start this language's download now
          if (next && captionLanguage !== 'en') prepareOnDeviceTranslators([captionLanguage]);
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
  );
  const downloadControls = (
    <>
      {needsLocalPack && downloadOffer === captionLanguage && (
        <button
          type="button"
          onClick={() => {
            setDownloadOffer(null);
            prepareOnDeviceTranslators([captionLanguage], (code, progress) => {
              if (code !== captionLanguage) return;
              // A Bergamot model waits for a click on a button that shows its size: this one.
              if (progress === PACK_NEEDS_CLICK && waitingPackSize(code)) startWaitingPack(code);
              else if (progress === null) {
                setDownloadPct(null);
                setDownloadOffer(captionLanguage);
              } else if (progress >= 1) setDownloadPct(null);
              else if (progress >= 0) setDownloadPct(Math.round(progress * 100));
            });
          }}
        >
          {offerIsModel
            ? t('downloadLanguageSize', {
                language: page.languageName(captionLanguage),
                size: `${BERGAMOT_APPROXIMATE[captionLanguage] ? `${t('dariIsApproximate')}, ` : ''}${bergamotDownloadLabel(captionLanguage)}`,
              })
            : t('downloadLanguage')}
        </button>
      )}
      {downloadPct !== null && (
        <span role="status">
          {t('downloadingLanguage', { language: page.languageName(captionLanguage), percent: downloadPct })}
        </span>
      )}
    </>
  );
  const voiceSelect = (
    <label>
      {t('voice')}
      <VoiceSelect
        lang={speechLanguage}
        ariaLabel={t('voice')}
        value={resolveVoiceId(speechLanguage, voicePrefs)}
        onChange={(nextVoice) => {
          updateVoicePref(speechLanguage, nextVoice);
          if (nextVoice !== BROWSER_VOICE_ID) {
            piperClient.preloadVoice(nextVoice);
          }
        }}
      />
    </label>
  );
  const settingsButton = (
    <button
      type="button"
      className="inline-flex items-center gap-1.5 oh-settings-btn"
      data-tour="student-settings"
      onClick={() => setIsVoiceSettingsOpen(true)}
      title={t('settingsTip')}
    >
      <Settings className="w-3.5 h-3.5" aria-hidden="true" />
      <span>{t('settings')}</span>
    </button>
  );
  const readAloudToggle = (
    <label data-tour="student-read">
      <input
        type="checkbox"
        checked={readAloud}
        onChange={(event) => {
          const checked = event.target.checked;
          setReadAloud(checked);
          if (checked) {
            piperClient.unlockAudio();
            const activeVoice = resolveVoiceId(speechLanguage, voicePrefs);
            if (activeVoice !== BROWSER_VOICE_ID) {
              piperClient.preloadVoice(activeVoice);
            }
          }
        }}
      />
      {t('readAloud')}
    </label>
  );
  const playbackControls = (
    <PlaybackToolbar
      status={playback.status}
      downloadProgress={playback.downloadProgress}
      onTogglePause={playback.togglePause}
      onStop={playback.stop}
      page={page}
    />
  );
  const pipButton = (
    <LecturePip
      page={page}
      state={state}
      isDark={isDark}
      fontSize={fontSize}
      onAdjustFont={adjustFont}
      prefsPrefix="overheard.studentPip"
    />
  );
  const exportLangs =
    captionLanguage !== 'en' ? [captionLanguage] : limit === 'english-only' ? [] : (snapshot?.selectedLangs ?? []);
  const exportState = {
    entries: state.entries,
    // English only: the export stays English, like the page
    selectedLangs: exportLangs,
    summary: translations.summary && {
      ...translations.summary,
      translations: Object.fromEntries(
        exportLangs.flatMap((lang) => {
          const text = translations.summary?.translations[lang];
          return text ? [[lang, text]] : [];
        })
      ),
    },
  };
  const exportButton = (
    <>
      <ExportLectureButton state={exportState} roomCode={code} page={page} tourId="student-save" />
      <SaveLectureToDriveControl
        label={t('saveToDrive')}
        title={t('saveToDriveTip')}
        state={exportState}
        roomCode={code}
        saveKey={`student-${code}`}
        onSaved={(result) => setDriveNote({ name: result.file.name, link: result.file.webViewLink })}
        onError={(msg) => setDriveNote(msg ? { error: msg } : null)}
      />
      {driveNote?.name && (
        <span role="status">
          {t('savedToDrive', { name: driveNote.name })}{' '}
          {driveNote.link && (
            <a href={driveNote.link} target="_blank" rel="noopener noreferrer">
              {t('openInDrive')}
            </a>
          )}
        </span>
      )}
      {/* Google's error detail is in English only */}
      {driveNote?.error && <span role="alert">{(page.lang === 'en' && driveNote.error) || t('driveFailed')}</span>}
    </>
  );
  const fontButtons = (
    <>
      <button type="button" aria-label={t('smallerText')} onClick={() => adjustFont(-4)}>
        A−
      </button>
      <button type="button" aria-label={t('largerText')} onClick={() => adjustFont(4)}>
        A+
      </button>
    </>
  );
  const themeButton = (
    <button
      type="button"
      className="student-theme-btn"
      aria-label={isDark ? t('lightMode') : t('darkMode')}
      title={isDark ? t('lightMode') : t('darkMode')}
      onClick={() => setIsDark((value) => !value)}
    >
      {isDark ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  );
  // Paste text translates, so an English-only link (-esl3) doesn't offer it. On the others it's
  // gold like Pop out, with a gold outline so students notice it.
  const offersPaste = limit !== 'english-only';
  const pasteButton = offersPaste && (
    <PasteTextButton page={page} onClick={() => setIsPasteOpen(true)} className="oh-paste-strong" />
  );
  const pastePage = offersPaste && (
    <PastePage
      isOpen={isPasteOpen}
      onClose={() => setIsPasteOpen(false)}
      isDark={isDark}
      page={page}
      defaultTo={language}
      englishAudioOnly={limit === 'listen-english'}
    />
  );
  const reportButton = (
    <button
      type="button"
      className="inline-flex items-center gap-1.5"
      onClick={() => openProblemReport()}
      title={t('reportProblemTip')}
    >
      <MessageSquareWarning className="w-3.5 h-3.5" aria-hidden="true" />
      <span>{t('reportProblem')}</span>
    </button>
  );
  const statusText = saved
    ? t('savedLectureStatus', { name: saved.name })
    : error
      ? t(error, { code })
      : t(
          snapshot?.ended
            ? 'lectureEnded'
            : !snapshot?.teacherOnline
              ? 'teacherDisconnected'
              : state.isListening
                ? 'lectureLive'
                : 'lecturePaused'
        );
  const needOnlineWarning = needOnline.length > 0 && (
    <p
      role="alert"
      className="lecture-translator-warning"
      title={t('needsOnlineTip', { language: page.languageName(captionLanguage) })}
    >
      ⚠ {t('needsOnline', { language: page.languageName(captionLanguage) })}
    </p>
  );
  const openSaved = (lecture: SavedLecture, name: string) =>
    setSaved({ lecture, name, limit: savedLectureLimit(code, lecture) });
  // Room not open: a banner with a hint. Room open: the same two buttons sit by Save, so a student
  // can read or listen to a past lecture during class too.
  const openerBanner = !saved && !live.snapshot && !live.connected && live.error !== 'connecting';
  const openButton = !saved && !openerBanner && <SavedLectureOpener compact page={page} onOpen={openSaved} />;
  const savedLectureBanners = (
    <>
      {waiting && live.stoppedChecking && (
        <p role="alert" className="room-stopped-checking">
          {t('stoppedChecking', { code })}
        </p>
      )}
      {openerBanner && <SavedLectureOpener page={page} onOpen={openSaved} />}
      {saved && (
        <p className="room-saved-status">
          {liveNow && <strong>{t('classLiveNow')} </strong>}
          {liveNow && (
            <button type="button" className="room-go-live" onClick={() => setSaved(null)}>
              {t('goToLiveClass')}
            </button>
          )}
          <button type="button" onClick={() => setSaved(null)}>
            {t('closeSavedLecture')}
          </button>
        </p>
      )}
    </>
  );
  const voiceSettingsModal = (
    // The settings dialog is still in English; `contents` adds no box of its own
    <div lang="en" className="contents">
      <VoiceSettingsModal isOpen={isVoiceSettingsOpen} onClose={() => setIsVoiceSettingsOpen(false)} isDark={isDark}>
        <div lang={page.lang}>
          <TourReplayButton
            kind="student"
            label={t('tourReplay')}
            hint={t('tourReplayHint')}
            onBeforeReplay={() => setIsVoiceSettingsOpen(false)}
          />
        </div>
      </VoiceSettingsModal>
      <GuidedTour
        key={tour.run}
        open={tour.open}
        steps={studentTourSteps(page, { englishOnly: limit === 'english-only', phone })}
        labels={studentTourLabels(page)}
        lang={page.lang}
        onClose={tour.close}
        isDark={isDark}
      />
    </div>
  );

  if (phone) {
    return (
      <StudentPhoneView
        page={page}
        code={code}
        isDark={isDark}
        language={captionLanguage}
        speechLanguage={speechLanguage}
        languageLocked={limit === 'english-only'}
        onLanguage={chooseLanguage}
        fontSize={fontSize}
        onFontSize={(size) => setFontSize(clampStudentFontSize(size))}
        showEnglish={showEnglish}
        onShowEnglish={setShowEnglish}
        entries={state.entries}
        interim={state.interim}
        liveTranslations={state.liveTranslations}
        connected={connected}
        status={snapshot || error ? statusText : t('joining')}
        live={state.isListening}
        ended={!!snapshot?.ended}
        playback={playback}
        banners={
          <>
            {limitNote}
            {downloadControls}
            {needOnlineWarning}
            {waiting && !live.stoppedChecking && <p className="room-waiting">{t('waitingHint')}</p>}
            {savedLectureBanners}
            {error && !snapshot && <JoinRoomForm page={page} />}
            {translations.hasFailures && (
              <button type="button" onClick={translations.retry}>
                {t('retryTranslations')}
              </button>
            )}
          </>
        }
        playbackControls={playbackControls}
        pasteButton={
          offersPaste && (
            <PasteTextButton
              page={page}
              onClick={() => setIsPasteOpen(true)}
              className="oh-phone-icon-btn oh-paste-strong"
              labelClassName="hidden"
              iconSize={22}
            />
          )
        }
        settings={{
          pageLanguageButton,
          translateSelect,
          readAloudToggle,
          askAiToggle,
          voiceSelect,
          settingsButton,
          fontButtons,
          themeButton,
          pipButton,
          exportButton,
          openButton,
          reportButton,
          translatedBy: translations.translatedBy && captionLanguage !== 'en' && (
            <TranslatedByBadge provider={translations.translatedBy} page={page} />
          ),
        }}
        voiceSettingsModal={
          <>
            {voiceSettingsModal}
            {pastePage}
          </>
        }
        onAskAi={showAskAi ? askAi : undefined}
      />
    );
  }

  return (
    <main lang={page.lang} className={`conversation-mode student-room ${isDark ? 'conversation-dark' : ''}`}>
      <div className="conversation-settings">
        <a href="/" className="conversation-brand" aria-label={t('brandLabel')} title={t('brandTip')}>
          <WhiteboatIcon app="overheard" size={22} />
          <span>OverHeard</span>
        </a>
        <strong>{t('room', { code })}</strong>
        {languageSelect}
        {pageLanguageButton}
        {translateSelect}
        {downloadControls}
        {voiceSelect}
        {settingsButton}
        {readAloudToggle}
        {askAiToggle}
        {pasteButton}
        {pipButton}
        {exportButton}
        {openButton}
        {fontButtons}
        {themeButton}
        {reportButton}
        <PhoneLayoutReturn page={page} />
        <a href="/">{t('leaveRoom')}</a>
        {/* Large and at the far end of the toolbar: the per-line pause button moves as reading
            moves from line to line, so this one stays put. */}
        {playback.status !== 'idle' && (
          <div className="student-reading-bar" role="group" aria-label={t('readingAloud')}>
            <PlaybackToolbar
              status={playback.status}
              downloadProgress={playback.downloadProgress}
              onTogglePause={playback.togglePause}
              onStop={playback.stop}
              page={page}
              withIcons
            />
          </div>
        )}
      </div>
      <p className="conversation-help">{t('help')}</p>
      {limitNote}
      <p aria-live="polite">{statusText}</p>
      {needOnlineWarning}
      {translations.translatedBy && captionLanguage !== 'en' && (
        <p className="text-xs">
          <TranslatedByBadge provider={translations.translatedBy} page={page} />
        </p>
      )}
      {waiting && !live.stoppedChecking && <p className="room-waiting">{t('waitingHint')}</p>}
      {savedLectureBanners}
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
        onPlayFrom={playFrom}
        englishAudioOnly={limit !== 'full'}
        onTogglePause={playback.togglePause}
        onStopPlayback={playback.stop}
        onAskAi={showAskAi ? askAi : undefined}
        summary={translations.summary}
        summaryFailedLangs={translations.summaryFailedLangs}
      />
      {voiceSettingsModal}
      {pastePage}
    </main>
  );
}
