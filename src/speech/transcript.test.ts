import { describe, expect, it } from 'vitest';
import { cleanTranscript } from './transcript';

describe('cleanTranscript', () => {
  it('removes a trailing </S> and the space before it', () => {
    expect(cleanTranscript('open your books </S>')).toBe('open your books');
    expect(cleanTranscript('open your books</S>')).toBe('open your books');
  });

  it('removes lowercase and opening tokens', () => {
    expect(cleanTranscript('turn the page </s>')).toBe('turn the page');
    expect(cleanTranscript('<s> turn the page')).toBe(' turn the page');
  });

  it('removes a token in the middle without gluing words together', () => {
    expect(cleanTranscript('read the heading </S> then stop')).toBe('read the heading then stop');
    expect(cleanTranscript('read the heading</S>then stop')).toBe('read the heading then stop');
  });

  it('leaves other angle brackets and tag-shaped text alone', () => {
    for (const text of ['x < 5 and y > 2', 'use <b> for bold', '</div> stays', '<S2> stays', 'is < s > here']) {
      expect(cleanTranscript(text)).toBe(text);
    }
  });

  it('returns ordinary text unchanged, including its spacing', () => {
    expect(cleanTranscript(' and then')).toBe(' and then');
  });

  it('returns an empty string when only tokens remain', () => {
    expect(cleanTranscript('</S>')).toBe('');
    expect(cleanTranscript(' </s> <s> ')).toBe('');
  });
});
