import { useEffect, useRef, useState } from 'react';
import { Link2, Presentation, X } from 'lucide-react';
import { type RoomAlias, type StudentLimit } from './protocol';
import { studentRoomUrl } from './roomLink';
import { ui, uiPlural, uiRich } from '../i18n/ui';

/**
 * Extra links a teacher can make here: one per level (-esl1, -esl2, -esl3). The server allows
 * MAX_ROOM_ALIASES (5), kept for a possible future need, e.g. rooms translating from another language.
 */
export const MAX_PANEL_LINKS = 3;

/** Support levels, most support first: the order of the dropdown and of the suggested codes */
export const LIMIT_ORDER: readonly StudentLimit[] = ['full', 'listen-english', 'english-only'];

/** Teacher-facing names for what a student link allows */
export const limitLabel = (limit: StudentLimit): string =>
  ({
    full: ui('studentLinks.levelFull'),
    'listen-english': ui('studentLinks.levelListenEnglish'),
    'english-only': ui('studentLinks.levelEnglishOnly'),
  })[limit];
const limitHint = (limit: StudentLimit): string =>
  ({
    full: ui('studentLinks.levelFullHint'),
    'listen-english': ui('studentLinks.levelListenEnglishHint'),
    'english-only': ui('studentLinks.levelEnglishOnlyHint'),
  })[limit];
/** The suggested code ending for each level: Full is -esl1, English audio -esl2, English only -esl3 */
const LIMIT_SUFFIX: Record<StudentLimit, string> = {
  full: 'esl1',
  'listen-english': 'esl2',
  'english-only': 'esl3',
};

/**
 * A free code for a new link at this level: `<room>-esl1` for Full, `-esl2` for English audio,
 * `-esl3` for English only. A second link at a level gets `-esl1-2`, `-esl1-3`… Never past 40 characters.
 */
export function suggestAliasCode(roomCode: string, taken: readonly string[], limit: StudentLimit): string {
  const base = LIMIT_SUFFIX[limit];
  const suffixes = [base, ...Array.from({ length: 9 }, (_, i) => `${base}-${i + 2}`)];
  for (const suffix of suffixes) {
    const candidate = `${roomCode.slice(0, 39 - suffix.length).replace(/[-_]+$/, '')}-${suffix}`;
    if (candidate !== roomCode && !taken.includes(candidate)) return candidate;
  }
  return '';
}

/**
 * The level a new link most likely needs: the first one (most support first) that no link has yet,
 * so the links go -esl1, -esl2, -esl3 in turn even if one was deleted or made out of order.
 */
export function suggestLimit(aliases: readonly RoomAlias[]): StudentLimit {
  return LIMIT_ORDER.find((limit) => !aliases.some((alias) => alias.limit === limit)) ?? 'full';
}

