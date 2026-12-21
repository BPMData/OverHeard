import type { CaptionSegment, LanguageCode } from '../types';
import type { useColumnPlayback } from '../captions/useColumnPlayback';
import { LANGUAGE_MAP } from '../constants';
import {
  CaptionSwatch,
  CaptionText,
  EditedBadge,
  ENGLISH_CAPTION_COLOR,
  englishCaptionColor,
  languageCaptionColor,
} from '../captionColors';
import { EditableCaption, ReadOnlyCaption } from '../components/EditableCaption';
import { History, Square, Volume2 } from 'lucide-react';
import { ui, uiLanguage, uiRich } from '../i18n/ui';
import { languageName, uiDirection } from '../i18n/uiLanguage';

interface ColumnsViewProps {
  selectedLangs: LanguageCode[];
  isListening: boolean;
  isDark: boolean;
  showPreviousLine: boolean;
  fontSize: number;
  currentSegment: CaptionSegment | null;
  previousSegment: CaptionSegment | null;
  liveTranslations: Partial<Record<string, string>>;
  /** The words still being said, in the speaker's language */
  interimTranscript: string;
  /** Their English, when the speaker talks another language (defaults to `interimTranscript`) */
  liveEnglish?: string;
  /** The language the speaker talks in, when it isn't English */
  spokenLang?: LanguageCode | null;
  columnPlayback: ReturnType<typeof useColumnPlayback>['columnPlayback'];
  speakColumnTranslation: (code: LanguageCode, text: string) => void;
  stopColumnPlayback: () => void;
  /** Click an English line to correct it */
  onEditSegment?: (segmentId: number, text: string) => void;
  onEditingChange?: (editing: boolean) => void;
}

