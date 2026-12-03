// Paste a block of text, translate it on this device, and read either side aloud from any
// paragraph. A page of its own over the whole screen (not a pop-up), so long text has room. The
// page under it stays running: captions keep coming and a live room stays open while you're here.
// Back, the browser's Back button and Escape all return to it. The teacher page can also save
// either side as an MP3 (Piper or MMS voices only).
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ClipboardPaste, Download, Play } from 'lucide-react';
import { LANGUAGE_MAP, SUPPORTED_LANGUAGES } from '../constants';
import { OnDeviceUnavailableError } from '../onDevice';
import { ENGLISH_PAGE, type PageText } from '../rooms/pageText';
import './paste.css';
import { downloadBlob, wavClipsToMp3 } from '../tts/mp3Export';
import { piperClient } from '../tts/piperClient';
import { resolveVoiceId, useVoicePreferences } from '../tts/voices';
import { PlaybackToolbar, VoiceSelect } from '../tts/VoiceSelect';
import type { ConversationLanguage } from '../types';
import { CopyTextButton } from './CopyTextButton';
import { sentenceJoiner, speechPieces, splitRows } from './splitParagraphs';
import { translatePasted, type PastedRow } from './translatePasted';
import { usePasteReader } from './usePasteReader';

/** Long enough for a handout; short enough that a Chromebook translates it in a minute or two. */
export const MAX_PASTE_CHARS = 5000;

const LANGUAGES: ConversationLanguage[] = ['en', ...SUPPORTED_LANGUAGES.map((l) => l.code)];
const dirOf = (lang: ConversationLanguage) => (lang === 'en' ? 'ltr' : LANGUAGE_MAP[lang].dir);
const MARKER = 'overheardPastePage';

interface PastePageProps {
  isOpen: boolean;
  onClose: () => void;
  isDark: boolean;
  page?: PageText;
  /** Starting "To" language (the student's My language, or the teacher's first caption language) */
  defaultTo?: ConversationLanguage;
  /** Teacher page only: offer Save as MP3 */
  allowMp3?: boolean;
  /** A student link the teacher set to English listening: only English rows read aloud */
  englishAudioOnly?: boolean;
}

type Phase = { kind: 'idle' } | { kind: 'working'; done: number } | { kind: 'error'; message: string };

/** The whole translation as one text: rows of a paragraph run on, paragraphs get a blank line */
export function joinTranslation(rows: PastedRow[], lang: ConversationLanguage): string {
  return rows
    .map((row, i) => `${i === 0 ? '' : row.paragraphStart ? '\n\n' : sentenceJoiner(lang)}${row.target ?? '…'}`)
    .join('');
}

/**
 * Adds a history entry while the page is open, so the phone's or browser's Back returns to the
 * page underneath instead of leaving OverHeard. Closing any other way removes the entry again.
 */
function useBackCloses(isOpen: boolean, onClose: () => void) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!isOpen) return;
    const id = Math.random().toString(36).slice(2);
    const base: unknown = window.history.state;
    window.history.pushState({ ...(base && typeof base === 'object' ? base : {}), [MARKER]: id }, '');
    let poppedByBack = false;
    const onPopState = () => {
      poppedByBack = true;
      closeRef.current();
    };
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      const state: unknown = window.history.state;
      const ours = !!state && typeof state === 'object' && (state as Record<string, unknown>)[MARKER] === id;
      if (!poppedByBack && ours) window.history.back();
    };
  }, [isOpen]);
}

