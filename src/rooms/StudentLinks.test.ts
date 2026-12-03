import { describe, expect, it } from 'vitest';
import { suggestAliasCode, suggestLimit } from './StudentLinks';

describe('suggestAliasCode', () => {
  it('names each level -esl1, -esl2, -esl3', () => {
    expect(suggestAliasCode('murphy-expo3', [], 'full')).toBe('murphy-expo3-esl1');
    expect(suggestAliasCode('murphy-expo3', [], 'listen-english')).toBe('murphy-expo3-esl2');
    expect(suggestAliasCode('murphy-expo3', [], 'english-only')).toBe('murphy-expo3-esl3');
  });

  it('numbers a second link at the same level', () => {
    expect(suggestAliasCode('murphy-expo3', ['murphy-expo3-esl1'], 'full')).toBe('murphy-expo3-esl1-2');
  });

  it('never goes past 40 characters', () => {
    const long = 'a'.repeat(40);
    expect(suggestAliasCode(long, [], 'full').length).toBeLessThanOrEqual(40);
  });
});

describe('suggestLimit', () => {
  it('suggests the first level no link has yet, most support first', () => {
    expect(suggestLimit([])).toBe('full');
    expect(suggestLimit([{ code: 'r-esl1', limit: 'full' }])).toBe('listen-english');
    expect(
      suggestLimit([
        { code: 'r-esl1', limit: 'full' },
        { code: 'r-esl2', limit: 'listen-english' },
      ])
    ).toBe('english-only');
    expect(suggestLimit([{ code: 'r-esl3', limit: 'english-only' }])).toBe('full');
    expect(
      suggestLimit([
        { code: 'r-esl1', limit: 'full' },
        { code: 'r-esl2', limit: 'listen-english' },
        { code: 'r-esl3', limit: 'english-only' },
      ])
    ).toBe('full');
  });
});
