import React from 'react';
import { ui } from './i18n/ui';

// High-visibility caption palette, in the spirit of broadcast subtitles.
// English is always white; translations take colors in the order their languages
// were selected. Blue, yellow and pink stay distinguishable for the common forms of
// color blindness, and every language is also labeled, so color is never the only cue.
export const ENGLISH_CAPTION_COLOR = '#FFFFFF';
/**
 * English the teacher corrected after it was spoken: warm orange, kept apart from the second
 * language's caption yellow. Light pages put captions on a black highlight, so it reads in both themes.
 */
export const EDITED_CAPTION_COLOR = '#FB923C';
/** English caption color for a line, marking teacher corrections. */
export const englishCaptionColor = (edited?: boolean): string =>
  edited ? EDITED_CAPTION_COLOR : ENGLISH_CAPTION_COLOR;
export const LANGUAGE_CAPTION_COLORS = [
  '#38BDF8', // 1st language: sky blue (the app's accent)
  '#FDE047', // 2nd language: classic caption yellow
  '#F472B6', // 3rd language: bright pink
  '#4ADE80', // spare: bright green
] as const;

/** Caption color for the language at `index` in the selected list. */
export const languageCaptionColor = (index: number): string =>
  LANGUAGE_CAPTION_COLORS[
    ((index % LANGUAGE_CAPTION_COLORS.length) + LANGUAGE_CAPTION_COLORS.length) % LANGUAGE_CAPTION_COLORS.length
  ];

/**
 * Style for caption text. On a dark background the color is used as-is. On a light
 * background these bright colors would wash out, so the text sits on a black
 * highlight, like broadcast captions, and keeps the same color in both themes.
 */
export function captionTextStyle(color: string, isDark: boolean): React.CSSProperties {
  if (isDark) return { color };
  return {
    color,
    backgroundColor: '#000000',
    padding: ui('captionColors.n004em028em'),
    borderRadius: '0.18em',
    boxDecorationBreak: 'clone',
    WebkitBoxDecorationBreak: 'clone',
  };
}

/**
 * Wraps the words inside a highlighted span. Positioned text paints above every highlight, so when
 * a caption wraps, the next line's black highlight cannot cover marks that hang below this one
 * (the dots under Arabic ي and ج, for example, which change the letter).
 */
export const CaptionGlyphs: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span style={{ position: 'relative', overflowWrap: 'anywhere' }}>{children}</span>
);

/** Inline caption text in a palette color (wrap inside the block that sets size and layout). */
export const CaptionText: React.FC<{
  color: string;
  isDark: boolean;
  children: React.ReactNode;
}> = ({ color, isDark, children }) => (
  <span style={captionTextStyle(color, isDark)}>
    <CaptionGlyphs>{children}</CaptionGlyphs>
  </span>
);

/** Small color dot used next to language names so headers match their caption color. */
export const CaptionSwatch: React.FC<{ color: string }> = ({ color }) => (
  <span
    aria-hidden="true"
    className="inline-block w-3 h-3 rounded-full ring-1 ring-black/40 shrink-0"
    style={{ backgroundColor: color }}
  />
);

/**
 * Small "edited" tag on a corrected line, so color is never the only cue. It sits on the page
 * background, so it takes a dark amber in light theme and a bright yellow in dark theme.
 */
export const EditedBadge: React.FC<{ label?: string; title?: string }> = ({
  label = 'edited',
  title = ui('captionColors.correctedAfterItWasSpoken'),
}) => (
  <span
    title={title}
    className="oh-edited-badge inline-block px-1.5 rounded-[2px] text-[11px] font-semibold uppercase tracking-[0.06em] bg-amber-100 text-amber-800 dark:bg-yellow-400/15 dark:text-yellow-300"
  >
    ✎ {label}
  </span>
);
