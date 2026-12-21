import { LANGUAGE_MAP, SUPPORTED_LANGUAGES } from '../constants';
import { offlineTitle } from '../app/useOnline';
import { TwoWayReadAloud, TwoWaySettings } from './TwoWayView';
import { OpenJsonFromDriveButton, SaveJsonToDriveControl } from './DriveLectureActions';
import { exportFileName } from '../lib/exportFileName';
import { WhiteboatIcon } from './WhiteboatIcon';
import { HelpCircle, Maximize2, Minimize2, Moon, Radio, Settings as SettingsIcon, Sun } from 'lucide-react';
import type { Dispatch, SetStateAction } from 'react';
import type { ConversationModeProps } from './ConversationMode';
import type { ConversationSettings, ConversationSubMode } from './conversationSettings';
import type { useLectureWorkspace } from '../conversation/useLectureWorkspace';
import type { useTwoWayWorkspace } from '../conversation/useTwoWayWorkspace';
import type { VoicePreferences } from '../tts/voices';
import type { ConversationLanguage, LanguageCode } from '../types';
import { ui, uiRich } from '../i18n/ui';
import { driveSavedMessage } from '../lib/googleDrive';
import { languageName } from '../i18n/uiLanguage';

type Common = {
  settings: ConversationSettings;
  setSettings: Dispatch<SetStateAction<ConversationSettings>>;
  voicePrefs: VoicePreferences;
  updateVoicePref: (lang: ConversationLanguage, voiceId: string) => void;
  showAllControls: boolean;
  isLecture: boolean;
};
type Props = Common &
  ReturnType<typeof useLectureWorkspace> &
  ReturnType<typeof useTwoWayWorkspace> &
  Pick<ConversationModeProps, 'onOpenLanguages' | 'onAdjustFont' | 'onToggleDark' | 'isDark' | 'translatorPicker'> & {
    targetLangs: LanguageCode[];
    faceToFace: boolean;
    controlsOpen: boolean;
    goHome: () => void;
    exit: () => void;
    switchSubMode: (mode: ConversationSubMode) => void;
    fullscreen: boolean;
    toggleFullscreen: () => void;
    setIsVoiceSettingsOpen: Dispatch<SetStateAction<boolean>>;
    setIsGuideOpen: Dispatch<SetStateAction<boolean>>;
    returnViewName: string;
    setUiError: (message: string) => void;
    /** Lecture: the language the speaker talks in */
    setSpokenLang: (lang: ConversationLanguage) => void;
  };
