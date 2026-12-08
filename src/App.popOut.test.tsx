// @vitest-environment jsdom
import React from 'react';
import { createSpeechHarness } from './speech/__fixtures__/speechHarness';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import App from './App';

const speech = createSpeechHarness();

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState({}, '', '/?langs=es');
  speech.install();
  vi.stubGlobal('documentPictureInPicture', {});
  vi.stubGlobal('fetch', async (url: string) => {
    if (url === '/api/config') return Response.json({ providers: ['gtx'] });
    throw new Error('Unexpected request to ' + url);
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('shows Pop out with its words in Columns view, and no separate Subtitle view', async () => {
  await act(async () => {
    render(<App />);
  });
  const popOut = screen.getByRole('button', { name: 'Pop out captions' });
  const label = [...popOut.querySelectorAll('span')].find((span) => span.textContent === 'Pop out captions');
  expect(label).toBeTruthy();
  // The words show at every width, not only on wide screens
  expect(label!.className).not.toMatch(/\bhidden\b/);
  expect(screen.queryByRole('button', { name: /^Subtitle$/ })).toBeNull();
});
