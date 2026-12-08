import { useEffect, useRef, useState, type ReactNode, type PointerEvent } from 'react';
import { Mic } from 'lucide-react';
import { ui } from '../i18n/ui';

export interface RadialOption {
  id: string;
  label: string;
  icon: ReactNode;
  current?: boolean;
  onSelect: () => void;
}

interface MicButtonProps {
  listening: boolean;
  disabled?: boolean;
  onToggle: () => void;
  options: RadialOption[];
  /** e.g. "Start listening" / "Stop listening" */
  startLabel: string;
  stopLabel: string;
}

// How long a press must last to open the mode wheel instead of starting or stopping
export const HOLD_MS = 450;
const RADIUS = 112;

/**
 * One big button: tap to start or stop. Press and hold for the mode wheel, then slide onto a
 * mode and let go (or let go first and tap one).
 */
export function MicButton({ listening, disabled, onToggle, options, startLabel, stopLabel }: MicButtonProps) {
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState<string | null>(null);
  const timer = useRef<number | null>(null);
  const held = useRef(false);
  const skipClick = useRef(false);
  const button = useRef<HTMLButtonElement>(null);
  // Where the wheel opens: the button's centre, fanning out toward the middle of the screen
  const [origin, setOrigin] = useState({ x: 0, y: 0, toward: Math.PI / 2 });

  const clearTimer = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => clearTimer, []);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const placeWheel = () => {
    const rect = button.current?.getBoundingClientRect();
    if (!rect) return;
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    setOrigin({ x, y, toward: Math.atan2(y - window.innerHeight / 2, window.innerWidth / 2 - x) });
  };
  const openWheel = () => {
    placeWheel();
    held.current = true;
    skipClick.current = true;
    setOpen(true);
    navigator.vibrate?.(12);
  };
  const choose = (id: string | null) => {
    const option = options.find((item) => item.id === id);
    setOpen(false);
    setHover(null);
    option?.onSelect();
  };
  const optionAt = (event: PointerEvent) =>
    (document.elementFromPoint?.(event.clientX, event.clientY)?.closest('[data-radial-id]') as HTMLElement | null)
      ?.dataset.radialId ?? null;

  return (
    <div className="oh-mic-wrap">
      {open && (
        <div className="oh-radial-layer">
          <div className="oh-radial-backdrop" aria-hidden="true" onClick={() => setOpen(false)} />
          <div
            className="oh-radial"
            role="menu"
            aria-label={ui('micButton.modes')}
            style={{ left: origin.x, top: origin.y }}
          >
            {options.map((option, index) => {
              // Spread the options over a 120° arc facing the middle of the screen
              const spread = (Math.PI * 2) / 3;
              const angle =
                options.length === 1
                  ? origin.toward
                  : origin.toward + spread / 2 - (index * spread) / (options.length - 1);
              const x = Math.round(Math.cos(angle) * RADIUS);
              const y = Math.round(-Math.sin(angle) * RADIUS);
              return (
                <button
                  key={option.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={!!option.current}
                  data-radial-id={option.id}
                  data-layout-wrap-ok
                  className={`oh-radial-option${option.current ? ' is-current' : ''}${hover === option.id ? ' is-hover' : ''}`}
                  style={{ transform: `translate(${x}px, ${y}px)` }}
                  onClick={() => choose(option.id)}
                >
                  <span aria-hidden="true">{option.icon}</span>
                  <span className="oh-radial-label">{option.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
      <button
        ref={button}
        type="button"
        className={`oh-mic${listening ? ' is-listening' : ''}`}
        data-tour="phone-mic"
        aria-label={ui('micButton.actionPressAndHold', { action: listening ? stopLabel : startLabel })}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-pressed={listening}
        // Not the native disabled: without speech recognition the hold still opens the modes
        aria-disabled={disabled || undefined}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          skipClick.current = false;
          held.current = false;
          clearTimer();
          timer.current = window.setTimeout(openWheel, HOLD_MS);
          event.currentTarget.setPointerCapture?.(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (held.current) setHover(optionAt(event));
        }}
        onPointerUp={(event) => {
          clearTimer();
          if (!held.current) return;
          held.current = false;
          const id = optionAt(event);
          if (id) choose(id);
        }}
        onPointerCancel={clearTimer}
        onContextMenu={(event) => {
          // A long press on Android opens the context menu: open the wheel instead
          event.preventDefault();
          clearTimer();
          if (!open) openWheel();
          held.current = false;
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowUp' || event.key === 'ContextMenu') {
            event.preventDefault();
            placeWheel();
            setOpen(true);
          }
        }}
        onClick={() => {
          if (skipClick.current) {
            skipClick.current = false;
            return;
          }
          if (open) setOpen(false);
          else if (!disabled) onToggle();
        }}
      >
        <Mic size={34} aria-hidden="true" />
      </button>
      <span className="oh-mic-hint" aria-hidden="true">
        {listening ? ui('micButton.tapToStopHoldForModes') : ui('micButton.tapToStartHoldForModes')}
      </span>
    </div>
  );
}
