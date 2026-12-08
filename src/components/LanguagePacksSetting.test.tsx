// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LanguagePacksSetting, type LanguagePackDeps } from './LanguagePacksSetting';
import { PACK_NEEDS_CLICK } from '../onDevice';

afterEach(() => cleanup());

const CHROME_HAS = new Set(['es', 'pt', 'ar', 'zh', 'vi', 'fr', 'uk', 'ru', 'tr', 'id', 'hi', 'bn', 'ja']);

function makeDeps(overrides: Partial<LanguagePackDeps> = {}): LanguagePackDeps {
  return {
    chromeTranslates: () => true,
    chromeStatus: async (code) => (code === 'es' ? 'available' : CHROME_HAS.has(code) ? 'downloadable' : 'unavailable'),
    hasModel: (code) => code === 'ur' || code === 'sw',
    modelStatus: async (code) => (code === 'sw' ? 'available' : 'downloadable'),
    modelSize: () => '34 MB',
    installChrome: vi.fn(async () => true),
    downloadModel: vi.fn(async () => {}),
    startWaiting: vi.fn(),
    ...overrides,
  };
}

const row = (code: string) => screen.getByTestId(`language-pack-${code}`);

describe('LanguagePacksSetting', () => {
  it('lists each language with what is installed, what can download, and what this device lacks', async () => {
    render(<LanguagePacksSetting isDark deps={makeDeps()} />);
    await waitFor(() => expect(within(row('es')).getByText('Installed')).toBeTruthy());
    expect(within(row('sw')).getByText('Installed')).toBeTruthy();
    // Chrome's pack: Chrome doesn't say its size
    expect(within(row('pt')).getByRole('button', { name: 'Download Portuguese' })).toBeTruthy();
    // OverHeard's own model: size shown before downloading
    expect(within(row('ur')).getByText('34 MB')).toBeTruthy();
    expect(within(row('ur')).getByRole('button', { name: 'Download Urdu' })).toBeTruthy();
    expect(within(row('so')).getByText('Not available on this device')).toBeTruthy();
    expect(within(row('so')).queryByRole('button')).toBeNull();
  });

  it('downloads nothing until asked, then installs only the language clicked', async () => {
    let finish: (ok: boolean) => void = () => {};
    const installChrome = vi.fn(
      (_code: string, onProgress: (fraction: number | null) => void) =>
        new Promise<boolean>((resolve) => {
          onProgress(0.4);
          finish = resolve;
        })
    );
    const deps = makeDeps({ installChrome });
    render(<LanguagePacksSetting isDark={false} deps={deps} />);
    const download = await screen.findByRole('button', { name: 'Download Vietnamese' });
    expect(installChrome).not.toHaveBeenCalled();
    expect(deps.downloadModel).not.toHaveBeenCalled();

    fireEvent.click(download);
    expect(installChrome).toHaveBeenCalledTimes(1);
    expect(installChrome.mock.calls[0][0]).toBe('vi');
    expect(within(row('vi')).getByText('Downloading 40%')).toBeTruthy();
    finish(true);
    await waitFor(() => expect(within(row('vi')).getByText('Installed')).toBeTruthy());
  });

  it('downloads OverHeard’s own model for a language Chrome can’t translate', async () => {
    const deps = makeDeps();
    render(<LanguagePacksSetting isDark deps={deps} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Download Urdu' }));
    expect(deps.downloadModel).toHaveBeenCalledWith('ur', expect.any(Function));
    expect(deps.installChrome).not.toHaveBeenCalled();
    await waitFor(() => expect(within(row('ur')).getByText('Installed')).toBeTruthy());
  });

  it('asks for one more click when Chrome needs a fresh click, and starts that pack on it', async () => {
    const deps = makeDeps({
      installChrome: vi.fn((_code: string, onProgress: (fraction: number | null) => void) => {
        onProgress(PACK_NEEDS_CLICK);
        return new Promise<boolean>(() => {});
      }),
    });
    render(<LanguagePacksSetting isDark deps={deps} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Download French' }));
    expect(within(row('fr')).getByText('Chrome needs one more click')).toBeTruthy();
    fireEvent.click(within(row('fr')).getByRole('button', { name: 'Download French' }));
    expect(deps.startWaiting).toHaveBeenCalledWith('fr');
    expect(deps.installChrome).toHaveBeenCalledTimes(1);
  });

  it('says so when a download fails, and lets it be tried again', async () => {
    const deps = makeDeps({ downloadModel: vi.fn(async () => Promise.reject(new Error('network'))) });
    render(<LanguagePacksSetting isDark deps={deps} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Download Urdu' }));
    expect(await within(row('ur')).findByText('Didn’t download. Try again.')).toBeTruthy();
    expect(within(row('ur')).getByRole('button', { name: 'Download Urdu' })).toBeTruthy();
  });

  it('uses OverHeard’s models in a browser without Chrome’s translator', async () => {
    const deps = makeDeps({ chromeTranslates: () => false, chromeStatus: vi.fn() });
    render(<LanguagePacksSetting isDark deps={deps} />);
    await waitFor(() => expect(within(row('ur')).getByRole('button', { name: 'Download Urdu' })).toBeTruthy());
    expect(within(row('es')).getByText('Not available on this device')).toBeTruthy();
    expect(deps.chromeStatus).not.toHaveBeenCalled();
  });
});
