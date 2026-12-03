// @vitest-environment jsdom
import React from 'react';
import { createSpeechHarness, speechAcrossRestart } from './speech/__fixtures__/speechHarness';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import App from './App';
import { getOnDeviceAvailability, isOnDeviceTranslationSupported, translateOnDevice } from './onDevice';

vi.mock('./onDevice', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./onDevice')>()),
  isOnDeviceTranslationSupported: vi.fn(),
  // Chrome's own translator (the one that brings on-device speech too)
  hasChromeTranslator: vi.fn(() => true),
  getOnDeviceAvailability: vi.fn(async () => 'unavailable'),
  prepareOnDeviceTranslators: vi.fn(),
  prepareOnDeviceSpeech: vi.fn(async () => true),
  translateOnDevice: vi.fn(),
}));

const speech = createSpeechHarness();

type RequestBody = { text: string; lang: string; source: string };
const mt = vi.fn(async ({ lang, text }: RequestBody) =>
  Response.json({ translation: lang + ': ' + text, provider: 'gtx' })
);
const phrase = 'The lesson starts at noon';

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState({}, '', '/?langs=es');
  speech.install();
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (url === '/api/config') return Response.json({ providers: ['gtx'] });
    if (url === '/api/mt' && init?.method === 'POST') return mt(JSON.parse(String(init.body)));
    throw new Error('Unexpected request to ' + url);
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.mocked(isOnDeviceTranslationSupported).mockReset();
  vi.mocked(translateOnDevice).mockReset();
  mt.mockReset();
});

function click(name: string | RegExp) {
  fireEvent.click(screen.getByRole('button', { name }));
}

async function listen() {
  await act(async () => {
    render(<App />);
  });
  click(/Start Listening/);
}

async function say(isFinal: boolean) {
  await act(async () => {
    speech.latest().result(phrase, isFinal);
  });
}

function column(name: string) {
  return within(screen.getByRole('region', { name }));
}

it('only commits finalized captions across a browser restart', async () => {
  vi.useFakeTimers();
  await listen();
  await speech.replay(speechAcrossRestart);
  const english = column('English Captions');
  expect(english.queryByText('Turn the page')).toBeNull();
  expect(english.getByText('Read the heading')).toBeTruthy();
  expect(speech.latest().start).toHaveBeenCalledTimes(2);
});

it('fills the English and selected language columns from a final speech result', async () => {
  window.history.replaceState({}, '', '/?langs=es,fr');
  await listen();
  await say(true);
  expect(column('English Captions').getByText(phrase)).toBeTruthy();
  expect(column('Spanish Translation').getByText('es: ' + phrase)).toBeTruthy();
  expect(column('French Translation').getByText('fr: ' + phrase)).toBeTruthy();
  expect(mt.mock.calls.map(([body]) => body)).toEqual(
    expect.arrayContaining([
      { text: phrase, lang: 'es', source: 'en' },
      { text: phrase, lang: 'fr', source: 'en' },
    ])
  );
  expect(mt).toHaveBeenCalledTimes(2);
});

it('marks translated captions with their language so Japanese gets Japanese glyphs', async () => {
  window.history.replaceState({}, '', '/?langs=ja');
  await listen();
  await say(true);
  expect(
    column('Japanese Translation')
      .getByText('ja: ' + phrase)
      .closest('[lang]')
      ?.getAttribute('lang')
  ).toBe('ja');
});

it('sends live text as free-only and a finished line as an ordinary request', async () => {
  await listen();
  await say(false);
  expect(mt).toHaveBeenLastCalledWith({ text: phrase, lang: 'es', source: 'en', freeOnly: true });
  const finished = phrase + ' sharp';
  await act(async () => {
    speech.latest().result(finished);
  });
  expect(mt).toHaveBeenLastCalledWith({ text: finished, lang: 'es', source: 'en' });
});

it('shows the interim English and translation before the speaker finishes', async () => {
  await listen();
  await say(false);
  expect(column('English Captions').getByText('Speaking live…')).toBeTruthy();
  expect(column('English Captions').getByText(phrase)).toBeTruthy();
  expect(column('Spanish Translation').getByText('es: ' + phrase)).toBeTruthy();
});

