// @vitest-environment jsdom
import React from 'react';
import { createSpeechHarness } from './speech/__fixtures__/speechHarness';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import App from './App';

vi.mock('./onDevice', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./onDevice')>()),
  isOnDeviceTranslationSupported: vi.fn(() => false),
  hasChromeTranslator: vi.fn(() => false),
  getOnDeviceAvailability: vi.fn(async () => 'unavailable'),
  prepareOnDeviceTranslators: vi.fn(),
  prepareOnDeviceSpeech: vi.fn(async () => true),
  translateOnDevice: vi.fn(),
}));

const speech = createSpeechHarness();
const mt = vi.fn(async ({ lang, text }: { lang: string; text: string }) =>
  Response.json({ translation: lang + ': ' + text, provider: 'gtx' })
);
const phrase = 'Open your notebooks';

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
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  mt.mockClear();
});

async function untickSpanish() {
  await act(async () => {
    render(<App />);
  });
  fireEvent.click(screen.getByRole('button', { name: /^Languages \(es\)/ }));
  const modal = within(screen.getByRole('dialog'));
  const spanish = modal.getByRole('checkbox', { name: /Spanish/ }) as HTMLInputElement;
  expect(spanish.disabled).toBe(false);
  fireEvent.click(spanish);
  expect(modal.getByText('English only')).toBeTruthy();
  fireEvent.click(modal.getByRole('button', { name: 'Done' }));
}

it('lets Columns view drop every language and show English across the screen', async () => {
  await untickSpanish();
  expect(screen.queryByRole('region', { name: 'Spanish Translation' })).toBeNull();
  const english = screen.getByRole('region', { name: 'English Captions' });
  expect(english.parentElement?.className).toContain('grid-cols-1');
  expect(english.parentElement?.className).not.toMatch(/lg:grid-cols/);
  expect(new URL(window.location.href).searchParams.get('langs')).toBe('none');
  expect(screen.getByRole('button', { name: /English only/ })).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: /Start Listening/ }));
  await act(async () => {
    speech.latest().result(phrase, true);
  });
  expect(within(english).getByText(phrase)).toBeTruthy();
  expect(mt).not.toHaveBeenCalled();
});

it('brings the last language back when Conversation opens with none chosen', async () => {
  await untickSpanish();
  fireEvent.click(screen.getByRole('button', { name: 'Lecture/Conversation' }));
  // Lecture can show English only too
  await screen.findByRole('button', { name: 'Conversation' });
  expect(new URL(window.location.href).searchParams.get('langs')).toBe('none');
  // Conversation keeps its one-language minimum
  fireEvent.click(screen.getByRole('button', { name: 'Conversation' }));
  await waitFor(() => expect(new URL(window.location.href).searchParams.get('langs')).toBe('es'));
});

it('opens English only from a bookmarked ?langs=none link', async () => {
  window.history.replaceState({}, '', '/?langs=none');
  await act(async () => {
    render(<App />);
  });
  expect(screen.queryByRole('region', { name: /Translation$/ })).toBeNull();
  expect(screen.getByRole('region', { name: 'English Captions' })).toBeTruthy();
});

it('lets Lecture drop every language and show only the English column', async () => {
  localStorage.setItem('overheard.conversation', JSON.stringify({ mode: 'lecture' }));
  await act(async () => {
    render(<App />);
  });
  fireEvent.click(screen.getByRole('button', { name: /Lecture/ }));
  fireEvent.click(screen.getByRole('button', { name: /^Languages: Spanish/ }));
  const spanish = within(screen.getByRole('dialog')).getByRole('checkbox', { name: /Spanish/ }) as HTMLInputElement;
  expect(spanish.disabled).toBe(false);
  fireEvent.click(spanish);
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Done' }));
  expect(screen.getByRole('button', { name: 'Languages: English only' })).toBeTruthy();
  // The speaker's-language list still names every language; no caption column does
  expect(screen.queryByText('Spanish', { ignore: 'script, style, option' })).toBeNull();
  expect(new URL(window.location.href).searchParams.get('langs')).toBe('none');
});
