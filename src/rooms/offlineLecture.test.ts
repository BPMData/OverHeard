// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  limitFromCodeEnding,
  rememberedLinkLimit,
  rememberLinkLimit,
  savedLectureLimit,
  savedLectureSnapshot,
} from './offlineLecture';
import { parseRoomJson, roomJson } from './protocol';

beforeEach(() => localStorage.clear());

describe('a saved lecture on a link whose room has ended', () => {
  const noLinks = { studentLinks: [] };

  it('reads the level from the -esl ending the teacher panel fills in', () => {
    expect(limitFromCodeEnding('murphy-p3-esl1')).toBe('full');
    expect(limitFromCodeEnding('Murphy-P3-ESL2')).toBe('listen-english');
    expect(limitFromCodeEnding('murphy-p3-esl3')).toBe('english-only');
    expect(limitFromCodeEnding('murphy-p3')).toBeNull();
    expect(limitFromCodeEnding('murphy-esl3-p3')).toBeNull();
  });

  it('prefers the file, then what this device was told in class, then the ending, then full', () => {
    expect(savedLectureLimit('murphy-p3', noLinks)).toBe('full');
    expect(savedLectureLimit('murphy-p3-esl3', noLinks)).toBe('english-only');
    rememberLinkLimit('murphy-p3-esl3', 'listen-english');
    rememberLinkLimit('beginners', 'english-only');
    expect(savedLectureLimit('murphy-p3-esl3', noLinks)).toBe('listen-english');
    expect(savedLectureLimit('beginners', noLinks)).toBe('english-only');
    const file = { studentLinks: [{ code: 'murphy-p3-esl3', limit: 'english-only' as const }] };
    expect(savedLectureLimit('MURPHY-P3-ESL3', file)).toBe('english-only');
  });

  it('remembers at most 50 links, dropping the oldest', () => {
    for (let i = 0; i < 55; i++) rememberLinkLimit(`room-${i}`, 'english-only');
    expect(rememberedLinkLimit('room-0')).toBeNull();
    expect(rememberedLinkLimit('room-54')).toBe('english-only');
    localStorage.setItem('overheard.linkLimits', '{broken');
    expect(rememberedLinkLimit('room-54')).toBeNull();
  });

  it('shows the file as an ended room, without its link list', () => {
    const lecture = parseRoomJson(
      roomJson({
        entries: [{ id: 'a', timestamp: 1, english: 'Hi', translations: {}, failedLangs: {} }],
        selectedLangs: ['es'],
        studentLinks: [{ code: 'murphy-p3', limit: 'full' }],
      })
    );
    const snapshot = savedLectureSnapshot(lecture);
    expect(snapshot).toMatchObject({ entries: lecture.entries, ended: true, teacherOnline: false, isListening: false });
    expect(snapshot).not.toHaveProperty('studentLinks');
  });
});
