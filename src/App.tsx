/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { SpeechDebugPanel } from './speechDebug';
import { useCaptionTranscript } from './captions/useCaptionTranscript';
import { useCaptionSpeech } from './speech/useCaptionSpeech';
import { useState, useRef, useCallback, useEffect } from 'react';
import { setReportContext } from './report/diagnostics';
import { MAX_LANGUAGES } from './constants';
import { prepareOnDeviceTranslators } from './onDevice';
import type { ConversationLanguage, LanguageCode } from './types';
import { translateConversationMessage } from './conversation/translateMessage';
import type { LectureEntry } from './conversation/lectureState';
import { ConversationMode } from './components/ConversationMode';
import { updateConversationSettings, useConversationSettings } from './components/useConversationSettings';
import { LectureControlsSetting } from './components/LectureControlsSetting';
import { LanguageModal } from './components/LanguageModal';
import { languagesWithSpoken } from './components/SpeakerLanguagePicker';
import { VoiceSettingsModal } from './components/VoiceSettingsModal';
import { useServerConfig } from './translation/useServerConfig';
import { useTranslator } from './translation/useTranslator';
import { AboutModal } from './components/AboutModal';
import { PackProgressPanel } from './components/PackProgressPanel';
import { PipSubtitlePortal } from './components/PipSubtitlePortal';

import { useBrowserSupport } from './app/useBrowserSupport';
import { usePackProgress } from './app/usePackProgress';
import { usePipWindow } from './pip/usePipWindow';

import { useAppSettings } from './app/useAppSettings';
import { AppBanners, type DriveNotice } from './app/AppBanners';
import { PermissionBanner } from './app/PermissionBanner';
import { useColumnPlayback } from './captions/useColumnPlayback';
import { ColumnsView } from './captions/ColumnsView';
import { AppHeader } from './header/AppHeader';
import { TranslatorPicker } from './header/TranslatorPicker';
import { useCaptionHotkey } from './speech/useCaptionHotkey';
import { usePhoneLayout } from './phone/usePhoneLayout';
import { PhoneCaptions } from './phone/PhoneCaptions';
import { FileMenu } from './header/FileMenu';
import { ClearTranscriptButton } from './header/ClearTranscriptButton';
import { TestInputBar } from './captions/TestInputBar';
import { BringOverOffer } from './captions/BringOverOffer';
import { useBringOverOffer } from './captions/useBringOverOffer';
import { PastePage } from './paste/PastePage';
import type { LectureSummary } from './summary/protocol';
import { onPastePageRequest } from './paste/PasteTextButton';
import { GuidedTour, type TourStep } from './tour/GuidedTour';
import { useTour } from './tour/useTour';
import { phoneTeacherTourSteps, teacherTourSteps, type TeacherTourView } from './tour/teacherSteps';
import { TourReplayButton } from './tour/TourReplayButton';
import { driveSavedMessage } from './lib/googleDrive';
import { useUiLanguage } from './i18n/ui';

