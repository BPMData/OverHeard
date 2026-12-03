import { useEffect, useRef, useState } from 'react';
import { Link2, Presentation, X } from 'lucide-react';
import { MAX_ROOM_ALIASES, type RoomAlias, type StudentLimit } from './protocol';
import { studentRoomUrl } from './roomLink';

/** Teacher-facing names for what a student link allows */
export const LIMIT_LABELS: Record<StudentLimit, string> = {
  full: 'Full support',
  'listen-english': 'English audio only',
  'english-only': 'English only',
};
const LIMIT_HINTS: Record<StudentLimit, string> = {
  full: 'Captions in their language, read aloud in their language',
  'listen-english': 'Captions in their language, but read aloud only in English',
  'english-only': 'English captions and English audio; no translation',
};

/** A free code for a new link: `<room>-esl3` first, then numbered ones. Never past 40 characters. */
export function suggestAliasCode(roomCode: string, taken: readonly string[]): string {
  const names = ['esl3', 'esl2', 'esl1', 'eng', ...Array.from({ length: 9 }, (_, i) => `link${i + 2}`)];
  for (const suffix of names) {
    const candidate = `${roomCode.slice(0, 39 - suffix.length).replace(/-+$/, '')}-${suffix}`;
    if (!taken.includes(candidate)) return candidate;
  }
  return '';
}

/**
 * Extra join links for the live room, each with a limit (e.g. ESL3: English audio only).
 * Students on every link see the same live captions; nothing else changes for the teacher.
 */
export function StudentLinks({
  roomCode,
  aliases,
  status,
  shortBase,
  onAdd,
  onRemove,
  onShowJoin,
}: {
  roomCode: string;
  aliases: RoomAlias[];
  status: string;
  shortBase: string | null;
  onAdd: (code: string, limit: StudentLimit) => Promise<boolean>;
  onRemove: (code: string) => void;
  onShowJoin: (code: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [limit, setLimit] = useState<StudentLimit>('listen-english');
  const [adding, setAdding] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const taken = aliases.map((alias) => alias.code);
  const full = aliases.length >= MAX_ROOM_ALIASES;

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const openPanel = () => {
    if (!open) setCode(suggestAliasCode(roomCode, taken));
    setOpen((value) => !value);
  };

  return (
    <div className="room-setup-anchor" ref={rootRef}>
      <button
        type="button"
        className={`inline-flex items-center gap-1.5${open ? ' is-open' : ''}`}
        aria-expanded={open}
        title="Extra join links for this room, e.g. one for ESL3 that reads aloud only in English"
        onClick={openPanel}
      >
        <Link2 size={14} aria-hidden="true" />
        <span>Student links{aliases.length > 0 ? ` (${aliases.length})` : ''}</span>
      </button>
      {open && (
        <div className="room-setup-panel room-links-panel" role="dialog" aria-label="Student links">
          <button
            type="button"
            className="room-setup-close"
            aria-label="Close student links"
            title="Close"
            onClick={() => setOpen(false)}
          >
            <X size={16} aria-hidden="true" />
          </button>
          <p className="room-links-hint">
            Extra links to this room for different groups. Everyone sees the same live captions.{' '}
            <strong>{roomCode}</strong> keeps full support.
          </p>
          {aliases.length > 0 && (
            <ul className="room-links-list">
              {aliases.map((alias) => (
                <li key={alias.code}>
                  <span className="room-links-code" title={LIMIT_HINTS[alias.limit]}>
                    <strong>{alias.code}</strong>
                    <small>{LIMIT_LABELS[alias.limit]}</small>
                  </span>
                  <button
                    type="button"
                    aria-label={`Copy link for ${alias.code}`}
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(studentRoomUrl(alias.code, shortBase));
                        setCopied(alias.code);
                      } catch {
                        setCopied(null);
                      }
                    }}
                  >
                    {copied === alias.code ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    aria-label={`Show join info for ${alias.code}`}
                    title="Show join info"
                    onClick={() => {
                      setOpen(false);
                      onShowJoin(alias.code);
                    }}
                  >
                    <Presentation size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove link ${alias.code}`}
                    title="Remove this link (students on it are disconnected)"
                    onClick={() => onRemove(alias.code)}
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {full ? (
            <small>A room can have up to {MAX_ROOM_ALIASES} extra links.</small>
          ) : (
            <form
              className="room-links-add"
              autoComplete="off"
              onSubmit={async (event) => {
                event.preventDefault();
                setAdding(true);
                const ok = await onAdd(code, limit);
                setAdding(false);
                if (ok) setCode(suggestAliasCode(roomCode, [...taken, code.trim().toLowerCase()]));
              }}
            >
              <label className="room-setup-field">
                <span>New link code</span>
                <input
                  aria-label="New student link code"
                  value={code}
                  maxLength={40}
                  onChange={(event) => setCode(event.target.value)}
                />
              </label>
              <label className="room-setup-field" title={LIMIT_HINTS[limit]}>
                <span>Students on this link get</span>
                <select
                  aria-label="Student link limit"
                  value={limit}
                  onChange={(event) => setLimit(event.target.value as StudentLimit)}
                >
                  {(['listen-english', 'english-only', 'full'] as const).map((value) => (
                    <option key={value} value={value} title={LIMIT_HINTS[value]}>
                      {LIMIT_LABELS[value]}
                    </option>
                  ))}
                </select>
              </label>
              <small className="room-links-hint">{LIMIT_HINTS[limit]}.</small>
              <button type="submit" className="room-setup-submit" disabled={adding || !code.trim()}>
                Add a student link
              </button>
            </form>
          )}
          {status && (
            <small role="alert" className="conversation-error">
              {status}
            </small>
          )}
        </div>
      )}
    </div>
  );
}
