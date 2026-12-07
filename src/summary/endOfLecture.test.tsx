// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ConversationMode } from '../components/ConversationMode';
import * as drive from '../lib/googleDrive';
import { createSpeechHarness } from '../speech/__fixtures__/speechHarness';
import { MIN_SUMMARY_LINES } from './protocol';
import { resetSummaryStatus } from './summaryApi';

// Google sign-in and the Drive API are stubbed, as in DriveEverywhere.test.tsx
vi.mock('../lib/googleDrive', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/googleDrive')>();
  return {
    ...actual,
    ensureDriveSession: vi.fn(async () => ({ id: 'u1', email: 'teacher@school.edu', name: 'Teacher' })),
    saveLectureJsonToDrive: vi.fn(async (options: { fileName: string }) => ({
      file: { id: 'f1', name: options.fileName, webViewLink: 'https://drive.google.com/file/d/f1' },
      folder: { id: 'folder-1', name: 'OverHeard Saves' },
      updatedExisting: false,
    })),
  };
});

const speech = createSpeechHarness();

beforeEach(() => {
  localStorage.clear();
  resetSummaryStatus();
  speech.install();
  vi.mocked(drive.saveLectureJsonToDrive).mockClear();
  vi.mocked(drive.ensureDriveSession).mockClear();
  localStorage.setItem('overheard.conversation', JSON.stringify({ mode: 'lecture', showAllControls: true }));
  localStorage.setItem(
    'overheard.lecture',
    JSON.stringify(
      Array.from({ length: MIN_SUMMARY_LINES }, (_, i) => ({
        id: `l${i}`,
        timestamp: i,
        english: `Line ${i} about cells.`,
        translations: {},
        failedLangs: {},
      }))
    )
  );
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url === '/api/summary/status') return new Response(JSON.stringify({ available: true }));
      if (url === '/api/summary')
        return new Response(JSON.stringify({ ok: true, english: '- Cells are the smallest living units.' }));
      return new Response('{}');
    })
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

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

async function stopALongLecture() {
  const showAll = screen.queryByRole('button', { name: 'Show all controls' });
  if (showAll) fireEvent.click(showAll);
  fireEvent.click(screen.getByRole('button', { name: 'Start lecture' }));
  await act(async () => {});
  fireEvent.click(screen.getByRole('button', { name: 'Pause lecture' }));
  return screen.findByRole('region', { name: 'End of lecture' });
}

it('makes the summary and then opens the Drive save window with one click', async () => {
  renderLecture();
  const offer = await stopALongLecture();
  expect(offer.textContent).toContain('Add a summary at the top and save it to Google Drive?');
  await act(async () => {
    fireEvent.click(within(offer).getByRole('button', { name: 'Summarize and save' }));
  });
  const dialog = await screen.findByRole('dialog');
  // The summary is already in the lecture when the window opens
  expect(screen.getAllByText('Cells are the smallest living units.').length).toBeGreaterThan(0);
  await act(async () => {
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save to Drive' }));
  });
  await waitFor(() => expect(drive.saveLectureJsonToDrive).toHaveBeenCalledTimes(1));
  const saved = JSON.parse(vi.mocked(drive.saveLectureJsonToDrive).mock.calls[0][0].jsonContent);
  expect(Object.keys(saved).slice(0, 3)).toEqual(['format', 'version', 'summary']);
  expect(saved.summary).toMatchObject({ english: '- Cells are the smallest living units.', lineCount: 20 });
  // Saved and summarized: stopping again offers nothing until the lecture changes
  expect(screen.queryByRole('region', { name: 'End of lecture' })).toBeNull();
});

it('still offers the Drive save when this server has no AI key', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) =>
      url === '/api/summary/status' ? new Response(JSON.stringify({ available: false })) : new Response('{}')
    )
  );
  renderLecture();
  const offer = await stopALongLecture();
  expect(offer.textContent).toContain('Save it to Google Drive?');
  await act(async () => {
    fireEvent.click(within(offer).getByRole('button', { name: 'Save to Drive' }));
  });
  expect(await screen.findByRole('dialog')).toBeTruthy();
  expect(vi.mocked(fetch).mock.calls.some(([url]) => url === '/api/summary')).toBe(false);
});
