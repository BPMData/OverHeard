// Reads pasted rows aloud: from a chosen row to the end, in one language, with pause, resume and
// stop. Each row is spoken a sentence at a time, so the first sound comes quickly and the next
// sentence can be made while this one plays. Smaller than lecture playback: the list never grows.
import { useCallback, useEffect, useRef, useState } from 'react';
import { piperClient, type PlaybackHandle, type SpeechClient } from '../tts/piperClient';
import type { PlaybackStatus } from '../tts/useSpeechPlayback';
import { resolveVoiceId, type VoicePreferences } from '../tts/voices';
import type { ConversationLanguage } from '../types';
import { speechPieces } from './splitParagraphs';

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
    (index: number, piece: number, lang: ConversationLanguage, gen: number) => {
      const { textAt: at, count: total, voicePrefs: prefs } = latest.current;
      const piecesOf = (row: number) => {
        const text = at(row, lang);
        return text ? speechPieces(text) : [];
      };
      let row = index;
      let pieces = piecesOf(row);
      let part = piece;
      while (row < total && part >= pieces.length) {
        row += 1;
        part = 0;
        pieces = piecesOf(row);
      }
      if (gen !== generationRef.current) return;
      if (row >= total) {
        handleRef.current = null;
        setCursor(null);
        setStatus('idle');
        setDownloadProgress(null);
        return;
      }
      const voiceId = resolveVoiceId(lang, prefs);
      const following = part + 1 < pieces.length ? pieces[part + 1] : row + 1 < total ? piecesOf(row + 1)[0] : null;
      if (following) client.prefetch(following, voiceId);
      setCursor({ index: row, lang });
      setStatus('playing');
      let settled = false;
      const advance = () => {
        if (settled || gen !== generationRef.current) return;
        settled = true;
        speakAt(row, part + 1, lang, gen);
      };
      handleRef.current = client.speak(pieces[part], {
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
      speakAt(index, 0, lang, generationRef.current);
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

  // Stop reading when the page closes
  useEffect(() => stop, [stop]);

  return { cursor, status, downloadProgress, playFrom, togglePause, stop };
}