export function PastePage({
  isOpen,
  onClose,
  isDark,
  page = ENGLISH_PAGE,
  defaultTo = 'es',
  allowMp3 = false,
  englishAudioOnly = false,
}: PastePageProps) {
  const { t, languageName } = page;
  const [from, setFrom] = useState<ConversationLanguage>('en');
  const [to, setTo] = useState<ConversationLanguage>(defaultTo === 'en' ? 'es' : defaultTo);
  const [text, setText] = useState('');
  const [rows, setRows] = useState<PastedRow[]>([]);
  // The languages the shown rows are in (the pickers may change after translating)
  const [shown, setShown] = useState<{ from: ConversationLanguage; to: ConversationLanguage }>({ from, to });
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [packPct, setPackPct] = useState<number | null>(null);
  const [mp3, setMp3] = useState<{ lang: ConversationLanguage; done: number; total: number } | null>(null);
  const [mp3Error, setMp3Error] = useState('');
  const [voicePrefs, updateVoicePref] = useVoicePreferences();
  const runRef = useRef(0);
  const mp3RunRef = useRef(0);
  const pageRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const sameLanguage = shown.from === shown.to;
  const textAt = (index: number, lang: ConversationLanguage) => {
    const row = rows[index];
    if (!row) return null;
    return (lang === shown.from ? row.source : row.target) || null;
  };
  const reader = usePasteReader(textAt, rows.length, voicePrefs);
  const stopReading = reader.stop;
  useBackCloses(isOpen, onClose);

  // Opening an empty page starts "To" at the current class language
  const startTo = defaultTo === 'en' ? 'es' : defaultTo;
  const empty = rows.length === 0 && !text;
  useEffect(() => {
    if (isOpen && empty) setTo(startTo);
    // Only when the page opens, not while someone is choosing
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Leaving stops reading aloud and any MP3 being made. A translation keeps going, so it's
  // ready when you come back.
  useEffect(() => {
    if (isOpen) return;
    mp3RunRef.current += 1;
    stopReading();
    setMp3(null);
  }, [isOpen, stopReading]);

  // While open: the page underneath can't be reached by Tab or a screen reader, the page's own
  // scrolling stays its own, and its keys (Space on a button) don't reach the caption hotkeys.
  useEffect(() => {
    if (!isOpen) return;
    const root = document.getElementById('root');
    const wasInert = root?.hasAttribute('inert') ?? true;
    if (root && !wasInert) root.setAttribute('inert', '');
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const node = pageRef.current;
    const onKeyDown = (event: KeyboardEvent) => {
      event.stopPropagation();
      if (event.key === 'Escape') onCloseRef.current();
    };
    node?.addEventListener('keydown', onKeyDown);
    backRef.current?.focus();
    return () => {
      if (root && !wasInert) root.removeAttribute('inert');
      document.body.style.overflow = overflow;
      node?.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  const total = rows.length;
  const working = phase.kind === 'working';

  const start = () => {
    const run = ++runRef.current;
    reader.stop();
    setMp3Error('');
    const split = splitRows(text).map((row) => ({
      source: row.text,
      target: null,
      paragraphStart: row.paragraphStart,
    }));
    setRows(split);
    setShown({ from, to });
    if (split.length === 0) {
      setPhase({ kind: 'idle' });
      return;
    }
    setPhase({ kind: 'working', done: 0 });
    // No await before this call: a pack download needs this click
    translatePasted(split, from, to, {
      // A negative fraction means it's downloading but the browser gives no progress
      onPack: (fraction) =>
        run === runRef.current && setPackPct(fraction === null ? null : fraction < 0 ? -1 : Math.round(fraction * 100)),
      onRow: (next, done) => {
        if (run !== runRef.current) return;
        setRows(next);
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

  const clear = () => {
    runRef.current += 1;
    mp3RunRef.current += 1;
    reader.stop();
    setText('');
    setRows([]);
    setMp3(null);
    setPackPct(null);
    setPhase({ kind: 'idle' });
  };

  const canSave = (lang: ConversationLanguage) => piperClient.shouldUsePiper(lang, resolveVoiceId(lang, voicePrefs));

  const saveMp3 = async (lang: ConversationLanguage) => {
    const pieces = rows.flatMap((_, i) => {
      const value = textAt(i, lang);
      return value ? speechPieces(value) : [];
    });
    if (pieces.length === 0) return;
    const run = ++mp3RunRef.current;
    const voiceId = resolveVoiceId(lang, voicePrefs);
    setMp3Error('');
    setMp3({ lang, done: 0, total: pieces.length });
    try {
      const clips: ArrayBuffer[] = [];
      for (const piece of pieces) {
        if (run !== mp3RunRef.current) return;
        clips.push(await piperClient.synthesizeWav(piece, voiceId));
        setMp3({ lang, done: clips.length, total: pieces.length });
      }
      if (run !== mp3RunRef.current) return;
      const stamp = new Date().toISOString().slice(0, 10);
      downloadBlob(wavClipsToMp3(clips), `overheard-${lang}-${stamp}.mp3`);
    } catch {
      if (run === mp3RunRef.current) setMp3Error(t('pasteMp3Failed'));
    } finally {
      if (run === mp3RunRef.current) setMp3(null);
    }
  };

  const canRead = (lang: ConversationLanguage) => !englishAudioOnly || lang === 'en';
  const columns = useMemo<ConversationLanguage[]>(
    () => (sameLanguage ? [shown.from] : [shown.from, shown.to]),
    [sameLanguage, shown]
  );
  const translation = useMemo(() => joinTranslation(rows, shown.to), [rows, shown.to]);
  const showTranslation = rows.length > 0 && !sameLanguage;

  if (!isOpen) return null;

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

  return createPortal(
    <div
      ref={pageRef}
      className={`paste-page${isDark ? ' is-dark' : ''}`}
      lang={page.lang}
      role="region"
      aria-label={t('pasteTitle')}
    >
      <header className="paste-page-bar">
        <button ref={backRef} type="button" className="paste-back" onClick={onClose}>
          <ArrowLeft size={18} aria-hidden="true" />
          {t('pasteBack')}
        </button>
        <h1>
          <ClipboardPaste size={22} className="paste-title-icon" aria-hidden="true" />
          {t('pasteTitle')}
        </h1>
      </header>

      <div className="paste-body">
        <div className="paste-controls">
          {languageSelect(from, setFrom, t('pasteFrom'))}
          {languageSelect(to, setTo, t('pasteTo'))}
          <button type="button" className="paste-go" disabled={working || !text.trim()} onClick={start}>
            {from === to ? t('pasteShowRows') : t('pasteTranslate')}
          </button>
          {(text || rows.length > 0) && !working && (
            <button type="button" onClick={clear}>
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

        <div className={`paste-boxes${showTranslation ? ' is-two' : ''}`}>
          <div className="paste-box">
            <textarea
              className="paste-input"
              value={text}
              maxLength={MAX_PASTE_CHARS}
              placeholder={t('pastePlaceholder')}
              aria-label={t('pastePlaceholder')}
              lang={from === 'en' ? 'en' : from}
              dir={dirOf(from)}
              onChange={(event) => setText(event.target.value)}
            />
            <div className="paste-box-foot">
              <span className="paste-count">{t('pasteCount', { count: text.length, max: MAX_PASTE_CHARS })}</span>
              <CopyTextButton text={text} language={languageName(from)} page={page} />
            </div>
          </div>
          {showTranslation && (
            <div className="paste-box">
              <textarea
                className="paste-input"
                readOnly
                value={translation}
                aria-label={t('pasteTranslation', { language: languageName(shown.to) })}
                lang={shown.to}
                dir={dirOf(shown.to)}
              />
              <div className="paste-box-foot">
                <span className="paste-count">{t('pasteTranslation', { language: languageName(shown.to) })}</span>
                <CopyTextButton
                  text={translation}
                  language={languageName(shown.to)}
                  page={page}
                  disabled={working || rows.some((row) => row.target === null)}
                />
              </div>
            </div>
          )}
        </div>

        <div className="paste-status" aria-live="polite">
          {packPct !== null && (
            <p>
              {packPct < 0
                ? t('pasteDownloadingWait', { language: languageName(shown.to) })
                : t('pasteDownloading', { language: languageName(shown.to), percent: packPct })}
            </p>
          )}
          {working && packPct === null && <p>{t('pasteTranslating', { done: phase.done, total })}</p>}
          {phase.kind === 'error' && <p role="alert">{phase.message}</p>}
          {mp3 && <p>{t('pasteSavingMp3', { done: mp3.done, total: mp3.total })}</p>}
          {mp3Error && <p role="alert">{mp3Error}</p>}
        </div>

        {rows.length > 0 && (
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
              {rows.map((row, index) => (
                <li key={index} className={row.paragraphStart ? undefined : 'paste-continued'}>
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
    </div>,
    document.body
  );
}
