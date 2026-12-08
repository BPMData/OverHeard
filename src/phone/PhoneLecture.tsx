import { useState, type ReactNode } from 'react';
import { Pause, Radio, Settings } from 'lucide-react';
import { openPastePage, PasteTextButton } from '../paste/PasteTextButton';
import { MAX_LANGUAGES } from '../constants';
import type { useLectureMode } from '../conversation/useLectureMode';
import type { useLecturePlayback } from '../tts/useSpeechPlayback';
import type { LanguageCode } from '../types';
import { CaptionStream } from './CaptionStream';
import { LanguagePills } from './LanguagePills';
import { lectureStreamLines, liveStreamLine } from './lectureLines';
import { MicButton } from './MicButton';
import { modeOptions, type PhoneMode } from './PhoneCaptions';
import { useIdleFade } from './useIdleFade';
import { PlaybackToolbar } from '../tts/VoiceSelect';
import './phone.css';
import { ui } from '../i18n/ui';

interface PhoneLectureProps {
  lecture: ReturnType<typeof useLectureMode>;
  lecturePlayback: ReturnType<typeof useLecturePlayback>;
  startLecture: () => void;
  /** Opens the settings sheet on the Create room form; null when rooms can't be made (offline) */
  onCreateRoom: (() => void) | null;
  targetLangs: LanguageCode[];
  onSetLanguages?: (langs: LanguageCode[]) => void;
  activeRoomCode: string | null;
  fontSize: number;
  onAdjustFont?: (delta: number) => void;
  isDark: boolean;
  onMode: (mode: PhoneMode) => void;
  onOpenControls: () => void;
  controlsOpen: boolean;
  /** Download progress, Drive and error notices */
  banners: ReactNode;
}

/** Lecture on a phone: the captions, the big button, and the room code once students can join. */
export function PhoneLecture({
  lecture,
  lecturePlayback,
  startLecture,
  onCreateRoom,
  targetLangs,
  onSetLanguages,
  activeRoomCode,
  fontSize,
  onAdjustFont,
  isDark,
  onMode,
  onOpenControls,
  controlsOpen,
  banners,
}: PhoneLectureProps) {
  const listening = lecture.speech.isListening;
  const [shown, setShown] = useState<LanguageCode>(targetLangs[0] ?? 'es');
  const target = targetLangs.includes(shown) ? shown : (targetLangs[0] ?? 'es');
  const { faded, wake } = useIdleFade(listening && !controlsOpen);
  const toggle = listening ? lecture.stop : startLecture;
  const lines = lectureStreamLines(lecture.entries, {
    language: target,
    showEnglish: true,
    onTap: (id) => lecturePlayback.playFrom(id, target),
    tapLabel: ui('phoneLecture.readAloudFromHere'),
  });
  const live = liveStreamLine(lecture.speech.interim, lecture.liveTranslations[target], {
    language: target,
    showEnglish: true,
  });
  return (
    <div className={`oh-phone-lecture${faded ? ' is-faded' : ''}`} onPointerDown={wake}>
      <div className="oh-top">
        <LanguagePills
          target={target}
          recent={targetLangs}
          onChange={(code) => {
            if (!targetLangs.includes(code)) onSetLanguages?.([code, ...targetLangs].slice(0, MAX_LANGUAGES));
            setShown(code);
          }}
        />
        {!activeRoomCode && onCreateRoom && (
          <button type="button" className="oh-room-chip" onClick={onCreateRoom}>
            <Radio size={16} aria-hidden="true" />
            {ui('phoneLecture.createRoom')}
          </button>
        )}
        {activeRoomCode && (
          <button
            type="button"
            className="oh-room-chip"
            onClick={onOpenControls}
            aria-label={ui('phoneLecture.studentRoomActiveroomcodeShowRoom', { activeRoomCode })}
          >
            <Radio size={16} aria-hidden="true" />
            {activeRoomCode}
          </button>
        )}
        <PasteTextButton onClick={openPastePage} className="oh-phone-icon-btn" labelClassName="hidden" iconSize={22} />
        <button
          type="button"
          className="oh-phone-icon-btn oh-gear"
          aria-label={ui('phoneLecture.lectureSettingsAndRoom')}
          aria-expanded={controlsOpen}
          onClick={onOpenControls}
        >
          <Settings size={22} aria-hidden="true" />
        </button>
      </div>
      <div className="oh-banners">{banners}</div>
      <CaptionStream
        lines={lines}
        live={live}
        fontSize={fontSize}
        onFontSize={(size) => onAdjustFont?.(size - fontSize)}
        isDark={isDark}
        activeId={lecturePlayback.activePlayback?.entryId}
        label={ui('phoneLecture.lectureTranscript')}
        empty={
          <>
            <p>{ui('phoneLecture.tapTheButtonToStart')}</p>
            <p>
              {activeRoomCode ? ui('phoneLecture.studentsCanFollowAlongNow') : ui('phoneLecture.createARoomToShare')}
            </p>
          </>
        }
      />
      {lecturePlayback.status !== 'idle' && (
        <div className="oh-playback" role="group" aria-label={ui('phoneLecture.readingAloud')}>
          <PlaybackToolbar
            status={lecturePlayback.status}
            downloadProgress={lecturePlayback.downloadProgress}
            onTogglePause={lecturePlayback.togglePause}
            onStop={lecturePlayback.stop}
          />
        </div>
      )}
      <div className="oh-bottom">
        <MicButton
          listening={listening}
          disabled={!lecture.speech.supported}
          onToggle={toggle}
          options={modeOptions(
            'lecture',
            onMode,
            listening
              ? [{ id: 'pause', label: ui('phoneLecture.pause'), icon: <Pause size={22} />, onSelect: lecture.stop }]
              : []
          )}
          startLabel={ui('phoneLecture.startLecture')}
          stopLabel={ui('phoneLecture.pauseLecture')}
        />
      </div>
    </div>
  );
}
