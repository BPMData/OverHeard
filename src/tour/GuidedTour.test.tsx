// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GuidedTour, placeCard, type TourStep } from './GuidedTour';
import { studentTourSteps } from './studentSteps';
import { phoneTeacherTourSteps, teacherTourSteps } from './teacherSteps';
import { TOUR_STORAGE_KEYS, requestTourReplay } from './tourStorage';
import { useTour } from './useTour';
import { ENGLISH_PAGE } from '../rooms/pageText';

// jsdom has no layout, so every marked control counts as on screen unless it is hidden
const onScreen = (el: Element) => !el.closest('[hidden]');

const steps: TourStep[] = [
  { id: 'hello', title: 'Welcome', body: 'Hi there' },
  { id: 'mic', target: 'mic', title: 'Start', body: 'Press to start' },
  { id: 'gone', target: 'nowhere', title: 'Missing', body: 'Not on this page' },
  { id: 'langs', target: 'langs', title: 'Languages', body: 'Pick languages' },
];

function Page({ onClose = () => {} }: { onClose?: () => void }) {
  return (
    <>
      <button data-tour="mic">Mic</button>
      <button data-tour="langs">Langs</button>
      <GuidedTour open steps={steps} onClose={onClose} isOnScreen={onScreen} targetWaitMs={100} />
    </>
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const title = () => document.querySelector('.oh-tour-title')?.textContent;
const count = () => document.querySelector('.oh-tour-count')?.textContent;
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

describe('GuidedTour', () => {
  it('walks the steps, skips a control that is not on screen and finishes with Done', () => {
    const onClose = vi.fn();
    render(<Page onClose={onClose} />);
    expect(title()).toBe('Welcome');
    expect(count()).toBe('Step 1');
    expect(screen.getByRole('dialog', { name: 'OverHeard tour' })).toBeTruthy();
    // Next has focus, so Enter or Space moves on
    expect(document.activeElement?.textContent).toBe('Next');

    press('Next');
    expect(title()).toBe('Start');
    expect(document.querySelector('.oh-tour-spotlight')).toBeTruthy();

    press('Next');
    expect(title()).toBeUndefined();
    wait(200);
    expect(title()).toBe('Languages');
    expect(count()).toBe('Step 3');
    expect(screen.queryByRole('button', { name: 'Skip tour' })).toBeNull();

    // Back skips the missing step too
    press('Back');
    expect(title()).toBe('Start');
    press('Next');
    wait(200);
    press('Done');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('can be skipped from any step, with the button or Escape', () => {
    const onClose = vi.fn();
    render(<Page onClose={onClose} />);
    press('Skip tour');
    expect(onClose).toHaveBeenCalledTimes(1);

    cleanup();
    const onEscape = vi.fn();
    render(<Page onClose={onEscape} />);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onEscape).toHaveBeenCalled();
  });

  it('moves with the arrow keys and keeps Tab inside the card', () => {
    render(<Page />);
    const card = screen.getByRole('dialog');
    fireEvent.keyDown(card, { key: 'ArrowRight' });
    expect(title()).toBe('Start');
    fireEvent.keyDown(card, { key: 'ArrowLeft' });
    expect(title()).toBe('Welcome');

    const skip = screen.getByRole('button', { name: 'Skip tour' });
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Tab' });
    expect(document.activeElement).toBe(skip);
  });

  it('brings focus back to the card when something on the page takes it', () => {
    render(<Page />);
    (screen.getByText('Mic') as HTMLButtonElement).focus();
    expect(document.activeElement?.textContent).toBe('Next');
  });

  it('blocks clicks on the page underneath', () => {
    const clicked = vi.fn();
    render(
      <>
        <button data-tour="mic" onClick={clicked}>
          Mic
        </button>
        <GuidedTour open steps={steps.slice(0, 2)} onClose={() => {}} isOnScreen={onScreen} />
      </>
    );
    const blocker = document.querySelector('.oh-tour-blocker') as HTMLElement;
    fireEvent.click(blocker);
    expect(clicked).not.toHaveBeenCalled();
    expect(document.activeElement?.textContent).toBe('Next');
  });

  it("switches to each step's view before showing it", () => {
    const onShowStep = vi.fn();
    const viewSteps: TourStep<'a' | 'b'>[] = [
      { id: 'one', view: 'a', title: 'One', body: '' },
      { id: 'two', view: 'b', title: 'Two', body: '' },
    ];
    render(<GuidedTour open steps={viewSteps} onClose={() => {}} onShowStep={onShowStep} isOnScreen={onScreen} />);
    expect(onShowStep).toHaveBeenLastCalledWith(viewSteps[0]);
    press('Next');
    expect(onShowStep).toHaveBeenLastCalledWith(viewSteps[1]);
  });
});

describe('useTour', () => {
  it('starts by itself once, after a short delay, and marks the tour seen', () => {
    const { result } = renderHook(() => useTour('teacher', { autoStart: true, delayMs: 700 }));
    expect(result.current.open).toBe(false);
    wait(700);
    expect(result.current.open).toBe(true);
    expect(localStorage.getItem(TOUR_STORAGE_KEYS.teacher)).toBeTruthy();
    act(() => result.current.close());
    expect(result.current.open).toBe(false);
    wait(5000);
    expect(result.current.open).toBe(false);
  });

  it('does not start by itself in tests, but Replay tour starts it from the first step', () => {
    const { result } = renderHook(() => useTour('student'));
    wait(5000);
    expect(result.current.open).toBe(false);
    act(() => requestTourReplay('student'));
    expect(result.current.open).toBe(true);
    const firstRun = result.current.run;
    act(() => result.current.close());
    act(() => requestTourReplay('teacher'));
    expect(result.current.open).toBe(false);
    act(() => requestTourReplay('student'));
    expect(result.current.run).toBe(firstRun + 1);
  });
});

describe('placeCard', () => {
  const viewport = { width: 1000, height: 800 };
  const card = { width: 300, height: 200 };

  it('centers the card when there is no control', () => {
    expect(placeCard(null, card, viewport)).toEqual({ top: 300, left: 350 });
  });

  it('puts the card below the control, or above it near the bottom', () => {
    expect(placeCard({ top: 10, left: 100, width: 100, height: 40 }, card, viewport)).toEqual({ top: 62, left: 8 });
    expect(placeCard({ top: 700, left: 800, width: 100, height: 40 }, card, viewport)).toEqual({
      top: 488,
      left: 692,
    });
  });

  it('keeps the card on screen beside a control that fills the screen', () => {
    const pos = placeCard({ top: 0, left: 0, width: 1000, height: 790 }, card, viewport);
    expect(pos.top).toBeGreaterThanOrEqual(8);
    expect(pos.top + card.height).toBeLessThanOrEqual(792);
  });
});

describe('studentTourSteps', () => {
  const ids = (englishOnly: boolean, phone: boolean) =>
    studentTourSteps(ENGLISH_PAGE, { englishOnly, phone }).map((step) => step.id);

  it('leaves out language and Paste text on English-only links', () => {
    expect(ids(false, false)).toEqual([
      'welcome',
      'language',
      'page-language',
      'read',
      'ask-ai',
      'paste',
      'pop-out',
      'save',
      'settings',
      'open',
    ]);
    expect(ids(true, false)).toEqual([
      'welcome',
      'page-language',
      'read',
      'ask-ai',
      'pop-out',
      'save',
      'settings',
      'open',
    ]);
  });

  it('keeps the phone tour short', () => {
    expect(ids(false, true)).toEqual(['welcome', 'ask-ai', 'paste', 'phone-settings']);
  });
});

describe('teacherTourSteps', () => {
  it('follows the order of the teacher tour, with Settings after Pop out', () => {
    expect(teacherTourSteps().map((step) => step.id)).toEqual([
      'welcome',
      'listen',
      'languages',
      'views',
      'pop-out',
      'settings',
      'paste',
      'file',
      'lecture',
      'student-room',
      'lecture-file',
      'conversation',
      'face-to-face',
      'help',
    ]);
    expect(teacherTourSteps().find((step) => step.id === 'settings')?.target).toBe('settings');
  });

  it('shows the Student links icon inside the student room step', () => {
    const step = teacherTourSteps().find((s) => s.id === 'student-room');
    const { container } = render(<>{step?.body}</>);
    expect(container.textContent).toContain('clicking “ Student links” makes a link');
    expect(container.querySelector('svg.oh-tour-inline-icon')).toBeTruthy();
  });

  it('gives the phone tour the same words as the desktop tour where a phone works the same', () => {
    const desktop = Object.fromEntries(teacherTourSteps().map((step) => [step.id, step.title]));
    const phone = Object.fromEntries(phoneTeacherTourSteps().map((step) => [step.id, step.title]));
    expect(phone.welcome).toBe(desktop.welcome);
    expect(phone['phone-mic']).toBe(desktop.listen);
    expect(phone['phone-paste']).toBe(desktop.paste);
    expect(phone['phone-settings']).toBe(desktop.settings);
  });
});