export default function App() {
  // Re-render when the page's language changes
  useUiLanguage();
  const phone = usePhoneLayout();
  // Only the mode is read here; the defaults that depend on a language are not
  const [{ mode: conversationMode, spokenLang }] = useConversationSettings();
  // The language the speaker talks in, shared by Columns and Lecture (docs/SOURCE-LANGUAGE.md)
  const spokenLangRef = useRef(spokenLang);
  spokenLangRef.current = spokenLang;
  const {
    selectedLangs,
    setSelectedLangs,
    selectedLangsRef,
    subtitleLang,
    setSubtitleLang,
    fontSize,
    handleAdjustFont,
    handleToggleLanguage,
    displayMode,
    setDisplayMode,
    showPreviousLine,
    setShowPreviousLine,
    canChooseNoLanguages,
    languagesOrLast,
  } = useAppSettings(phone, conversationMode === 'lecture');
  const [conversationVisited, setConversationVisited] = useState(false);
  const { columnPlayback, speakColumnTranslation, stopColumnPlayback } = useColumnPlayback(displayMode);

  // Modals & drawers
  const [isLangModalOpen, setIsLangModalOpen] = useState<boolean>(false);
  const [isVoiceSettingsOpen, setIsVoiceSettingsOpen] = useState<boolean>(false);
  const [isAboutModalOpen, setIsAboutModalOpen] = useState<boolean>(false);
  // Paste text page: opened by the gold Paste text button on any teacher view
  const [isPasteOpen, setIsPasteOpen] = useState(false);
  useEffect(() => onPastePageRequest(() => setIsPasteOpen(true)), []);
  const [isTestBarOpen, setIsTestBarOpen] = useState<boolean>(false);
  const [importError, setImportError] = useState<string>('');
  const [driveNotice, setDriveNotice] = useState<DriveNotice | null>(null);
  const [importedLecture, setImportedLecture] = useState<{
    seq: number;
    entries: LectureEntry[];
    summary?: LectureSummary | null;
    /** Opened from a file, so the lecture doesn't come back on the next visit */
    opened?: boolean;
  } | null>(null);
  const importSeqRef = useRef<number>(0);

  // Speech recognition & permission states
  const [micPermissionDenied, setMicPermissionDenied] = useState<boolean>(false);
  const [micInsecure, setMicInsecure] = useState(false);

  const { availableProviders } = useServerConfig();
  const {
    effectiveMtPreference,
    setMtPreference,
    mtPreferenceRef,
    onDeviceSupported,
    lastUsedProvider,
    lastTranslateMs,
    fetchMT,
    onDeviceFailing,
  } = useTranslator(availableProviders);

  const { packProgress, packStartedAt, reportPack } = usePackProgress();

  const { isSupportedBrowser, hasSpeechApi, setHasSpeechApi, hasPipApi, isEmbeddedIframe } = useBrowserSupport();
  const {
    pipWindow,
    pipNotice,
    setPipNotice,
    visiblePipLines,
    pipLayout,
    setPipLayout,
    isDark,
    setIsDark,
    handleTogglePip,
    handleTogglePipLine,
    closePip,
    closePipForConversation,
  } = usePipWindow(selectedLangs, isEmbeddedIframe);

  const {
    segments,
    currentSegment,
    previousSegment,
    handleFinalizedPhrase,
    editSegment,
    interimTranscript,
    setInterimTranscript,
    clearLiveTranslation,
    liveTranslations,
    liveEnglish,
    heardLang,
    confirmClear,
    setConfirmClear,
    handleClearConfirm,
    handleExportJson,
    exportState,
    manualInput,
    setManualInput,
    handleManualSubmit,
    handleBurstTest,
  } = useCaptionTranscript({
    selectedLangs,
    selectedLangsRef,
    stopColumnPlayback,
    fetchMT,
    spokenLang,
  });

  const {
    isListening,
    speechIsLocal,
    speechStatusNotice,
    startListening,
    stopListening,
    toggleListening,
    restartForNewLanguage,
  } = useCaptionSpeech({
    onFinal: handleFinalizedPhrase,
    onInterim: setInterimTranscript,
    clearLiveTranslation,
    onPermissionChange: setMicPermissionDenied,
    setMicInsecure,
    setHasSpeechApi,
    mtPreferenceRef,
    selectedLangsRef,
    reportPack,
    spokenLangRef,
  });
  // A new speaker language while listening: the mic picks up in that language
  const lastSpokenLang = useRef(spokenLang);
  useEffect(() => {
    if (lastSpokenLang.current === spokenLang) return;
    lastSpokenLang.current = spokenLang;
    restartForNewLanguage();
  }, [spokenLang, restartForNewLanguage]);
  /** Columns: the speaker's language; another one joins the caption languages so its column shows the words as said */
  const setSpokenLang = useCallback(
    (lang: ConversationLanguage) => {
      updateConversationSettings(
        (current) => (current.spokenLang === lang ? current : { ...current, spokenLang: lang }),
        languagesOrLast[0]
      );
      const next = languagesWithSpoken(selectedLangsRef.current, lang);
      if (next !== selectedLangsRef.current) setSelectedLangs(next);
    },
    [selectedLangsRef, setSelectedLangs, languagesOrLast]
  );

  useCaptionHotkey(displayMode, toggleListening);
  // Test bar samples are English sentences, whatever language the speaker talks
  const addSample = useCallback(
    (text: string) => handleFinalizedPhrase(text, { typed: true }),
    [handleFinalizedPhrase]
  );

  // Switching to Lecture after talking in Columns view offers to bring those lines over
  const [conversationSettings] = useConversationSettings(languagesOrLast[0]);
  const bringOverOffer = useBringOverOffer({
    segments,
    selectedLangs,
    inLecture: displayMode === 'conversation' && conversationSettings.mode === 'lecture',
    setLecture: (entries) => setImportedLecture({ seq: ++importSeqRef.current, entries }),
  });

  // Correcting a caption pauses the microphone, then listening picks up again when the edit ends
  const resumeAfterEditRef = useRef(false);
  const handleCaptionEditing = useCallback(
    (editing: boolean) => {
      if (editing) {
        if (isListening) {
          resumeAfterEditRef.current = true;
          stopListening();
        }
      } else if (resumeAfterEditRef.current) {
        resumeAfterEditRef.current = false;
        startListening();
      }
    },
    [isListening, startListening, stopListening]
  );

  // Feature status for "Something not working?" reports. Two-way and Lecture fill in their own
  // view and listening state.
  useEffect(() => {
    setReportContext({
      page: 'Main',
      translator: effectiveMtPreference,
      lastTranslator: lastUsedProvider ?? undefined,
      onDeviceTranslation: onDeviceSupported,
      languages: selectedLangs,
      isDark,
      ...(displayMode === 'conversation' ? {} : { view: 'Columns', listening: isListening }),
    });
  }, [effectiveMtPreference, lastUsedProvider, onDeviceSupported, selectedLangs, isDark, displayMode, isListening]);

  const translateConversation = useCallback(
    (text: string, target: ConversationLanguage, source: ConversationLanguage, options?: { live?: boolean }) =>
      options?.live
        ? fetchMT(text, target, source, options)
        : translateConversationMessage(text, target, source, fetchMT),
    [fetchMT]
  );

  const applyImportedLecture = useCallback(
    (imported: { entries: LectureEntry[]; selectedLangs: LanguageCode[]; summary: LectureSummary | null }) => {
      setImportError('');
      updateConversationSettings(
        (current) => (current.mode === 'lecture' ? current : { ...current, mode: 'lecture' }),
        languagesOrLast[0]
      );
      if (imported.selectedLangs.length > 0) {
        setSelectedLangs(imported.selectedLangs.slice(0, MAX_LANGUAGES));
      }
      stopListening();
      closePipForConversation();
      setMicPermissionDenied(false);
      setImportedLecture({
        seq: ++importSeqRef.current,
        entries: imported.entries,
        summary: imported.summary,
        opened: true,
      });
      setConversationVisited(true);
      setDisplayMode('conversation');
    },
    [displayMode, closePipForConversation, languagesOrLast, stopListening]
  );

  const enterConversation = () => {
    if (displayMode === 'conversation') return;
    stopListening();
    closePipForConversation();
    setMicPermissionDenied(false);
    setConversationVisited(true);
    setDisplayMode('conversation');
  };

  // Lecture and Two-way open from the phone's mode wheel or its settings sheet
  const openWorkspace = (mode: 'lecture' | 'two-way') => {
    updateConversationSettings(
      (current) => (current.mode === mode ? current : { ...current, mode }),
      languagesOrLast[0]
    );
    enterConversation();
  };

  // First-visit guided tour. It opens each view it talks about, then puts the page back.
  const tour = useTour('teacher');
  const tourReturnRef = useRef<{ displayMode: typeof displayMode; workspace: 'lecture' | 'two-way' } | null>(null);
  const displayModeRef = useRef(displayMode);
  displayModeRef.current = displayMode;
  const workspaceRef = useRef(conversationMode);
  workspaceRef.current = conversationMode;
  const showTourView = (view: TeacherTourView) => {
    if (view === 'columns') {
      if (displayModeRef.current === 'conversation') setDisplayMode('columns');
      return;
    }
    const mode = view === 'lecture' ? 'lecture' : 'two-way';
    if (displayModeRef.current === 'conversation' && workspaceRef.current === mode) return;
    openWorkspace(mode);
  };
  const onTourStep = (step: TourStep<TeacherTourView>) => {
    if (!tourReturnRef.current) {
      tourReturnRef.current = { displayMode: displayModeRef.current, workspace: workspaceRef.current };
    }
    if (step.view) showTourView(step.view);
  };
  const closeTour = () => {
    tour.close();
    const back = tourReturnRef.current;
    tourReturnRef.current = null;
    if (!back) return;
    if (back.displayMode === 'conversation') {
      showTourView(back.workspace === 'lecture' ? 'lecture' : 'conversation');
    } else {
      setDisplayMode(back.displayMode);
      // Remember the workspace they had, not the last one the tour showed
      updateConversationSettings(
        (current) => (current.mode === back.workspace ? current : { ...current, mode: back.workspace }),
        languagesOrLast[0]
      );
    }
  };

  const permissionBanner = micPermissionDenied && (
    <PermissionBanner displayMode={displayMode} isEmbeddedIframe={isEmbeddedIframe} micInsecure={micInsecure} />
  );
  const translatorPicker = (
    <TranslatorPicker
      displayMode={displayMode}
      selectedLangs={selectedLangs}
      onDeviceSupported={onDeviceSupported}
      speechIsLocal={speechIsLocal}
      lastTranslateMs={lastTranslateMs}
      lastUsedProvider={lastUsedProvider}
      availableProviders={availableProviders}
      effectiveMtPreference={effectiveMtPreference}
      setMtPreference={setMtPreference}
      reportPack={reportPack}
      onDeviceFailing={onDeviceFailing}
    />
  );

  const banners = (
    <AppBanners
      displayMode={displayMode}
      isEmbeddedIframe={isEmbeddedIframe}
      hasSpeechApi={hasSpeechApi}
      isSupportedBrowser={isSupportedBrowser}
      importError={importError}
      driveNotice={driveNotice}
      setDriveNotice={setDriveNotice}
      pipNotice={pipNotice}
      permissionBanner={permissionBanner}
      setImportError={setImportError}
      setPipNotice={setPipNotice}
    />
  );
  const phoneCaptions = phone && displayMode !== 'conversation';
  const fileMenu = (
    <FileMenu
      canExport={segments.length > 0}
      canClear={segments.length > 0 || !!interimTranscript}
      applyImportedLecture={applyImportedLecture}
      setImportError={setImportError}
      exportState={exportState}
      handleExportJson={handleExportJson}
      onDriveSaved={(result) =>
        setDriveNotice({
          message: driveSavedMessage(result),
          link: result.file.webViewLink,
        })
      }
      requestClear={() => setConfirmClear(true)}
    />
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#EAEFF6] dark:bg-[#070B12] text-[#0F172A] dark:text-[#F8FAFC] transition-colors">
      <SpeechDebugPanel />
      {!phoneCaptions && banners}
      {phoneCaptions && (
        <PhoneCaptions
          isListening={isListening}
          canListen={hasSpeechApi}
          toggleListening={toggleListening}
          selectedLangs={selectedLangs}
          setSelectedLangs={setSelectedLangs}
          target={selectedLangs.includes(subtitleLang) ? subtitleLang : selectedLangs[0]}
          setTarget={setSubtitleLang}
          segments={segments}
          interimTranscript={interimTranscript}
          liveEnglish={liveEnglish}
          liveTranslations={liveTranslations}
          spokenLang={spokenLang}
          onSpokenLang={setSpokenLang}
          fontSize={fontSize}
          onAdjustFont={handleAdjustFont}
          isDark={isDark}
          setIsDark={setIsDark}
          onMode={(mode) => {
            if (mode !== 'captions') openWorkspace(mode);
          }}
          speak={speakColumnTranslation}
          onOpenLanguages={() => setIsLangModalOpen(true)}
          onOpenSettings={() => setIsVoiceSettingsOpen(true)}
          onOpenGuide={() => setIsAboutModalOpen(true)}
          banners={banners}
          speechStatusNotice={speechStatusNotice}
          packPanel={<PackProgressPanel progress={packProgress} startedAt={packStartedAt} />}
          translatorPicker={translatorPicker}
          fileMenu={fileMenu}
          clearConfirm={
            <ClearTranscriptButton
              confirmClear={confirmClear}
              setConfirmClear={setConfirmClear}
              handleClearConfirm={handleClearConfirm}
            />
          }
          testInput={
            <TestInputBar
              manualInput={manualInput}
              setManualInput={setManualInput}
              handleManualSubmit={handleManualSubmit}
              handleFinalizedPhrase={addSample}
              handleBurstTest={handleBurstTest}
            />
          }
        />
      )}
      {displayMode !== 'conversation' && !phone && (
        <>
          <AppHeader
            selectedLangs={selectedLangs}
            isDark={isDark}
            hasPipApi={hasPipApi}
            showPreviousLine={showPreviousLine}
            isTestBarOpen={isTestBarOpen}
            packProgress={packProgress}
            packStartedAt={packStartedAt}
            segments={segments}
            pipWindow={pipWindow}
            speechStatusNotice={speechStatusNotice}
            translatorPicker={translatorPicker}
            fileMenu={fileMenu}
            setIsDark={setIsDark}
            setIsTestBarOpen={setIsTestBarOpen}
            setShowPreviousLine={setShowPreviousLine}
            setDisplayMode={setDisplayMode}
            handleTogglePip={handleTogglePip}
            setIsVoiceSettingsOpen={setIsVoiceSettingsOpen}
            setIsLangModalOpen={setIsLangModalOpen}
            setIsAboutModalOpen={setIsAboutModalOpen}
            listen={{ isListening, toggleListening }}
            sizing={{ fontSize, handleAdjustFont }}
            modes={{ displayMode, setDisplayMode, enterConversation }}
            clear={{ confirmClear, segments, interimTranscript, setConfirmClear, handleClearConfirm }}
            testInput={{
              manualInput,
              setManualInput,
              handleManualSubmit,
              handleFinalizedPhrase: addSample,
              handleBurstTest,
            }}
            speaker={{ value: spokenLang, onChange: setSpokenLang }}
          />
          <ColumnsView
            selectedLangs={selectedLangs}
            isListening={isListening}
            isDark={isDark}
            showPreviousLine={showPreviousLine}
            fontSize={fontSize}
            currentSegment={currentSegment}
            previousSegment={previousSegment}
            liveTranslations={liveTranslations}
            interimTranscript={interimTranscript}
            liveEnglish={liveEnglish}
            spokenLang={heardLang}
            columnPlayback={columnPlayback}
            speakColumnTranslation={speakColumnTranslation}
            stopColumnPlayback={stopColumnPlayback}
            onEditSegment={editSegment}
            onEditingChange={handleCaptionEditing}
          />
        </>
      )}
      {conversationVisited && (
        <ConversationMode
          active={displayMode === 'conversation'}
          fontSize={fontSize}
          onAdjustFont={handleAdjustFont}
          isDark={isDark}
          onToggleDark={() => setIsDark((d) => !d)}
          translate={translateConversation}
          initialLanguage={languagesOrLast[0]}
          // Lecture on screen can be English only. Kept in the background (e.g. Columns showing
          // English only), it keeps the last language so a live room goes on translating.
          selectedLangs={displayMode === 'conversation' ? selectedLangs : languagesOrLast}
          onOpenLanguages={() => setIsLangModalOpen(true)}
          onSetLanguages={setSelectedLangs}
          mtPreference={effectiveMtPreference}
          translatorPicker={translatorPicker}
          onDeviceTranslationFailing={onDeviceFailing}
          permissionBanner={permissionBanner}
          onPackProgress={reportPack}
          packPanel={<PackProgressPanel progress={packProgress} startedAt={packStartedAt} />}
          importedLecture={importedLecture}
          onStartAttempt={() => {
            setMicPermissionDenied(false);
            bringOverOffer.onLectureStart();
          }}
          onPermissionDenied={(reason) => {
            setMicInsecure(reason === 'insecure');
            setMicPermissionDenied(true);
          }}
          onExit={() => {
            setMicPermissionDenied(false);
            setDisplayMode('columns');
          }}
          onHome={() => {
            setMicPermissionDenied(false);
            setDisplayMode('columns');
          }}
        />
      )}

      {bringOverOffer.count > 0 && (
        <BringOverOffer
          count={bringOverOffer.count}
          onBringOver={bringOverOffer.bringOver}
          onDismiss={bringOverOffer.dismiss}
          phone={phone}
        />
      )}

      {/* Modals & Portals */}
      <LanguageModal
        isOpen={isLangModalOpen}
        onClose={() => setIsLangModalOpen(false)}
        selectedLangs={selectedLangs}
        allowNone={canChooseNoLanguages}
        downloadsPacks={
          onDeviceSupported && (effectiveMtPreference === 'auto' || effectiveMtPreference === 'on-device')
        }
        onDeviceOnly={onDeviceSupported && effectiveMtPreference === 'on-device'}
        onToggleLang={(code) => {
          // Choosing a language is a click of its own, so start its on-device pack now. Chrome
          // allows one pack download per click, so packs started here don't all have to share
          // the Listen click later.
          const adding = !selectedLangs.includes(code) && selectedLangs.length < MAX_LANGUAGES;
          if (
            adding &&
            onDeviceSupported &&
            (effectiveMtPreference === 'auto' || effectiveMtPreference === 'on-device')
          ) {
            prepareOnDeviceTranslators([code], reportPack);
          }
          handleToggleLanguage(code);
        }}
      />

      <VoiceSettingsModal
        isOpen={isVoiceSettingsOpen}
        onClose={() => setIsVoiceSettingsOpen(false)}
        isDark={isDark}
        showPrivacy
        showMicPicker
      >
        <LectureControlsSetting initialLanguage={languagesOrLast[0]} />
        <TourReplayButton className="mt-4" kind="teacher" onBeforeReplay={() => setIsVoiceSettingsOpen(false)} />
      </VoiceSettingsModal>

      <GuidedTour
        key={tour.run}
        open={tour.open}
        steps={phone ? phoneTeacherTourSteps() : teacherTourSteps()}
        onShowStep={onTourStep}
        onClose={closeTour}
        isDark={isDark}
      />

      <PastePage
        isOpen={isPasteOpen}
        onClose={() => setIsPasteOpen(false)}
        isDark={isDark}
        defaultTo={languagesOrLast[0]}
        allowMp3
      />

      <AboutModal
        isOpen={isAboutModalOpen}
        onClose={() => setIsAboutModalOpen(false)}
        isEmbeddedIframe={isEmbeddedIframe}
      />

      <PipSubtitlePortal
        pipWindow={pipWindow}
        onClosePip={closePip}
        isDark={isDark}
        isListening={isListening}
        onToggleListening={toggleListening}
        fontSize={fontSize}
        onAdjustFont={handleAdjustFont}
        selectedLangs={selectedLangs}
        visibleLines={visiblePipLines}
        onToggleLine={handleTogglePipLine}
        layout={pipLayout}
        onToggleLayout={() => setPipLayout((prev) => (prev === 'columns' ? 'stacked' : 'columns'))}
        currentSegment={currentSegment}
        interimTranscript={liveEnglish}
        liveTranslations={liveTranslations}
        onEditEnglish={currentSegment?.english ? (text) => editSegment(currentSegment.id, text) : undefined}
        onEditingChange={handleCaptionEditing}
      />
    </div>
  );
}
