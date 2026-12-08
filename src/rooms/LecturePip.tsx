import { useEffect, useRef, useState } from 'react';
import { PictureInPicture2 } from 'lucide-react';
import { PipSubtitlePortal, MAX_PIP_LINES, pipHeightFor } from '../components/PipSubtitlePortal';
import { togglePipLine, visiblePipLines } from '../pipLines';
import { copyStylesInto } from '../pip/copyStyles';
import type { PipLayout, PipLine } from '../types';
import { ENGLISH_PAGE, type PageText } from './pageText';
import type { LectureState } from './protocol';
import { loadPipPrefs, savePipPrefs } from './studentPrefs';
import { ui, uiRich } from '../i18n/ui';

export function LecturePip({
  state,
  isDark,
  fontSize,
  onAdjustFont,
  active = true,
  prefsPrefix = 'overheard.lecturePip',
  page = ENGLISH_PAGE,
  onEditLine,
  onEditingChange,
}: {
  state: LectureState;
  isDark: boolean;
  fontSize: number;
  onAdjustFont: (delta: number) => void;
  active?: boolean;
  prefsPrefix?: string;
  page?: PageText;
  /** Teacher pop-out only: click the English line to correct it */
  onEditLine?: (id: string, text: string) => void;
  onEditingChange?: (editing: boolean) => void;
}) {
  const [pip, setPip] = useState<Window | null>(null);
  const windowRef = useRef<Window | null>(null);
  const [notice, setNotice] = useState<'popOutUnsupported' | 'popOutFailed' | null>(null);
  const [lines, setLines] = useState<PipLine[]>(() => loadPipPrefs(prefsPrefix).lines);
  const [layout, setLayout] = useState<PipLayout>(() => loadPipPrefs(prefsPrefix).layout);
  const visible = visiblePipLines(lines, state.selectedLangs, MAX_PIP_LINES);
  useEffect(() => savePipPrefs(prefsPrefix, { lines, layout }), [prefsPrefix, lines, layout]);
  useEffect(
    () => () => {
      windowRef.current?.close();
    },
    []
  );
  useEffect(() => {
    if (!active) windowRef.current?.close();
  }, [active]);
  useEffect(() => {
    pip?.document.documentElement.classList.toggle('dark', isDark);
  }, [pip, isDark]);
  const last = state.entries.at(-1);
  const currentSegment = last
    ? {
        id: last.timestamp,
        timestamp: String(last.timestamp),
        english: last.english,
        translations: Object.fromEntries(
          state.selectedLangs.map((code) => [
            code,
            last.translations[code] || (last.failedLangs[code] ? ui('lecturePip.translationUnavailable') : ''),
          ])
        ),
        status: 'translating' as const,
        edited: last.edited,
      }
    : null;
  const toggle = async () => {
    setNotice(null);
    if (pip && !pip.closed) {
      pip.close();
      return;
    }
    if (!window.documentPictureInPicture) {
      setNotice('popOutUnsupported');
      return;
    }
    try {
      const initialHeight = layout === 'columns' && visible.length > 1 ? pipHeightFor(1) : pipHeightFor(visible.length);
      const win = await window.documentPictureInPicture.requestWindow({ width: 820, height: initialHeight });
      copyStylesInto(win.document);
      win.document.title = ui('lecturePip.overheardLectureCaptions');
      win.document.body.style.margin = '0';
      win.document.documentElement.classList.toggle('dark', isDark);
      win.addEventListener('pagehide', () => {
        windowRef.current = null;
        setPip(null);
      });
      windowRef.current = win;
      setPip(win);
    } catch {
      setNotice('popOutFailed');
    }
  };
  return (
    <>
      <button
        type="button"
        className={`lecture-pip-btn${pip ? ' is-open' : ''}`}
        data-tour="pop-out"
        onClick={() => void toggle()}
        aria-label={pip ? page.t('closePopOut') : page.t('popOut')}
        title={page.t('popOutTip')}
      >
        <PictureInPicture2 size={14} aria-hidden="true" />
        <span>
          {pip ? (
            page.t('closePopOut')
          ) : page.lang !== 'en' ? (
            page.t('popOut')
          ) : (
            <>{uiRich('lecturePip.popOutLecture', {}, [<span className="oh-wide-only">{null}</span>])}</>
          )}
        </span>
      </button>
      {notice && <span role="alert">{page.t(notice)}</span>}
      <PipSubtitlePortal
        pipWindow={pip}
        onClosePip={() => pip?.close()}
        isDark={isDark}
        isListening={state.isListening}
        fontSize={fontSize}
        onAdjustFont={onAdjustFont}
        selectedLangs={state.selectedLangs}
        visibleLines={visible}
        onToggleLine={(line) => {
          const next = togglePipLine(visible, line, state.selectedLangs, MAX_PIP_LINES);
          if (next) setLines(next);
        }}
        layout={layout}
        onToggleLayout={() => setLayout((prev) => (prev === 'columns' ? 'stacked' : 'columns'))}
        currentSegment={currentSegment}
        interimTranscript={state.interim}
        liveTranslations={state.liveTranslations}
        page={page}
        onEditEnglish={onEditLine && last ? (text) => onEditLine(last.id, text) : undefined}
        onEditingChange={onEditingChange}
      />
    </>
  );
}
