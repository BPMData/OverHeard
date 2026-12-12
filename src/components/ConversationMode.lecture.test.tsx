// @vitest-environment jsdom
import React from 'react';
import { createSpeechHarness, speechAcrossRestart } from '../speech/__fixtures__/speechHarness';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConversationMode } from './ConversationMode';

const speech = createSpeechHarness();

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  speech.install();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('opens and focuses room setup before starting a lecture with simple controls', () => {
  render(
    <ConversationMode
      active
      fontSize={32}
      isDark
      translate={vi.fn(async () => '')}
      selectedLangs={['es']}
      mtPreference="auto"
      onExit={vi.fn()}
      onPermissionDenied={vi.fn()}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: 'Lecture' }));
  expect(screen.queryByRole('textbox', { name: /Room code/ })).toBeNull();
  // One click opens the Create form itself, ready for a code and PIN
  const share = screen.getByRole('button', { name: 'Create student room' });
  fireEvent.click(share);
  expect(screen.getByRole('dialog', { name: 'Create a room' })).toBeTruthy();
  expect(document.activeElement).toBe(screen.getByRole('textbox', { name: /Room code/ }));
  fireEvent.click(share);
  expect(screen.queryByRole('dialog', { name: 'Create a room' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Start lecture' }));
  expect(screen.getByRole('dialog', { name: 'Create a room' })).toBeTruthy();
  expect(document.activeElement).toBe(screen.getByRole('textbox', { name: /Room code/ }));
  expect(speech.instances).toHaveLength(0);
});

function stubRoomServer() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/rooms' && init?.method === 'POST') {
        return new Response(JSON.stringify({ code: 'bio-p2', token: 'tok' }), { status: 201 });
      }
      return new Response(JSON.stringify({ revision: 1, ok: true }), { status: 200 });
    })
  );
}

function renderLecture() {
  render(
    <ConversationMode
      active
      fontSize={32}
      isDark
      translate={vi.fn(async (text: string) => `es:${text}`)}
      selectedLangs={['es']}
      mtPreference="auto"
      onExit={vi.fn()}
      onPermissionDenied={vi.fn()}
    />
  );
}

