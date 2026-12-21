import React, { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_LANGUAGES } from '../constants';
import { languagesWithSpoken } from './SpeakerLanguagePicker';
import type { ConversationLanguage, LanguageCode } from '../types';
import type { MicBlock } from '../micPermission';
import type { PackProgress } from '../onDevice';
import type { LectureEntry } from '../conversation/lectureState';
import type { ConversationSettings, ConversationSubMode } from './conversationSettings';
import {
  bothWays,
  fromEnglish,
  needOnlineText,
  useLanguagesNeedingOnline,
} from '../translation/useLanguagesNeedingOnline';
import { useWakeLock } from '../wakeLock';
import { useLectureWorkspace } from '../conversation/useLectureWorkspace';
import type { LectureSummary } from '../summary/protocol';
import { SummaryOffer } from '../summary/SummaryOffer';
import { useDriveSaveDialog } from './DriveLectureActions';
import { formatLectureFilename } from '../rooms/LectureFiles';
import { roomJson } from '../rooms/protocol';
import { useTwoWayWorkspace } from '../conversation/useTwoWayWorkspace';
import { piperClient } from '../tts/piperClient';
import { BROWSER_VOICE_ID, useVoicePreferences } from '../tts/voices';
import { AboutModal } from './AboutModal';
import { ConversationToolbar } from './ConversationToolbar';
import { LectureToolbar } from './LectureToolbar';
import { LectureView } from './LectureView';
import { TwoWayView } from './TwoWayView';
import { FaceToFaceView } from './FaceToFaceView';
import { VoiceSettingsModal } from './VoiceSettingsModal';
import { TourReplayButton } from '../tour/TourReplayButton';
import { LectureControlsSetting } from './LectureControlsSetting';
import { useConversationSettings } from './useConversationSettings';
import './ConversationMode.css';
import { usePhoneLayout } from '../phone/usePhoneLayout';
import { PhoneSheet } from '../phone/PhoneSheet';
import { PhoneLecture } from '../phone/PhoneLecture';
import { TypeLineForm } from '../phone/TypeLineForm';
import { setReportContext } from '../report/diagnostics';
import { ui, uiPlural } from '../i18n/ui';
import { driveSavedMessage } from '../lib/googleDrive';

