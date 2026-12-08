// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MIC_STORAGE_KEY, resetMicSourceForTests } from '../speech/micSource';
import { MicPicker, browserMicSettingsPage } from './MicPicker';

const CHROME =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36';
const mic = (deviceId: string, label: string) => ({ kind: 'audioinput', deviceId, label, groupId: '' });

function setBrowser(userAgent: string, devices: unknown[]) {
  Object.defineProperty(navigator, 'userAgent', { value: userAgent, configurable: true });
  Object.defineProperty(navigator, 'mediaDevices', {
    value: {
      getUserMedia: vi.fn(),
      enumerateDevices: vi.fn().mockResolvedValue(devices),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    },
    configurable: true,
  });
}

describe('MicPicker', () => {
  beforeEach(() => {
    vi.stubGlobal('SpeechRecognition', function () {});
    vi.stubGlobal('MediaStreamTrack', function () {});
    localStorage.clear();
    resetMicSourceForTests();
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('lists mics by name and saves the choice on this device', async () => {
    setBrowser(CHROME, [
      mic('default', 'Default - Laptop mic'),
      mic('laptop', 'Laptop mic'),
      mic('rx', 'Wireless Mic RX'),
    ]);
    await act(async () => {
      render(<MicPicker darkMode={false} />);
    });
    const select = screen.getByRole('combobox') as HTMLSelectElement;
    expect([...select.options].map((option) => option.text)).toEqual([
      'Default microphone',
      'Laptop mic',
      'Wireless Mic RX',
    ]);
    fireEvent.change(select, { target: { value: 'rx' } });
    expect(localStorage.getItem(MIC_STORAGE_KEY)).toBe('rx');
    expect(screen.getByText('Still hearing the wrong mic?')).toBeTruthy();
  });

  it('says when the saved mic is not plugged in', async () => {
    localStorage.setItem(MIC_STORAGE_KEY, 'rx');
    setBrowser(CHROME, [mic('laptop', 'Laptop mic')]);
    await act(async () => {
      render(<MicPicker darkMode={false} />);
    });
    expect(screen.getByText(/isn’t plugged in/)).toBeTruthy();
  });

  it('gives the browser steps where speech recognition cannot follow the picker', async () => {
    setBrowser(CHROME.replace('Chrome/142', 'Chrome/120'), []);
    await act(async () => {
      render(<MicPicker darkMode={false} />);
    });
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.getByText(/always uses its own default mic/)).toBeTruthy();
    expect(screen.getByText('chrome://settings/content/microphone')).toBeTruthy();
  });

  it('points Edge at its own settings page', () => {
    expect(browserMicSettingsPage(CHROME + ' Edg/142.0.0.0')).toBe('edge://settings/content/microphone');
    expect(browserMicSettingsPage('Mozilla/5.0 (iPhone) Version/18.0 Mobile Safari/604.1')).toBeNull();
  });
});
