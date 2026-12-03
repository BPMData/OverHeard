// Paste a block of text, translate it on this device, and read either side aloud from any
// sentence. The teacher page can also save either side as an MP3 (Piper or MMS voices only).
import { useEffect, useMemo, useRef, useState } from 'react';
import { ClipboardPaste, Download, Play, X } from 'lucide-react';
import { LANGUAGE_MAP, SUPPORTED_LANGUAGES } from '../constants';
import { useModalDismiss } from '../components/useModalDismiss';
import { OnDeviceUnavailableError } from '../onDevice';
import { ENGLISH_PAGE, type PageText } from '../rooms/pageText';
import { downloadBlob, wavClipsToMp3 } from '../tts/mp3Export';
import { piperClient } from '../tts/piperClient';
import { resolveVoiceId, useVoicePreferences } from '../tts/voices';
import { PlaybackToolbar, VoiceSelect } from '../tts/VoiceSelect';
import type { ConversationLanguage } from '../types';
import { splitSentences } from './splitSentences';
import { translatePasted, type PastedSentence } from './translatePasted';
import { usePasteReader } from './usePasteReader';

/** Long enough for a handout; short enough that a Chromebook translates it in a minute or two. */
export const MAX_PASTE_CHARS = 5000;

const LANGUAGES: ConversationLanguage[] = ['en', ...SUPPORTED_LANGUAGES.map((l) => l.code)];
const dirOf = (lang: ConversationLanguage) => (lang === 'en' ? 'ltr' : LANGUAGE_MAP[lang].dir);

interface PasteTranslateModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDark: boolean;
  page?: PageText;
  /** Starting "To" language (the student's My language, or the teacher's first caption language) */
  defaultTo?: ConversationLanguage;
  /** Teacher page only: offer Save as MP3 */
  allowMp3?: boolean;
  /** A student link the teacher set to English listening: only English sentences read aloud */
  englishAudioOnly?: boolean;
}

type Phase = { kind: 'idle' } | { kind: 'working'; done: number } | { kind: 'error'; message: string };

