// @vitest-environment jsdom
import { beforeEach, expect, it } from 'vitest';
import { loadReaderId } from './readerId';
import { validReaderId } from './protocol';

beforeEach(() => localStorage.clear());

it('keeps one random reader ID per browser, so a reload or reconnect counts as the same student', () => {
  const first = loadReaderId();
  expect(validReaderId(first)).toBe(true);
  expect(loadReaderId()).toBe(first);
  localStorage.setItem('overheard.readerId', 'not valid!');
  expect(loadReaderId()).not.toBe('not valid!');
});
