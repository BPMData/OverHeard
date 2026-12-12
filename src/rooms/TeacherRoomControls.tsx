import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Eye, EyeOff, History, Presentation, RefreshCw, X } from 'lucide-react';
import { useTeacherRoom } from './useTeacherRoom';
import {
  checkRoomLiveStatus,
  clearRoomHistory,
  formatRoomAge,
  loadRoomHistory,
  type RoomHistoryEntry,
  type RoomLiveStatus,
} from './roomHistory';
import { roomCodeProblem, type LectureState, type RoomAlias, type RoomCodeProblem } from './protocol';
import { roomCodeProblemText } from './roomCodeText';
import { createRoomBeckon, showJoinBeckon } from './beckons';
import { displayRoomUrl, loadShortLinkBase, studentRoomUrl } from './roomLink';
import { offlineTitle, useOnline } from '../app/useOnline';
import { InfoPopover } from '../components/DropdownMenu';
import { limitLabel, StudentLinks } from './StudentLinks';
import { ui, uiRich } from '../i18n/ui';

const STATUS_RANK: Record<RoomLiveStatus, number> = {
  live: 0,
  ended: 1,
  checking: 2,
  unknown: 3,
  expired: 4,
};

function statusLabel(status: RoomLiveStatus | undefined): string {
  switch (status) {
    case 'live':
      return ui('teacherRoomControls.live');
    case 'ended':
      return ui('teacherRoomControls.endedRejoinable');
    case 'expired':
      return ui('teacherRoomControls.expired');
    case 'unknown':
      return ui('teacherRoomControls.statusUnknown');
    default:
      return ui('teacherRoomControls.checking');
  }
}

