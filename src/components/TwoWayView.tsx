import { memo, type ChangeEvent, type Dispatch, type ReactNode, type RefObject, type SetStateAction } from 'react';
import { FlipVertical2, Settings, Square, Volume2 } from 'lucide-react';
import { LANGUAGE_MAP, SUPPORTED_LANGUAGES } from '../constants';
import { CaptionGlyphs, captionTextStyle, ENGLISH_CAPTION_COLOR, languageCaptionColor } from '../captionColors';
import { speechLocale } from '../conversation/locales';
import { correctMessage, otherSide, type Message, type Side } from '../conversation/state';
import type { useConversationSpeech } from '../conversation/useConversationSpeech';
import { piperClient } from '../tts/piperClient';
import type { useTwoWayPlayback } from '../tts/useSpeechPlayback';
import { BROWSER_VOICE_ID, resolveVoiceId, type VoicePreferences } from '../tts/voices';
import { VoiceSelect } from '../tts/VoiceSelect';
import type { ConversationLanguage } from '../types';
import type { ConversationSettings } from './conversationSettings';
import { ui, uiRich, useUiLanguage } from '../i18n/ui';
import { languageName } from '../i18n/uiLanguage';

type SettingsSetter = Dispatch<SetStateAction<ConversationSettings>>;
type Speech = ReturnType<typeof useConversationSpeech>;
type Playback = ReturnType<typeof useTwoWayPlayback>;

interface TwoWaySettingsProps {
  settings: ConversationSettings;
  setSettings: SettingsSetter;
  speech: Speech;
  voicePrefs: VoicePreferences;
  updateVoicePref: (lang: ConversationLanguage, voiceId: string) => void;
  translatorPicker?: ReactNode;
  start: () => void;
  onClear: () => void;
  exportJson: () => void;
  importJson: (event: ChangeEvent<HTMLInputElement>) => Promise<void>;
  fileInput: RefObject<HTMLInputElement | null>;
  /** Save to Drive and Open from Drive, beside Export and Import JSON */
  driveControls?: ReactNode;
}

