import { type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { BookOpen, FolderOpen, Sparkles } from 'lucide-react';
import { MIN_SUMMARY_LINES } from '../summary/protocol';
import type { useLectureSummary } from '../summary/useLectureSummary';
import { DropdownMenu } from './DropdownMenu';
import type { useLectureMode } from '../conversation/useLectureMode';
import { LectureFiles } from '../rooms/LectureFiles';
import { LecturePip } from '../rooms/LecturePip';
import { openPastePage, PasteTextButton } from '../paste/PasteTextButton';
import type { LectureState, RoomAlias } from '../rooms/protocol';
import { piperClient } from '../tts/piperClient';
import type { useLecturePlayback } from '../tts/useSpeechPlayback';
import { BROWSER_VOICE_ID, resolveVoiceId, type VoicePreferences } from '../tts/voices';
import { VoiceSelect } from '../tts/VoiceSelect';
import type { ConversationLanguage, LanguageCode } from '../types';
import type { ConversationSettings } from './conversationSettings';
import { LectureTranscript } from './LectureTranscript';
import { ui, uiRich } from '../i18n/ui';
import { languageName } from '../i18n/uiLanguage';

type Lecture = ReturnType<typeof useLectureMode>;
type Playback = ReturnType<typeof useLecturePlayback>;
type SummaryTools = ReturnType<typeof useLectureSummary>;

interface DriveStatus {
  message: string;
  link?: string;
}

interface LectureToolsProps {
  active: boolean;
  onSetLanguages?: (languages: LanguageCode[]) => void;
  translatorPicker?: ReactNode;
  lecture: Lecture;
  lectureState: LectureState;
  isDark: boolean;
  fontSize: number;
  onAdjustFont?: (delta: number) => void;
  activeRoomCode: string | null;
  effectiveLectureLang: ConversationLanguage;
  setLecturePlaybackLang: (lang: ConversationLanguage) => void;
  lectureLangs: ConversationLanguage[];
  voicePrefs: VoicePreferences;
  updateVoicePref: (lang: ConversationLanguage, voiceId: string) => void;
  lectureReadAloud: boolean;
  setLectureReadAloud: (checked: boolean) => void;
  settings: ConversationSettings;
  setSettings: Dispatch<SetStateAction<ConversationSettings>>;
  /** Extra File-menu items, e.g. the Google Drive archive buttons */
  fileMenuExtras?: ReactNode;
  /** The room's student links, saved in exported files */
  studentLinks?: RoomAlias[];
  /** An imported file's student links */
  onImportLinks?: (links: RoomAlias[]) => void;
  summaryTools: SummaryTools;
}

type ReadMode = 'off' | 'after' | 'live';
const readModeLabel = (mode: ReadMode) =>
  ({
    off: ui('lectureView.readOff'),
    after: ui('lectureView.readAfterIFinish'),
    live: ui('lectureView.readWhileITalk'),
  })[mode];
const readModeShort = (mode: ReadMode) =>
  ({ off: ui('lectureView.readOff'), after: ui('lectureView.readAfterShort'), live: ui('lectureView.readLiveShort') })[
    mode
  ];

export function LectureTools({
  active,
  onSetLanguages,
  translatorPicker,
  lecture,
  lectureState,
  isDark,
  fontSize,
  onAdjustFont,
  activeRoomCode,
  effectiveLectureLang,
  setLecturePlaybackLang,
  lectureLangs,
  voicePrefs,
  updateVoicePref,
  lectureReadAloud,
  setLectureReadAloud,
  settings,
  setSettings,
  fileMenuExtras,
  studentLinks,
  onImportLinks,
  summaryTools,
}: LectureToolsProps) {
  const readMode = !lectureReadAloud ? 'off' : settings.lectureLiveReadAloud ? 'live' : 'after';
  return (
    <>
      {translatorPicker && <div className="conversation-lecture-translator">{translatorPicker}</div>}
      <div className="conversation-control-group" role="group" aria-label={ui('lectureView.lectureActions')}>
        <PasteTextButton onClick={openPastePage} className="lecture-paste-btn" />
        <LecturePip
          state={lectureState}
          isDark={isDark}
          fontSize={fontSize}
          onAdjustFont={onAdjustFont ?? (() => {})}
          active={active}
          onEditLine={lecture.editLine}
          onEditingChange={lecture.setEditing}
        />
        <DropdownMenu
          label={ui('lectureView.file')}
          icon={<FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />}
          title={ui('lectureView.clearExportOrImportThe')}
          panelLabel={ui('lectureView.transcriptFiles')}
        >
          <button
            type="button"
            className="oh-menu-item"
            onClick={lecture.clear}
            disabled={lecture.entries.length === 0 && !lecture.heardLive}
          >
            {ui('lectureView.clearLecture')}
          </button>
          <LectureFiles
            state={{ ...lectureState, studentLinks }}
            roomCode={activeRoomCode}
            itemClassName="oh-menu-item"
            onImport={(value) => {
              lecture.replace(value.entries, { summary: value.summary, opened: true });
              onSetLanguages?.(value.selectedLangs);
              onImportLinks?.(value.studentLinks);
            }}
          />
          {fileMenuExtras}
          {summaryTools.available && (
            <>
              <div className="oh-menu-sep" role="separator" />
              <button
                type="button"
                className="oh-menu-item"
                onClick={() => void summaryTools.make()}
                disabled={!summaryTools.canMake}
                title={
                  summaryTools.longEnough
                    ? ui('lectureView.haveAiWriteAShort')
                    : ui('lectureView.aSummaryNeedsALecture', { MIN_SUMMARY_LINES })
                }
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                {summaryTools.busy
                  ? ui('lectureView.writingSummary')
                  : lecture.summary
                    ? ui('lectureView.makeSummaryAgain')
                    : ui('lectureView.makeSummary')}
              </button>
              {lecture.summary && (
                <button type="button" className="oh-menu-item" onClick={summaryTools.remove}>
                  {ui('lectureView.removeSummary')}
                </button>
              )}
            </>
          )}
        </DropdownMenu>
      </div>
      <div className="conversation-control-group" role="group" aria-label={ui('lectureView.readAloudControls')}>
        <DropdownMenu
          label={
            <>
              {ui('lectureView.read')}
              <span className={`oh-read-chip${readMode === 'off' ? '' : ' is-on'}`}>{readModeShort(readMode)}</span>
            </>
          }
          ariaLabel={ui('lectureView.readAloudValue', { value: readModeLabel(readMode) })}
          icon={<BookOpen className="w-3.5 h-3.5" aria-hidden="true" />}
          title={ui('lectureView.readTranslationsAloudAndChoose')}
          panelLabel={ui('lectureView.readAloud')}
          align="right"
        >
          {(['off', 'after', 'live'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              role="radio"
              aria-checked={readMode === mode}
              className={`oh-menu-item oh-radio-item${readMode === mode ? ' is-checked' : ''}`}
              title={mode === 'live' ? ui('lectureView.readsAlongWhileYouTalk') : undefined}
              onClick={() => {
                const reading = mode !== 'off';
                setLectureReadAloud(reading);
                setSettings((s) => ({ ...s, lectureLiveReadAloud: mode === 'live' }));
                if (reading && !lectureReadAloud) {
                  piperClient.unlockAudio();
                  const activeVoice = resolveVoiceId(effectiveLectureLang, voicePrefs);
                  if (activeVoice !== BROWSER_VOICE_ID) {
                    piperClient.preloadVoice(activeVoice);
                  }
                }
              }}
            >
              <span className="oh-radio-dot" aria-hidden="true" />
              {readModeLabel(mode)}
            </button>
          ))}
          <div className="oh-menu-sep" role="separator" />
          <div className="conversation-voice-controls">
            <label>
              {ui('lectureView.voiceFor')}
              <select
                aria-label={ui('lectureView.playbackLanguage')}
                value={effectiveLectureLang}
                onChange={(e) => setLecturePlaybackLang(e.target.value as ConversationLanguage)}
              >
                {lectureLangs.map((code) => (
                  <option key={code} value={code}>
                    {code === 'en' ? ui('lectureView.english') : languageName(code, { label: true })}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {ui('lectureView.voice')}
              <VoiceSelect
                lang={effectiveLectureLang}
                ariaLabel={ui('lectureView.voice')}
                value={resolveVoiceId(effectiveLectureLang, voicePrefs)}
                onChange={(voiceId) => updateVoicePref(effectiveLectureLang, voiceId)}
              />
            </label>
          </div>
        </DropdownMenu>
      </div>
    </>
  );
}

interface LectureViewProps {
  packPanel?: ReactNode;
  driveStatus: DriveStatus | null;
  setDriveStatus: (status: DriveStatus | null) => void;
  uiError: string;
  lecture: Lecture;
  targetLangs: LanguageCode[];
  fontSize: number;
  isDark: boolean;
  lecturePlayback: Playback;
  summaryTools: SummaryTools;
}

/** Under the summary on the teacher's page: whether it is out of date, Make again, Remove */
export function SummaryTeacherNote({ lecture, summaryTools }: { lecture: Lecture; summaryTools: SummaryTools }) {
  const { summary } = lecture;
  if (!summary) return null;
  return (
    <div className="lecture-summary-note" dir="ltr" lang="en">
      {summaryTools.outOfDate && (
        <span>
          {uiRich('lectureView.madeFromLinecountLinesThe', {
            lineCount: summary.lineCount,
            length: lecture.entries.length,
          })}
        </span>
      )}
      {summaryTools.available && summaryTools.longEnough && (
        <button type="button" onClick={() => void summaryTools.make()} disabled={!summaryTools.canMake}>
          {summaryTools.busy ? ui('lectureView.writing') : ui('lectureView.makeAgain')}
        </button>
      )}
      <button type="button" onClick={summaryTools.remove}>
        {ui('lectureView.remove')}
      </button>
      <CleanupReview lecture={lecture} />
    </div>
  );
}

const quote = (text: string) => (text.length > 120 ? `${text.slice(0, 120)}…` : text);

/**
 * Teacher only: what the end-of-lecture cleanup changed, newest first, with a way to undo each
 * change. Students and saved lecture files only ever get the cleaned lines.
 */
export function CleanupReview({ lecture }: { lecture: Pick<Lecture, 'cleanupLog' | 'restoreCleanup'> }) {
  const { cleanupLog, restoreCleanup } = lecture;
  if (!cleanupLog.length) return null;
  const live = cleanupLog.flatMap((run) => run.changes.filter((change) => !change.restored));
  const count = (kind: string) => live.filter((change) => change.kind === kind).length;
  return (
    <details className="lecture-cleanup-review">
      <summary>
        {ui('cleanupReview.title', { removed: count('drop'), corrected: count('fix'), asides: count('aside') })}
      </summary>
      <p>{ui('cleanupReview.intro')}</p>
      <ul>
        {cleanupLog.flatMap((run, runIndex) =>
          run.changes.map((change, changeIndex) => {
            const text =
              change.kind === 'drop'
                ? ui('cleanupReview.removed', { text: quote(change.entry.english) })
                : change.kind === 'fix'
                  ? ui('cleanupReview.corrected', { before: quote(change.before), after: quote(change.after) })
                  : ui('cleanupReview.aside', { label: change.label });
            const action =
              change.kind === 'drop'
                ? ui('cleanupReview.putBack')
                : change.kind === 'fix'
                  ? ui('cleanupReview.undo')
                  : ui('cleanupReview.unfold');
            return (
              <li key={`${run.createdAt}-${changeIndex}`} className={change.restored ? 'is-undone' : undefined}>
                <span>{text}</span>
                {change.restored ? (
                  <small>{ui('cleanupReview.undone')}</small>
                ) : (
                  <button type="button" onClick={() => restoreCleanup(runIndex, changeIndex)}>
                    {action}
                  </button>
                )}
              </li>
            );
          })
        )}
      </ul>
    </details>
  );
}

export function LectureView({
  packPanel,
  driveStatus,
  setDriveStatus,
  uiError,
  lecture,
  targetLangs,
  fontSize,
  isDark,
  lecturePlayback,
  summaryTools,
}: LectureViewProps) {
  return (
    <>
      {packPanel}
      {driveStatus && (
        <p role="status" className="text-xs flex flex-wrap items-center gap-2">
          <span>{driveStatus.message}</span>
          {driveStatus.link && (
            <a href={driveStatus.link} target="_blank" rel="noopener noreferrer" className="underline">
              {ui('lectureView.openInDrive')}
            </a>
          )}
          <button type="button" onClick={() => setDriveStatus(null)} className="underline">
            {ui('lectureView.dismiss')}
          </button>
        </p>
      )}
      {(uiError || lecture.uiError || lecture.speech.error || !lecture.speech.supported) && (
        <p role="alert">
          {uiError || lecture.uiError || lecture.speech.error || ui('lectureView.speechRecognitionIsUnavailableYou')}
        </p>
      )}
      {summaryTools.error && (
        <p role="alert" className="flex flex-wrap items-center gap-2">
          <span>{summaryTools.error}</span>
          <button type="button" onClick={summaryTools.clearError} className="underline">
            {ui('lectureView.dismiss')}
          </button>
        </p>
      )}
      <LectureTranscript
        entries={lecture.entries}
        selectedLangs={targetLangs}
        fontSize={fontSize}
        isDark={isDark}
        isListening={lecture.speech.isListening}
        speechLocal={lecture.speech.speechLocal}
        interim={lecture.liveEnglish}
        liveTranslations={lecture.liveTranslations}
        spokenLang={lecture.heardLang}
        onAddLine={lecture.addLine}
        onEditLine={lecture.editLine}
        onDeleteLine={lecture.deleteLine}
        onEditingChange={lecture.setEditing}
        activePlayback={lecturePlayback.activePlayback}
        onPlayFrom={lecturePlayback.playFrom}
        onTogglePause={lecturePlayback.togglePause}
        onStopPlayback={lecturePlayback.stop}
        summary={lecture.summary}
        summaryFailedLangs={lecture.summaryFailedLangs}
        summaryWriting={summaryTools.busy && !lecture.summary}
        summaryNote={<SummaryTeacherNote lecture={lecture} summaryTools={summaryTools} />}
      />
    </>
  );
}
