// @vitest-environment jsdom
import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ConversationMode } from './ConversationMode';
import { FileMenu } from '../header/FileMenu';
import { roomJson } from '../rooms/protocol';
import * as drive from '../lib/googleDrive';

// Google sign-in, the Picker and the Drive API are stubbed: these tests check that each screen
// hands Drive the same file its Export JSON downloads, under the mode-named file name.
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
    pickDriveJsonFile: vi.fn(async () => ({ id: 'picked-1', name: 'Grandpa.json' })),
    downloadDriveJsonFile: vi.fn(),
  };
});

const DATED = /_\d{4}-\d{2}-\d{2}\.json$/;

beforeEach(() => {
  localStorage.clear();
  // These tests work in Conversation; a first visit opens Lecture
  localStorage.setItem('overheard.conversation', JSON.stringify({ mode: 'two-way' }));
  vi.stubGlobal('SpeechRecognition', class {});
  vi.mocked(drive.saveLectureJsonToDrive).mockClear();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function saveThroughDialog(button: HTMLElement) {
  await act(async () => {
    fireEvent.click(button);
  });
  const dialog = await screen.findByRole('dialog');
  const fileName = (within(dialog).getByLabelText('File name') as HTMLInputElement).value;
  await act(async () => {
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save to Drive' }));
  });
  await waitFor(() => expect(drive.saveLectureJsonToDrive).toHaveBeenCalledTimes(1));
  return { fileName, options: vi.mocked(drive.saveLectureJsonToDrive).mock.calls[0][0] };
}

const lecture = {
  selectedLangs: ['es' as const],
  entries: [{ id: 'seg-1', timestamp: 0, english: 'Hello class', translations: { es: 'Hola clase' }, failedLangs: {} }],
};

function fileMenu(kind: 'columns' | 'subtitle', exportState = lecture) {
  const onDriveSaved = vi.fn();
  render(
    <FileMenu
      canExport={exportState.entries.length > 0}
      canClear
      applyImportedLecture={vi.fn()}
      setImportError={vi.fn()}
      exportKind={kind}
      exportState={exportState}
      handleExportJson={vi.fn()}
      onDriveSaved={onDriveSaved}
      requestClear={vi.fn()}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: 'File' }));
  return { onDriveSaved };
}

it.each(['columns', 'subtitle'] as const)('saves the %s captions to Drive from the File menu', async (kind) => {
  const { onDriveSaved } = fileMenu(kind);
  expect(screen.getByRole('button', { name: 'Open from Drive' })).toBeTruthy();
  const { fileName, options } = await saveThroughDialog(screen.getByRole('button', { name: 'Save to Drive' }));
  expect(fileName).toMatch(new RegExp(`^overheard_${kind}${DATED.source}`));
  const { exportedAt: _saved, ...saved } = JSON.parse(options.jsonContent);
  const { exportedAt: _expected, ...expected } = JSON.parse(roomJson(lecture));
  expect(saved).toEqual(expected);
  expect(options.saveKey).toBe(kind);
  expect(onDriveSaved).toHaveBeenCalledWith(expect.objectContaining({ file: expect.objectContaining({ id: 'f1' }) }));
});

it('keeps the File menu Save to Drive off until there are captions', () => {
  fileMenu('columns', { selectedLangs: ['es'], entries: [] });
  expect((screen.getByRole('button', { name: 'Save to Drive' }) as HTMLButtonElement).disabled).toBe(true);
});

function twoWay() {
  render(
    <ConversationMode
      active
      fontSize={32}
      isDark
      translate={vi.fn(async (text: string) => `translated ${text}`)}
      mtPreference="auto"
      onExit={vi.fn()}
      onPermissionDenied={vi.fn()}
    />
  );
}

it('saves a two-way conversation to Drive as the same file Export JSON downloads', async () => {
  twoWay();
  const save = screen.getByRole('button', { name: 'Save to Drive' }) as HTMLButtonElement;
  expect(save.disabled).toBe(true);
  fireEvent.change(screen.getByRole('textbox', { name: 'Message text' }), { target: { value: 'How are you?' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  await act(async () => {});
  const { fileName, options } = await saveThroughDialog(save);
  expect(fileName).toMatch(new RegExp(`^overheard_conversation${DATED.source}`));
  expect(options.saveKey).toBe('two-way');
  const saved = JSON.parse(options.jsonContent);
  expect(saved.format).toBe('overheard-conversation');
  expect(saved.messages[0]).toMatchObject({ original: 'How are you?', translated: 'translated How are you?' });
  expect(screen.getByText(`Saved "${fileName}" in Google Drive (OverHeard Saves).`)).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Open in Drive' }).getAttribute('href')).toBe(
    'https://drive.google.com/file/d/f1'
  );
});

it('opens a two-way conversation from Drive', async () => {
  vi.mocked(drive.downloadDriveJsonFile).mockResolvedValueOnce({
    name: 'Grandpa.json',
    content: JSON.stringify({
      format: 'overheard-conversation',
      version: 1,
      exportedAt: '2026-11-13T16:02:00.000Z',
      messages: [
        {
          timestamp: '2026-11-13T16:00:00.000Z',
          side: 'a',
          sender: { name: 'Me', lang: 'en' },
          reader: { name: 'Student', lang: 'es' },
          original: 'Good morning',
          translated: 'Buenos días',
          status: 'done',
        },
      ],
    }),
  });
  twoWay();
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Open from Drive' }));
  });
  await screen.findByText('Buenos días');
  expect(screen.getByText('Good morning')).toBeTruthy();
  expect(screen.getByText('Opened "Grandpa.json" from Google Drive.')).toBeTruthy();
});
