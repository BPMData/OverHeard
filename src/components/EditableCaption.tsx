import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

interface EditableCaptionProps {
  /** The English as it stands; the editor starts from this. */
  text: string;
  /**
   * Saves a correction. Without it the caption is read-only (student pages never pass one).
   * The handler in place when editing starts is the one that saves, so a newer line arriving
   * meanwhile cannot receive the correction.
   */
  onSave?: (text: string) => void;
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
export function EditableCaption({ text, onSave, onEditingChange, children, className, style }: EditableCaptionProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const saveRef = useRef<((text: string) => void) | undefined>(undefined);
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
  };

  if (draft !== null) {
    return (
      <textarea
        aria-label="Correct this English line"
        autoFocus
        value={draft}
        rows={Math.min(6, Math.max(2, Math.ceil(draft.length / 60)))}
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
        style={style}
        className={`oh-caption-editor block w-full resize-y select-text rounded-[2px] border-2 border-amber-500 bg-white text-[#0F172A] dark:bg-[#0B1220] dark:text-[#F8FAFC] px-2 py-1 font-semibold leading-snug outline-none ${className ?? ''}`}
      />
    );
  }

  if (!onSave) return <>{children}</>;

  return (
    <span
      role="button"
      tabIndex={0}
      title="Click to correct this line"
      aria-label={`Correct line: ${text}`}
      onClick={begin}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          begin();
        }
      }}
      className="oh-caption-editable cursor-text rounded-[2px] hover:outline hover:outline-2 hover:outline-dashed hover:outline-amber-500/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-500"
    >
      {children}
    </span>
  );
}