export function ConversationToolbar({
  settings,
  setSettings,
  voicePrefs,
  updateVoicePref,
  showAllControls,
  isLecture,
  targetLangs,
  faceToFace,
  controlsOpen,
  goHome,
  exit,
  switchSubMode,
  fullscreen,
  toggleFullscreen,
  onOpenLanguages,
  onAdjustFont,
  onToggleDark,
  isDark,
  translatorPicker,
  setIsVoiceSettingsOpen,
  setIsGuideOpen,
  returnViewName,
  setSpokenLang,
  lecture,
  startLecture,
  activeRoomCode,
  shareSetupOpen,
  roomControlsId,
  online,
  toggleRoomSetup,
  roomJustEnded,
  speech,
  start,
  dispatch,
  exportJson,
  exportContent,
  importJson,
  parseImport,
  applyImport,
  messages,
  setDriveStatus,
  setUiError,
  fileInput,
  twoWayPlayback,
  lectureToolsId,
  beckons,
}: Props) {
  const langNames =
    targetLangs.length > 0
      ? targetLangs.map((code) => languageName(code)).join(', ')
      : ui('conversationToolbar.englishOnly');
  const voiceSettingsButton = (
    <button
      type="button"
      className="conversation-settings-btn oh-settings-btn"
      onClick={() => setIsVoiceSettingsOpen(true)}
      data-tour="settings"
      title={ui('conversationToolbar.openSettingsControlsReaderVoices')}
    >
      <SettingsIcon className="w-3.5 h-3.5" aria-hidden="true" />
      <span>{ui('conversationToolbar.settings')}</span>
    </button>
  );
  return (
    <div className={`conversation-settings${isLecture ? ' lecture-toolbar' : ''}`} hidden={faceToFace && !controlsOpen}>
      <div className="conversation-control-group" role="group" aria-label={ui('conversationToolbar.workspace')}>
        <button
          type="button"
          className="conversation-brand"
          onClick={goHome}
          aria-label={ui('conversationToolbar.overheardGoToColumnsView')}
          title={ui('conversationToolbar.backToMainColumnsView')}
        >
          <WhiteboatIcon app="overheard" size={22} />
          <span>{'OverHeard'}</span>
        </button>
        <div
          className="conversation-submode"
          role="group"
          aria-label={ui('conversationToolbar.conversationWorkspaceMode')}
        >
          <button
            type="button"
            aria-pressed={!isLecture}
            className={!isLecture ? 'is-active' : ''}
            onClick={() => switchSubMode('two-way')}
            data-tour="conversation-mode"
            aria-label={ui('conversationToolbar.conversation')}
          >
            <span className="submode-long">{ui('conversationToolbar.conversation')}</span>
            <span className="submode-short" aria-hidden="true">
              {ui('conversationToolbar.convo')}
            </span>
          </button>
          <button
            type="button"
            aria-pressed={isLecture}
            className={isLecture ? 'is-active' : ''}
            onClick={() => switchSubMode('lecture')}
          >
            {ui('conversationToolbar.lecture')}
          </button>
        </div>
      </div>
      {isLecture ? (
        <div className="lecture-teaching-controls" role="group" aria-label={ui('conversationToolbar.teachingControls')}>
          <button
            type="button"
            className={`conversation-start${lecture.speech.isListening ? ' is-listening' : ''}${
              beckons.start && lecture.speech.supported ? ' oh-beckon' : ''
            }`}
            onClick={lecture.speech.isListening ? lecture.stop : startLecture}
            data-tour="start-lecture"
            disabled={!lecture.speech.supported}
          >
            {lecture.speech.isListening
              ? ui('conversationToolbar.pauseLecture')
              : beckons.paused
                ? ui('conversationToolbar.resumeLecture')
                : ui('conversationToolbar.startLecture')}
          </button>
          <label className="lecture-spoken" title={ui('conversationToolbar.speakerLanguageTip')}>
            <span className="oh-wide-xl">{ui('conversationToolbar.speaker')}</span>
            <select
              aria-label={ui('conversationToolbar.speakerLanguage')}
              value={settings.lectureSpoken}
              onChange={(event) => setSpokenLang(event.target.value as ConversationLanguage)}
            >
              <option value="en">{ui('lectureView.english')}</option>
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {languageName(lang.code, { label: true })}
                </option>
              ))}
            </select>
          </label>
          {onOpenLanguages && (
            <button
              type="button"
              className="conversation-langs-btn oh-lang-accent"
              onClick={onOpenLanguages}
              aria-label={ui('conversationToolbar.languagesLangnames', { langNames })}
            >
              {ui('conversationToolbar.languages')}
              <span className="oh-wide-xl">: {langNames}</span>
              <span className="oh-narrow-xl conversation-lang-chip">
                {targetLangs.length > 0 ? targetLangs.map((code) => code.toUpperCase()).join(' · ') : 'EN'}
              </span>
            </button>
          )}
          {!showAllControls && !activeRoomCode && (
            <button
              type="button"
              aria-expanded={shareSetupOpen}
              aria-controls={roomControlsId}
              disabled={!online}
              title={online ? undefined : offlineTitle()}
              className={`conversation-room-btn${beckons.createRoom ? ' oh-beckon' : ''}`}
              data-tour="create-room"
              onClick={toggleRoomSetup}
            >
              <Radio size={16} aria-hidden="true" />
              {ui('conversationToolbar.createStudentRoom')}
            </button>
          )}
          {!showAllControls &&
            roomJustEnded &&
            !lecture.speech.isListening &&
            (lecture.entries.length > 0 || !!lecture.heardLive) && (
              <button type="button" onClick={lecture.clear}>
                {ui('conversationToolbar.clearLecture')}
              </button>
            )}
        </div>
      ) : (
        <TwoWaySettings
          settings={settings}
          setSettings={setSettings}
          speech={speech}
          voicePrefs={voicePrefs}
          updateVoicePref={updateVoicePref}
          translatorPicker={translatorPicker}
          start={start}
          onClear={() => dispatch({ type: 'clear' })}
          exportJson={exportJson}
          importJson={importJson}
          fileInput={fileInput}
          driveControls={
            <>
              <SaveJsonToDriveControl
                className="inline-flex items-center justify-center gap-1.5"
                title={ui('conversationToolbar.saveThisConversationAsAn')}
                getJson={exportContent}
                canSave={messages.length > 0}
                fileName={() => exportFileName('conversation')}
                saveKey="two-way"
                onSaved={(result) => {
                  setUiError('');
                  setDriveStatus({
                    message: driveSavedMessage(result),
                    link: result.file.webViewLink,
                  });
                }}
                onError={(msg) => {
                  if (msg) setDriveStatus(null);
                  setUiError(msg);
                }}
              />
              <OpenJsonFromDriveButton
                className="inline-flex items-center justify-center gap-1.5"
                parse={parseImport}
                pickerTitle={ui('conversationToolbar.openAnOverheardConversationJson')}
                title={ui('conversationToolbar.openASavedConversationJson')}
                onImport={(imported, file) => {
                  applyImport(imported);
                  setDriveStatus({ message: ui('googleDrive.openedFromDrive', { name: file.name }) });
                }}
                onError={(msg) => {
                  if (msg) setDriveStatus(null);
                  setUiError(msg);
                }}
              />
            </>
          }
        />
      )}
      <div className="conversation-control-group" role="group" aria-label={ui('conversationToolbar.displaySettings')}>
        {voiceSettingsButton}
        <button
          aria-label={fullscreen ? ui('conversationToolbar.exitFullScreen') : ui('conversationToolbar.fullScreen')}
          title={fullscreen ? ui('conversationToolbar.exitFullScreen') : ui('conversationToolbar.fullScreen')}
          onClick={toggleFullscreen}
        >
          <span className="oh-narrow-xl" aria-hidden="true">
            {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </span>
          <span className="oh-wide-xl">
            {fullscreen ? ui('conversationToolbar.exitFullScreen') : ui('conversationToolbar.fullScreen')}
          </span>
        </button>
        {onAdjustFont && (
          <div className="conversation-font-controls" role="group" aria-label={ui('conversationToolbar.textSize')}>
            <button
              type="button"
              aria-label={ui('conversationToolbar.smallerConversationText')}
              onClick={() => onAdjustFont(-4)}
            >
              A−
            </button>
            <button
              type="button"
              aria-label={ui('conversationToolbar.largerConversationText')}
              onClick={() => onAdjustFont(4)}
            >
              A+
            </button>
          </div>
        )}
        {onToggleDark && (
          <button
            type="button"
            onClick={onToggleDark}
            aria-label={
              isDark ? ui('conversationToolbar.switchToLightMode') : ui('conversationToolbar.switchToDarkMode')
            }
            title={isDark ? ui('conversationToolbar.switchToLightMode') : ui('conversationToolbar.switchToDarkMode')}
            className="inline-flex items-center gap-1.5"
          >
            {isDark ? (
              <Sun className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Moon className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span className="oh-wide-xl">
              {isDark ? ui('conversationToolbar.light') : ui('conversationToolbar.dark')}
            </span>
          </button>
        )}
      </div>
      {!isLecture && (
        <TwoWayReadAloud
          settings={settings}
          setSettings={setSettings}
          voicePrefs={voicePrefs}
          speech={speech}
          twoWayPlayback={twoWayPlayback}
        />
      )}
      <div className="conversation-control-group" role="group" aria-label={ui('conversationToolbar.navigation')}>
        {isLecture && !settings.alwaysShowAllLectureControls && (
          <button
            type="button"
            aria-controls={lectureToolsId}
            aria-expanded={showAllControls}
            onClick={() =>
              setSettings((current) => ({
                ...current,
                showAllLectureControls: !current.showAllLectureControls,
              }))
            }
            aria-label={
              showAllControls ? ui('conversationToolbar.useSimpleControls') : ui('conversationToolbar.showAllControls')
            }
          >
            <span className="oh-wide-xl">
              {showAllControls
                ? ui('conversationToolbar.useSimpleControls')
                : ui('conversationToolbar.showAllControls')}
            </span>
            <span className="oh-narrow-xl">
              {showAllControls ? ui('conversationToolbar.simple') : ui('conversationToolbar.allControls')}
            </span>
          </button>
        )}
        <button
          type="button"
          className="conversation-exit"
          onClick={exit}
          title={
            isLecture
              ? ui('conversationToolbar.leaveLectureAndGoBack', { returnViewName })
              : ui('conversationToolbar.leaveConversationAndGoBack', { returnViewName })
          }
          aria-label={ui('conversationToolbar.backToReturnviewnameView', { returnViewName })}
        >
          <span aria-hidden="true">← </span>
          {uiRich('conversationToolbar.backToView', { view: returnViewName }, [
            <span className="oh-wide-xl">{null}</span>,
            <span className="oh-wide-xl">{null}</span>,
          ])}
        </button>
        <button
          type="button"
          className="inline-flex items-center gap-1.5"
          onClick={() => setIsGuideOpen(true)}
          data-tour="help"
          aria-label={ui('conversationToolbar.howToUseOverheardGuide')}
          title={ui('conversationToolbar.howToUseOverheardGuide2')}
        >
          <HelpCircle className="w-3.5 h-3.5" />
          <span className="oh-wide-xl">
            {isLecture ? ui('conversationToolbar.help') : ui('conversationToolbar.guideFaq')}
          </span>
        </button>
      </div>
    </div>
  );
}
