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

import { PastePage } from './PastePage';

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

describe('PastePage', () => {
  it('translates each paragraph on the device, shows the whole translation, and never goes online', async () => {
    render(<PastePage isOpen onClose={vi.fn()} isDark={false} defaultTo="es" />);
    paste('Read page four. Answer the questions.\n\nBring a pencil.');

    expect(await screen.findByText('ES:Bring a pencil.')).toBeTruthy();
    expect(screen.getByText('ES:Read page four. Answer the questions.')).toBeTruthy();
    // Sentences of a paragraph translate together, so each keeps its context
    expect(mocks.translateOnDevice).toHaveBeenCalledTimes(2);
    expect(mocks.translateOnDevice).toHaveBeenCalledWith('Read page four. Answer the questions.', 'es', 'en');
    expect(mocks.getOnDeviceTranslator).toHaveBeenCalledWith('es', 'en', expect.any(Function));
    expect(mocks.fetchMt).not.toHaveBeenCalled();
    const whole = screen.getByLabelText('Spanish translation') as HTMLTextAreaElement;
    expect(whole.readOnly).toBe(true);
    expect(whole.value).toBe('ES:Read page four. Answer the questions.\n\nES:Bring a pencil.');
    // Students don't get MP3 export
    expect(screen.queryByRole('button', { name: /as MP3/ })).toBeNull();
  });

  it('copies the pasted text and the whole translation', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    render(<PastePage isOpen onClose={vi.fn()} isDark={false} defaultTo="es" />);
    paste('One.\n\nTwo.');
    await screen.findByText('ES:Two.');

    fireEvent.click(screen.getByRole('button', { name: 'Copy all the English text' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('One.\n\nTwo.'));
    fireEvent.click(screen.getByRole('button', { name: 'Copy all the Spanish text' }));
    await waitFor(() => expect(writeText).toHaveBeenLastCalledWith('ES:One.\n\nES:Two.'));
    expect(screen.getAllByText('Copied').length).toBeGreaterThan(0);
  });

  it('says so when the device cannot translate the pair', async () => {
    mocks.getOnDeviceTranslator.mockResolvedValue(null);
    render(<PastePage isOpen onClose={vi.fn()} isDark defaultTo="ps" />);
    paste('Hello.');
    expect((await screen.findByRole('alert')).textContent).toMatch(/can’t translate English to Pashto by itself/);
    expect(mocks.translateOnDevice).not.toHaveBeenCalled();
  });

  it('reads on from the clicked paragraph a sentence at a time, with one pause button', async () => {
    render(<PastePage isOpen onClose={vi.fn()} isDark={false} defaultTo="es" />);
    paste('Zero.\n\nOne. Two.\n\nThree.');
    await screen.findByText('ES:Three.');

    fireEvent.click(screen.getByRole('button', { name: 'Read from #2 in English' }));
    expect(mocks.speak).toHaveBeenCalledWith('One.', expect.objectContaining({ lang: 'en' }));
    (mocks.speak.mock.calls[0][1] as { onEnd: () => void }).onEnd();
    expect(mocks.speak).toHaveBeenLastCalledWith('Two.', expect.objectContaining({ lang: 'en' }));
    (mocks.speak.mock.calls[1][1] as { onEnd: () => void }).onEnd();
    expect(mocks.speak).toHaveBeenLastCalledWith('Three.', expect.objectContaining({ lang: 'en' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy());
  });

  it('saves a side as MP3 on the teacher page, and not with a browser voice', async () => {
    mocks.shouldUsePiper.mockImplementation((lang: string) => lang === 'es');
    mocks.synthesizeWav.mockRejectedValue(new Error('no audio in tests'));
    render(<PastePage isOpen onClose={vi.fn()} isDark={false} defaultTo="es" allowMp3 />);
    paste('One.\n\nTwo.');
    await screen.findByText('ES:Two.');

    const english = screen.getByRole('button', { name: 'Save English as MP3' }) as HTMLButtonElement;
    expect(english.disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Save Spanish as MP3' }));
    expect(await screen.findByText('The MP3 could not be made. Try again.')).toBeTruthy();
    expect(mocks.synthesizeWav).toHaveBeenCalledWith('ES:One.', expect.any(String));
  });

  it('on an English-listening link, only English rows can be read aloud', async () => {
    render(<PastePage isOpen onClose={vi.fn()} isDark={false} defaultTo="es" englishAudioOnly />);
    paste('One.\n\nTwo.');
    await screen.findByText('ES:Two.');
    expect(screen.getByRole('note').textContent).toMatch(/English listening/);
    expect(screen.queryByRole('button', { name: 'Read from #1 in Spanish' })).toBeNull();
    expect(screen.getAllByLabelText('Voice')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Read from #1 in English' }));
    expect(mocks.speak).toHaveBeenCalledWith('One.', expect.objectContaining({ lang: 'en' }));
  });

  it('just splits the text into paragraphs when both languages match', async () => {
    render(<PastePage isOpen onClose={vi.fn()} isDark={false} defaultTo="es" />);
    fireEvent.change(screen.getByLabelText('To'), { target: { value: 'en' } });
    fireEvent.change(screen.getByLabelText('Paste or type text here'), { target: { value: 'One.\n\nTwo.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Show paragraphs' }));
    expect(await screen.findByText('Two.')).toBeTruthy();
    expect(screen.queryByLabelText(/translation$/)).toBeNull();
    expect(mocks.getOnDeviceTranslator).not.toHaveBeenCalled();
  });

  it('goes back with its Back button or Escape, and shows nothing when closed', () => {
    const onClose = vi.fn();
    const { rerender } = render(<PastePage isOpen onClose={onClose} isDark={false} />);
    expect(screen.getByRole('region', { name: 'Paste text to translate' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    fireEvent.keyDown(screen.getByLabelText('Paste or type text here'), { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
    rerender(<PastePage isOpen={false} onClose={onClose} isDark={false} />);
    expect(screen.queryByRole('region', { name: 'Paste text to translate' })).toBeNull();
  });
});