/**
 * Join links for the live room: the room's own code (always full support, cannot be removed),
 * plus extra links each with a limit (e.g. -esl2: English audio with text translations).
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
  readersByLink,
}: {
  roomCode: string;
  aliases: RoomAlias[];
  status: string;
  shortBase: string | null;
  onAdd: (code: string, limit: StudentLimit) => Promise<boolean>;
  onRemove: (code: string) => void;
  onShowJoin: (code: string) => void;
  /** Student pages connected on each link now; missing until the first update after joining */
  readersByLink?: Record<string, number>;
}) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  // A code the teacher typed themselves is kept when they change the level; a suggested one follows it
  const [codeTyped, setCodeTyped] = useState(false);
  const [limit, setLimit] = useState<StudentLimit>('full');
  const [adding, setAdding] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const taken = aliases.map((alias) => alias.code);
  const full = aliases.length >= MAX_PANEL_LINKS;
  const connected = (linkCode: string) =>
    readersByLink && Object.hasOwn(readersByLink, linkCode)
      ? ` · ${uiPlural('studentLinks.connected', readersByLink[linkCode])}`
      : '';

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

  /** Pick the next level and fill in its code, e.g. after -esl1 is made, English audio and -esl2 */
  const suggestNext = (nextAliases: readonly RoomAlias[]) => {
    const nextLimit = suggestLimit(nextAliases);
    setLimit(nextLimit);
    setCode(
      suggestAliasCode(
        roomCode,
        nextAliases.map((alias) => alias.code),
        nextLimit
      )
    );
    setCodeTyped(false);
  };

  const openPanel = () => {
    if (!open) suggestNext(aliases);
    setOpen((value) => !value);
  };

  const copyLink = async (linkCode: string) => {
    try {
      await navigator.clipboard.writeText(studentRoomUrl(linkCode, shortBase));
      setCopied(linkCode);
    } catch {
      setCopied(null);
    }
  };

  const linkButtons = (linkCode: string) => (
    <>
      <button
        type="button"
        aria-label={ui('studentLinks.copyLinkForLinkcode', { linkCode })}
        onClick={() => void copyLink(linkCode)}
      >
        {copied === linkCode ? ui('studentLinks.copied') : ui('studentLinks.copy')}
      </button>
      <button
        type="button"
        aria-label={ui('studentLinks.showJoinInfoForLinkcode', { linkCode })}
        title={ui('studentLinks.showJoinInfo')}
        onClick={() => {
          setOpen(false);
          onShowJoin(linkCode);
        }}
      >
        <Presentation size={14} aria-hidden="true" />
      </button>
    </>
  );

  return (
    <div className="room-setup-anchor" ref={rootRef}>
      <button
        type="button"
        className={`inline-flex items-center gap-1.5${open ? ' is-open' : ''}`}
        aria-expanded={open}
        title={ui('studentLinks.joinLinksForThisRoom')}
        onClick={openPanel}
      >
        <Link2 size={14} aria-hidden="true" />
        <span>
          {aliases.length > 0
            ? ui('studentLinks.studentLinksCount', { count: aliases.length })
            : ui('studentLinks.studentLinks')}
        </span>
      </button>
      {open && (
        <div className="room-setup-panel room-links-panel" role="dialog" aria-label={ui('studentLinks.studentLinks')}>
          <button
            type="button"
            className="room-setup-close"
            aria-label={ui('studentLinks.closeStudentLinks')}
            title={ui('studentLinks.close')}
            onClick={() => setOpen(false)}
          >
            <X size={16} aria-hidden="true" />
          </button>
          <p className="room-links-hint">{ui('studentLinks.linksToThisRoomFor')}</p>
          <ul className="room-links-list">
            <li className="room-links-main">
              <span
                className="room-links-code"
                title={ui('studentLinks.theRoomOwnLinkAlways', { full: limitHint('full') })}
              >
                <strong>{roomCode}</strong>
                <small>
                  {limitLabel('full')}
                  {connected(roomCode)}
                </small>
              </span>
              {linkButtons(roomCode)}
            </li>
            {aliases.map((alias) => (
              <li key={alias.code}>
                <span className="room-links-code" title={limitHint(alias.limit)}>
                  <strong>{alias.code}</strong>
                  <small>
                    {limitLabel(alias.limit)}
                    {connected(alias.code)}
                  </small>
                </span>
                {linkButtons(alias.code)}
                <button
                  type="button"
                  aria-label={ui('studentLinks.removeLinkCode', { code: alias.code })}
                  title={ui('studentLinks.removeThisLinkStudentsOn')}
                  onClick={() => onRemove(alias.code)}
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
          {full ? (
            <small className="room-links-hint">{uiRich('studentLinks.aRoomCanHaveUp', { MAX_PANEL_LINKS })}</small>
          ) : (
            <form
              className="room-links-add"
              autoComplete="off"
              onSubmit={async (event) => {
                event.preventDefault();
                setAdding(true);
                const ok = await onAdd(code, limit);
                setAdding(false);
                if (ok) suggestNext([...aliases, { code: code.trim().toLowerCase(), limit }]);
              }}
            >
              <label className="room-setup-field" title={limitHint(limit)}>
                <span>{ui('studentLinks.studentsOnThisLinkGet')}</span>
                <select
                  aria-label={ui('studentLinks.studentLinkLimit')}
                  value={limit}
                  onChange={(event) => {
                    const nextLimit = event.target.value as StudentLimit;
                    setLimit(nextLimit);
                    if (!codeTyped || !code.trim()) {
                      setCode(suggestAliasCode(roomCode, taken, nextLimit));
                      setCodeTyped(false);
                    }
                  }}
                >
                  {LIMIT_ORDER.map((value) => (
                    <option key={value} value={value} title={limitHint(value)}>
                      {limitLabel(value)}
                    </option>
                  ))}
                </select>
              </label>
              <small className="room-links-hint">{limitHint(limit)}.</small>
              <label className="room-setup-field">
                <span>{ui('studentLinks.newLinkCode')}</span>
                <input
                  aria-label={ui('studentLinks.newStudentLinkCode')}
                  value={code}
                  maxLength={40}
                  onChange={(event) => {
                    setCode(event.target.value);
                    setCodeTyped(true);
                  }}
                />
              </label>
              <button type="submit" className="room-setup-submit" disabled={adding || !code.trim()}>
                {ui('studentLinks.addAStudentLink')}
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
