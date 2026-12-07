// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AboutModal } from './AboutModal';
import { TOUR_REPLAY_EVENT } from '../tour/tourStorage';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('AboutModal (Guide & FAQ)', () => {
  it('documents accurate Spacebar behavior and universal Pop out captions window', () => {
    const onClose = vi.fn();
    render(<AboutModal isOpen onClose={onClose} isEmbeddedIframe={false} />);

    expect(screen.getByText(/How to Use OverHeard — Guide & FAQ/i)).toBeTruthy();

    // Clarifies Spacebar does not toggle Start/Stop in Conversation (tap to switch) or Lecture mode
    expect(screen.getAllByText(/Tap to switch \(or Space\)/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Spacebar in Conversation \/ Lecture Mode/i)).toBeTruthy();

    // Clarifies Pop out captions floats above everything on screen (not just slides)
    expect(screen.getByText(/floats above everything on your screen/i)).toBeTruthy();
    expect(screen.getByText(/other desktop windows/i)).toBeTruthy();

    // Quick jump pills scroll to section smoothly
    const scrollIntoView = vi.fn();
    const faqSection = document.getElementById('guide-faq');
    expect(faqSection).toBeTruthy();
    if (faqSection) faqSection.scrollIntoView = scrollIntoView;
    fireEvent.click(screen.getByRole('button', { name: 'FAQ & Privacy' }));
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('describes student links and starts the tour once the guide closes', () => {
    const onClose = vi.fn();
    const replays: unknown[] = [];
    const listener = (event: Event) => replays.push((event as CustomEvent).detail);
    window.addEventListener(TOUR_REPLAY_EVENT, listener);
    render(<AboutModal isOpen onClose={onClose} isEmbeddedIframe={false} />);

    expect(screen.getByText(/English audio with text translations/)).toBeTruthy();
    expect(screen.getByText(/Reuse the room name every class/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Take the tour' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(replays).toEqual([{ kind: 'teacher', afterModalClose: true }]);
    window.removeEventListener(TOUR_REPLAY_EVENT, listener);
  });
});