export function PasteTranslateModal({
  isOpen,
  onClose,
  isDark,
  page = ENGLISH_PAGE,
  defaultTo = 'es',
  allowMp3 = false,
  englishAudioOnly = false,
}: PasteTranslateModalProps) {
  const { t, languageName } = page;
  const [from, setFrom] = useState<ConversationLanguage>('en');
  const [to, setTo] = useState<ConversationLanguage>(defaultTo === 'en' ? 'es' : defaultTo);
  const [text, setText] = useState('');
  const [sentences, setSentences] = useState<PastedSentence[]>([]);
  // The languages the shown sentences are in (the pickers may change after translating)
  const [shown, setShown] = useState<{ from: ConversationLanguage; to: ConversationLanguage }>({ from, to });
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [packPct, setPackPct] = useState<number | null>(null);
  const [mp3, setMp3] = useState<{ lang: ConversationLanguage; done: number; total: number } | null>(null);
  const [mp3Error, setMp3Error] = useState('');
  const [voicePrefs, updateVoicePref] = useVoicePreferences();
  const runRef = useRef(0);

  const sameLanguage = shown.from === shown.to;
  const textAt = (index: number, lang: ConversationLanguage) => {
    const s = sentences[index];
    if (!s) return null;
    return (lang === shown.from ? s.source : s.target) || null;
  };
  const reader = usePasteReader(textAt, sentences.length, voicePrefs);
  const stopReading = reader.stop;
  const onBackdropClick = useModalDismiss(isOpen, onClose);

  // Closing cancels translation, reading and MP3 work
  useEffect(() => {
    if (isOpen) return;
    runRef.current += 1;
    stopReading();
    setPhase({ kind: 'idle' });
    setPackPct(null);
    setMp3(null);
  }, [isOpen, stopReading]);

  const total = sentences.length;
  const working = phase.kind === 'working';

  const start = () => {
    const run = ++runRef.current;
    reader.stop();
    setMp3Error('');
    const split = splitSentences(text).map((s) => ({ source: s.text, target: null, paragraphStart: s.paragraphStart }));
    setSentences(split);
    setShown({ from, to });
    if (split.length === 0) {
      setPhase({ kind: 'idle' });
      return;
    }
    setPhase({ kind: 'working', done: 0 });
    // No await before this call: a pack download needs this click
    translatePasted(split, from, to, {
      onPack: (fraction) => run === runRef.current && setPackPct(fraction === null ? null : Math.round(fraction * 100)),
      onSentence: (next, done) => {
        if (run !== runRef.current) return;
        setSentences(next);
        setPhase({ kind: 'working', done });
      },
      isCancelled: () => run !== runRef.current,
    }).then(
      () => run === runRef.current && setPhase({ kind: 'idle' }),
      (error: unknown) => {
        if (run !== runRef.current) return;
        setPackPct(null);
        setPhase({
          kind: 'error',
          message:
            error instanceof OnDeviceUnavailableError
              ? t('pasteNoDevice', { from: languageName(from), to: languageName(to) })
              : t('pasteFailed'),
        });
      }
    );
  };

  const canSave = (lang: ConversationLanguage) => piperClient.shouldUsePiper(lang, resolveVoiceId(lang, voicePrefs));

  const saveMp3 = async (lang: ConversationLanguage) => {
    const pieces = sentences.map((_, i) => textAt(i, lang)).filter((s): s is string => !!s);
    if (pieces.length === 0) return;
    const run = runRef.current;
    const voiceId = resolveVoiceId(lang, voicePrefs);
    setMp3Error('');
    setMp3({ lang, done: 0, total: pieces.length });
    try {
      const clips: ArrayBuffer[] = [];
      for (const piece of pieces) {
        if (run !== runRef.current) return;
        clips.push(await piperClient.synthesizeWav(piece, voiceId));
        setMp3({ lang, done: clips.length, total: pieces.length });
      }
      const stamp = new Date().toISOString().slice(0, 10);
      downloadBlob(wavClipsToMp3(clips), `overheard-${lang}-${stamp}.mp3`);
    } catch {
      if (run === runRef.current) setMp3Error(t('pasteMp3Failed'));
    } finally {
      if (run === runRef.current) setMp3(null);
    }
  };

  const canRead = (lang: ConversationLanguage) => !englishAudioOnly || lang === 'en';
  const columns = useMemo<ConversationLanguage[]>(
    () => (sameLanguage ? [shown.from] : [shown.from, shown.to]),
    [sameLanguage, shown]
  );

  if (!isOpen) return null;

  const panel = isDark ? 'border-[#334155] bg-[#111827] text-[#F8FAFC]' : 'border-[#94A3B8] bg-white text-slate-900';
  const header = isDark ? 'border-[#243044] bg-[#162033]' : 'border-[#CBD5E1] bg-[#F1F5F9]';
  const languageSelect = (
    value: ConversationLanguage,
    onChange: (lang: ConversationLanguage) => void,
    label: string
  ) => (
    <label className="paste-field">
      <span>{label}</span>
      <select
        value={value}
        disabled={working}
        onChange={(event) => onChange(event.target.value as ConversationLanguage)}
      >
        {LANGUAGES.map((code) => (
          <option key={code} value={code}>
            {languageName(code)}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t('pasteTitle')}
      onClick={onBackdropClick}
    >
      <div
        className={`paste-panel ${isDark ? 'is-dark ' : ''}w-full max-w-5xl max-h-[92vh] flex flex-col rounded-[3px] border-2 ${panel}`}
      >
        <div className={`flex items-center justify-between gap-3 px-5 py-3 border-b shrink-0 ${header}`}>
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <ClipboardPaste className="w-5 h-5 text-[#5843A5]" aria-hidden="true" />
            {t('pasteTitle')}
          </h2>
          <button type="button" className="paste-close" aria-label={t('pasteClose')} onClick={onClose}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="paste-body">
          <div className="paste-controls">
            {languageSelect(from, setFrom, t('pasteFrom'))}
            {languageSelect(to, setTo, t('pasteTo'))}
            <button type="button" className="paste-go" disabled={working || !text.trim()} onClick={start}>
              {from === to ? t('pasteShowSentences') : t('pasteTranslate')}
            </button>
            {(text || sentences.length > 0) && !working && (
              <button
                type="button"
                onClick={() => {
                  runRef.current += 1;
                  reader.stop();
                  setText('');
                  setSentences([]);
                  setPhase({ kind: 'idle' });
                }}
              >
                {t('pasteClear')}
              </button>
            )}
          </div>
          <p className="paste-note">{t('pasteDeviceOnly')}</p>
          {englishAudioOnly && (
            <p className="paste-note" role="note">
              {t('limitListenEnglish')}
            </p>
          )}
          <textarea
            className="paste-input"
            value={text}
            maxLength={MAX_PASTE_CHARS}
            placeholder={t('pastePlaceholder')}
            aria-label={t('pastePlaceholder')}
            lang={from === 'en' ? 'en' : from}
            dir={dirOf(from)}
            rows={sentences.length > 0 ? 3 : 8}
            onChange={(event) => setText(event.target.value)}
          />
          <p className="paste-count">{t('pasteCount', { count: text.length, max: MAX_PASTE_CHARS })}</p>

          <div className="paste-status" aria-live="polite">
            {packPct !== null && <p>{t('pasteDownloading', { language: languageName(to), percent: packPct })}</p>}
            {working && packPct === null && <p>{t('pasteTranslating', { done: phase.done, total })}</p>}
            {phase.kind === 'error' && <p role="alert">{phase.message}</p>}
            {mp3 && <p>{t('pasteSavingMp3', { done: mp3.done, total: mp3.total })}</p>}
            {mp3Error && <p role="alert">{mp3Error}</p>}
          </div>

          {sentences.length > 0 && (
            <>
              <div className="paste-toolbar">
                {columns.map((lang) => (
                  <div key={lang} className="paste-toolbar-col">
                    <strong>{languageName(lang)}</strong>
                    {canRead(lang) && (
                      <VoiceSelect
                        lang={lang}
                        value={resolveVoiceId(lang, voicePrefs)}
                        ariaLabel={t('voice')}
                        onChange={(voiceId) => updateVoicePref(lang, voiceId)}
                      />
                    )}
                    {allowMp3 && (
                      <button
                        type="button"
                        disabled={!!mp3 || working || !canSave(lang)}
                        title={canSave(lang) ? undefined : t('pasteNoMp3Voice', { language: languageName(lang) })}
                        onClick={() => void saveMp3(lang)}
                      >
                        <Download size={15} aria-hidden="true" />
                        {t('pasteSaveMp3', { language: languageName(lang) })}
                      </button>
                    )}
                  </div>
                ))}
                {reader.status !== 'idle' && (
                  <div className="student-reading-bar" role="group" aria-label={t('readingAloud')}>
                    <PlaybackToolbar
                      status={reader.status}
                      downloadProgress={reader.downloadProgress}
                      onTogglePause={reader.togglePause}
                      onStop={reader.stop}
                      page={page}
                      withIcons
                    />
                  </div>
                )}
              </div>
              <ol className={`paste-sentences ${columns.length === 2 ? 'is-two' : ''}`}>
                {sentences.map((sentence, index) => (
                  <li key={index} className={sentence.paragraphStart && index > 0 ? 'paste-paragraph' : undefined}>
                    {columns.map((lang) => {
                      const value = textAt(index, lang);
                      const active = reader.cursor?.index === index && reader.cursor.lang === lang;
                      return (
                        <div
                          key={lang}
                          className={`paste-cell${active ? ' is-reading' : ''}`}
                          lang={lang}
                          dir={dirOf(lang)}
                        >
                          {canRead(lang) && (
                            <button
                              type="button"
                              className="paste-play"
                              disabled={!value}
                              aria-label={t('pasteReadFrom', { row: index + 1, language: languageName(lang) })}
                              title={t('pasteReadFrom', { row: index + 1, language: languageName(lang) })}
                              onClick={() => reader.playFrom(index, lang)}
                            >
                              <Play size={14} aria-hidden="true" />
                            </button>
                          )}
                          <span className={value ? undefined : 'paste-pending'}>{value ?? '…'}</span>
                        </div>
                      );
                    })}
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
