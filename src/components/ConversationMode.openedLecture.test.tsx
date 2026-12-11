// @vitest-environment jsdom
import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createSpeechHarness } from '../speech/__fixtures__/speechHarness';
import { ConversationMode } from './ConversationMode';
import { createLectureEntry, LECTURE_STORAGE_KEY } from '../conversation/lectureState';
import { roomJson } from '../rooms/protocol';

// A lecture file the teacher opens shows now, but isn't put back on the next visit.
// A lecture recorded here still comes back after a refresh or crash.

const speech = createSpeechHarness();

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  localStorage.setItem('overheard.conversation', JSON.stringify({ mode: 'lecture' }));
  speech.install();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const translate = vi.fn(async (text: string, target: string) => `${target}:${text}`);

function openLecture(importedLecture?: React.ComponentProps<typeof ConversationMode>['importedLecture']) {
  return render(
    <ConversationMode
      active
      fontSize={32}
      isDark
      translate={translate}
      selectedLangs={['es']}
      mtPreference="auto"
      onExit={vi.fn()}
      onPermissionDenied={vi.fn()}
      importedLecture={importedLecture}
    />
  );
}

const fileLines = () => [createLectureEntry('Line from the opened file', 1_700_000_000_000)];

it('shows an opened lecture file, then starts blank on the next visit', async () => {
  openLecture({ seq: 1, entries: fileLines(), opened: true });
  await act(async () => {});
  expect(screen.getByText('Line from the opened file')).toBeTruthy();

  cleanup();
  openLecture();
  await act(async () => {});
  expect(screen.queryByText('Line from the opened file')).toBeNull();
  expect(localStorage.getItem(LECTURE_STORAGE_KEY)).toBeNull();
});

it('drops the old recorded lecture too once a file replaced it', async () => {
  localStorage.setItem(LECTURE_STORAGE_KEY, JSON.stringify([createLectureEntry('Yesterday, recorded')]));
  openLecture({ seq: 1, entries: fileLines(), opened: true });
  await act(async () => {});
  expect(screen.queryByText('Yesterday, recorded')).toBeNull();

  cleanup();
  openLecture();
  await act(async () => {});
  expect(screen.queryByText('Yesterday, recorded')).toBeNull();
  expect(screen.queryByText('Line from the opened file')).toBeNull();
});

it('keeps an opened file once the teacher adds new lines on top of it', async () => {
  openLecture({ seq: 1, entries: fileLines(), opened: true });
  await act(async () => {});
  fireEvent.click(screen.getByRole('button', { name: 'Show all controls' }));
  fireEvent.change(screen.getByLabelText('Lecture line text'), { target: { value: 'A new line today' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  await act(async () => {});

  cleanup();
  openLecture();
  await act(async () => {});
  expect(screen.getByText('Line from the opened file')).toBeTruthy();
  expect(screen.getByText('A new line today')).toBeTruthy();
});

it('still brings back lines brought over from Columns (not an opened file)', async () => {
  openLecture({ seq: 1, entries: [createLectureEntry('Said in Columns')] });
  await act(async () => {});

  cleanup();
  openLecture();
  await act(async () => {});
  expect(screen.getByText('Said in Columns')).toBeTruthy();
});

it('keeps an opened file through a refresh while this tab still has its live room', async () => {
  openLecture({ seq: 1, entries: fileLines(), opened: true });
  await act(async () => {});

  // A refresh of the same tab keeps its room; an empty lecture would empty the students' screens
  sessionStorage.setItem('overheard.teacherRoom', JSON.stringify({ code: 'murphy-p3', token: 't' }));
  vi.stubGlobal(
    'fetch',
    vi.fn(() => new Promise(() => {}))
  );
  cleanup();
  openLecture();
  await act(async () => {});
  expect(screen.getByText('Line from the opened file')).toBeTruthy();

  // Closing the tab ends that: the next visit starts blank
  cleanup();
  sessionStorage.clear();
  openLecture();
  await act(async () => {});
  expect(screen.queryByText('Line from the opened file')).toBeNull();
});

it("doesn't bring back a file opened from Lecture's own File menu", async () => {
  openLecture();
  fireEvent.click(screen.getByRole('button', { name: 'Show all controls' }));
  const payload = roomJson({ entries: fileLines(), selectedLangs: ['es'], summary: null });
  const file = new File([payload], 'lecture.json', { type: 'application/json' });
  await act(async () => {
    fireEvent.change(screen.getByLabelText('Import lecture JSON'), { target: { files: [file] } });
  });
  expect(screen.getByText('Line from the opened file')).toBeTruthy();

  cleanup();
  openLecture();
  await act(async () => {});
  expect(screen.queryByText('Line from the opened file')).toBeNull();
});
