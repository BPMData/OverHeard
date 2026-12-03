// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getOnDeviceTranslator: vi.fn(),
  translateOnDevice: vi.fn(),
  speak: vi.fn(),
  synthesizeWav: vi.fn(),
  shouldUsePiper: vi.fn(),
  fetchMt: vi.fn(),
}));

vi.mock('../onDevice', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../onDevice')>()),
  getOnDeviceTranslator: mocks.getOnDeviceTranslator,
  translateOnDevice: mocks.translateOnDevice,
}));

vi.mock('../tts/piperClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../tts/piperClient')>();
  return {
    ...actual,
    piperClient: {
      ...actual.piperClient,
      speak: mocks.speak,
      prefetch: vi.fn(),
      unlockAudio: vi.fn(),
      shouldUsePiper: mocks.shouldUsePiper,
      synthesizeWav: mocks.synthesizeWav,
    },
  };
});

import { PasteTranslateModal } from './PasteTranslateModal';

beforeEach(() => {
  localStorage.clear();
  mocks.getOnDeviceTranslator.mockResolvedValue({ translate: vi.fn() });
  mocks.translateOnDevice.mockImplementation(async (text: string) => `ES:${text}`);
  mocks.speak.mockImplementation(() => ({ pause: vi.fn(), resume: vi.fn(), stop: vi.fn() }));
  mocks.shouldUsePiper.mockReturnValue(true);
  vi.stubGlobal('fetch', mocks.fetchMt);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function paste(text: string) {
  fireEvent.change(screen.getByLabelText('Paste or type text here'), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: 'Translate' }));
}

describe('PasteTranslateModal', () => {
  it('translates each sentence on the device and never calls the online translator', async () => {
    render(<PasteTranslateModal isOpen onClose={vi.fn()} isDark={false} defaultTo="es" />);
    paste('Read page four. Answer the questions.');

    expect(await screen.findByText('ES:Answer the questions.')).toBeTruthy();
    expect(screen.getByText('ES:Read page four.')).toBeTruthy();
    expect(mocks.getOnDeviceTranslator).toHaveBeenCalledWith('es', 'en', expect.any(Function));
    expect(mocks.translateOnDevice).toHaveBeenCalledTimes(2);
    expect(mocks.fetchMt).not.toHaveBeenCalled();
    // Students don't get MP3 export
    expect(screen.queryByRole('button', { name: /as MP3/ })).toBeNull();
  });

  it('says so when the device cannot translate the pair', async () => {
    mocks.getOnDeviceTranslator.mockResolvedValue(null);
    render(<PasteTranslateModal isOpen onClose={vi.fn()} isDark defaultTo="ps" />);
    paste('Hello.');
    expect((await screen.findByRole('alert')).textContent).toMatch(/can’t translate English to Pashto by itself/);
    expect(mocks.translateOnDevice).not.toHaveBeenCalled();
  });

  it('reads on from the clicked sentence in that language, with one pause button', async () => {
    render(<PasteTranslateModal isOpen onClose={vi.fn()} isDark={false} defaultTo="es" />);
    paste('One. Two. Three.');
    await screen.findByText('ES:Three.');

    fireEvent.click(screen.getByRole('button', { name: 'Read from #2 in Spanish' }));
    expect(mocks.speak).toHaveBeenCalledWith('ES:Two.', expect.objectContaining({ lang: 'es' }));
    const { onEnd } = mocks.speak.mock.calls[0][1] as { onEnd: () => void };
    onEnd();
    expect(mocks.speak).toHaveBeenLastCalledWith('ES:Three.', expect.objectContaining({ lang: 'es' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy());
  });

  it('saves a side as MP3 on the teacher page, and not with a browser voice', async () => {
    mocks.shouldUsePiper.mockImplementation((lang: string) => lang === 'es');
    mocks.synthesizeWav.mockRejectedValue(new Error('no audio in tests'));
    render(<PasteTranslateModal isOpen onClose={vi.fn()} isDark={false} defaultTo="es" allowMp3 />);
    paste('One. Two.');
    await screen.findByText('ES:Two.');

    const english = screen.getByRole('button', { name: 'Save English as MP3' }) as HTMLButtonElement;
    expect(english.disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Save Spanish as MP3' }));
    expect(await screen.findByText('The MP3 could not be made. Try again.')).toBeTruthy();
    expect(mocks.synthesizeWav).toHaveBeenCalledWith('ES:One.', expect.any(String));
  });

  it('on an English-listening link, only English sentences can be read aloud', async () => {
    render(<PasteTranslateModal isOpen onClose={vi.fn()} isDark={false} defaultTo="es" englishAudioOnly />);
    paste('One. Two.');
    await screen.findByText('ES:Two.');
    expect(screen.getByRole('note').textContent).toMatch(/English listening/);
    expect(screen.queryByRole('button', { name: 'Read from #1 in Spanish' })).toBeNull();
    expect(screen.getAllByLabelText('Voice')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Read from #1 in English' }));
    expect(mocks.speak).toHaveBeenCalledWith('One.', expect.objectContaining({ lang: 'en' }));
  });

  it('just splits the text when both languages match', async () => {
    render(<PasteTranslateModal isOpen onClose={vi.fn()} isDark={false} defaultTo="es" />);
    fireEvent.change(screen.getByLabelText('To'), { target: { value: 'en' } });
    fireEvent.change(screen.getByLabelText('Paste or type text here'), { target: { value: 'One. Two.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Show sentences' }));
    expect(await screen.findByText('Two.')).toBeTruthy();
    expect(mocks.getOnDeviceTranslator).not.toHaveBeenCalled();
  });
});
