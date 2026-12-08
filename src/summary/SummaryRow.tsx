import type { ReactNode } from 'react';
import { Sparkles } from 'lucide-react';
import { LANGUAGE_MAP } from '../constants';
import { ENGLISH_PAGE, type PageText } from '../rooms/pageText';
import type { LanguageCode } from '../types';
import { summaryPoints, type LectureSummary } from './protocol';
import { ui } from '../i18n/ui';

interface SummaryRowProps {
  summary: LectureSummary | null;
  selectedLangs: LanguageCode[];
  /** Languages whose summary translation failed */
  failedLangs?: Partial<Record<LanguageCode, boolean>>;
  fontSize: number;
  /** Translations above the English, as the student page does on a phone */
  stacked: boolean;
  page?: PageText;
  /** Teacher pages: shown while the summary is being written */
  writing?: boolean;
  /** Teacher pages: "out of date", Make again and Remove */
  teacherNote?: ReactNode;
}

function Points({ text, lang, dir }: { text: string; lang: string; dir?: 'ltr' | 'rtl' }) {
  return (
    <ul className="lecture-summary-points" lang={lang} dir={dir}>
      {summaryPoints(text).map((point, index) => (
        <li key={index}>{point}</li>
      ))}
    </ul>
  );
}

/**
 * The lecture's AI summary, as the first row of the transcript. Its own color and label say it
 * was written afterwards, so nobody reads it as the teacher's opening words.
 */
export function SummaryRow({
  summary,
  selectedLangs,
  failedLangs = {},
  fontSize,
  stacked,
  page = ENGLISH_PAGE,
  writing = false,
  teacherNote,
}: SummaryRowProps) {
  if (!summary && !writing) return null;
  const { t } = page;
  const size = Math.max(15, Math.round(fontSize * 0.6));
  const label = (
    <div className="lecture-summary-label" dir="ltr" lang={page.lang}>
      <Sparkles size={13} aria-hidden="true" />
      <strong>{t('summaryLabel')}</strong>
      <span>{t('summaryNotSaid')}</span>
    </div>
  );
  const english = (
    <div className="lecture-cell lecture-cell-summary lecture-cell-last" style={{ fontSize: size }}>
      {!stacked && label}
      {summary ? (
        <Points text={summary.english} lang="en" />
      ) : (
        <p className="conversation-pulse lecture-summary-writing">{ui('summaryRow.writingASummaryOfThe')}</p>
      )}
      {teacherNote}
    </div>
  );
  const translations = selectedLangs.map((code, index) => {
    const lang = LANGUAGE_MAP[code];
    const translated = summary?.translations[code];
    return (
      <div
        key={`summary-${code}`}
        className="lecture-cell lecture-cell-summary"
        style={{ fontSize: size }}
        dir={lang.dir}
        lang={code}
      >
        {stacked && index === 0 && label}
        {!summary ? null : translated ? (
          <Points text={translated} lang={code} dir={lang.dir} />
        ) : failedLangs[code] ? (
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
  });
  return (
    // Grid cells, like every other row of the transcript
    <>
      {stacked ? (
        <>
          {translations}
          {english}
        </>
      ) : (
        <>
          {english}
          {translations}
        </>
      )}
    </>
  );
}