export function ColumnsView({
  selectedLangs,
  isListening,
  isDark,
  showPreviousLine,
  fontSize,
  currentSegment,
  previousSegment,
  liveTranslations,
  interimTranscript,
  liveEnglish = interimTranscript,
  spokenLang = null,
  columnPlayback,
  speakColumnTranslation,
  stopColumnPlayback,
  onEditSegment,
  onEditingChange,
}: ColumnsViewProps) {
  // A line heard in another language can be corrected once its English is back
  const saveFor = (segment: CaptionSegment) =>
    onEditSegment && segment.english ? (text: string) => onEditSegment(segment.id, text) : undefined;
  const speaking = interimTranscript.trim().length > 0;
  // The newest line heard in another language, or the language being spoken now
  const heardLang = spokenLang ?? currentSegment?.heard?.lang ?? null;
  const pendingEnglish = (
    <span className="animate-pulse text-[#64748B] dark:text-[#94A3B8]">{ui('columnsView.translating')}</span>
  );
  const previousFontSize = Math.max(16, Math.round(fontSize * 0.68));
  // No translation languages: English alone fills the screen
  const gridColsClass =
    selectedLangs.length === 0
      ? 'grid-cols-1'
      : selectedLangs.length === 1
        ? 'grid-cols-1 lg:grid-cols-2'
        : selectedLangs.length === 2
          ? 'grid-cols-1 lg:grid-cols-3'
          : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-4';

  return (
    <main className="flex-1 p-4 lg:p-6 flex flex-col">
      <div className={`flex-1 grid ${gridColsClass} gap-4 lg:gap-6 items-stretch`}>
        {/* Column 0: English Source Column */}
        <section
          aria-label={ui('columnsView.englishCaptions')}
          className="flex flex-col rounded-[3px] border border-[#CBD5E1] dark:border-[#243044] bg-white dark:bg-[#111827] overflow-hidden"
        >
          <div className="oh-panel-header flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-5 py-3 border-b border-[#CBD5E1] dark:border-[#243044] bg-[#F1F5F9] dark:bg-[#162033]">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
              <span className="text-base font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
                {ui('columnsView.english')}
              </span>
              <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                {heardLang
                  ? ui('columnsView.translatedFromLanguage', { language: languageName(heardLang, { label: true }) })
                  : ui('columnsView.enUsTeacher')}
              </span>
            </div>
            {currentSegment && (
              <span className="flex items-center gap-2 ms-auto text-xs font-mono text-[#64748B] dark:text-[#94A3B8]">
                {currentSegment.edited && <EditedBadge />}#{currentSegment.id} · {currentSegment.timestamp}
              </span>
            )}
          </div>

          <div className="flex-1 flex flex-col justify-between p-6 lg:p-8 gap-6">
            {/* Previous Line (0.68x font size, muted, above hairline divider) */}
            {showPreviousLine && (
              <div className="border-b border-[#E2E8F0] dark:border-[#1E293B] pb-5 min-h-[4.5rem] flex flex-col justify-end">
                <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#64748B] dark:text-[#94A3B8] mb-1.5">
                  {ui('columnsView.previousLine')}
                </div>
                {previousSegment ? (
                  <p
                    style={{ fontSize: `${previousFontSize}px` }}
                    className={`font-medium caption-text-ltr wrap-anywhere transition-all ${
                      previousSegment.edited
                        ? 'text-amber-700 dark:text-orange-300'
                        : 'text-[#64748B] dark:text-[#94A3B8]'
                    }`}
                  >
                    <EditableCaption
                      text={previousSegment.english}
                      onSave={saveFor(previousSegment)}
                      onEditingChange={onEditingChange}
                    >
                      {previousSegment.english || pendingEnglish}
                    </EditableCaption>
                  </p>
                ) : (
                  <p className="text-sm text-slate-500 dark:text-slate-400 italic">
                    {ui('columnsView.noPrecedingSentenceYet')}
                  </p>
                )}
              </div>
            )}

            {/* Current Line + Dimmed Live Interim Speech */}
            <div className="flex-1 flex flex-col justify-center space-y-4">
              {currentSegment ? (
                <div style={{ fontSize: `${fontSize}px` }} className="font-bold caption-text-ltr tracking-tight">
                  <EditableCaption
                    text={currentSegment.english}
                    onSave={saveFor(currentSegment)}
                    onEditingChange={onEditingChange}
                  >
                    <CaptionText color={englishCaptionColor(currentSegment.edited)} isDark={isDark}>
                      {currentSegment.english || pendingEnglish}
                    </CaptionText>
                  </EditableCaption>
                </div>
              ) : (
                !speaking && (
                  <div className="space-y-2">
                    <p
                      style={{ fontSize: `${Math.max(22, Math.round(fontSize * 0.78))}px` }}
                      className="font-semibold text-[#64748B] dark:text-[#94A3B8]"
                    >
                      {isListening
                        ? spokenLang
                          ? ui('columnsView.listeningSpeakNaturallyInLanguage', {
                              language: languageName(spokenLang, { label: true }),
                            })
                          : ui('columnsView.listeningSpeakNaturallyInEnglish')
                        : ui('columnsView.pressStartListeningOrSpacebar')}
                    </p>
                    <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8]">
                      {uiRich('columnsView.wantToTestSilentlyFirst', {}, [<strong>{null}</strong>])}
                    </p>
                  </div>
                )
              )}

              {/* Live Interim Speech (dimmed) */}
              {speaking && (
                <div className="pt-2">
                  <span className="inline-block text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5843A5] dark:text-[#C4B5FD] mb-1">
                    {ui('columnsView.speakingLive')}
                  </span>
                  <p style={{ fontSize: `${fontSize}px` }} className="font-semibold italic opacity-70 caption-text-ltr">
                    {liveEnglish.trim() ? (
                      <CaptionText color={ENGLISH_CAPTION_COLOR} isDark={isDark}>
                        {liveEnglish}
                      </CaptionText>
                    ) : (
                      pendingEnglish
                    )}
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Target Language Columns (up to 3) */}
        {selectedLangs.map((code, langIndex) => {
          const lang = LANGUAGE_MAP[code];
          const isRtl = lang.dir === 'rtl';
          const captionColor = languageCaptionColor(langIndex);
          const prevText = previousSegment?.translations[code];
          const currText = currentSegment?.translations[code];
          const isTranslating = currentSegment?.status === 'translating' && !currText;
          const isUnavailable = currText === 'translation unavailable';
          const canPlay = Boolean(currText && !isTranslating && !isUnavailable);
          const isThisColActive = columnPlayback?.code === code;

          return (
            <section
              key={code}
              aria-label={ui('columnsView.nameTranslation', { name: languageName(lang.code) })}
              className="flex flex-col rounded-[3px] border border-[#CBD5E1] dark:border-[#243044] bg-white dark:bg-[#111827] overflow-hidden"
            >
              <div className="oh-panel-header flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-5 py-3 border-b border-[#CBD5E1] dark:border-[#243044] bg-[#F1F5F9] dark:bg-[#162033]">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
                  <CaptionSwatch color={captionColor} />
                  <span className="text-base font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
                    {languageName(lang.code, { label: true })}
                  </span>
                  <span dir={lang.dir} lang={lang.code} className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                    {lang.nativeName}
                    {isRtl ? ` · ${ui('columnsView.rtl')}` : ''}
                  </span>
                </div>
                <div className="flex items-center gap-2 ms-auto shrink-0">
                  <button
                    type="button"
                    disabled={!canPlay && !isThisColActive}
                    onClick={() => {
                      if (isThisColActive) stopColumnPlayback();
                      else if (currText) speakColumnTranslation(code, currText);
                    }}
                    aria-label={
                      isThisColActive
                        ? ui('columnsView.stopReadingNameTranslation', { name: languageName(lang.code) })
                        : ui('columnsView.readNameTranslationAloud', { name: languageName(lang.code) })
                    }
                    title={
                      isThisColActive
                        ? ui('columnsView.stopReading')
                        : canPlay
                          ? ui('columnsView.readNameTranslationAloud', { name: languageName(lang.code) })
                          : ui('columnsView.translationAppearsHereAfterA')
                    }
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-[2px] text-xs font-semibold whitespace-nowrap border transition-colors ${
                      isThisColActive
                        ? 'oh-btn-primary border-[#443180] bg-[#5843A5] text-white dark:border-[#A78BFA] dark:bg-[#5843A5]'
                        : 'oh-btn border-[#CBD5E1] dark:border-[#2B3952] bg-white dark:bg-[#111827] text-[#334155] dark:text-[#CBD5E1] hover:bg-[#EDF2F7] dark:hover:bg-[#1E293B] disabled:opacity-40 disabled:cursor-not-allowed'
                    }`}
                  >
                    {isThisColActive ? (
                      <>
                        <Square className="w-3 h-3" />
                        <span>
                          {columnPlayback.status === 'downloading' ? ui('columnsView.loading') : ui('columnsView.stop')}
                        </span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5 text-[#5843A5] dark:text-[#A78BFA]" />
                        <span>{ui('columnsView.play')}</span>
                      </>
                    )}
                  </button>
                  <span className="text-xs font-mono text-[#64748B] dark:text-[#94A3B8]">{code}</span>
                </div>
              </div>

              <div dir={lang.dir} lang={lang.code} className="flex-1 flex flex-col justify-between p-6 lg:p-8 gap-6">
                {/* Previous Translated Line */}
                {showPreviousLine && (
                  <div className="border-b border-[#E2E8F0] dark:border-[#1E293B] pb-5 min-h-[4.5rem] flex flex-col justify-end">
                    <div
                      dir={uiDirection()}
                      lang={uiLanguage()}
                      className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#64748B] dark:text-[#94A3B8] mb-1.5"
                    >
                      {ui('columnsView.previousLine')}
                    </div>
                    {previousSegment ? (
                      <p
                        style={{ fontSize: `${previousFontSize}px` }}
                        className={`font-medium wrap-anywhere text-[#64748B] dark:text-[#94A3B8] ${
                          isRtl ? 'caption-text-rtl' : 'caption-text-ltr'
                        }`}
                      >
                        {prevText ||
                          (previousSegment.status === 'translating' ? '…' : ui('columnsView.translationUnavailable'))}
                      </p>
                    ) : (
                      <p
                        dir={uiDirection()}
                        lang={uiLanguage()}
                        className="text-sm text-slate-500 dark:text-slate-400 italic"
                      >
                        {ui('columnsView.noPrecedingSentenceYet')}
                      </p>
                    )}
                  </div>
                )}

                {/* Current Translated Line */}
                <div className="flex-1 flex flex-col justify-center">
                  {currentSegment ? (
                    isTranslating ? (
                      <p
                        style={{ fontSize: `${Math.round(fontSize * 0.8)}px` }}
                        className="font-medium text-[#64748B] dark:text-[#94A3B8] animate-pulse"
                      >
                        {ui('columnsView.translating')}
                      </p>
                    ) : isUnavailable ? (
                      <p
                        dir={uiDirection()}
                        lang={uiLanguage()}
                        className="text-lg font-medium text-amber-600 dark:text-amber-400 italic"
                      >
                        {ui('columnsView.translationUnavailable')}
                      </p>
                    ) : (
                      <p
                        style={{ fontSize: `${fontSize}px` }}
                        className={`font-bold tracking-tight ${isRtl ? 'caption-text-rtl' : 'caption-text-ltr'}`}
                      >
                        <ReadOnlyCaption active={Boolean(onEditSegment)}>
                          <CaptionText color={captionColor} isDark={isDark}>
                            {currText}
                          </CaptionText>
                        </ReadOnlyCaption>
                      </p>
                    )
                  ) : (
                    <p dir={uiDirection()} lang={uiLanguage()} className="text-base text-slate-500 dark:text-slate-400">
                      {uiRich('columnsView.nameTranslationWillAppearHere', { name: languageName(lang.code) })}
                    </p>
                  )}

                  {/* Live translation of in-progress speech (dimmed, mirrors English interim) */}
                  {speaking && liveTranslations[code] && (
                    <p
                      style={{ fontSize: `${fontSize}px` }}
                      className={`pt-4 font-semibold italic opacity-70 ${
                        isRtl ? 'caption-text-rtl' : 'caption-text-ltr'
                      }`}
                    >
                      <CaptionText color={captionColor} isDark={isDark}>
                        {liveTranslations[code]}
                      </CaptionText>
                    </p>
                  )}
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </main>
  );
}