it('reuses an in-flight interim request when the same text becomes final', async () => {
  let finish!: (response: Response) => void;
  mt.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      })
  );
  await listen();
  await say(false);
  expect(mt).toHaveBeenCalledTimes(1);
  await say(true);
  expect(column('Spanish Translation').getByText('Translating…')).toBeTruthy();
  await act(async () => {
    finish(Response.json({ translation: 'La clase empieza al mediodía' }));
  });
  expect(column('Spanish Translation').getByText('La clase empieza al mediodía')).toBeTruthy();
  expect(mt).toHaveBeenCalledTimes(1);
});

it('shows unavailable after HTTP 429 without retrying the request', async () => {
  vi.useFakeTimers();
  mt.mockResolvedValueOnce(new Response(null, { status: 429 }));
  await listen();
  await say(true);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(2000);
  });
  expect(column('Spanish Translation').getByText('translation unavailable')).toBeTruthy();
  expect(mt).toHaveBeenCalledTimes(1);
});

it('defaults to on-device first and gives an installed translator five seconds', async () => {
  vi.mocked(isOnDeviceTranslationSupported).mockReturnValue(true);
  vi.mocked(getOnDeviceAvailability).mockResolvedValueOnce('available');
  vi.mocked(translateOnDevice).mockResolvedValue('La clase empieza al mediodía');
  await listen();
  expect(screen.getByRole('option', { name: 'On-device first', selected: true })).toBeTruthy();
  await say(true);
  expect(column('Spanish Translation').getByText('La clase empieza al mediodía')).toBeTruthy();
  expect(translateOnDevice).toHaveBeenCalledWith(phrase, 'es', 'en', 5000, { waitForSetup: false });
  expect(mt).not.toHaveBeenCalled();
});

it('translates on this device without sending the caption to /api/mt', async () => {
  vi.mocked(isOnDeviceTranslationSupported).mockReturnValue(true);
  vi.mocked(translateOnDevice).mockResolvedValue('La clase empieza al mediodía');
  await act(async () => {
    render(<App />);
  });
  const option = screen.getByRole('option', { name: 'Only on this device' }) as HTMLOptionElement;
  fireEvent.change(screen.getByRole('combobox', { name: /Translator/ }), { target: { value: option.value } });
  await act(async () => {
    click(/Start Listening/);
  });
  await say(true);
  expect(column('Spanish Translation').getByText('La clase empieza al mediodía')).toBeTruthy();
  expect(mt).not.toHaveBeenCalled();
  expect(screen.getByTitle(/^Last translation: this device\./)).toBeTruthy();
});

it('labels a server translation so it is clear the text left the device', async () => {
  await listen();
  await say(true);
  expect(screen.getByTitle(/^Last translation: Google, free\./)).toBeTruthy();
});

it('never falls back to the server in "Only on this device" mode, and says so on the page', async () => {
  vi.mocked(isOnDeviceTranslationSupported).mockReturnValue(true);
  vi.mocked(getOnDeviceAvailability).mockResolvedValue('available');
  vi.mocked(translateOnDevice).mockRejectedValue(new Error('InvalidStateError'));
  await act(async () => {
    render(<App />);
  });
  const option = screen.getByRole('option', { name: 'Only on this device' }) as HTMLOptionElement;
  fireEvent.change(screen.getByRole('combobox', { name: /Translator/ }), { target: { value: option.value } });
  await act(async () => {
    click(/Start Listening/);
  });
  await say(true);
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 400));
  });
  expect(column('Spanish Translation').getByText('translation unavailable')).toBeTruthy();
  expect(screen.getByRole('status').textContent).toContain('On-device translation failing');
  expect(mt).not.toHaveBeenCalled();
  vi.mocked(getOnDeviceAvailability).mockResolvedValue('unavailable');
});

