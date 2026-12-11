// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LectureEntry } from '../conversation/lectureState';
import type { CleanupRun } from '../summary/cleanupLog';
import { LectureTranscript } from './LectureTranscript';
import { CleanupReview } from './LectureView';

const line = (id: string, english: string, aside?: string): LectureEntry => ({
  id,
  timestamp: Number(id.slice(1)),
  english,
  translations: {},
  failedLangs: {},
  ...(aside ? { aside } : {}),
});

afterEach(cleanup);

describe('asides in the transcript', () => {
  it('shows an aside as one folded row that opens on click', () => {
    Element.prototype.scrollIntoView ??= () => {};
    render(
      <LectureTranscript
        entries={[
          line('l1', 'Open your notebooks.'),
          line('l2', 'I went to ACE this weekend.', 'Visiting the ACE school'),
          line('l3', 'They have a robotics lab.', 'Visiting the ACE school'),
          line('l4', 'Back to loops.'),
        ]}
        selectedLangs={[]}
        fontSize={20}
        isDark={false}
        isListening={false}
        speechLocal={null}
        interim=""
        liveTranslations={{}}
      />
    );
    expect(screen.getByText('Aside: Visiting the ACE school')).toBeTruthy();
    expect(screen.queryByText('They have a robotics lab.')).toBeNull();
    expect(screen.getByText('Back to loops.')).toBeTruthy();
    const toggle = screen.getByRole('button', { name: 'Show the aside about Visiting the ACE school' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggle);
    expect(screen.getByText('They have a robotics lab.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Hide the aside about Visiting the ACE school' })).toBeTruthy();
  });
});

describe('cleanup review (teacher only)', () => {
  it('lists each change with a way to undo it', () => {
    const runs: CleanupRun[] = [
      {
        createdAt: 1,
        changes: [
          { kind: 'aside', label: 'Visiting the ACE school', ids: ['l2', 'l3'] },
          { kind: 'fix', id: 'l5', before: 'Get cunt X', after: 'Get current X', translations: {} },
          { kind: 'drop', entry: line('l6', 'bro did you see that'), restored: true },
        ],
      },
    ];
    const restoreCleanup = vi.fn();
    render(<CleanupReview lecture={{ cleanupLog: runs, restoreCleanup }} />);
    expect(screen.getByText('Transcript cleanup: removed 0, corrected 1, asides 1')).toBeTruthy();
    expect(screen.getByText('Changed “Get cunt X” to “Get current X”')).toBeTruthy();
    expect(screen.getByText('Undone')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(restoreCleanup).toHaveBeenCalledWith(0, 1);
  });

  it('shows nothing before any cleanup ran', () => {
    const { container } = render(<CleanupReview lecture={{ cleanupLog: [], restoreCleanup: vi.fn() }} />);
    expect(container.innerHTML).toBe('');
  });
});