export interface ConversationModeProps {
  active: boolean;
  fontSize: number;
  isDark: boolean;
  onToggleDark?: () => void;
  /** `live` marks text still being spoken: it only uses this device or the free translator */
  translate: (
    text: string,
    target: ConversationLanguage,
    source: ConversationLanguage,
    options?: { live?: boolean }
  ) => Promise<string>;
  onExit: () => void;
  onHome?: () => void;
  onStartAttempt?: () => void;
  onPermissionDenied: (reason?: MicBlock) => void;
  initialLanguage?: ConversationLanguage;
  selectedLangs?: LanguageCode[];
  onOpenLanguages?: () => void;
  onSetLanguages?: (languages: LanguageCode[]) => void;
  mtPreference: string;
  translatorPicker?: React.ReactNode;
  onDeviceTranslationFailing?: boolean;
  onAdjustFont?: (delta: number) => void;
  permissionBanner?: React.ReactNode;
  /** Receives on-device download progress, for the panel below */
  onPackProgress?: PackProgress;
  /** The on-device download progress panel (renders nothing when idle) */
  packPanel?: React.ReactNode;
  /** Lecture imported from the base web-page */
  /** `summary` undefined keeps the lecture's current summary; null removes it */
  importedLecture?: {
    seq: number;
    entries: LectureEntry[];
    summary?: LectureSummary | null;
    /** Opened from a file: not put back on the next visit */
    opened?: boolean;
  } | null;
}
export function ConversationMode({
  active,
  fontSize,
  isDark,
  onToggleDark,
  translate,
  onExit,
  onHome,
  onStartAttempt,
  onPermissionDenied,
  initialLanguage,
  selectedLangs,
  onOpenLanguages,
  onSetLanguages,
  mtPreference,
  translatorPicker,
  onDeviceTranslationFailing = false,
  onAdjustFont,
  permissionBanner,
  onPackProgress,
  packPanel,
  importedLecture,
}: ConversationModeProps) {
  const [settings, setSettings] = useConversationSettings(initialLanguage);
  const showAllControls = settings.alwaysShowAllLectureControls || settings.showAllLectureControls;
  const targetLangs: LanguageCode[] = selectedLangs
    ? selectedLangs
    : initialLanguage && initialLanguage !== 'en'
      ? [initialLanguage]
      : DEFAULT_LANGUAGES;
  const isLecture = settings.mode === 'lecture';
  const phone = usePhoneLayout();
  // Two-way opens in the normal view; Face to face (the far half upside down) is one tap away
  const faceToFace = !isLecture && settings.layout === 'face-to-face';
  const setLayout = (layout: ConversationSettings['layout']) => setSettings((s) => ({ ...s, layout }));
  // Face to face keeps the screen for the two halves; the toolbar opens on request
  const [controlsOpen, setControlsOpen] = useState(false);
  // Every place a language is chosen says which ones "Only on this device" can't translate
  const needOnline = useLanguagesNeedingOnline(
    isLecture ? fromEnglish(targetLangs, settings.spokenLang) : bothWays(settings.a.lang, settings.b.lang),
    mtPreference === 'on-device' && active
  );
  const needOnlineNotice = needOnlineText(needOnline, { rooms: isLecture });
  /**
   * Lecture: the language the speaker talks in. Another language joins the caption languages
   * (first), so its column shows the words as said beside their English.
   */
  const targetLangsRef = useRef(targetLangs);
  targetLangsRef.current = targetLangs;
  const setSpokenLang = useCallback(
    (lang: ConversationLanguage) => {
      setSettings((s) => (s.spokenLang === lang ? s : { ...s, spokenLang: lang }));
      const current = targetLangsRef.current;
      const next = languagesWithSpoken(current, lang);
      if (next !== current) onSetLanguages?.(next);
    },
    [setSettings, onSetLanguages]
  );
  const [fullscreen, setFullscreen] = useState(false);
  const [uiError, setUiError] = useState('');
  const [voicePrefs, persistVoicePref] = useVoicePreferences();
  const [isVoiceSettingsOpen, setIsVoiceSettingsOpen] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const updateVoicePref = useCallback(
    (lang: ConversationLanguage, voiceId: string) => {
      persistVoicePref(lang, voiceId);
      if (voiceId !== BROWSER_VOICE_ID) {
        piperClient.preloadVoice(voiceId);
      }
    },
    [persistVoicePref]
  );
  const lectureWorkspace = useLectureWorkspace({
    active,
    translate,
    mtPreference,
    onStartAttempt,
    onPermissionDenied,
    onPackProgress,
    settings,
    setSettings,
    voicePrefs,
    targetLangs,
    showAllControls,
    importedLecture,
    // On a phone the lecture starts behind the settings sheet, so close it
    onStartedAfterRoom: () => {
      if (phone) setControlsOpen(false);
    },
  });
  const { lecture, lecturePlayback, driveStatus, setDriveStatus, stopLectureWorkspace } = lectureWorkspace;
  const { summaryTools } = lectureWorkspace;
  // The end-of-lecture offer's Drive save window: opens once the summary is in the lecture
  const endOfLectureSave = useDriveSaveDialog({
    getJson: () => roomJson(lectureWorkspace.lectureState),
    fileName: () => formatLectureFilename(lectureWorkspace.activeRoomCode),
    saveKey: lectureWorkspace.activeRoomCode?.trim() || 'local',
    onSaved: (result) => {
      setUiError('');
      summaryTools.markSaved(lecture.entries.length);
      setDriveStatus({
        message: driveSavedMessage(result),
        link: result.file.webViewLink,
      });
    },
    onError: (message) => {
      if (message) setDriveStatus(null);
      setUiError(message);
    },
  });
  /** One click: write the summary into the lecture, then open the Drive save window */
  const acceptEndOfLecture = () => {
    const { wantsSummary, wantsSave } = summaryTools;
    summaryTools.dismissOffer();
    if (!wantsSave) {
      void summaryTools.make();
      return;
    }
    void endOfLectureSave.open(async () => {
      if (wantsSummary) await summaryTools.make();
    });
  };
  const twoWayWorkspace = useTwoWayWorkspace({
    active,
    translate,
    mtPreference,
    onStartAttempt,
    onPermissionDenied,
    onPackProgress,
    settings,
    voicePrefs,
    setUiError,
  });
  const {
    messages,
    onCorrectMessage,
    sender,
    setSender,
    text,
    setText,
    newMessage,
    setNewMessage,
    thread,
    nextButton,
    following,
    send,
    speech,
    twoWayPlayback,
    startFrom,
    stopTwoWayWorkspace,
  } = twoWayWorkspace;
  // Feature status for "Something not working?" reports
  const reportListening = isLecture ? lectureWorkspace.lecture.speech.isListening : speech.isListening;
  useEffect(() => {
    if (active)
      setReportContext({
        view: isLecture ? ui('conversationMode.lecture') : ui('conversationMode.conversation'),
        listening: reportListening,
      });
  }, [active, isLecture, reportListening]);
  useWakeLock(active);
  useEffect(() => {
    if (!active || isLecture) {
      speech.stop();
      twoWayPlayback.cancelAll();
    }
    if (!active || !isLecture) {
      lecturePlayback.stop();
    }
  }, [active, isLecture, speech.stop, twoWayPlayback.cancelAll, lecturePlayback.stop]);
  useEffect(() => {
    const change = () => setFullscreen(document.fullscreenElement === root.current);
    document.addEventListener('fullscreenchange', change);
    return () => document.removeEventListener('fullscreenchange', change);
  }, []);
  const stopConversationAndCleanup = () => {
    stopTwoWayWorkspace();
    stopLectureWorkspace();
    if (document.fullscreenElement === root.current) void document.exitFullscreen();
  };
  const exit = () => {
    stopConversationAndCleanup();
    onExit();
  };
  const goHome = () => {
    stopConversationAndCleanup();
    if (onHome) onHome();
    else onExit();
  };
  const switchSubMode = (nextMode: ConversationSubMode) => {
    if (nextMode === settings.mode) return;
    stopTwoWayWorkspace();
    stopLectureWorkspace();
    setUiError('');
    lecture.setUiError('');
    setSettings((s) => ({ ...s, mode: nextMode }));
  };
  const toggleFullscreen = () => {
    if (fullscreen) void document.exitFullscreen();
    else
      void root.current
        ?.requestFullscreen?.()
        .catch(() => setUiError(ui('conversationMode.fullScreenIsUnavailableIn')));
  };
  const returnViewName = ui('conversationMode.columns');
  const conversationToolbar = (
    <ConversationToolbar
      {...lectureWorkspace}
      {...twoWayWorkspace}
      settings={settings}
      setSettings={setSettings}
      voicePrefs={voicePrefs}
      updateVoicePref={updateVoicePref}
      targetLangs={targetLangs}
      showAllControls={showAllControls}
      isLecture={isLecture}
      faceToFace={faceToFace}
      controlsOpen={phone || controlsOpen}
      goHome={goHome}
      exit={exit}
      switchSubMode={switchSubMode}
      fullscreen={fullscreen}
      toggleFullscreen={toggleFullscreen}
      onOpenLanguages={onOpenLanguages}
      onAdjustFont={onAdjustFont}
      onToggleDark={onToggleDark}
      isDark={isDark}
      translatorPicker={translatorPicker}
      setIsVoiceSettingsOpen={setIsVoiceSettingsOpen}
      setIsGuideOpen={setIsGuideOpen}
      returnViewName={returnViewName}
      setUiError={setUiError}
      setSpokenLang={setSpokenLang}
    />
  );
  const translatorWarning =
    needOnline.length > 0 ? (
      <p className="lecture-translator-warning" role="alert" title={needOnlineNotice.title}>
        {uiPlural(
          isLecture ? 'needOnline.onlyDeviceCantTranslateLecture' : 'needOnline.onlyDeviceCantTranslate',
          needOnline.length,
          { names: needOnlineNotice.names }
        )}{' '}
        {isLecture && !showAllControls ? ui('needOnline.openAllControlsAndChoose') : ui('needOnline.chooseTranslator')}
      </p>
    ) : (
      mtPreference === 'on-device' &&
      onDeviceTranslationFailing && (
        <p className="lecture-translator-warning" role="alert">
          {ui('conversationMode.onDeviceTranslationFailedOnly')}{' '}
          {isLecture && !showAllControls ? ui('needOnline.openAllControlsToChoose') : ui('needOnline.chooseTranslator')}
        </p>
      )
    );
  const lectureToolbar = (
    <LectureToolbar
      {...lectureWorkspace}
      active={active}
      isLecture={isLecture}
      showAllControls={showAllControls}
      settings={settings}
      setSettings={setSettings}
      onSetLanguages={onSetLanguages}
      translatorPicker={translatorPicker}
      isDark={isDark}
      fontSize={fontSize}
      onAdjustFont={onAdjustFont}
      voicePrefs={voicePrefs}
      updateVoicePref={updateVoicePref}
      setUiError={setUiError}
    />
  );
  return (
    <div
      ref={root}
      className={`conversation-mode ${isDark ? 'conversation-dark' : ''} ${faceToFace ? 'is-face-to-face' : ''}${
        phone ? ` oh-phone${isDark ? '' : ' oh-phone-light'}` : ''
      }`}
      hidden={!active}
    >
      {permissionBanner}
      {phone ? (
        <PhoneSheet
          open={controlsOpen}
          onClose={() => setControlsOpen(false)}
          title={
            isLecture ? ui('conversationMode.lectureSettingsAndRoom') : ui('conversationMode.conversationSettings')
          }
          keepMounted
        >
          {conversationToolbar}
          {lectureToolbar}
          {isLecture && <TypeLineForm onAddLine={lecture.addLine} />}
        </PhoneSheet>
      ) : (
        conversationToolbar
      )}
      {translatorWarning}
      {!phone && lectureToolbar}
      {phone && isLecture ? (
        <PhoneLecture
          lecture={lecture}
          lecturePlayback={lecturePlayback}
          startLecture={() => {
            // Without a room yet, Start opens the sheet on the Create room form
            if (lectureWorkspace.startLecture() === 'needs-room') setControlsOpen(true);
          }}
          onCreateRoom={
            lectureWorkspace.online
              ? () => {
                  lectureWorkspace.openRoomSetup();
                  setControlsOpen(true);
                }
              : null
          }
          targetLangs={targetLangs}
          onSetLanguages={onSetLanguages}
          spokenLang={settings.spokenLang}
          onSpokenLang={setSpokenLang}
          activeRoomCode={lectureWorkspace.activeRoomCode}
          fontSize={fontSize}
          onAdjustFont={onAdjustFont}
          isDark={isDark}
          controlsOpen={controlsOpen}
          onOpenControls={() => setControlsOpen(true)}
          onMode={(mode) => (mode === 'captions' ? goHome() : switchSubMode(mode))}
          banners={
            <>
              {packPanel}
              {driveStatus && <p role="status">{driveStatus.message}</p>}
              {(uiError || lecture.uiError || lecture.speech.error || !lecture.speech.supported) && (
                <p role="alert">
                  {uiError ||
                    lecture.uiError ||
                    lecture.speech.error ||
                    ui('conversationMode.speechRecognitionIsUnavailableOpen')}
                </p>
              )}
              {lectureWorkspace.summaryTools.busy && <p role="status">{ui('conversationMode.writingASummaryOfThe')}</p>}
              {lectureWorkspace.summaryTools.error && <p role="alert">{lectureWorkspace.summaryTools.error}</p>}
            </>
          }
        />
      ) : isLecture ? (
        <LectureView
          packPanel={packPanel}
          driveStatus={driveStatus}
          setDriveStatus={setDriveStatus}
          uiError={uiError}
          lecture={lecture}
          targetLangs={targetLangs}
          fontSize={fontSize}
          isDark={isDark}
          lecturePlayback={lecturePlayback}
          summaryTools={lectureWorkspace.summaryTools}
        />
      ) : faceToFace ? (
        <FaceToFaceView
          settings={settings}
          speech={speech}
          messages={messages}
          onCorrectMessage={onCorrectMessage}
          onToggleManualTurns={() => setSettings((s) => ({ ...s, manualTurns: !s.manualTurns }))}
          fontSize={fontSize}
          isDark={isDark}
          packPanel={packPanel}
          uiError={uiError}
          onStart={startFrom}
          onAdjustFont={onAdjustFont}
          fullscreen={fullscreen}
          onToggleFullscreen={toggleFullscreen}
          controlsOpen={controlsOpen}
          onToggleControls={() => setControlsOpen((open) => !open)}
          onExit={() => setLayout('side-by-side')}
          compact={phone}
        />
      ) : (
        <TwoWayView
          settings={settings}
          speech={speech}
          twoWayPlayback={twoWayPlayback}
          fontSize={fontSize}
          isDark={isDark}
          packPanel={packPanel}
          uiError={uiError}
          driveStatus={driveStatus}
          onDismissDriveStatus={() => setDriveStatus(null)}
          thread={thread}
          following={following}
          messages={messages}
          onCorrectMessage={onCorrectMessage}
          newMessage={newMessage}
          setNewMessage={setNewMessage}
          nextButton={nextButton}
          send={send}
          sender={sender}
          setSender={setSender}
          text={text}
          setText={setText}
          onFaceToFace={() => setLayout('face-to-face')}
          compact={phone}
          onStart={() => startFrom(speech.turn)}
          onOpenControls={() => setControlsOpen(true)}
          controlsOpen={controlsOpen}
        />
      )}
      <VoiceSettingsModal
        isOpen={isVoiceSettingsOpen}
        onClose={() => setIsVoiceSettingsOpen(false)}
        isDark={isDark}
        showPrivacy
        showMicPicker
      >
        <LectureControlsSetting initialLanguage={initialLanguage} />
        <TourReplayButton className="mt-4" kind="teacher" onBeforeReplay={() => setIsVoiceSettingsOpen(false)} />
      </VoiceSettingsModal>
      <AboutModal isOpen={isGuideOpen} onClose={() => setIsGuideOpen(false)} />
      {isLecture && summaryTools.offerVisible && !endOfLectureSave.openingAuth && (
        <SummaryOffer
          lineCount={lecture.entries.length}
          wantsSummary={summaryTools.wantsSummary}
          wantsSave={summaryTools.wantsSave}
          changed={summaryTools.changed}
          onAccept={acceptEndOfLecture}
          onDismiss={summaryTools.dismissOffer}
          phone={phone}
        />
      )}
      {endOfLectureSave.dialog}
    </div>
  );
}
