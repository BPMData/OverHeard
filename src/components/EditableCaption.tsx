import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ui, uiRich } from '../i18n/ui';

/** Font size of the correction box, whatever size the caption itself is shown at. */
export const EDITOR_FONT_PX = 18;

interface EditableCaptionProps {
  /** The English as it stands; the editor starts from this. */
  text: string;
  /**
   * Saves a correction. Without it the caption is read-only (student pages never pass one).
   * The handler in place when editing starts is the one that saves, so a newer line arriving
   * meanwhile cannot receive the correction.
   */
  onSave?: (text: string) => void;
  /**
   * Teacher pages that can delete a whole line: saving an empty correction calls this instead of
   * changing nothing. Like `onSave`, the handler in place when editing starts is the one called.
   */
  onDelete?: () => void;
  /** Called with true when editing starts and false when it ends, e.g. to pause the microphone. */
  onEditingChange?: (editing: boolean) => void;
  /** The caption as normally shown. */
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/**
 * Teacher click-to-correct for an English caption. Click (or Enter) opens a text box; Enter or
 * clicking away saves, Escape cancels, Shift+Enter is a new line. Saving unchanged or empty text
 * changes nothing.
 */
export function EditableCaption({
  text,
  onSave,
  onDelete,
  onEditingChange,
  children,
  className,
  style,
}: EditableCaptionProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const saveRef = useRef<((text: string) => void) | undefined>(undefined);
  const deleteRef = useRef<(() => void) | undefined>(undefined);
  const doneRef = useRef(true);
  const editingChangeRef = useRef(onEditingChange);
  editingChangeRef.current = onEditingChange;
  // Closed mid-edit (mode switch, pop-out closed): end the edit so the microphone resumes
  useEffect(
    () => () => {
      if (!doneRef.current) editingChangeRef.current?.(false);
    },
    []
  );

  const begin = () => {
    if (!onSave) return;
    saveRef.current = onSave;
    deleteRef.current = onDelete;
    doneRef.current = false;
    setDraft(text);
    onEditingChange?.(true);
  };
  const finish = (save: boolean) => {
    // Enter and the blur that follows both arrive here; act once
    if (doneRef.current) return;
    doneRef.current = true;
    const next = (draft ?? '').replace(/\s+/g, ' ').trim();
    if (save && next && next !== text.trim()) saveRef.current?.(next);
    setDraft(null);
    onEditingChange?.(false);
    // After the edit has ended, so the microphone is not held paused behind a confirm dialog
    if (save && !next) deleteRef.current?.();
  };

  if (draft !== null) {
    // Captions are sized to read from across the room; editing happens at the desk, so the box
    // uses a desk-sized font and shows the whole line at once
    return (
      <span className="block">
        <textarea
          aria-label={ui('editableCaption.correctThisEnglishLine')}
          autoFocus
          value={draft}
          rows={Math.min(8, Math.max(3, Math.ceil(draft.length / 48)))}
          maxLength={500}
          spellCheck
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => finish(true)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Escape') {
              e.preventDefault();
              finish(false);
            } else if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              finish(true);
            }
          }}
          style={{ fontSize: EDITOR_FONT_PX, lineHeight: 1.45, ...style }}
          className={`oh-caption-editor block w-full resize-y select-text rounded-[2px] border-2 border-amber-500 bg-white text-[#0F172A] dark:bg-[#0B1220] dark:text-[#F8FAFC] px-2 py-1.5 font-normal not-italic tracking-normal outline-none ${className ?? ''}`}
        />
        <span className="block pt-1 text-xs font-normal not-italic tracking-normal text-[#64748B] dark:text-[#94A3B8]">
          {ui('editableCaption.enterToSaveEscTo')}
          {onDelete && ` · ${ui('editableCaption.emptyItToDelete')}`}
        </span>
      </span>
    );
  }

  if (!onSave) return <>{children}</>;

  return (
    <span
      role="button"
      tabIndex={0}
      title={ui('editableCaption.clickToCorrectThisLine')}
      aria-label={ui('editableCaption.correctLineText', { text })}
      onClick={begin}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (!e.repeat) begin();
        }
      }}
      className="oh-caption-editable cursor-text rounded-[2px] hover:outline hover:outline-2 hover:outline-dashed hover:outline-amber-500/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-500"
    >
      {children}
    </span>
  );
}

const blipContexts = new WeakMap<Window, AudioContext>();

/** A very quiet, short falling "nope" blip, played in the window that was clicked (the pop-out has its own). */
function playRefusalBlip(win: Window | null) {
  const Ctor = (win as (Window & { AudioContext?: typeof AudioContext }) | null)?.AudioContext;
  if (!win || !Ctor) return;
  try {
    let ctx = blipContexts.get(win);
    if (!ctx) {
      ctx = new Ctor();
      blipContexts.set(win, ctx);
    }
    void ctx.resume();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(330, now);
    osc.frequency.exponentialRampToValueAtTime(196, now + 0.09);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.035, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  } catch {
    // No audio here; the shake and the cursor still say it
  }
}

/**
 * A translation on a page where the English can be corrected. Translations follow the English,
 * so they are not editable: hovering shows a not-allowed cursor, and a click gives a small shake
 * and a quiet blip. With `active` false (student pages) it renders the caption unchanged.
 */
export function ReadOnlyCaption({ active, children }: { active: boolean; children: ReactNode }) {
  const [shaking, setShaking] = useState(false);
  if (!active) return <>{children}</>;
  return (
    <span
      title={ui('editableCaption.translationsFollowTheEnglishClick')}
      className={`oh-read-only-caption${shaking ? ' oh-no-edit-shake' : ''}`}
      onClick={(e) => {
        const win = e.currentTarget.ownerDocument.defaultView;
        // Selecting text to copy it is fine; only a plain click is refused
        if (win?.getSelection()?.toString()) return;
        playRefusalBlip(win);
        setShaking(false);
        win?.requestAnimationFrame(() => setShaking(true));
      }}
      onAnimationEnd={() => setShaking(false)}
    >
      {children}
    </span>
  );
}
