import React, { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Trash2 } from 'lucide-react';
import {
  CaptionSwatch,
  CaptionText,
  EditedBadge,
  ENGLISH_CAPTION_COLOR,
  englishCaptionColor,
  languageCaptionColor,
} from '../captionColors';
import { EditableCaption, ReadOnlyCaption } from './EditableCaption';
import { LANGUAGE_MAP } from '../constants';
import { useNarrowScreen } from '../rooms/useNarrowScreen';
import { ENGLISH_PAGE, type PageText } from '../rooms/pageText';
import { AskAiButtons } from '../rooms/AskAiButtons';
import type { AskAiKind } from '../rooms/askAiMode';
import type { LectureEntry } from '../conversation/lectureState';
import type { LectureSummary } from '../summary/protocol';
import { SummaryRow } from '../summary/SummaryRow';
import type { ActivePlayback } from '../tts/useSpeechPlayback';
import type { ConversationLanguage, LanguageCode } from '../types';
import { ui } from '../i18n/ui';
import { languageName } from '../i18n/uiLanguage';

interface LectureTranscriptProps {
  entries: LectureEntry[];
  selectedLangs: LanguageCode[];
  fontSize: number;
  isDark: boolean;
  isListening: boolean;
  speechLocal: boolean | null;
  interim: string;
  liveTranslations: Partial<Record<LanguageCode, string>>;
  onAddLine?: (text: string) => void;
  /** Teacher pages: click an English line to correct it. Student pages leave this out. */
  onEditLine?: (id: string, text: string) => void;
  /** Teacher pages: delete a whole line (trash button, or empty its correction). Asks first. */
  onDeleteLine?: (id: string) => void;
  onEditingChange?: (editing: boolean) => void;
  /** Student pages: on a phone, show each translation above its English instead of beside it */
  stackWhenNarrow?: boolean;
  /** Student pages: the page's own words. Teacher pages stay in English. */
  page?: PageText;
  activePlayback?: ActivePlayback | null;
  onPlayFrom?: (entryId: string, lang: ConversationLanguage) => void;
  /** Read-aloud buttons only on English lines (a teacher's limit on a student link) */
  englishAudioOnly?: boolean;
  onTogglePause?: () => void;
  onStopPlayback?: () => void;
  /** Student pages: Ask AI study buttons on each finished line. Must open its tab synchronously. */
  onAskAi?: (entryId: string, kind: AskAiKind) => void;
  /** The lecture's AI summary, shown above the first line */
  summary?: LectureSummary | null;
  summaryFailedLangs?: Partial<Record<LanguageCode, boolean>>;
  /** Teacher pages: a summary is being written */
  summaryWriting?: boolean;
  /** Teacher pages: out-of-date note, Make again and Remove */
  summaryNote?: ReactNode;
  /**
   * Teacher pages: the language the speaker talks in now, or null for English. Student pages
   * leave it out, and go by the newest line heard in another language.
   */
  spokenLang?: LanguageCode | null;
}

function formatLectureTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export function LectureTranscript({
  entries,
  selectedLangs,
  fontSize,
  isDark,
  isListening,
  speechLocal,
  interim,
  liveTranslations,
  onAddLine,
  onEditLine,
  onDeleteLine,
  onEditingChange,
  stackWhenNarrow = false,
  page = ENGLISH_PAGE,
  activePlayback,
  onPlayFrom,
  englishAudioOnly = false,
  onTogglePause,
  onStopPlayback,
  onAskAi,
  summary = null,
  summaryFailedLangs,
  summaryWriting = false,
  summaryNote,
  spokenLang,
}: LectureTranscriptProps) {
  const { t } = page;
  const [typedLine, setTypedLine] = useState('');
  const [hasNewContent, setHasNewContent] = useState(false);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const followingRef = useRef(true);

  const deleteLine =
    onDeleteLine &&
    ((id: string, rowNum: number, english: string) => {
      const preview = english.length > 80 ? `${english.slice(0, 80)}…` : english;
      if (window.confirm(ui('lectureTranscript.deleteLine', { rowNum, preview }))) onDeleteLine(id);
    });

  const renderCellActions = (entryId: string, rowNum: number, langCode: ConversationLanguage, langName: string) => {
    if (!onPlayFrom || (englishAudioOnly && langCode !== 'en')) return null;
    const isActive = activePlayback?.entryId === entryId && activePlayback.lang === langCode;
    const isPaused = isActive && activePlayback?.status === 'paused';
    const isDownloading = isActive && activePlayback?.status === 'downloading';
    const isPlaying = isActive && !isPaused;
    const values = { row: rowNum, language: langName };
    return (
      <span className="lecture-play-actions" dir="ltr" lang={page.lang}>
        {isActive && (
          <span className="lecture-live-label">
            {isPaused ? t('readingPaused') : isDownloading ? t('readingLoading') : t('readingNow')}
          </span>
        )}
        <button
          type="button"
          className="lecture-play-btn"
          aria-label={isPlaying ? t('pauseLine', values) : isPaused ? t('resumeLine', values) : t('readLine', values)}
          title={isPlaying ? t('pauseLineTip') : isPaused ? t('resumeLineTip') : t('readLineTip')}
          onClick={() => {
            if (isActive && onTogglePause) onTogglePause();
            else onPlayFrom(entryId, langCode);
          }}
        >
          {isPlaying ? '⏸' : '▶'}
        </button>
        {isActive && onStopPlayback && (
          <button
            type="button"
            className="lecture-play-btn"
            aria-label={t('stopLine', values)}
            title={t('stopLineTip')}
            onClick={onStopPlayback}
          >
            ⏹
          </button>
        )}
      </span>
    );
  };

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    if (followingRef.current) {
      el.scrollTop = el.scrollHeight;
      setHasNewContent(false);
    } else if (entries.length > 0 || interim.trim().length > 0) {
      setHasNewContent(true);
    }
  }, [entries, interim, liveTranslations]);

  // Asides (stretches the end-of-lecture cleanup marked as off the lesson) start folded: one row
  // with their name that opens them, like a collapsed notebook cell
  const asides = useMemo(() => {
    const groupOf = new Map<string, string>();
    const size = new Map<string, number>();
    let group = '';
    entries.forEach((entry, i) => {
      if (!entry.aside) group = '';
      else if (!group || entries[i - 1]?.aside !== entry.aside) group = entry.id;
      if (!group) return;
      groupOf.set(entry.id, group);
      size.set(group, (size.get(group) ?? 0) + 1);
    });
    return { groupOf, size };
  }, [entries]);
  const [openAsides, setOpenAsides] = useState<ReadonlySet<string>>(() => new Set());
  const toggleAside = (group: string) =>
    setOpenAsides((open) => {
      const next = new Set(open);
      if (next.has(group)) next.delete(group);
      else next.add(group);
      return next;
    });

  const narrow = useNarrowScreen();
  const stacked = stackWhenNarrow && narrow && selectedLangs.length > 0;
  const gridTemplateColumns = stacked ? 'minmax(0, 1fr)' : `repeat(${1 + selectedLangs.length}, minmax(210px, 1fr))`;
  // Reorders the elements themselves, so reading and Tab order match what is on screen
  const inOrder = (english: ReactNode, translations: ReactNode) =>
    stacked ? (
      <>
        {translations}
        {english}
      </>
    ) : (
      <>
        {english}
        {translations}
      </>
    );
  // The newest line spoken in another language: the English is then a translation of it
  const heardLang =
    spokenLang !== undefined ? spokenLang : ([...entries].reverse().find((entry) => entry.heard)?.heard?.lang ?? null);
  const englishTitle = (
    <div className="lecture-col-title">
      <span>{t('english')}</span>
      <span className="lecture-col-sub">
        {heardLang ? t('englishTranslatedFrom', { language: page.languageName(heardLang) }) : t('englishSource')}
      </span>
    </div>
  );
  const renderLangTitle = (code: LanguageCode, langIndex: number) => {
    const lang = LANGUAGE_MAP[code];
    return (
      <div key={code} className="lecture-col-title">
        <CaptionSwatch color={languageCaptionColor(langIndex)} />
        {page.lang === 'en' ? (
          <>
            <span>{languageName(lang.code, { label: true })}</span>
            <span dir={lang.dir} lang={lang.code} className="lecture-col-sub">
              {lang.nativeName}
              {lang.dir === 'rtl' ? ` · ${ui('lectureTranscript.rtl')}` : ''}
            </span>
          </>
        ) : (
          <span dir={lang.dir} lang={lang.code}>
            {lang.nativeName}
          </span>
        )}
      </div>
    );
  };
  const liveLabel = (
    <div className="lecture-meta lecture-live-label" dir="ltr" lang={page.lang}>
      {t('speakingLive')}
    </div>
  );
  // Words said in another language show in their own column before their English is back
  const hasInterim = interim.trim().length > 0 || Object.values(liveTranslations).some((text) => text?.trim());

  return (
    <>
      <div
        ref={scrollerRef}
        className="lecture-scroller"
        role="log"
        aria-label={t('transcript')}
        onScroll={() => {
          const el = scrollerRef.current;
          if (!el) return;
          followingRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
          if (followingRef.current) setHasNewContent(false);
        }}
      >
        <div className={`lecture-grid${stacked ? ' is-stacked' : ''}`} style={{ gridTemplateColumns }}>
          {/* Sticky Column Headers */}
          {stacked ? (
            // One shared header: two sticky rows would cover each other
            <div className="lecture-col-header">
              {selectedLangs.map(renderLangTitle)}
              {englishTitle}
            </div>
          ) : (
            <>
              <div className="lecture-col-header">{englishTitle}</div>
              {selectedLangs.map((code, langIndex) => (
                <div key={`hdr-${code}`} className="lecture-col-header">
                  {renderLangTitle(code, langIndex)}
                  <span className="lecture-col-code">{code}</span>
                </div>
              ))}
            </>
          )}

          <SummaryRow
            summary={summary}
            selectedLangs={selectedLangs}
            failedLangs={summaryFailedLangs}
            fontSize={fontSize}
            stacked={stacked}
            page={page}
            writing={summaryWriting}
            teacherNote={summaryNote}
          />

          {/* Empty Zero-State */}
          {entries.length === 0 && !hasInterim && (
            <div className="lecture-empty-cell">
              <p className="conversation-empty">
                {onAddLine ? ui('lectureTranscript.startLectureOrTypeA') : t('noCaptionsYet')}
              </p>
            </div>
          )}

          {/* Finalized Chronological Rows */}
          {entries.map((entry, idx) => {
            const isEnActive = activePlayback?.entryId === entry.id && activePlayback.lang === 'en';
            const lineLabel = (
              <span>
                #{idx + 1} · {formatLectureTime(entry.timestamp)}
              </span>
            );
            const asideGroup = asides.groupOf.get(entry.id);
            const asideOpen = !asideGroup || openAsides.has(asideGroup);
            const asideRow = asideGroup === entry.id && entry.aside && (
              <div className={`lecture-aside-row${asideOpen ? ' is-open' : ''}`} dir="ltr" lang={page.lang}>
                <button
                  type="button"
                  aria-expanded={asideOpen}
                  aria-label={t(asideOpen ? 'hideAside' : 'showAside', { label: entry.aside })}
                  onClick={() => toggleAside(asideGroup)}
                >
                  <span aria-hidden="true">{asideOpen ? '▾' : '▸'}</span>
                  <strong>{t('aside', { label: entry.aside })}</strong>
                  <span className="lecture-aside-count">
                    #{idx + 1} · {t('asideLines', { count: asides.size.get(asideGroup) ?? 1 })}
                  </span>
                </button>
              </div>
            );
            return (
              <React.Fragment key={entry.id}>
                {asideRow}
                {asideOpen &&
                  inOrder(
                    <div
                      className={`lecture-cell lecture-cell-en lecture-cell-last ${isEnActive ? 'lecture-cell-speaking' : ''}`}
                    >
                      <div className="lecture-meta">
                        {/* The label starts the pair, so when stacked it goes with the translation */}
                        {stacked ? <span /> : lineLabel}
                        {entry.edited && <EditedBadge label={t('edited')} title={t('editedTip')} />}
                        {onAskAi && <AskAiButtons page={page} onAsk={(kind) => onAskAi(entry.id, kind)} />}
                        {renderCellActions(entry.id, idx + 1, 'en', t('english'))}
                        {deleteLine && (
                          <button
                            type="button"
                            className="lecture-play-btn lecture-delete-btn"
                            aria-label={ui('lectureTranscript.deleteLineNumber', { line: idx + 1 })}
                            title={ui('lectureTranscript.deleteThisLineAndIts')}
                            onClick={() => deleteLine(entry.id, idx + 1, entry.english)}
                          >
                            <Trash2 size={12} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                      <div lang="en" style={{ fontSize }} className="caption-text-ltr font-semibold">
                        <EditableCaption
                          text={entry.english}
                          onSave={onEditLine && ((text) => onEditLine(entry.id, text))}
                          onDelete={deleteLine && (() => deleteLine(entry.id, idx + 1, entry.english))}
                          onEditingChange={onEditingChange}
                        >
                          <CaptionText color={englishCaptionColor(entry.edited)} isDark={isDark}>
                            {entry.english}
                          </CaptionText>
                        </EditableCaption>
                      </div>
                    </div>,
                    selectedLangs.map((code, langIndex) => {
                      const lang = LANGUAGE_MAP[code];
                      const color = languageCaptionColor(langIndex);
                      const translated = entry.translations[code];
                      const failed = entry.failedLangs[code];
                      const isCellActive = activePlayback?.entryId === entry.id && activePlayback.lang === code;
                      return (
                        <div
                          key={`${entry.id}-${code}`}
                          className={`lecture-cell ${isCellActive ? 'lecture-cell-speaking' : ''}`}
                          dir={lang.dir}
                          lang={code}
                        >
                          {(stacked || (translated && onPlayFrom && !englishAudioOnly)) && (
                            <div className="lecture-meta" dir="ltr">
                              {stacked && langIndex === 0 ? lineLabel : <span />}
                              {translated && renderCellActions(entry.id, idx + 1, code, page.languageName(code))}
                            </div>
                          )}
                          {translated ? (
                            <div
                              style={{ fontSize }}
                              className={`font-semibold ${lang.dir === 'rtl' ? 'caption-text-rtl' : 'caption-text-ltr'}`}
                            >
                              <ReadOnlyCaption active={Boolean(onEditLine)}>
                                <CaptionText color={color} isDark={isDark}>
                                  {translated}
                                </CaptionText>
                              </ReadOnlyCaption>
                            </div>
                          ) : failed ? (
                            <small dir="ltr" lang={page.lang} className="conversation-error">
                              {t('translationUnavailable')}
                            </small>
                          ) : (
                            <small dir="ltr" lang={page.lang} className="conversation-pulse">
                              {t('translating')}
                            </small>
                          )}
                        </div>
                      );
                    })
                  )}
              </React.Fragment>
            );
          })}

          {/* Live Streaming Row */}
          {hasInterim && (
            <>
              {inOrder(
                <div className="lecture-cell lecture-cell-en lecture-cell-last lecture-cell-live">
                  {!stacked && liveLabel}
                  {interim.trim() ? (
                    <div lang="en" style={{ fontSize }} className="caption-text-ltr font-semibold italic opacity-75">
                      <CaptionText color={ENGLISH_CAPTION_COLOR} isDark={isDark}>
                        {interim}
                      </CaptionText>
                    </div>
                  ) : (
                    <small dir="ltr" lang={page.lang} className="conversation-pulse">
                      {t('translating')}
                    </small>
                  )}
                </div>,
                selectedLangs.map((code, langIndex) => {
                  const lang = LANGUAGE_MAP[code];
                  const color = languageCaptionColor(langIndex);
                  const liveText = liveTranslations[code];
                  return (
                    <div key={`live-${code}`} className="lecture-cell lecture-cell-live" dir={lang.dir} lang={code}>
                      {stacked && langIndex === 0 && liveLabel}
                      {liveText ? (
                        <div
                          style={{ fontSize }}
                          className={`font-semibold italic opacity-75 ${
                            lang.dir === 'rtl' ? 'caption-text-rtl' : 'caption-text-ltr'
                          }`}
                        >
                          <CaptionText color={color} isDark={isDark}>
                            {liveText}
                          </CaptionText>
                        </div>
                      ) : (
                        <small dir="ltr" lang={page.lang} className="conversation-pulse">
                          {t('translating')}
                        </small>
                      )}
                    </div>
                  );
                })
              )}
            </>
          )}
        </div>
      </div>

      {hasNewContent && (
        <button
          type="button"
          className="conversation-new"
          onClick={() => {
            followingRef.current = true;
            if (scrollerRef.current) {
              scrollerRef.current.scrollTop = scrollerRef.current.scrollHeight;
            }
            setHasNewContent(false);
          }}
        >
          ↓ {t('jumpToLatest')}
        </button>
      )}

      <footer>
        <div
          role="status"
          className={`conversation-listening ${isListening ? 'conversation-pulse' : ''}`}
          style={{ color: isListening ? (isDark ? ENGLISH_CAPTION_COLOR : '#0F172A') : undefined }}
        >
          {onAddLine
            ? isListening
              ? spokenLang
                ? ui('lectureTranscript.listeningContinuouslyInLanguage', {
                    language: languageName(spokenLang, { label: true }),
                  })
                : ui('lectureTranscript.listeningContinuouslyInEnglish')
              : ui('lectureTranscript.lectureStopped')
            : isListening
              ? t('teacherSpeaking')
              : t('waitingToResume')}{' '}
          {isListening && onAddLine && <small>🎙 {speechLocal ? 'local' : 'cloud'}</small>}
        </div>
        {onAddLine && (
          <details>
            <summary>{ui('lectureTranscript.typeALine')}</summary>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!typedLine.trim()) return;
                onAddLine(typedLine);
                setTypedLine('');
              }}
            >
              <input
                aria-label={ui('lectureTranscript.lectureLineText')}
                value={typedLine}
                onChange={(e) => setTypedLine(e.target.value)}
                placeholder={ui('lectureTranscript.typeAnEnglishSentenceTo')}
              />
              <button type="submit" disabled={!typedLine.trim()}>
                {ui('lectureTranscript.send')}
              </button>
            </form>
          </details>
        )}
      </footer>
    </>
  );
}