export function TwoWaySettings({
  settings,
  setSettings,
  speech,
  voicePrefs,
  updateVoicePref,
  translatorPicker,
  start,
  onClear,
  exportJson,
  importJson,
  fileInput,
  driveControls,
}: TwoWaySettingsProps) {
  const sameLanguage = settings.a.lang === settings.b.lang;
  return (
    <>
      {(['a', 'b'] as const).map((side) => (
        <fieldset key={side}>
          <legend>{uiRich('twoWayView.sideSide', { side: side.toUpperCase() })}</legend>
          <input
            aria-label={ui('twoWayView.sideSideName', { side: side.toUpperCase() })}
            value={settings[side].name}
            onChange={(e) => setSettings((s) => ({ ...s, [side]: { ...s[side], name: e.target.value } }))}
          />
          {/* A select can't hold the glow's ::after layer, so a wrapper carries it */}
          <span className="oh-beckon oh-beckon-wrap">
            <select
              aria-label={ui('twoWayView.sideSideLanguage', { side: side.toUpperCase() })}
              value={settings[side].lang}
              disabled={speech.isListening}
              onChange={(e) =>
                setSettings((s) => ({
                  ...s,
                  [side]: { ...s[side], lang: e.target.value as ConversationLanguage },
                }))
              }
            >
              <option value="en">{ui('twoWayView.english')}</option>
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {languageName(l.code, { label: true })}
                </option>
              ))}
            </select>
          </span>
          {(!sameLanguage || settings.readAloud) && (
            <VoiceSelect
              lang={settings[side].lang}
              ariaLabel={ui('twoWayView.sideSideVoice', { side: side.toUpperCase() })}
              value={resolveVoiceId(settings[side].lang, voicePrefs)}
              onChange={(voiceId) => updateVoicePref(settings[side].lang, voiceId)}
            />
          )}
          <button onClick={() => speech.setTurn(side)}>
            {settings[side].name === 'Me'
              ? ui('twoWayView.myTurn')
              : ui('twoWayView.valueTurn', { value: settings[side].name || side.toUpperCase() })}
          </button>
        </fieldset>
      ))}
      <label>
        {ui('twoWayView.turnTaking')}
        <select
          value={settings.manualTurns ? 'manual' : 'auto'}
          onChange={(e) => setSettings((s) => ({ ...s, manualTurns: e.target.value === 'manual' }))}
        >
          <option value="auto">{ui('twoWayView.handsFree')}</option>
          <option value="manual">{ui('twoWayView.tapToSwitchOrSpace')}</option>
        </select>
      </label>
      {!settings.manualTurns && (
        <label>
          {ui('twoWayView.switchAfter')}{' '}
          <select
            value={settings.switchAfterMs}
            onChange={(e) => setSettings((s) => ({ ...s, switchAfterMs: Number(e.target.value) }))}
          >
            {[1000, 1500, 2500, 3500, 5000].map((ms) => (
              <option key={ms} value={ms}>
                {ms / 1000} s
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        {ui('twoWayView.layout')}{' '}
        <select
          value={settings.layout}
          onChange={(e) =>
            setSettings((s) => ({
              ...s,
              layout: e.target.value as ConversationSettings['layout'],
            }))
          }
        >
          <option value="side-by-side">{ui('twoWayView.sideBySide')}</option>
          <option value="face-to-face">{ui('twoWayView.faceToFaceSitAcross')}</option>
        </select>
      </label>
      {settings.layout === 'side-by-side' && (
        <label>
          {ui('twoWayView.bubblesOn')}{' '}
          <select
            value={settings.placement}
            onChange={(e) => setSettings((s) => ({ ...s, placement: e.target.value as 'speaker' | 'reader' }))}
          >
            <option value="speaker">{ui('twoWayView.speakerSide')}</option>
            <option value="reader">{ui('twoWayView.readerSide')}</option>
          </select>
        </label>
      )}
      {!sameLanguage && translatorPicker}
      <button
        className={`conversation-start ${speech.isListening ? 'is-listening' : ''}`}
        onClick={speech.isListening ? speech.stop : start}
        disabled={!speech.supported}
      >
        {speech.isListening ? ui('twoWayView.pauseConversation') : ui('twoWayView.startConversation')}
      </button>
      <button
        onClick={() => {
          if (window.confirm(ui('twoWayView.clearTheWholeConversation'))) onClear();
        }}
      >
        {ui('twoWayView.clearConversation')}
      </button>
      <button type="button" onClick={exportJson}>
        {ui('twoWayView.exportJson')}
      </button>
      <button type="button" onClick={() => fileInput.current?.click()}>
        {ui('twoWayView.importJson')}
      </button>
      {driveControls}
      <input
        ref={fileInput}
        type="file"
        accept=".json,application/json"
        aria-label={ui('twoWayView.importJsonFile')}
        hidden
        onChange={importJson}
      />
    </>
  );
}

export function TwoWayReadAloud({
  settings,
  setSettings,
  voicePrefs,
  speech,
  twoWayPlayback,
}: {
  settings: ConversationSettings;
  setSettings: SettingsSetter;
  voicePrefs: VoicePreferences;
  speech: Speech;
  twoWayPlayback: Playback;
}) {
  return (
    <label>
      <input
        type="checkbox"
        checked={settings.readAloud}
        onChange={(e) => {
          const checked = e.target.checked;
          setSettings((s) => ({ ...s, readAloud: checked }));
          if (checked) {
            piperClient.unlockAudio();
            const voiceA = resolveVoiceId(settings.a.lang, voicePrefs);
            const voiceB = resolveVoiceId(settings.b.lang, voicePrefs);
            if (voiceA !== BROWSER_VOICE_ID) piperClient.preloadVoice(voiceA);
            if (voiceB !== BROWSER_VOICE_ID) piperClient.preloadVoice(voiceB);
          } else {
            twoWayPlayback.cancelAll();
            speech.resume();
          }
        }}
      />
      {ui('twoWayView.readAloud')}
    </label>
  );
}

const direction = (lang: ConversationLanguage) => (lang === 'en' ? 'ltr' : LANGUAGE_MAP[lang].dir);
const color = (side: Side, lang: ConversationLanguage) =>
  side === 'a' ? (lang === 'en' ? ENGLISH_CAPTION_COLOR : languageCaptionColor(0)) : languageCaptionColor(1);

interface TwoWayViewProps {
  settings: ConversationSettings;
  speech: Speech;
  twoWayPlayback: Playback;
  fontSize: number;
  isDark: boolean;
  packPanel?: ReactNode;
  uiError: string;
  /** Where the last Drive save or open went, with a link to the file */
  driveStatus?: { message: string; link?: string } | null;
  onDismissDriveStatus?: () => void;
  thread: RefObject<HTMLDivElement | null>;
  following: RefObject<boolean>;
  messages: Message[];
  onCorrectMessage: (message: Message) => void;
  newMessage: boolean;
  setNewMessage: (value: boolean) => void;
  nextButton: RefObject<HTMLButtonElement | null>;
  send: (side: Side, value: string) => void;
  sender: Side;
  setSender: (side: Side) => void;
  text: string;
  setText: (value: string) => void;
  /** Turns the screen into the two facing halves (people sit across the device from each other) */
  onFaceToFace: () => void;
  /** Phone: no toolbar above, so Start/Pause and a gear for the settings sheet sit in the footer */
  compact?: boolean;
  onStart?: () => void;
  onOpenControls?: () => void;
  controlsOpen?: boolean;
}

const MessageHistory = memo(function MessageHistory({
  messages,
  placement,
  fontSize,
  isDark,
  onCorrectMessage,
  playingMessageId,
  downloadingMessageId,
  togglePlayMessage,
}: Pick<TwoWayViewProps, 'messages' | 'fontSize' | 'isDark' | 'onCorrectMessage'> &
  Pick<Playback, 'playingMessageId' | 'downloadingMessageId' | 'togglePlayMessage'> & {
    placement: ConversationSettings['placement'];
  }) {
  // Re-render when the page's language changes
  useUiLanguage();
  return messages.map((message) => {
    const placedSide = placement === 'speaker' ? message.side : otherSide(message.side);
    const done = message.status === 'done';
    const canPlay = message.status !== 'translating';
    const isSpeakingThisBubble = playingMessageId === message.id;
    const isDownloadingThisBubble = isSpeakingThisBubble && downloadingMessageId === message.id;
    const spokenText = (done && message.translated) || message.original;
    const spokenLang = done && message.translated ? message.reader.lang : message.sender.lang;
    return (
      <article key={message.id} className={`conversation-bubble side-${placedSide}`}>
        <div className="conversation-meta">
          <span>
            {message.sender.name} ·{' '}
            {new Date(message.timestamp).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
              hour12: false,
            })}
          </span>
          <span className="lecture-play-actions">
            {canPlay && (
              <button
                type="button"
                className={`conversation-play-btn ${isSpeakingThisBubble ? 'is-playing' : ''}`}
                aria-label={
                  isSpeakingThisBubble
                    ? ui('twoWayView.stopReadingOriginal', { original: message.original })
                    : ui('twoWayView.readAloudOriginal', { original: message.original })
                }
                title={isSpeakingThisBubble ? ui('twoWayView.stopReading') : ui('twoWayView.playTranslatedSpeech')}
                onClick={() =>
                  togglePlayMessage({
                    id: message.id,
                    text: spokenText,
                    lang: spokenLang,
                  })
                }
              >
                {isSpeakingThisBubble ? (
                  <>
                    <Square size={10} aria-hidden="true" />
                    <span>{isDownloadingThisBubble ? ui('twoWayView.loading') : ui('twoWayView.stop')}</span>
                  </>
                ) : (
                  <>
                    <Volume2 size={12} aria-hidden="true" />
                    <span>{ui('twoWayView.play')}</span>
                  </>
                )}
              </button>
            )}
            <button
              aria-label={ui('twoWayView.correctSpeakerForOriginal', { original: message.original })}
              title={ui('twoWayView.moveToTheOtherSpeaker')}
              onClick={() => onCorrectMessage(correctMessage(message))}
            >
              ⇄
            </button>
          </span>
        </div>
        <div
          style={{ fontSize }}
          dir={direction(done ? message.reader.lang : message.sender.lang)}
          lang={done ? message.reader.lang : message.sender.lang}
        >
          <span style={captionTextStyle(color(message.side, message.sender.lang), isDark)}>
            <CaptionGlyphs>{done ? message.translated || message.original : message.original}</CaptionGlyphs>
          </span>
        </div>
        {message.status === 'translating' && (
          <small className="conversation-pulse">{ui('twoWayView.translating')}</small>
        )}
        {message.status === 'error' && (
          <small className="conversation-error">{ui('twoWayView.translationUnavailable')}</small>
        )}
        {done && message.sender.lang !== message.reader.lang && (
          <div
            className="conversation-original"
            style={{ fontSize: fontSize * 0.6 }}
            dir={direction(message.sender.lang)}
            lang={message.sender.lang}
          >
            {message.original}
          </div>
        )}
      </article>
    );
  });
});

export function TwoWayView({
  settings,
  speech,
  twoWayPlayback,
  fontSize,
  isDark,
  packPanel,
  uiError,
  driveStatus,
  onDismissDriveStatus,
  thread,
  following,
  messages,
  onCorrectMessage,
  newMessage,
  setNewMessage,
  nextButton,
  send,
  sender,
  setSender,
  text,
  setText,
  onFaceToFace,
  compact = false,
  onStart,
  onOpenControls,
  controlsOpen = false,
}: TwoWayViewProps) {
  const sameSpeechLang = speechLocale(settings.a.lang) === speechLocale(settings.b.lang);
  const livePlacedSide = settings.placement === 'speaker' ? speech.turn : otherSide(speech.turn);
  return (
    <>
      <p className="conversation-help" hidden={compact}>
        {ui('twoWayView.eachMessageUsesTheCurrent')}{' '}
        {settings.manualTurns ? ui('twoWayView.tapNextSpeakerOrSpace') : ui('twoWayView.pauseOrTapNextSpeaker')}{' '}
        {ui('twoWayView.useArrowsToMove')}
      </p>
      {packPanel}
      {driveStatus && (
        <p role="status">
          <span>{driveStatus.message}</span>{' '}
          {driveStatus.link && (
            <a href={driveStatus.link} target="_blank" rel="noopener noreferrer">
              {ui('twoWayView.openInDrive')}
            </a>
          )}{' '}
          <button type="button" onClick={onDismissDriveStatus}>
            {ui('twoWayView.dismiss')}
          </button>
        </p>
      )}
      {(uiError || speech.error || !speech.supported) && (
        <p role="alert">{uiError || speech.error || ui('twoWayView.speechRecognitionIsUnavailableYou')}</p>
      )}
      <div
        className="conversation-thread"
        ref={thread}
        role="log"
        aria-label={ui('twoWayView.conversationMessages')}
        onScroll={() => {
          const el = thread.current!;
          following.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
          if (following.current) setNewMessage(false);
        }}
      >
        {!messages.length && <p className="conversation-empty">{ui('twoWayView.startAConversationOrType')}</p>}
        <MessageHistory
          messages={messages}
          placement={settings.placement}
          fontSize={fontSize}
          isDark={isDark}
          onCorrectMessage={onCorrectMessage}
          playingMessageId={twoWayPlayback.playingMessageId}
          downloadingMessageId={twoWayPlayback.downloadingMessageId}
          togglePlayMessage={twoWayPlayback.togglePlayMessage}
        />
        {(speech.draft || speech.interim) && (
          <article className={`conversation-bubble side-${livePlacedSide}`}>
            <div className="conversation-meta">
              <small>{uiRich('twoWayView.nameSpeaking', { name: settings[speech.turn].name })}</small>
              {sameSpeechLang && (
                <button
                  type="button"
                  aria-label={ui('twoWayView.switchLiveSpeechToName', { name: settings[otherSide(speech.turn)].name })}
                  title={ui('twoWayView.switchToName', { name: settings[otherSide(speech.turn)].name })}
                  onClick={() => speech.reassignTurn(otherSide(speech.turn))}
                >
                  ⇄
                </button>
              )}
            </div>
            <div
              dir={direction(settings[speech.turn].lang)}
              lang={settings[speech.turn].lang}
              style={{
                fontSize,
                ...captionTextStyle(color(speech.turn, settings[speech.turn].lang), isDark),
              }}
            >
              {[speech.draft, speech.interim].filter(Boolean).join(' ')}
            </div>
          </article>
        )}
      </div>
      {newMessage && (
        <button
          className="conversation-new"
          onClick={() => {
            following.current = true;
            if (thread.current) thread.current.scrollTop = thread.current.scrollHeight;
            setNewMessage(false);
          }}
        >
          {ui('twoWayView.newMessage')}
        </button>
      )}
      <footer>
        <div
          role="status"
          className={`conversation-listening ${speech.isListening ? 'conversation-pulse' : ''}`}
          style={
            speech.isListening ? captionTextStyle(color(speech.turn, settings[speech.turn].lang), isDark) : undefined
          }
        >
          {speech.isListening
            ? ui('twoWayView.listeningForName', { name: settings[speech.turn].name })
            : ui('twoWayView.conversationStopped')}{' '}
          {speech.isListening && <small>🎙 {speech.speechLocal ? 'local' : 'cloud'}</small>}
        </div>
        <div className="conversation-actions">
          {compact &&
            (speech.isListening ? (
              <button type="button" className="conversation-start is-listening" onClick={speech.stop}>
                {ui('twoWayView.pause')}
              </button>
            ) : (
              <button type="button" className="conversation-start" disabled={!speech.supported} onClick={onStart}>
                {ui('twoWayView.start')}
              </button>
            ))}
          {speech.isListening && (
            <button
              type="button"
              ref={nextButton}
              className="conversation-next-speaker conversation-start"
              aria-keyshortcuts={settings.manualTurns ? 'Space' : undefined}
              onClick={() => speech.setTurn(otherSide(speech.turn))}
            >
              {ui('twoWayView.nextSpeakerName', { name: settings[otherSide(speech.turn)].name })}
              {settings.manualTurns && <kbd>Space</kbd>}
            </button>
          )}
          <button
            type="button"
            className="conversation-face-to-face"
            data-tour="face-to-face"
            onClick={onFaceToFace}
            title={ui('twoWayView.forTwoPeopleSittingAcross')}
          >
            <FlipVertical2 size={18} aria-hidden="true" />
            {ui('twoWayView.faceToFace')}
          </button>
          {compact && (
            <button
              type="button"
              className="conversation-gear"
              aria-label={ui('twoWayView.conversationSettings')}
              aria-expanded={controlsOpen}
              onClick={onOpenControls}
            >
              <Settings size={20} aria-hidden="true" />
            </button>
          )}
        </div>
        <details>
          <summary>{ui('twoWayView.typeAMessage')}</summary>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(sender, text);
              setText('');
            }}
          >
            <select
              aria-label={ui('twoWayView.messageSender')}
              value={sender}
              onChange={(e) => setSender(e.target.value as Side)}
            >
              <option value="a">{settings.a.name}</option>
              <option value="b">{settings.b.name}</option>
            </select>
            <input
              aria-label={ui('twoWayView.messageText')}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={ui('twoWayView.typeAndPressEnter')}
            />
            <button disabled={!text.trim()}>{ui('twoWayView.send')}</button>
          </form>
        </details>
      </footer>
    </>
  );
}