describe('making a room from Start lecture', () => {
  beforeEach(() => {
    vi.useRealTimers();
    sessionStorage.clear();
    stubRoomServer();
  });
  afterEach(() => sessionStorage.clear());

  it('starts the lecture as soon as the room is made, with no second press', async () => {
    renderLecture();
    fireEvent.click(screen.getByRole('button', { name: 'Lecture' }));
    fireEvent.click(screen.getByRole('button', { name: 'Start lecture' }));
    fireEvent.change(screen.getByLabelText('Room PIN'), { target: { value: '1234' } });
    fireEvent.submit(screen.getByLabelText('Room PIN'));
    await waitFor(() => expect(screen.getByText('Room: bio-p2')).toBeTruthy());
    await waitFor(() => expect(speech.instances.length).toBeGreaterThan(0));
    expect(screen.getByRole('button', { name: 'Pause lecture' })).toBeTruthy();
  });

  it('only makes the room when the form was opened by Create student room', async () => {
    renderLecture();
    fireEvent.click(screen.getByRole('button', { name: 'Lecture' }));
    fireEvent.click(screen.getByRole('button', { name: 'Create student room' }));
    fireEvent.change(screen.getByLabelText('Room PIN'), { target: { value: '1234' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    await waitFor(() => expect(screen.getByText('Room: bio-p2')).toBeTruthy());
    expect(speech.instances).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Start lecture' })).toBeTruthy();
  });

  it('forgets the Start lecture press once the form is closed without a room', async () => {
    renderLecture();
    fireEvent.click(screen.getByRole('button', { name: 'Lecture' }));
    fireEvent.click(screen.getByRole('button', { name: 'Start lecture' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close without creating a room' }));
    expect(screen.queryByRole('dialog', { name: 'Create a room' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Create room' }));
    fireEvent.change(screen.getByLabelText('Room PIN'), { target: { value: '1234' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    await waitFor(() => expect(screen.getByText('Room: bio-p2')).toBeTruthy());
    expect(speech.instances).toHaveLength(0);
  });

  it('moves the gold glow along the click chain: room, then join code and Start, then Resume', async () => {
    const glows = (name: string | RegExp) => screen.getByRole('button', { name }).classList.contains('oh-beckon');
    renderLecture();
    fireEvent.click(screen.getByRole('button', { name: 'Lecture' }));
    // 1. No room: only the room button glows
    expect(glows('Create student room')).toBe(true);
    expect(glows('Start lecture')).toBe(false);
    // The open form carries the glow on its Create button
    fireEvent.click(screen.getByRole('button', { name: 'Create student room' }));
    expect(glows('Create student room')).toBe(false);
    expect(glows('Create')).toBe(true);
    fireEvent.change(screen.getByLabelText('Room PIN'), { target: { value: '1234' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    await waitFor(() => expect(screen.getByText('Room: bio-p2')).toBeTruthy());
    // 2. Room made: Show join code and Start lecture glow together
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Create student room' })).toBeNull());
    expect(glows('Show join code')).toBe(true);
    expect(glows('Start lecture')).toBe(true);
    // Each stops once clicked
    fireEvent.click(screen.getByRole('button', { name: 'Show join code' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close join info' }));
    expect(glows('Show join code')).toBe(false);
    expect(glows('Start lecture')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Start lecture' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Pause lecture' })).toBeTruthy());
    // 3. Running: nothing glows
    expect(document.querySelectorAll('.oh-beckon')).toHaveLength(0);
    // 4. Paused: Resume lecture glows
    fireEvent.click(screen.getByRole('button', { name: 'Pause lecture' }));
    expect(glows('Resume lecture')).toBe(true);
    expect(glows('Show join code')).toBe(false);
  });

  it('keeps the join code glowing until it is shown, even after a pause', async () => {
    const glows = (name: string) => screen.getByRole('button', { name }).classList.contains('oh-beckon');
    renderLecture();
    fireEvent.click(screen.getByRole('button', { name: 'Lecture' }));
    fireEvent.click(screen.getByRole('button', { name: 'Start lecture' }));
    fireEvent.change(screen.getByLabelText('Room PIN'), { target: { value: '1234' } });
    fireEvent.submit(screen.getByLabelText('Room PIN'));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Pause lecture' })).toBeTruthy());
    expect(glows('Show join code')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Pause lecture' }));
    expect(glows('Show join code')).toBe(true);
    expect(glows('Resume lecture')).toBe(true);
  });

  it('on a phone, starts the lecture and closes the settings sheet once the room is made', async () => {
    localStorage.setItem('overheard.conversation', JSON.stringify({ mode: 'lecture' }));
    window.history.replaceState(null, '', '/?layout=phone');
    try {
      renderLecture();
      fireEvent.click(screen.getByRole('button', { name: /^Start lecture\. Press and hold/ }));
      const sheet = screen.getByRole('dialog', { name: 'Lecture settings and room' });
      fireEvent.change(within(sheet).getByLabelText('Room PIN'), { target: { value: '1234' } });
      fireEvent.click(within(sheet).getByRole('button', { name: 'Create' }));
      await waitFor(() => expect(speech.instances.length).toBeGreaterThan(0));
      await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Lecture settings and room' })).toBeNull());
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });
});

it('shows Clear lecture in simple controls only after the room is ended', async () => {
  vi.useRealTimers();
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/rooms' && init?.method === 'POST') {
        return new Response(JSON.stringify({ code: 'bio-p2', token: 'tok' }), { status: 201 });
      }
      return new Response(JSON.stringify({ revision: 1, ok: true }), { status: 200 });
    })
  );
  vi.stubGlobal(
    'confirm',
    vi.fn(() => true)
  );
  render(
    <ConversationMode
      active
      fontSize={32}
      isDark
      translate={vi.fn(async (text: string) => `es:${text}`)}
      selectedLangs={['es']}
      mtPreference="auto"
      onExit={vi.fn()}
      onPermissionDenied={vi.fn()}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: 'Lecture' }));
  fireEvent.click(screen.getByRole('button', { name: 'Create student room' }));
  fireEvent.change(screen.getByLabelText('Room PIN'), { target: { value: '1234' } });
  fireEvent.click(screen.getByRole('button', { name: 'Create' }));
  await waitFor(() => expect(screen.getByText('Room: bio-p2')).toBeTruthy());
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Create student room' })).toBeNull());

  fireEvent.click(screen.getByRole('button', { name: 'Start lecture' }));
  await waitFor(() => expect(speech.instances.length).toBeGreaterThan(0));
  act(() =>
    speech.instances[0].onresult?.({
      resultIndex: 0,
      results: [{ isFinal: true, 0: { transcript: 'Cells divide by mitosis' } }],
    })
  );
  await waitFor(() => expect(screen.getByText('Cells divide by mitosis')).toBeTruthy());
  fireEvent.click(screen.getByRole('button', { name: 'Pause lecture' }));
  // While the room is live, simple controls keep Clear lecture hidden
  expect(screen.queryByRole('button', { name: 'Clear lecture' })).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'End room' }));
  const clear = await screen.findByRole('button', { name: 'Clear lecture' });
  fireEvent.click(clear);
  await waitFor(() => expect(screen.queryByText('Cells divide by mitosis')).toBeNull());
  expect(screen.queryByRole('button', { name: 'Clear lecture' })).toBeNull();
});

describe('ConversationMode Lecture mode', () => {
  it('keeps the unfinished clause when the browser ends a healthy session', async () => {
    render(
      <ConversationMode
        active
        fontSize={32}
        isDark
        translate={vi.fn(async (text) => text)}
        selectedLangs={[]}
        mtPreference="auto"
        onExit={vi.fn()}
        onPermissionDenied={vi.fn()}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Lecture' }));
    fireEvent.click(screen.getByRole('button', { name: 'Show all controls' }));
    fireEvent.click(screen.getByRole('button', { name: 'Start lecture' }));
    await speech.replay(speechAcrossRestart);
    expect(screen.getByText('Turn the page')).toBeTruthy();
    expect(screen.getByText('Read the heading')).toBeTruthy();
    expect(speech.instances).toHaveLength(2);
  });

  it('switches into Lecture mode, streams live English -> multi-language columns, keeps full history, and persists locally', async () => {
    const translate = vi.fn(async (text: string, target: string, source: string) => {
      return `${source}>${target}:${text}`;
    });
    const onOpenLanguages = vi.fn();
    const onExit = vi.fn();

    const { rerender } = render(
      <ConversationMode
        active
        fontSize={32}
        isDark
        translate={translate}
        selectedLangs={['es', 'pt']}
        onOpenLanguages={onOpenLanguages}
        mtPreference="auto"
        onExit={onExit}
        onPermissionDenied={vi.fn()}
      />
    );

    // Switch to Lecture sub-mode
    fireEvent.click(screen.getByRole('button', { name: 'Lecture' }));
    expect(screen.queryByLabelText('Side A name')).toBeNull();
    expect(screen.getByRole('button', { name: 'Languages: Spanish, Portuguese' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Languages: Spanish, Portuguese' }));
    expect(onOpenLanguages).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Show all controls' }));
    // Start continuous English lecture
    fireEvent.click(screen.getByRole('button', { name: 'Start lecture' }));
    expect(speech.instances).toHaveLength(1);
    const rec = speech.instances[0];
    expect(rec.lang).toBe('en-US');
    expect(rec.continuous).toBe(true);
    expect(rec.interimResults).toBe(true);
    expect(screen.getByRole('status').textContent).toContain('Listening continuously in English');

    // Interim speech streams live Spanish and Portuguese columns before sentence finishes
    await act(async () => {
      rec.onresult?.({
        resultIndex: 0,
        results: [{ isFinal: false, 0: { transcript: 'Today we will study gravity' } }],
      });
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    expect(screen.getByText('Speaking live…')).toBeTruthy();
    expect(screen.getByText('en>es:Today we will study gravity')).toBeTruthy();
    expect(screen.getByText('en>pt:Today we will study gravity')).toBeTruthy();

    // Finalize first sentence, then speak and finalize a second sentence: both remain permanently visible
    await act(async () => {
      rec.onresult?.({
        resultIndex: 0,
        results: [{ isFinal: true, 0: { transcript: 'First lecture sentence' } }],
      });
    });
    await act(async () => {
      rec.onresult?.({
        resultIndex: 0,
        results: [{ isFinal: true, 0: { transcript: 'Second lecture sentence' } }],
      });
    });

    await act(async () => {});
    expect(screen.getByText('First lecture sentence')).toBeTruthy();
    expect(screen.getByText('en>es:First lecture sentence')).toBeTruthy();
    expect(screen.getByText('en>pt:First lecture sentence')).toBeTruthy();
    expect(screen.getByText('Second lecture sentence')).toBeTruthy();
    expect(screen.getByText('en>es:Second lecture sentence')).toBeTruthy();
    expect(screen.getByText('en>pt:Second lecture sentence')).toBeTruthy();

    // Adding a third language mid-lecture automatically populates the new column for stored lines
    rerender(
      <ConversationMode
        active
        fontSize={32}
        isDark
        translate={translate}
        selectedLangs={['es', 'pt', 'fr']}
        onOpenLanguages={onOpenLanguages}
        mtPreference="auto"
        onExit={onExit}
        onPermissionDenied={vi.fn()}
      />
    );
    await act(async () => {});
    expect(screen.getByText('en>fr:First lecture sentence')).toBeTruthy();
    expect(screen.getByText('en>fr:Second lecture sentence')).toBeTruthy();

    // Unmount and remount: stored lecture entries and sub-mode choice persist in localStorage
    cleanup();
    render(
      <ConversationMode
        active
        fontSize={32}
        isDark
        translate={translate}
        selectedLangs={['es', 'pt']}
        mtPreference="auto"
        onExit={onExit}
        onPermissionDenied={vi.fn()}
      />
    );
    expect(screen.getByText('First lecture sentence')).toBeTruthy();
    expect(screen.getByText('Second lecture sentence')).toBeTruthy();

    // Exit stops lecture cleanly and calls onExit
    fireEvent.click(screen.getByRole('button', { name: 'Back to Columns view' }));
    expect(onExit).toHaveBeenCalledTimes(1);

    // Confirm Clear lecture removes rows
    vi.stubGlobal(
      'confirm',
      vi.fn(() => true)
    );
    fireEvent.click(screen.getByRole('button', { name: 'File' }));
    fireEvent.click(screen.getByRole('button', { name: 'Clear lecture' }));
    expect(screen.queryByText('First lecture sentence')).toBeNull();
  });

  it('allows typing a line directly into the permanent lecture log and stops mic when switching to Two-way', async () => {
    const translate = vi.fn(async (text: string, target: string) => `${target}:${text}`);
    render(
      <ConversationMode
        active
        fontSize={32}
        isDark
        translate={translate}
        selectedLangs={['es', 'pt']}
        mtPreference="auto"
        onExit={vi.fn()}
        onPermissionDenied={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Lecture' }));
    fireEvent.click(screen.getByRole('button', { name: 'Show all controls' }));
    fireEvent.click(screen.getByRole('button', { name: 'Start lecture' }));
    const rec = speech.instances[0];

    fireEvent.change(screen.getByLabelText('Lecture line text'), {
      target: { value: 'Quiz starts at noon' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    await act(async () => {});

    expect(screen.getByText('Quiz starts at noon')).toBeTruthy();
    expect(screen.getByText('es:Quiz starts at noon')).toBeTruthy();
    expect(screen.getByText('pt:Quiz starts at noon')).toBeTruthy();

    // Switching back to Two-way stops continuous lecture speech
    fireEvent.click(screen.getByRole('button', { name: 'Conversation' }));
    expect(rec.abort).toHaveBeenCalled();
    expect(screen.getByLabelText('Side A name')).toBeTruthy();
  });
});

it('does not pair a late interim translation with newer English speech', async () => {
  let finishOld!: (value: string) => void;
  const translate = vi.fn(
    () =>
      new Promise<string>((resolve) => {
        finishOld = resolve;
      })
  );
  render(
    <ConversationMode
      active
      fontSize={32}
      isDark
      translate={translate}
      selectedLangs={['es']}
      mtPreference="auto"
      onExit={vi.fn()}
      onPermissionDenied={vi.fn()}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: /^Lecture$/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Show all controls' }));
  fireEvent.click(screen.getByRole('button', { name: 'Start lecture' }));
  const rec = speech.instances[0];
  await act(async () =>
    rec.onresult?.({
      resultIndex: 0,
      results: [{ isFinal: false, 0: { transcript: 'The old sentence has six words' } }],
    })
  );
  expect(translate).toHaveBeenCalledTimes(1);
  await act(async () =>
    rec.onresult?.({ resultIndex: 0, results: [{ isFinal: false, 0: { transcript: 'A new sentence' } }] })
  );
  await act(async () => finishOld('Late translation of old English'));
  expect(screen.getByText('A new sentence')).toBeTruthy();
  expect(screen.queryByText('Late translation of old English')).toBeNull();
});

it('suspends teacher lecture speech recognition while reading a cell aloud and resumes when done', async () => {
  class FakeUtterance {
    text: string;
    lang = '';
    voice: { lang: string } | null = null;
    onend: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor(text: string) {
      this.text = text;
    }
  }
  const spokenQueue: FakeUtterance[] = [];
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
  vi.stubGlobal('speechSynthesis', {
    speak: vi.fn((u: FakeUtterance) => spokenQueue.push(u)),
    pause: vi.fn(),
    resume: vi.fn(),
    cancel: vi.fn(() => {
      spokenQueue.length = 0;
    }),
    getVoices: () => [{ lang: 'pt-BR' }, { lang: 'es-MX' }],
    get speaking() {
      return spokenQueue.length > 0;
    },
    get pending() {
      return spokenQueue.length > 1;
    },
  });

  const translate = vi.fn(async (text: string, target: string) => `${target}:${text}`);
  render(
    <ConversationMode
      active
      fontSize={32}
      isDark
      translate={translate}
      selectedLangs={['es', 'pt']}
      mtPreference="auto"
      onExit={vi.fn()}
      onPermissionDenied={vi.fn()}
    />
  );

  fireEvent.click(screen.getByRole('button', { name: /^Lecture$/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Show all controls' }));
  fireEvent.change(screen.getByLabelText('Playback language'), { target: { value: 'pt' } });
  fireEvent.change(screen.getByLabelText('Voice'), { target: { value: 'pt_BR-cadu-medium' } });
  expect(JSON.parse(localStorage.getItem('overheard.voices')!).pt).toBe('pt_BR-cadu-medium');

  fireEvent.click(screen.getByRole('button', { name: 'Start lecture' }));
  expect(speech.instances).toHaveLength(1);
  const firstRec = speech.instances[0];

  fireEvent.change(screen.getByLabelText('Lecture line text'), {
    target: { value: 'Open your books' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  await act(async () => {});

  // Click read-from-here on Portuguese cell: suspends lecture mic while speaking
  fireEvent.click(screen.getByRole('button', { name: 'Read from #1 in Portuguese' }));
  expect(firstRec.abort).toHaveBeenCalled();
  expect(spokenQueue).toHaveLength(1);
  expect(spokenQueue[0].text).toBe('pt:Open your books');

  // Finishing playback resumes lecture speech recognition automatically
  await act(async () => {
    spokenQueue.shift()?.onend?.();
  });
  expect(speech.instances).toHaveLength(2);
});

it('clicking the top-left OverHeard brand stops active lecture capture and calls onHome (or falls back to onExit)', () => {
  const onExit = vi.fn();
  const onHome = vi.fn();
  const translate = vi.fn(async (text: string) => text);
  const { rerender } = render(
    <ConversationMode
      active
      fontSize={32}
      isDark
      translate={translate}
      selectedLangs={['es']}
      mtPreference="auto"
      onExit={onExit}
      onHome={onHome}
      onPermissionDenied={vi.fn()}
    />
  );

  fireEvent.click(screen.getByRole('button', { name: /^Lecture$/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Show all controls' }));
  fireEvent.click(screen.getByRole('button', { name: 'Start lecture' }));
  const rec = speech.instances[0];
  expect(rec).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'OverHeard — Go to Columns view' }));
  expect(rec.abort).toHaveBeenCalled();
  expect(onHome).toHaveBeenCalledTimes(1);
  expect(onExit).not.toHaveBeenCalled();

  rerender(
    <ConversationMode
      active
      fontSize={32}
      isDark
      translate={translate}
      selectedLangs={['es']}
      mtPreference="auto"
      onExit={onExit}
      onPermissionDenied={vi.fn()}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: 'OverHeard — Go to Columns view' }));
  expect(onExit).toHaveBeenCalledTimes(1);
});

it('streams live translations through a long run-on sentence without a pause', async () => {
  const translate = vi.fn(async (text: string) => `es:${text}`);
  render(
    <ConversationMode
      active
      fontSize={32}
      isDark
      translate={translate}
      selectedLangs={['es']}
      mtPreference="auto"
      onExit={vi.fn()}
      onPermissionDenied={vi.fn()}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: /^Lecture$/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Show all controls' }));
  fireEvent.click(screen.getByRole('button', { name: 'Start lecture' }));
  const rec = speech.instances[0];
  const words = Array.from({ length: 120 }, (_, i) => `word${i}`);
  for (let n = 10; n <= words.length; n += 10) {
    const transcript = words.slice(0, n).join(' ');
    await act(async () => rec.onresult?.({ resultIndex: 0, results: [{ isFinal: false, 0: { transcript } }] }));
    await act(async () => {
      vi.advanceTimersByTime(100);
    });
  }
  await act(async () => {
    vi.advanceTimersByTime(400);
  });
  await act(async () => {
    vi.advanceTimersByTime(400);
  });
  // No pause and no final result, yet the live row is translated up to the latest words
  expect(screen.getByText(/es:word0 .*es:.*word119/)).toBeTruthy();
  // Requests stay small instead of growing with the sentence
  const longest = Math.max(...translate.mock.calls.map(([text]) => text.length));
  expect(longest).toBeLessThan(200);
});

it('chooses when to read aloud from the Read menu, which closes after each choice', () => {
  render(
    <ConversationMode
      active
      fontSize={32}
      isDark
      translate={vi.fn(async () => '')}
      selectedLangs={['es']}
      mtPreference="auto"
      onExit={vi.fn()}
      onPermissionDenied={vi.fn()}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: /^Lecture$/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Show all controls' }));
  const saved = () => JSON.parse(localStorage.getItem('overheard.conversation')!);
  const choose = (mode: string) => {
    fireEvent.click(screen.getByRole('button', { name: /^Read aloud: / }));
    fireEvent.click(screen.getByRole('radio', { name: mode }));
    expect(screen.queryByRole('radio', { name: mode })).toBeNull();
  };
  expect(screen.getByRole('button', { name: 'Read aloud: Off' })).toBeTruthy();

  choose('While I talk (headphones)');
  expect(screen.getByRole('button', { name: 'Read aloud: While I talk (headphones)' })).toBeTruthy();
  expect(saved().lectureLiveReadAloud).toBe(true);

  choose('Off');
  expect(screen.getByRole('button', { name: 'Read aloud: Off' })).toBeTruthy();
  expect(saved().lectureLiveReadAloud).toBe(false);

  // Turning reading back on after each pause doesn't silently turn "While I talk" back on
  choose('After I finish speaking');
  expect(screen.getByRole('button', { name: 'Read aloud: After I finish speaking' })).toBeTruthy();
  expect(saved().lectureLiveReadAloud).toBe(false);
});

it('pops the teacher lecture out into a floating window from the full toolbar', async () => {
  const pipDocument = document.implementation.createHTMLDocument('PiP');
  const win = { document: pipDocument, addEventListener: vi.fn(), close: vi.fn(), closed: false };
  const requestWindow = vi.fn(async () => win);
  vi.stubGlobal('documentPictureInPicture', { requestWindow });
  render(
    <ConversationMode
      active
      fontSize={32}
      isDark
      translate={vi.fn(async () => 'Hola clase')}
      selectedLangs={['es']}
      mtPreference="auto"
      onExit={vi.fn()}
      onPermissionDenied={vi.fn()}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: /^Lecture$/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Show all controls' }));
  const pop = screen.getByRole('button', { name: 'Pop out lecture' });

  fireEvent.change(screen.getByLabelText('Lecture line text'), { target: { value: 'Hello class' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(50);
  });

  fireEvent.click(pop);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(requestWindow).toHaveBeenCalledTimes(1);
  expect(within(pipDocument.body).getByText('Hello class')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Close pop-out' }).className).toContain('is-open');

  // Leaving Lecture mode closes the floating window
  fireEvent.click(screen.getByRole('button', { name: 'Conversation' }));
  expect(win.close).toHaveBeenCalled();
});

it('keeps Settings and an exit to the previous view in the simple lecture toolbar', () => {
  render(
    <ConversationMode
      active
      fontSize={32}
      isDark
      translate={vi.fn()}
      selectedLangs={['es']}
      mtPreference="auto"
      onExit={vi.fn()}
      onPermissionDenied={vi.fn()}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: /^Lecture$/ }));
  expect(screen.getByRole('button', { name: 'Show all controls' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Settings' }).className).toContain('conversation-settings-btn');
  expect(screen.getByRole('button', { name: 'Back to Columns view' }).className).toContain('conversation-exit');
});

it('can always show all lecture controls from Settings, and remembers it', () => {
  const props = {
    active: true,
    fontSize: 32,
    isDark: true,
    translate: vi.fn(),
    selectedLangs: ['es' as const],
    mtPreference: 'auto',
    onExit: vi.fn(),
    onPermissionDenied: vi.fn(),
  };
  const { unmount } = render(<ConversationMode {...props} />);
  fireEvent.click(screen.getByRole('button', { name: /^Lecture$/ }));
  expect(screen.getByRole('button', { name: 'Show all controls' }).getAttribute('aria-expanded')).toBe('false');
  expect(screen.queryByRole('group', { name: 'Additional lecture controls' })).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  fireEvent.click(screen.getByRole('checkbox', { name: /Always show all lecture controls/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Done' }));
  expect(screen.getByRole('group', { name: 'Additional lecture controls' }).hidden).toBe(false);
  expect(screen.queryByRole('button', { name: 'Show all controls' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Use simple controls' })).toBeNull();

  unmount();
  render(<ConversationMode {...props} />);
  expect(screen.getByRole('group', { name: 'Additional lecture controls' }).hidden).toBe(false);
  expect(screen.queryByRole('button', { name: 'Use simple controls' })).toBeNull();
});

it('lets the teacher correct a lecture line, pausing the mic and translating the correction', async () => {
  const pending = new Map<string, (value: string) => void>();
  const translate = vi.fn(
    (text: string, target: string) =>
      new Promise<string>((resolve) => {
        pending.set(`${target}:${text}`, (value) => resolve(value));
      })
  );
  render(
    <ConversationMode
      active
      fontSize={32}
      isDark
      translate={translate}
      selectedLangs={['es']}
      mtPreference="auto"
      onExit={vi.fn()}
      onPermissionDenied={vi.fn()}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: /^Lecture$/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Show all controls' }));
  fireEvent.click(screen.getByRole('button', { name: 'Start lecture' }));
  const rec = speech.instances[0];

  fireEvent.change(screen.getByLabelText('Lecture line text'), { target: { value: 'The quiz is at noun' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  await act(async () => {});
  expect(pending.has('es:The quiz is at noun')).toBe(true);

  // Clicking the English opens a text box and pauses the microphone
  fireEvent.click(screen.getByRole('button', { name: 'Correct line: The quiz is at noun' }));
  expect(rec.abort).toHaveBeenCalled();
  const box = screen.getByRole('textbox', { name: 'Correct this English line' });
  fireEvent.change(box, { target: { value: 'The quiz is at noon' } });
  fireEvent.keyDown(box, { key: 'Enter' });
  await act(async () => {});

  // Listening resumes, the corrected line is marked and translated again
  expect(speech.instances).toHaveLength(2);
  expect(screen.queryByRole('textbox', { name: 'Correct this English line' })).toBeNull();
  expect(screen.getByText('The quiz is at noon')).toBeTruthy();
  expect(screen.getByText(/edited/)).toBeTruthy();
  expect(pending.has('es:The quiz is at noon')).toBe(true);

  // The original translation arriving late is dropped; the correction's is kept
  await act(async () => pending.get('es:The quiz is at noun')!('El examen es al sustantivo'));
  await act(async () => pending.get('es:The quiz is at noon')!('El examen es al mediodía'));
  expect(screen.queryByText('El examen es al sustantivo')).toBeNull();
  expect(screen.getByText('El examen es al mediodía')).toBeTruthy();

  // Escape cancels without changing anything
  fireEvent.click(screen.getByRole('button', { name: 'Correct line: The quiz is at noon' }));
  const again = screen.getByRole('textbox', { name: 'Correct this English line' });
  fireEvent.change(again, { target: { value: 'Something else' } });
  fireEvent.keyDown(again, { key: 'Escape' });
  expect(screen.getByText('The quiz is at noon')).toBeTruthy();
  expect(translate).toHaveBeenCalledTimes(2);
});

it('translates a correction once when it is saved, not for each letter typed', async () => {
  const translate = vi.fn(async (text: string, target: string) => `${target}:${text}`);
  render(
    <ConversationMode
      active
      fontSize={32}
      isDark
      translate={translate}
      selectedLangs={['es', 'pt']}
      mtPreference="auto"
      onExit={vi.fn()}
      onPermissionDenied={vi.fn()}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: /^Lecture$/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Show all controls' }));
  fireEvent.change(screen.getByLabelText('Lecture line text'), { target: { value: 'Jello class' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  await act(async () => {});
  translate.mockClear();

  fireEvent.click(screen.getByRole('button', { name: 'Correct line: Jello class' }));
  const box = screen.getByRole('textbox', { name: 'Correct this English line' });
  fireEvent.change(box, { target: { value: '' } });
  for (const typed of ['H', 'He', 'Hel', 'Hell', 'Hello', 'Hello ', 'Hello c', 'Hello class']) {
    fireEvent.change(box, { target: { value: typed } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
  }
  // Nothing is translated while typing, even after pauses
  expect(translate).not.toHaveBeenCalled();

  fireEvent.blur(box);
  await act(async () => {});
  // One request per language, for the finished text only
  expect(translate.mock.calls.map(([text, target]) => `${target}:${text}`).sort()).toEqual([
    'es:Hello class',
    'pt:Hello class',
  ]);
  expect(screen.getByText('es:Hello class')).toBeTruthy();
});

it('deletes a whole lecture line from its trash button or by emptying its correction, after asking', async () => {
  const translate = vi.fn(async (text: string, target: string) => `${target}:${text}`);
  const confirm = vi.fn(() => false);
  vi.stubGlobal('confirm', confirm);
  render(
    <ConversationMode
      active
      fontSize={32}
      isDark
      translate={translate}
      selectedLangs={['es']}
      mtPreference="auto"
      onExit={vi.fn()}
      onPermissionDenied={vi.fn()}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: /^Lecture$/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Show all controls' }));
  for (const line of ['Good morning', 'Oops, that was private', 'Open your books']) {
    fireEvent.change(screen.getByLabelText('Lecture line text'), { target: { value: line } });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  }
  await act(async () => {});

  // Cancelling the question keeps the line
  fireEvent.click(screen.getByRole('button', { name: 'Delete line #2' }));
  expect(confirm).toHaveBeenCalledWith(expect.stringContaining('Oops, that was private'));
  expect(screen.getByText('Oops, that was private')).toBeTruthy();

  confirm.mockReturnValue(true);
  fireEvent.click(screen.getByRole('button', { name: 'Delete line #2' }));
  expect(screen.queryByText('Oops, that was private')).toBeNull();
  expect(screen.queryByText('es:Oops, that was private')).toBeNull();
  expect(screen.getByText('Open your books')).toBeTruthy();

  // Selecting all the text in a correction and deleting it removes the line too
  fireEvent.click(screen.getByRole('button', { name: 'Correct line: Good morning' }));
  const box = screen.getByRole('textbox', { name: 'Correct this English line' });
  fireEvent.change(box, { target: { value: '' } });
  fireEvent.keyDown(box, { key: 'Enter' });
  expect(screen.queryByText('Good morning')).toBeNull();
  expect(screen.getByRole('button', { name: 'Delete line #1' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Delete line #2' })).toBeNull();
});
