import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { useModalDismiss } from '../components/useModalDismiss';
import './tour.css';
import { ui } from '../i18n/ui';

export interface TourStep<View extends string = string> {
  id: string;
  /**
   * The `data-tour` name of the control to point at. With a list, the first one on screen wins.
   * A step whose control isn't on screen (a phone, a missing browser feature) is skipped. With no
   * target, the card sits in the middle of the screen.
   */
  target?: string | string[];
  /** The view the step is in. The page switches to it before the step shows. */
  view?: View;
  title: string;
  body: ReactNode;
}

export interface TourLabels {
  next: string;
  back: string;
  done: string;
  skip: string;
  /** Read out with each step, e.g. "Step 2 of 9" */
  stepOf: (step: number, total: number) => string;
  /** The tour card's name for screen readers */
  name: string;
}

/** The teacher page's tour labels, in the page's language */
export const teacherTourLabels = (): TourLabels => ({
  next: ui('guidedTour.next'),
  back: ui('guidedTour.back'),
  done: ui('guidedTour.done'),
  skip: ui('guidedTour.skipTour'),
  stepOf: (step, total) => ui('guidedTour.stepStepOfTotal', { step, total }),
  name: ui('guidedTour.overheardTour'),
});

interface GuidedTourProps<View extends string> {
  open: boolean;
  steps: TourStep<View>[];
  onClose: () => void;
  /** Switch the page to the step's view before it shows */
  onShowStep?: (step: TourStep<View>) => void;
  labels?: TourLabels;
  isDark?: boolean;
  /** The language the steps are written in (student pages can be in Spanish or Portuguese) */
  lang?: string;
  /** How long to look for a step's control after switching views before skipping the step */
  targetWaitMs?: number;
  /** Whether a found control can be pointed at. Tests replace it: jsdom has no layout. */
  isOnScreen?: (el: Element) => boolean;
}

type Rect = { top: number; left: number; width: number; height: number };

const SPOTLIGHT_PAD = 6;
const GAP = 12;
const EDGE = 8;

