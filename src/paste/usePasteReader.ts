// Reads pasted sentences aloud: from a chosen sentence to the end, in one language, with
// pause, resume and stop. Smaller than lecture playback: the list never grows while reading.
import { useCallback, useEffect, useRef, useState } from 'react';
import { piperClient, type PlaybackHandle, type SpeechClient } from '../tts/piperClient';
import type { PlaybackStatus } from '../tts/useSpeechPlayback';
import { resolveVoiceId, type VoicePreferences } from '../tts/voices';
import type { ConversationLanguage } from '../types';

export interface ReadCursor {
  index: number;
  lang: ConversationLanguage;
}

export function usePasteReader(
  textAt: (index: number, lang: ConversationLanguage) => string | null,
  count: number,
  voicePrefs: VoicePreferences,
  client: SpeechClient = piperClient
) {
  const [cursor, setCursor] = useState<ReadCursor | null>(null);
  const [status, setStatus] = useState<PlaybackStatus>('idle');
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const handleRef = useRef<PlaybackHandle | null>(null);
  const generationRef = useRef(0);
  const latest = useRef({ textAt, count, voicePrefs });
  latest.current = { textAt, count, voicePrefs };

  const stop = useCallback(() => {
    generationRef.current += 1;
    handleRef.current?.stop();
    handleRef.current = null;
    setCursor(null);
    setStatus('idle');
    setDownloadProgress(null);
  }, []);

  const speakAt = useCallback(
    (index: number, lang: ConversationLanguage, gen: number) => {
      const { textAt: at, count: total, voicePrefs: prefs } = latest.current;
      let next = index;
      while (next < total && !at(next, lang)) next += 1;
      if (gen !== generationRef.current) return;
      if (next >= total) {
        handleRef.current = null;
        setCursor(null);
        setStatus('idle');
        setDownloadProgress(null);
        return;
      }
      const voiceId = resolveVoiceId(lang, prefs);
      const following = at(next + 1, lang);
      if (following) client.prefetch(following, voiceId);
      setCursor({ index: next, lang });
      setStatus('playing');
      let settled = false;
      const advance = () => {
        if (settled || gen !== generationRef.current) return;
        settled = true;
        speakAt(next + 1, lang, gen);
      };
      handleRef.current = client.speak(at(next, lang)!, {
        lang,
        voiceId,
        onDownloading: (progress) => {
          if (gen !== generationRef.current) return;
          setStatus('downloading');
          setDownloadProgress(progress);
        },
        onStart: () => {
          if (gen !== generationRef.current) return;
          setStatus('playing');
          setDownloadProgress(null);
        },
        onEnd: advance,
        onError: advance,
      });
    },
    [client]
  );

  const playFrom = useCallback(
    (index: number, lang: ConversationLanguage) => {
      stop();
      client.unlockAudio();
      speakAt(index, lang, generationRef.current);
    },
    [client, speakAt, stop]
  );

  const statusRef = useRef(status);
  statusRef.current = status;
  const togglePause = useCallback(() => {
    const handle = handleRef.current;
    if (!handle) return;
    if (statusRef.current === 'paused') {
      handle.resume();
      setStatus('playing');
    } else if (statusRef.current === 'playing') {
      handle.pause();
      setStatus('paused');
    }
  }, []);

  // Stop reading when the panel closes or the sentences change
  useEffect(() => stop, [stop]);

  return { cursor, status, downloadProgress, playFrom, togglePause, stop };
}
