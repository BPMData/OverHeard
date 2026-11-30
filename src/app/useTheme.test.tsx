// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { THEME_STORAGE_KEY, useTheme } from './useTheme';

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('starts dark, then remembers the choice on the next visit', () => {
  const first = renderHook(() => useTheme(null));
  expect(first.result.current.isDark).toBe(true);
  act(() => first.result.current.setIsDark(false));
  expect(document.documentElement.classList.contains('dark')).toBe(false);
  first.unmount();

  const second = renderHook(() => useTheme(null));
  expect(second.result.current.isDark).toBe(false);
  act(() => second.result.current.setIsDark(true));
  expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
});

it('still switches themes when storage is blocked', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked');
  });
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('blocked');
  });
  const { result } = renderHook(() => useTheme(null));
  act(() => result.current.setIsDark(false));
  expect(result.current.isDark).toBe(false);
});