function defaultIsOnScreen(el: Element): boolean {
  if (el.closest('[hidden], [inert]')) return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

export function findTourTarget(
  target: TourStep['target'],
  isOnScreen: (el: Element) => boolean = defaultIsOnScreen
): Element | null {
  if (!target) return null;
  for (const name of Array.isArray(target) ? target : [target]) {
    for (const el of document.querySelectorAll(`[data-tour="${name}"]`)) {
      if (isOnScreen(el)) return el;
    }
  }
  return null;
}

function rectOf(el: Element): Rect {
  const r = el.getBoundingClientRect();
  return {
    top: r.top - SPOTLIGHT_PAD,
    left: r.left - SPOTLIGHT_PAD,
    width: r.width + SPOTLIGHT_PAD * 2,
    height: r.height + SPOTLIGHT_PAD * 2,
  };
}

const sameRect = (a: Rect | null, b: Rect | null) =>
  a === b || (!!a && !!b && a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height);

/** Below the control if it fits, else above, else at the bottom of the screen; never off screen. */
export function placeCard(
  target: Rect | null,
  card: { width: number; height: number },
  viewport: { width: number; height: number }
): { top: number; left: number } {
  const clampLeft = (left: number) => Math.max(EDGE, Math.min(left, viewport.width - card.width - EDGE));
  const clampTop = (top: number) => Math.max(EDGE, Math.min(top, viewport.height - card.height - EDGE));
  if (!target) {
    return { top: clampTop((viewport.height - card.height) / 2), left: clampLeft((viewport.width - card.width) / 2) };
  }
  const left = clampLeft(target.left + target.width / 2 - card.width / 2);
  const below = target.top + target.height + GAP;
  if (below + card.height <= viewport.height - EDGE) return { top: below, left };
  const above = target.top - GAP - card.height;
  if (above >= EDGE) return { top: above, left };
  // A tall control (the phone's caption area): sit on whichever end has more room
  const roomBelow = viewport.height - (target.top + target.height);
  return { top: clampTop(roomBelow >= target.top ? viewport.height - card.height - EDGE : EDGE), left };
}

/**
 * A step-by-step tour: it dims the page, rings one control and explains it in a small card with
 * Back, Next and Skip. The page underneath can't be clicked while it shows, so a tour step never
 * changes anything. Keyboard: Enter or Space on Next, the arrow keys, Escape to leave.
 */
export function GuidedTour<View extends string>({
  open,
  steps,
  onClose,
  onShowStep,
  labels = teacherTourLabels(),
  isDark = false,
  lang,
  targetWaitMs = 1500,
  isOnScreen = defaultIsOnScreen,
}: GuidedTourProps<View>) {
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState<{ index: number; rect: Rect | null } | null>(null);
  const directionRef = useRef<1 | -1>(1);
  // Steps skipped because their control wasn't on screen; they don't count in "Step 2 of 9"
  const skippedRef = useRef<Set<number>>(new Set());
  const cardRef = useRef<HTMLDivElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const targetRef = useRef<Element | null>(null);
  const returnFocusRef = useRef<Element | null>(null);
  const [cardPos, setCardPos] = useState<{ top: number; left: number } | null>(null);
  const titleId = useId();
  const bodyId = useId();

  // Each opening starts at the first step and gives focus back where it was when it closes
  useEffect(() => {
    if (!open) return;
    returnFocusRef.current = document.activeElement;
    directionRef.current = 1;
    skippedRef.current = new Set();
    setIndex(0);
    setShown(null);
    return () => {
      const back = returnFocusRef.current;
      if (back instanceof HTMLElement && back.isConnected) back.focus();
    };
  }, [open]);

  const finish = useCallback(() => {
    targetRef.current = null;
    setShown(null);
    onClose();
  }, [onClose]);

  const go = useCallback(
    (to: number) => {
      if (to >= steps.length) return finish();
      directionRef.current = to < index ? -1 : 1;
      setIndex(Math.max(0, to));
    },
    [finish, index, steps.length]
  );

  // Open the step's view, then wait for its control to appear. Skip the step if it never does.
  useEffect(() => {
    if (!open) return;
    const step = steps[index];
    if (!step) return finish();
    onShowStep?.(step);
    targetRef.current = null;
    setShown(null);
    if (!step.target) {
      setShown({ index, rect: null });
      return;
    }
    let cancelled = false;
    const startedAt = Date.now();
    let timer = 0;
    const look = () => {
      if (cancelled) return;
      const el = findTourTarget(step.target, isOnScreen);
      if (el) {
        skippedRef.current.delete(index);
        targetRef.current = el;
        if ('scrollIntoView' in el && typeof el.scrollIntoView === 'function') {
          el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
        setShown({ index, rect: rectOf(el) });
      } else if (Date.now() - startedAt < targetWaitMs) {
        timer = window.setTimeout(look, 50);
      } else {
        skippedRef.current.add(index);
        const next = index + directionRef.current;
        if (next < 0) {
          directionRef.current = 1;
          setIndex(index + 1);
        } else if (next >= steps.length) {
          finish();
        } else {
          setIndex(next);
        }
      }
    };
    look();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // onShowStep and isOnScreen are read when a step starts; a new function each render shouldn't restart it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, index, steps]);

  // Follow the control when the page scrolls, resizes or reflows
  useEffect(() => {
    if (!open || !shown) return;
    const update = () => {
      const el = targetRef.current;
      if (!el || !el.isConnected) return;
      const rect = rectOf(el);
      setShown((current) => (current && !sameRect(current.rect, rect) ? { ...current, rect } : current));
    };
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    const timer = window.setInterval(update, 400);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
      window.clearInterval(timer);
    };
  }, [open, shown]);

  // Place the card once its size is known
  useLayoutEffect(() => {
    if (!open || !shown || !cardRef.current) return;
    const card = cardRef.current.getBoundingClientRect();
    setCardPos(
      placeCard(
        shown.rect,
        { width: card.width, height: card.height },
        { width: window.innerWidth, height: window.innerHeight }
      )
    );
  }, [open, shown]);

  // Focus Next on each step, so Enter or Space moves on and a screen reader starts in the card
  const shownIndex = shown?.index;
  useEffect(() => {
    if (open && shownIndex !== undefined) primaryRef.current?.focus({ preventScroll: true });
  }, [open, shownIndex]);

  // Focus that wanders back to the page (a closing menu handing it back to its button) returns to
  // the card, so the keyboard and screen readers stay in the tour
  useEffect(() => {
    if (!open) return;
    const onFocusIn = (event: FocusEvent) => {
      const card = cardRef.current;
      if (card && event.target instanceof Node && !card.contains(event.target)) {
        primaryRef.current?.focus({ preventScroll: true });
      }
    };
    document.addEventListener('focusin', onFocusIn, true);
    return () => document.removeEventListener('focusin', onFocusIn, true);
  }, [open]);

  // The phone or tablet Back button closes the tour instead of leaving the page
  useModalDismiss(open, finish);

  // Escape works wherever focus is; it stops here so it doesn't also close something underneath
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      finish();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, finish]);

  if (!open || typeof document === 'undefined') return null;
  // Between steps (a view opening, a control being looked for) the page stays dimmed and blocked
  if (!shown || !steps[shown.index]) {
    return createPortal(
      <div className={`oh-tour${isDark ? ' oh-tour-dark' : ''}`}>
        <div className="oh-tour-blocker is-dim" aria-hidden="true" />
      </div>,
      document.body
    );
  }
  const step = steps[shown.index];
  // Later steps in this same view whose control isn't here will be skipped, so don't count them,
  // and say Done on the last one that will really show
  const comingUp = steps.slice(shown.index + 1).filter((later, offset) => {
    if (skippedRef.current.has(shown.index + 1 + offset)) return false;
    if (!later.target || later.view !== step.view) return true;
    return !!findTourTarget(later.target, isOnScreen);
  }).length;
  const last = comingUp === 0;
  const skippedBefore = [...skippedRef.current].filter((i) => i < shown.index).length;
  const position = shown.index + 1 - skippedBefore;
  const rect = shown.rect;
  // Back goes to the step before that really showed, not one that was skipped
  let previous = shown.index - 1;
  while (previous >= 0 && skippedRef.current.has(previous)) previous -= 1;
  const stepText = labels.stepOf(position, position + comingUp);

  const onCardKeyDown = (event: ReactKeyboardEvent) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      go(shown.index + 1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      if (previous >= 0) go(previous);
    } else if (event.key === 'Tab') {
      // Keep Tab inside the card: the page behind it can't be used during the tour
      const buttons = [...(cardRef.current?.querySelectorAll<HTMLButtonElement>('button:not([disabled])') ?? [])];
      if (buttons.length === 0) return;
      const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
      const next = event.shiftKey ? (at <= 0 ? buttons.length - 1 : at - 1) : at === buttons.length - 1 ? 0 : at + 1;
      event.preventDefault();
      buttons[next].focus();
    }
  };

  const tour = (
    <div className={`oh-tour${isDark ? ' oh-tour-dark' : ''}`} data-step={step.id} lang={lang}>
      {/* Catches clicks so nothing underneath changes during the tour */}
      <div
        className={`oh-tour-blocker${rect ? '' : ' is-dim'}`}
        aria-hidden="true"
        onClick={() => primaryRef.current?.focus()}
      />
      {rect && (
        <div
          className="oh-tour-spotlight"
          aria-hidden="true"
          style={{ top: rect.top, left: rect.left, width: rect.width, height: rect.height }}
        />
      )}
      <div
        ref={cardRef}
        className="oh-tour-card"
        role="dialog"
        aria-modal="true"
        aria-label={labels.name}
        aria-describedby={`${titleId} ${bodyId}`}
        style={cardPos ? { top: cardPos.top, left: cardPos.left } : { opacity: 0, top: 0, left: 0 }}
        onKeyDown={onCardKeyDown}
      >
        <p className="oh-tour-count">{stepText}</p>
        <h2 id={titleId} className="oh-tour-title">
          {step.title}
        </h2>
        <div id={bodyId} className="oh-tour-body">
          {step.body}
        </div>
        <div className="oh-tour-actions">
          {!last && (
            <button type="button" className="oh-tour-skip" onClick={finish}>
              {labels.skip}
            </button>
          )}
          <span className="oh-tour-spacer" />
          {previous >= 0 && (
            <button type="button" className="oh-tour-back" onClick={() => go(previous)}>
              {labels.back}
            </button>
          )}
          <button
            type="button"
            ref={primaryRef}
            className="oh-tour-next"
            onClick={() => (last ? finish() : go(shown.index + 1))}
          >
            {last ? labels.done : labels.next}
          </button>
        </div>
        <p className="sr-only" aria-live="polite">
          {stepText}: {step.title}
        </p>
      </div>
    </div>
  );
  return createPortal(tour, document.body);
}
