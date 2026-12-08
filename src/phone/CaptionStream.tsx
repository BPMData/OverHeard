import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CaptionText } from '../captionColors';
import { ENGLISH_PAGE, type PageText } from '../rooms/pageText';
import { usePinchFontSize } from './usePinchFontSize';
import { ui } from '../i18n/ui';

export interface StreamText {
  text: string;
  lang: string;
  dir?: 'ltr' | 'rtl';
  color: string;
}

export interface StreamLine {
  id: string;
  /** The big line: usually the translation */
  main: StreamText | null;
  /** The small line under it: usually the English that was said */
  sub?: StreamText | null;
  /** Shown in place of `main` while it is missing */
  pending?: 'translating' | 'error';
  /** Accessible name for tapping the line, e.g. "Read this line aloud" */
  tapLabel?: string;
  onTap?: () => void;
}

interface CaptionStreamProps {
  lines: StreamLine[];
  live?: StreamLine | null;
  fontSize: number;
  onFontSize: (size: number) => void;
  isDark: boolean;
  empty: ReactNode;
  /** The line being read aloud */
  activeId?: string | null;
  label?: string;
  page?: PageText;
  /** Buttons under a finished line (not the live one), e.g. the Ask AI study buttons */
  lineActions?: (lineId: string) => ReactNode;
}

function Text({
  part,
  size,
  isDark,
  className,
}: {
  part: StreamText;
  size: number;
  isDark: boolean;
  className: string;
}) {
  return (
    <div
      className={part.dir === 'rtl' ? `${className} caption-text-rtl` : className}
      dir={part.dir ?? 'ltr'}
      lang={part.lang}
      style={{ fontSize: size }}
    >
      <CaptionText color={part.color} isDark={isDark}>
        {part.text}
      </CaptionText>
    </div>
  );
}

/**
 * The whole phone screen is captions: big text, newest line at the bottom, following along
 * until the reader scrolls up. Pinch to change the size.
 */
export function CaptionStream({
  lines,
  live,
  fontSize,
  onFontSize,
  isDark,
  empty,
  activeId,
  label = ui('captionStream.captions'),
  page = ENGLISH_PAGE,
  lineActions,
}: CaptionStreamProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const [behind, setBehind] = useState(false);
  const pinch = usePinchFontSize(fontSize, onFontSize);
  const subSize = Math.max(14, Math.round(fontSize * 0.5));

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (following.current) el.scrollTop = el.scrollHeight;
    else setBehind(true);
  }, [lines, live, fontSize]);

  const renderLine = (line: StreamLine, isLive: boolean) => {
    const body = (
      <>
        {line.main ? (
          <Text part={line.main} size={fontSize} isDark={isDark} className="oh-stream-main" />
        ) : (
          <div className={`oh-stream-pending${line.pending === 'error' ? ' is-error' : ' conversation-pulse'}`}>
            {line.pending === 'error' ? page.t('lineUnavailable') : page.t('translating')}
          </div>
        )}
        {line.sub && <Text part={line.sub} size={subSize} isDark={isDark} className="oh-stream-sub" />}
      </>
    );
    const className = `oh-stream-line${isLive ? ' is-live' : ''}${activeId === line.id ? ' is-reading' : ''}`;
    const element = line.onTap ? (
      <button
        key={line.id}
        type="button"
        className={className}
        aria-label={line.tapLabel ? `${line.tapLabel}: ${line.main?.text ?? line.sub?.text ?? ''}` : undefined}
        onClick={line.onTap}
      >
        {body}
      </button>
    ) : (
      <div key={line.id} className={className}>
        {body}
      </div>
    );
    // Beside the line, not inside it: a tappable line is itself a button
    const actions = !isLive && lineActions?.(line.id);
    return actions ? (
      <div key={line.id} className="oh-stream-item">
        {element}
        {actions}
      </div>
    ) : (
      element
    );
  };

  return (
    <div className="oh-stream-wrap">
      <div
        ref={scroller}
        className="oh-stream"
        role="log"
        aria-label={label}
        aria-live="polite"
        onScroll={() => {
          const el = scroller.current!;
          following.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
          if (following.current) setBehind(false);
        }}
        {...pinch}
      >
        <div className="oh-stream-spacer" />
        {lines.length === 0 && !live ? <div className="oh-stream-empty">{empty}</div> : null}
        {lines.map((line) => renderLine(line, false))}
        {live && renderLine(live, true)}
      </div>
      {behind && (
        <button
          type="button"
          className="oh-stream-latest"
          onClick={() => {
            following.current = true;
            setBehind(false);
            if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
          }}
        >
          ↓ {page.t('latest')}
        </button>
      )}
    </div>
  );
}
