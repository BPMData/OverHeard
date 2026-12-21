import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useOnline } from '../app/useOnline';
import { useLectureMode } from './useLectureMode';
import { useLecturePlayback } from '../tts/useSpeechPlayback';
import { useLectureSummary } from '../summary/useLectureSummary';
import type { ConversationLanguage, LanguageCode } from '../types';
import type { ConversationModeProps } from '../components/ConversationMode';
import type { ConversationSettings } from '../components/conversationSettings';
import type { Dispatch, SetStateAction } from 'react';
import type { VoicePreferences } from '../tts/voices';
import type { RoomAlias } from '../rooms/protocol';
import { createRoomBeckon, lectureKey, startLectureBeckon } from '../rooms/beckons';

type Shared = Pick<
  ConversationModeProps,
  'active' | 'translate' | 'mtPreference' | 'onStartAttempt' | 'onPermissionDenied' | 'onPackProgress'
> & {
  settings: ConversationSettings;
  voicePrefs: VoicePreferences;
};

type Options = Shared & {
  targetLangs: LanguageCode[];
  showAllControls: boolean;
  setSettings: Dispatch<SetStateAction<ConversationSettings>>;
  importedLecture: ConversationModeProps['importedLecture'];
  /** Called when a lecture starts on its own because the room Start lecture asked for now exists */
  onStartedAfterRoom?: () => void;
};
export function useLectureWorkspace({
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
  onStartedAfterRoom,
}: Options) {
  const isLecture = settings.mode === 'lecture';
  const [driveStatus, setDriveStatus] = useState<{ message: string; link?: string } | null>(null);
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [shareSetupOpen, setShareSetupOpen] = useState(false);
  const online = useOnline();
  const lastImportedSeq = useRef(0);
  const roomControlsId = useId();
  // Each request opens the room bar straight onto the Create form (code and PIN)
  const [createRoomRequest, setCreateRoomRequest] = useState(0);
  // Set when Start lecture opened the room form, so making the room also starts the lecture
  const startAfterRoom = useRef(false);
  const showRoomForm = useCallback((thenStart: boolean) => {
    startAfterRoom.current = thenStart;
    setShareSetupOpen(true);
    setCreateRoomRequest((n) => n + 1);
  }, []);
  /** Opens the room form on its own: making the room doesn't start the lecture */
  const openRoomSetup = useCallback(() => showRoomForm(false), [showRoomForm]);
  const cancelStartAfterRoom = useCallback(() => {
    startAfterRoom.current = false;
  }, []);
  const toggleRoomSetup = () => {
    if (shareSetupOpen) {
      cancelStartAfterRoom();
      setShareSetupOpen(false);
    } else openRoomSetup();
  };
  const lectureToolsId = useId();
  // The last room's student links and their limits, for saved lecture files. They outlast End room,
  // since teachers save after class, and go when the lecture is cleared with no room open.
  const [studentLinks, setStudentLinks] = useState<RoomAlias[]>([]);
  // Simple controls hide Clear lecture until the teacher ends the room, so a live class
  // can't be wiped by accident but the next class can start from an empty transcript.
  const [roomJustEnded, setRoomJustEnded] = useState(false);
  const previousRoomCode = useRef<string | null>(null);
  const startAfterRoomActions = useRef<{ start: () => void; onStarted?: () => void }>({ start: () => {} });
  const handleRoomCodeChange = useCallback((code: string | null) => {
    setRoomJustEnded(!code && previousRoomCode.current !== null);
    previousRoomCode.current = code;
    setActiveRoomCode(code);
    if (code) setShareSetupOpen(false);
    if (code && startAfterRoom.current) {
      startAfterRoom.current = false;
      startAfterRoomActions.current.start();
      startAfterRoomActions.current.onStarted?.();
    }
  }, []);
  const [lecturePlaybackLang, setLecturePlaybackLang] = useState<ConversationLanguage>(() => targetLangs[0] ?? 'en');
  const [lectureReadAloud, setLectureReadAloud] = useState(false);
  const lecture = useLectureMode({
    active: active && isLecture,
    selectedLangs: targetLangs,
    mtPreference,
    translate,
    onStartAttempt,
    onPermissionDenied,
    onPackProgress,
    spokenLang: settings.lectureSpoken,
  });
  startAfterRoomActions.current = { start: lecture.start, onStarted: onStartedAfterRoom };
  const translateLiveSpeech = useCallback(
    (text: string, lang: ConversationLanguage) => translate(text, lang, 'en', { live: true }),
    [translate]
  );
  const lectureLangs: ConversationLanguage[] = ['en', ...targetLangs];
  const effectiveLectureLang = lectureLangs.includes(lecturePlaybackLang)
    ? lecturePlaybackLang
    : (targetLangs[0] ?? 'en');
  const lecturePlayback = useLecturePlayback({
    entries: active && isLecture ? lecture.entries : [],
    voicePrefs,
    readAloud: active && isLecture && lectureReadAloud,
    liveLang: effectiveLectureLang,
    onBeforePlay: lecture.speech.suspend,
    live: settings.lectureLiveReadAloud
      ? { interim: lecture.liveEnglish, translate: translateLiveSpeech, suspendSpeech: false }
      : null,
  });
  const wasLecturePlaying = useRef(false);
  useEffect(() => {
    const isPlaybackActive = lecturePlayback.status === 'playing' || lecturePlayback.status === 'downloading';
    if (isPlaybackActive) {
      wasLecturePlaying.current = true;
    } else if (wasLecturePlaying.current) {
      wasLecturePlaying.current = false;
      lecture.speech.resume();
    }
  }, [lecturePlayback.status, lecture.speech.resume]);
  useEffect(() => {
    if (!activeRoomCode && lecture.entries.length === 0) setStudentLinks([]);
  }, [activeRoomCode, lecture.entries.length]);
  /** A lecture file was opened: keep its links for the next save, unless a room has its own */
  const adoptFileLinks = useCallback(
    (links: RoomAlias[]) => {
      if (!activeRoomCode) setStudentLinks(links);
    },
    [activeRoomCode]
  );
  const lectureState = {
    entries: lecture.entries,
    selectedLangs: targetLangs,
    // English, even when the speaker talks another language (the words as said are that language's live line)
    interim: active && isLecture ? lecture.liveEnglish : '',
    liveTranslations: lecture.liveTranslations,
    isListening: active && isLecture && lecture.speech.isListening,
    summary: lecture.summary,
  };
  const summaryTools = useLectureSummary({
    entries: lecture.entries,
    summary: lecture.summary,
    setSummary: lecture.setSummary,
    isListening: lecture.speech.isListening,
    roomJustEnded,
    inLecture: active && isLecture,
    applyCleanup: lecture.applyCleanup,
  });
  useEffect(() => {
    if (!importedLecture || importedLecture.seq === lastImportedSeq.current) return;
    lastImportedSeq.current = importedLecture.seq;
    setSettings((s) => (s.mode === 'lecture' ? s : { ...s, mode: 'lecture' }));
    lecture.replace(importedLecture.entries, {
      preserveIds: true,
      summary: importedLecture.summary,
      opened: importedLecture.opened,
    });
  }, [importedLecture, lecture.replace]);
  // The gold glow's click chain (src/rooms/beckons.ts): remember, per room, that Start lecture was
  // clicked and that the lecture has listened, so the glow moves on and Resume lecture can show.
  const roomKey = lectureKey(activeRoomCode);
  const [startClickedFor, setStartClickedFor] = useState<string | null>(null);
  const [listenedFor, setListenedFor] = useState<string | null>(null);
  useEffect(() => {
    if (lecture.speech.isListening) setListenedFor(roomKey);
  }, [lecture.speech.isListening, roomKey]);
  // Clearing the lecture starts the chain again: Start lecture, not Resume
  const hadTranscript = useRef(false);
  const hasTranscript = lecture.entries.length > 0;
  useEffect(() => {
    if (hadTranscript.current && !hasTranscript && !lecture.speech.isListening) {
      setListenedFor(null);
      setStartClickedFor(null);
    }
    hadTranscript.current = hasTranscript;
  }, [hasTranscript, lecture.speech.isListening]);
  const startBeckon = startLectureBeckon({
    online,
    roomCode: activeRoomCode,
    listening: lecture.speech.isListening,
    startClickedFor,
    listenedFor,
  });
  const beckons = {
    start: startBeckon.glow,
    paused: startBeckon.paused,
    createRoom: createRoomBeckon({
      online,
      roomCode: activeRoomCode,
      listening: lecture.speech.isListening,
      formOpen: shareSetupOpen,
    }),
  };
  /** Returns 'needs-room' when it opened the room setup instead of starting */
  const startLecture = (): 'started' | 'needs-room' => {
    // Simple controls normally start from a room, but rooms need the server, so offline
    // the lecture runs on this device only.
    if (!showAllControls && !activeRoomCode && online) {
      showRoomForm(true);
      return 'needs-room';
    }
    setStartClickedFor(roomKey);
    lecture.start();
    return 'started';
  };
  const stopLectureWorkspace = () => {
    lecture.stop();
    lecturePlayback.stop();
  };
  return {
    lecture,
    lectureState,
    studentLinks,
    setStudentLinks,
    adoptFileLinks,
    summaryTools,
    lecturePlayback,
    lectureLangs,
    effectiveLectureLang,
    lecturePlaybackLang,
    setLecturePlaybackLang,
    lectureReadAloud,
    setLectureReadAloud,
    activeRoomCode,
    shareSetupOpen,
    openRoomSetup,
    cancelStartAfterRoom,
    toggleRoomSetup,
    createRoomRequest,
    roomJustEnded,
    handleRoomCodeChange,
    roomControlsId,
    lectureToolsId,
    driveStatus,
    setDriveStatus,
    startLecture,
    stopLectureWorkspace,
    online,
    beckons,
  };
}