export function TeacherRoomControls({
  state,
  visible,
  id,
  createRequest = 0,
  showSetup = true,
  guideSetup = false,
  archiveControls,
  onRestore,
  onRoomCodeChange,
  onStudentLinksChange,
  onSetupClosed,
}: {
  state: LectureState;
  visible: boolean;
  id?: string;
  /** Each new value opens the Create form (room code and PIN) straight away */
  createRequest?: number;
  guideSetup?: boolean;
  archiveControls?: ReactNode;
  showSetup?: boolean;
  onRestore?: (restored: Pick<LectureState, 'entries' | 'selectedLangs' | 'summary'>) => void;
  onRoomCodeChange?: (code: string | null) => void;
  /** This room's student links: its own code (full) first, then the extra links. Not called when the room ends. */
  onStudentLinksChange?: (links: RoomAlias[]) => void;
  /** The Create or Rejoin form closed without a room being made */
  onSetupClosed?: () => void;
}) {
  const {
    room,
    status,
    busy,
    unavailable,
    canRetry,
    create,
    rejoin,
    end,
    retryLast,
    clearRetry,
    aliases,
    aliasStatus,
    addAlias,
    removeAlias,
    readers,
  } = useTeacherRoom(state, onRestore);
  const online = useOnline();
  useEffect(() => {
    onRoomCodeChange?.(room?.code ?? null);
  }, [room?.code, onRoomCodeChange]);
  // Saved lecture files list them, so a student link keeps its limit after the room is gone
  useEffect(() => {
    if (room?.code) onStudentLinksChange?.([{ code: room.code, limit: 'full' }, ...aliases]);
  }, [room?.code, aliases, onStudentLinksChange]);
  // Prefill the most recent class code so one posted link works day after day
  const [code, setCode] = useState(() => loadRoomHistory()[0]?.code ?? '');
  // The code shown full-screen: the room's own code or one of its student links
  const [joinCode, setJoinCode] = useState<string | null>(null);
  const showJoinCard = joinCode !== null;
  // Glow on Show join code until it has been opened once for this room
  const [joinShownFor, setJoinShownFor] = useState<string | null>(null);
  const [shortBase, setShortBase] = useState<string | null>(null);
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [copied, setCopied] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [liveOnly, setLiveOnly] = useState(false);
  const [historyEntries, setHistoryEntries] = useState<RoomHistoryEntry[]>(() => loadRoomHistory());
  const [liveStatuses, setLiveStatuses] = useState<Record<string, RoomLiveStatus>>({});
  const joinButtonRef = useRef<HTMLButtonElement>(null);
  const joinCloseRef = useRef<HTMLButtonElement>(null);
  const historyRef = useRef<HTMLDivElement>(null);
  const pinInputRef = useRef<HTMLInputElement>(null);
  const codeInputRef = useRef<HTMLInputElement>(null);
  const setupRef = useRef<HTMLDivElement>(null);
  // Room code and PIN live in a small panel opened by Create room or Rejoin room
  const [setupMode, setSetupMode] = useState<'create' | 'rejoin' | null>(null);
  // Why the typed code can't be used: shown in the form after Create or Rejoin, never a silent no
  const [codeProblem, setCodeProblem] = useState<RoomCodeProblem | null>(null);
  useEffect(() => {
    setCodeProblem(null);
  }, [setupMode]);
  const openSetup = (mode: 'create' | 'rejoin') => {
    setSetupMode((current) => (current === mode ? null : mode));
  };
  const checkSeqRef = useRef(0);

  const refreshStatuses = useCallback((entries: RoomHistoryEntry[]) => {
    const seq = ++checkSeqRef.current;
    if (entries.length === 0) {
      setLiveStatuses({});
      return;
    }
    setLiveStatuses(() => {
      const next: Record<string, RoomLiveStatus> = {};
      for (const entry of entries) {
        next[entry.code] = 'checking';
      }
      return next;
    });
    entries.forEach((entry) => {
      void checkRoomLiveStatus(entry.code).then((liveState) => {
        if (seq !== checkSeqRef.current) return;
        setLiveStatuses((prev) => ({ ...prev, [entry.code]: liveState }));
      });
    });
  }, []);

  // Keep local history list in sync whenever a room is created, rejoined, or ended
  useEffect(() => {
    setHistoryEntries(loadRoomHistory());
    if (room) setHistoryOpen(false);
  }, [room]);

  useEffect(() => {
    if (!visible) setHistoryOpen(false);
  }, [visible]);

  useEffect(() => {
    if (!historyOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (historyRef.current && !historyRef.current.contains(event.target as Node)) {
        setHistoryOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setHistoryOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [historyOpen]);

  useEffect(() => {
    if (!setupMode) return;
    (code ? pinInputRef : codeInputRef).current?.focus();
    // Only when the panel opens or switches mode, not on every keystroke
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setupMode]);
  useEffect(() => {
    if (!setupMode) return;
    const onPointerDown = (event: MouseEvent) => {
      if (setupRef.current && !setupRef.current.contains(event.target as Node)) setSetupMode(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSetupMode(null);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [setupMode]);
  useEffect(() => {
    if (room) setSetupMode(null);
  }, [room]);
  const wasSetupOpen = useRef(false);
  useEffect(() => {
    if (setupMode) wasSetupOpen.current = true;
    else if (wasSetupOpen.current) {
      wasSetupOpen.current = false;
      if (!room) onSetupClosed?.();
    }
    // Only when the form opens or closes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setupMode]);
  useEffect(() => {
    if (createRequest > 0 && !room) setSetupMode('create');
    // Only on a new request, not when the room changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [createRequest]);

  const toggleHistory = () => {
    if (historyOpen) {
      setHistoryOpen(false);
      return;
    }
    const entries = loadRoomHistory();
    setHistoryEntries(entries);
    setHistoryOpen(true);
    refreshStatuses(entries);
  };

  const displayedEntries = useMemo(() => {
    const sorted = [...historyEntries].sort((a, b) => {
      const rankA = STATUS_RANK[liveStatuses[a.code] ?? 'checking'];
      const rankB = STATUS_RANK[liveStatuses[b.code] ?? 'checking'];
      if (rankA !== rankB) return rankA - rankB;
      return b.lastUsedAt - a.lastUsedAt;
    });
    if (!liveOnly) return sorted;
    return sorted.filter((entry) => {
      const st = liveStatuses[entry.code] ?? 'checking';
      return st === 'live' || st === 'checking';
    });
  }, [historyEntries, liveOnly, liveStatuses]);

  useEffect(() => {
    if (!room || !visible) setJoinCode(null);
  }, [room, visible]);
  const hasRoom = Boolean(room);
  useEffect(() => {
    if (!hasRoom) return;
    let current = true;
    void loadShortLinkBase().then((base) => {
      if (current) setShortBase(base);
    });
    return () => {
      current = false;
    };
  }, [hasRoom]);
  useEffect(() => {
    if (!showJoinCard) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setJoinCode(null);
    };
    window.addEventListener('keydown', onKeyDown);
    const opener = joinButtonRef.current;
    joinCloseRef.current?.focus();
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      opener?.focus();
    };
  }, [showJoinCard]);

  const link = room ? studentRoomUrl(room.code, shortBase) : '';
  // The gold glow's click chain (beckons.ts): nothing glows while the lecture is running
  const listening = state.isListening;
  const joinBeckon = showJoinBeckon({ roomCode: room?.code ?? null, listening, joinShownFor });
  const createBeckon = createRoomBeckon({ online, roomCode: room?.code ?? null, listening, formOpen: !!setupMode });
  const joinLimit = aliases.find((alias) => alias.code === joinCode)?.limit;
  return (
    <div id={id} className="room-controls" data-tour="room-controls" hidden={!visible || (!room && !showSetup)}>
      {room ? (
        <>
          <strong>{uiRich('teacherRoomControls.roomCode', { code: room.code })}</strong>
          <input
            aria-label={ui('teacherRoomControls.studentRoomLink')}
            value={link}
            readOnly
            onFocus={(event) => event.target.select()}
          />
          <button
            type="button"
            aria-label={copied ? ui('teacherRoomControls.linkCopied') : ui('teacherRoomControls.copyStudentLink')}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link);
                setCopied(true);
              } catch {
                setCopied(false);
              }
            }}
          >
            {copied ? (
              ui('teacherRoomControls.linkCopied')
            ) : (
              <>{uiRich('teacherRoomControls.copyStudentLink2', {}, [<span className="oh-wide-only">{null}</span>])}</>
            )}
          </button>
          <button
            type="button"
            ref={joinButtonRef}
            className={`room-show-join inline-flex items-center gap-1.5${joinBeckon ? ' oh-beckon' : ''}`}
            aria-label={ui('teacherRoomControls.showJoinCode')}
            onClick={() => {
              setJoinCode(room.code);
              setJoinShownFor(room.code);
            }}
          >
            <Presentation size={14} aria-hidden="true" />
            <span className="oh-wide-xl">{ui('teacherRoomControls.showJoinCode')}</span>
            <span className="oh-narrow-xl">{ui('teacherRoomControls.joinCode')}</span>
          </button>
          <StudentLinks
            roomCode={room.code}
            aliases={aliases}
            status={aliasStatus}
            shortBase={shortBase}
            onAdd={addAlias}
            onRemove={(code) => void removeAlias(code)}
            onShowJoin={setJoinCode}
            readersByLink={readers?.byLink}
          />
          {showJoinCard && joinCode && (
            <div
              className="room-join-card"
              role="dialog"
              aria-modal="true"
              aria-label={ui('teacherRoomControls.joinThisRoom')}
              onClick={() => setJoinCode(null)}
              onKeyDown={(event) => {
                // Close is the card's only control; Tab must not reach End room hidden behind it
                if (event.key === 'Tab') event.preventDefault();
              }}
            >
              <button
                type="button"
                ref={joinCloseRef}
                className="room-join-card-close"
                aria-label={ui('teacherRoomControls.closeJoinInfo')}
                onClick={() => setJoinCode(null)}
              >
                <X size={28} />
              </button>
              <p className="room-join-card-lead">
                {joinLimit === 'english-only'
                  ? ui('teacherRoomControls.followTheLiveCaptionsIn')
                  : ui('teacherRoomControls.followTheLiveCaptionsIn2')}
                {joinLimit && joinLimit !== 'full' && ` · ${limitLabel(joinLimit)}`}
              </p>
              <p className="room-join-card-url">
                {/* Break only after the host, never inside the room code */}
                <span>{displayRoomUrl(joinCode, shortBase).slice(0, -joinCode.length)}</span>
                <wbr />
                <span className="room-join-card-code">{joinCode}</span>
              </p>
              {!shortBase && (
                <p className="room-join-card-alt">
                  {uiRich('teacherRoomControls.orOpenAndEnterCode', { host: window.location.host, code: joinCode }, [
                    <strong>{null}</strong>,
                    <strong>{null}</strong>,
                  ])}
                </p>
              )}
            </div>
          )}
          <button type="button" disabled={busy} onClick={() => void end()}>
            {unavailable ? ui('teacherRoomControls.dismissUnavailableRoom') : ui('teacherRoomControls.endRoom')}
          </button>
        </>
      ) : (
        <div className="room-setup">
          <div className="room-setup-anchor" ref={setupRef}>
            <button
              type="button"
              className={`conversation-start${createBeckon && !busy ? ' oh-beckon' : ''}${setupMode === 'create' ? ' is-open' : ''}`}
              aria-expanded={setupMode === 'create'}
              disabled={busy || !online}
              title={online ? ui('teacherRoomControls.enterARoomCodeAnd') : offlineTitle()}
              onClick={() => openSetup('create')}
            >
              {busy && setupMode !== 'rejoin'
                ? ui('teacherRoomControls.connecting')
                : ui('teacherRoomControls.createRoom')}
            </button>
            <button
              type="button"
              className={setupMode === 'rejoin' ? 'is-open' : undefined}
              aria-expanded={setupMode === 'rejoin'}
              disabled={busy || !online}
              title={online ? ui('teacherRoomControls.reopenARoomYouCreated') : offlineTitle()}
              onClick={() => openSetup('rejoin')}
            >
              {ui('teacherRoomControls.rejoinRoom')}
            </button>
            {setupMode && (
              <form
                className="room-setup-panel"
                role="dialog"
                aria-label={
                  setupMode === 'create' ? ui('teacherRoomControls.createARoom') : ui('teacherRoomControls.rejoinARoom')
                }
                autoComplete="off"
                onSubmit={(event) => {
                  event.preventDefault();
                  setCopied(false);
                  // Create with a blank code picks a random one; Rejoin with a blank code says what to enter
                  const problem = code.trim() ? roomCodeProblem(code) : null;
                  setCodeProblem(problem);
                  if (problem) {
                    codeInputRef.current?.focus();
                    return;
                  }
                  if (setupMode === 'create') void create(code, pin);
                  else void rejoin(code, pin);
                }}
              >
                <button
                  type="button"
                  className="room-setup-close"
                  aria-label={
                    setupMode === 'create'
                      ? ui('teacherRoomControls.closeWithoutCreatingARoom')
                      : ui('teacherRoomControls.closeWithoutRejoining')
                  }
                  title={ui('teacherRoomControls.close')}
                  onClick={() => setSetupMode(null)}
                >
                  <X size={16} aria-hidden="true" />
                </button>
                <label className="room-setup-field">
                  <span>
                    {setupMode === 'create'
                      ? ui('teacherRoomControls.roomCodeBlankRandom')
                      : ui('teacherRoomControls.roomCode2')}
                  </span>
                  <input
                    ref={codeInputRef}
                    aria-label={ui('teacherRoomControls.roomCodeBlankPicksA')}
                    placeholder={ui('teacherRoomControls.eGMurphyP3')}
                    value={code}
                    autoComplete="off"
                    maxLength={40}
                    aria-invalid={codeProblem ? true : undefined}
                    aria-describedby={codeProblem ? 'room-code-problem' : undefined}
                    onChange={(event) => {
                      const value = event.target.value;
                      setCode(value);
                      clearRetry();
                      // Once shown, the message follows the typing and goes away when the code is fine
                      if (codeProblem) setCodeProblem(value.trim() ? roomCodeProblem(value) : null);
                    }}
                  />
                </label>
                {codeProblem && (
                  <p id="room-code-problem" className="room-code-problem" role="alert">
                    {roomCodeProblemText(codeProblem)}
                  </p>
                )}
                <label className="room-setup-field">
                  <span>{ui('teacherRoomControls.pin4Characters')}</span>
                  <span className="room-pin-field">
                    <input
                      ref={pinInputRef}
                      type="text"
                      className={showPin ? undefined : 'room-pin-masked'}
                      aria-label={ui('teacherRoomControls.roomPin')}
                      placeholder={ui('teacherRoomControls.pin')}
                      value={pin}
                      maxLength={20}
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      data-lpignore="true"
                      data-1p-ignore="true"
                      onChange={(event) => {
                        setPin(event.target.value);
                        clearRetry();
                      }}
                    />
                    <button
                      type="button"
                      className="room-pin-toggle"
                      aria-label={
                        showPin ? ui('teacherRoomControls.hideRoomPin') : ui('teacherRoomControls.showRoomPin')
                      }
                      title={showPin ? ui('teacherRoomControls.hidePin') : ui('teacherRoomControls.showPin')}
                      onClick={() => setShowPin((value) => !value)}
                    >
                      {showPin ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </span>
                </label>
                <button
                  type="submit"
                  className={`conversation-start room-setup-submit${busy || !online ? '' : ' oh-beckon'}`}
                  disabled={busy || !online}
                >
                  {busy
                    ? ui('teacherRoomControls.connecting')
                    : setupMode === 'create'
                      ? ui('teacherRoomControls.create')
                      : ui('teacherRoomControls.rejoin')}
                </button>
              </form>
            )}
          </div>
          <div className="room-history-wrap" ref={historyRef}>
            <button
              type="button"
              className={`room-history-btn${historyOpen ? ' is-open' : ''}`}
              aria-expanded={historyOpen}
              aria-haspopup="true"
              onClick={toggleHistory}
            >
              <History size={14} />
              <span>{ui('teacherRoomControls.history')}</span>
            </button>
            {historyOpen && (
              <div className="room-history-menu" role="region" aria-label={ui('teacherRoomControls.recentRoomHistory')}>
                <div className="room-history-header">
                  <strong>{ui('teacherRoomControls.recentRooms')}</strong>
                  <div className="room-history-actions">
                    <label className="room-history-filter">
                      <input
                        type="checkbox"
                        checked={liveOnly}
                        onChange={(event) => setLiveOnly(event.target.checked)}
                      />
                      <span>{ui('teacherRoomControls.liveOnly')}</span>
                    </label>
                    {historyEntries.length > 0 && (
                      <>
                        <button
                          type="button"
                          className="room-history-icon-btn"
                          aria-label={ui('teacherRoomControls.refreshRoomStatus')}
                          title={ui('teacherRoomControls.refreshStatus')}
                          onClick={() => refreshStatuses(historyEntries)}
                        >
                          <RefreshCw size={12} />
                        </button>
                        <button
                          type="button"
                          className="room-history-clear"
                          onClick={() => {
                            clearRoomHistory();
                            setHistoryEntries([]);
                            setLiveStatuses({});
                          }}
                        >
                          {ui('teacherRoomControls.clear')}
                        </button>
                      </>
                    )}
                  </div>
                </div>
                <p className="room-history-hint">{ui('teacherRoomControls.clickARoomNameEnter')}</p>
                {historyEntries.length === 0 ? (
                  <div className="room-history-empty">{ui('teacherRoomControls.noRoomsCreatedOnThis')}</div>
                ) : displayedEntries.length === 0 ? (
                  <div className="room-history-empty">{ui('teacherRoomControls.noLiveRoomsRightNow')}</div>
                ) : (
                  <ul className="room-history-list">
                    {displayedEntries.map((entry) => {
                      const st = liveStatuses[entry.code] ?? 'checking';
                      return (
                        <li key={entry.code}>
                          <button
                            type="button"
                            className={`room-history-item is-${st}`}
                            onClick={() => {
                              setCode(entry.code);
                              setCopied(false);
                              clearRetry();
                              setHistoryOpen(false);
                              setSetupMode('rejoin');
                              pinInputRef.current?.focus();
                            }}
                          >
                            <span className="room-history-dot" aria-hidden="true" />
                            <span className="room-history-code">{entry.code}</span>
                            <span className="room-history-age">{formatRoomAge(entry.lastUsedAt)}</span>
                            <span className="room-history-status">{statusLabel(st)}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      )}
      {archiveControls}
      {(status || canRetry) && (
        <span className="room-status" aria-live="polite">
          {status === 'Sharing live' ? (
            <span className="room-live">
              <span className="room-live-dot" aria-hidden="true" />
              <span className="oh-wide-xl">{ui('teacherRoomControls.sharingLive')}</span>
              <span className="oh-narrow-xl">{ui('teacherRoomControls.live')}</span>
              {readers && (
                <span className="room-readers" title={ui('teacherRoomControls.studentsWithThisRoomOpen')}>
                  {uiRich(
                    'teacherRoomControls.nowConnectedMostAtOnce',
                    { now: readers.now, peak: readers.peak, joined: readers.joined },
                    [<span className="oh-wide-xl">{null}</span>]
                  )}
                </span>
              )}
            </span>
          ) : (
            <span>{status}</span>
          )}
          {canRetry && !busy && (
            <button type="button" className="room-retry-btn" onClick={() => void retryLast()}>
              {ui('teacherRoomControls.retry')}
            </button>
          )}
        </span>
      )}
      {!room && !online && <small>{ui('teacherRoomControls.youreOfflineRoomsNeedAn')}</small>}
      {!room && online && (
        <InfoPopover label={ui('teacherRoomControls.howRoomsWork')}>
          {guideSetup && (
            <>
              {ui('teacherRoomControls.createOrRejoinThenStart')}
              <br />
              <br />
            </>
          )}
          {ui('teacherRoomControls.useTheSameRoomCode')}
        </InfoPopover>
      )}
    </div>
  );
}