it('names a language "Only on this device" cannot translate instead of a vague failure', async () => {
  vi.mocked(isOnDeviceTranslationSupported).mockReturnValue(true);
  vi.mocked(getOnDeviceAvailability).mockImplementation(async (code) => (code === 'es' ? 'unavailable' : 'available'));
  await act(async () => {
    render(<App />);
  });
  const option = screen.getByRole('option', { name: 'Only on this device' }) as HTMLOptionElement;
  await act(async () => {
    fireEvent.change(screen.getByRole('combobox', { name: /Translator/ }), { target: { value: option.value } });
  });
  const status = await screen.findByRole('status');
  expect(status.textContent).toBe('⚠ Spanish: needs online translation');
  expect(status.getAttribute('title')).toContain('can’t be translated on this device alone');
  vi.mocked(getOnDeviceAvailability).mockImplementation(async () => 'unavailable');
});

it('clears the English and translated captions after confirmation', async () => {
  await listen();
  await say(true);
  click('File');
  click('Clear');
  expect(column('Spanish Translation').getByText('es: ' + phrase)).toBeTruthy();
  click('Yes');
  expect(column('English Captions').queryByText(phrase)).toBeNull();
  expect(
    column('Spanish Translation').getByText('Spanish translation will appear here as each sentence completes.')
  ).toBeTruthy();
});

it('downloads the spoken caption and translation in the version 1 lecture format', async () => {
  const download = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  const createObjectURL = vi.fn((_blob: Blob) => 'blob:lecture');
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = createObjectURL;
      static revokeObjectURL = vi.fn();
    }
  );
  await listen();
  await say(true);
  click('File');
  click('Export JSON');
  expect(download).toHaveBeenCalledTimes(1);
  const link = download.mock.instances[0] as HTMLAnchorElement;
  expect(link.href).toBe('blob:lecture');
  expect(link.download).toMatch(/^overheard_columns_\d{4}-\d{2}-\d{2}\.json$/);
  const [[blob]] = createObjectURL.mock.calls;
  expect(blob.type).toBe('application/json');
  const reader = new FileReader();
  const content = new Promise<string>((resolve, reject) => {
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
  });
  reader.readAsText(blob);
  expect(JSON.parse(await content)).toMatchObject({
    format: 'overheard-lecture',
    version: 1,
    selectedLangs: ['es'],
    entries: [{ english: phrase, translations: { es: 'es: ' + phrase } }],
  });
});

it('toggles listening with Space and leaves Space available when typing', async () => {
  await act(async () => {
    render(<App />);
  });
  fireEvent.keyDown(window, { code: 'Space' });
  expect(screen.getByRole('button', { name: /Stop Listening/ })).toBeTruthy();
  click('Test Input');
  const input = screen.getByPlaceholderText(/Type an English classroom sentence/);
  input.focus();
  expect(fireEvent.keyDown(input, { code: 'Space', key: ' ' })).toBe(true);
  expect(screen.getByRole('button', { name: /Stop Listening/ })).toBeTruthy();
  input.blur();
  fireEvent.keyDown(window, { code: 'Space' });
  expect(screen.getByRole('button', { name: /Start Listening/ })).toBeTruthy();
});

it('lets the teacher correct a caption, pausing the mic and translating the correction', async () => {
  await listen();
  await say(true);
  const first = speech.latest();
  const english = column('English Captions');
  fireEvent.click(english.getByRole('button', { name: 'Correct line: ' + phrase }));
  expect(first.stop).toHaveBeenCalled();
  expect(screen.getByRole('button', { name: /Start Listening/ })).toBeTruthy();

  const box = english.getByRole('textbox', { name: 'Correct this English line' });
  fireEvent.change(box, { target: { value: 'The lesson starts at one' } });
  await act(async () => {
    fireEvent.keyDown(box, { key: 'Enter' });
  });

  expect(english.getByText('The lesson starts at one')).toBeTruthy();
  expect(english.getByText(/edited/)).toBeTruthy();
  expect(column('Spanish Translation').getByText('es: The lesson starts at one')).toBeTruthy();
  expect(mt).toHaveBeenLastCalledWith({ text: 'The lesson starts at one', lang: 'es', source: 'en' });
  // Listening picks up again on its own
  expect(first.start).toHaveBeenCalledTimes(2);
  expect(screen.queryByRole('button', { name: /Start Listening/ })).toBeNull();
});
