// @vitest-environment jsdom
import React from 'react';
import { createSpeechHarness } from './speech/__fixtures__/speechHarness';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { LECTURE_STORAGE_KEY, type LectureEntry } from './conversation/lectureState';
import { updateConversationSettings } from './components/useConversationSettings';

// Stand-in for Lecture: shows the lines App hands it and lets the test start the lecture
vi.mock('./components/ConversationMode', () => ({
  ConversationMode: ({
    active,
    importedLecture,
    onStartAttempt,
    onExit,
  }: {
    active: boolean;
    importedLecture?: { seq: number; entries: LectureEntry[] } | null;
    onStartAttempt?: () => void;
    onExit: () => void;
  }) =>
    active ? (
      <section aria-label="Lecture test surface">
        <ol aria-label="Lecture lines">
          {importedLecture?.entries.map((entry) => (
            <li key={entry.id}>
              {entry.english} / {entry.translations.es ?? '(not translated)'}
            </li>
          ))}
        </ol>
        <button onClick={onStartAttempt}>Start lecture</button>
        <button onClick={onExit}>Exit lecture</button>
      </section>
    ) : null,
}));

import App from './App';

const speech = createSpeechHarness();

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState({}, '', '/?langs=es');
  speech.install();
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (url === '/api/config') return Response.json({ providers: ['gtx'] });
    if (url === '/api/mt' && init?.method === 'POST') {
      const { lang, text } = JSON.parse(String(init.body));
      return Response.json({ translation: `${lang}: ${text}`, provider: 'gtx' });
    }
    throw new Error('Unexpected request to ' + url);
  });
  updateConversationSettings((s) => ({ ...s, mode: 'lecture' }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

async function sayInColumns(...lines: string[]) {
  click(/Start Listening/);
  for (const line of lines) {
    await act(async () => {
      speech.latest().result(line, true);
    });
  }
}

async function openLecture() {
  await act(async () => {
    click('Lecture/Conversation');
  });
}

it('brings the Columns lines into Lecture only when asked, and offers them once', async () => {
  await act(async () => {
    render(<App />);
  });
  await sayInColumns('Open your books', 'Turn to page ten');
  await openLecture();

  // Nothing comes over on its own
  expect(screen.queryByRole('listitem')).toBeNull();
  expect(screen.getByText('You said 2 lines before switching to Lecture.')).toBeTruthy();

  click('Bring over what I said');
  const lines = screen.getAllByRole('listitem').map((li) => li.textContent);
  expect(lines).toEqual(['Open your books / es: Open your books', 'Turn to page ten / es: Turn to page ten']);
  expect(screen.queryByRole('region', { name: 'Bring over what you said' })).toBeNull();

  // Back in Columns and into Lecture again: the same lines aren't offered twice
  click('Exit lecture');
  await openLecture();
  expect(screen.queryByRole('region', { name: 'Bring over what you said' })).toBeNull();
});

it('adds the lines after a lecture that was already saved', async () => {
  const earlier = Date.now() - 60 * 60 * 1000;
  localStorage.setItem(
    LECTURE_STORAGE_KEY,
    JSON.stringify([{ id: 'old', timestamp: earlier, english: 'Yesterday', translations: {}, failedLangs: {} }])
  );
  await act(async () => {
    render(<App />);
  });
  await sayInColumns('Good morning');
  await openLecture();
  click('Bring over what I said');
  expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
    'Yesterday / (not translated)',
    'Good morning / es: Good morning',
  ]);
});

it('puts the offer away when dismissed or when the lecture starts, until new lines are said', async () => {
  await act(async () => {
    render(<App />);
  });
  await sayInColumns('First');
  await openLecture();
  click('No thanks');
  expect(screen.queryByRole('region', { name: 'Bring over what you said' })).toBeNull();

  click('Exit lecture');
  click(/Stop Listening|Start Listening/);
  await act(async () => {
    speech.latest().result('Second', true);
  });
  await openLecture();
  // Only the line said since the offer was put away
  expect(screen.getByText('You said 1 line before switching to Lecture.')).toBeTruthy();
  click('Start lecture');
  expect(screen.queryByRole('region', { name: 'Bring over what you said' })).toBeNull();
  expect(screen.queryByRole('listitem')).toBeNull();
});
