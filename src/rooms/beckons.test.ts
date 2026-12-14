import { describe, expect, it } from 'vitest';
import { createRoomBeckon, LOCAL_LECTURE, showJoinBeckon, startLectureBeckon } from './beckons';

const base = { online: true, roomCode: null, listening: false, startClickedFor: null, listenedFor: null };

describe('startLectureBeckon', () => {
  it('leaves step 1 to the room button while a room is still needed', () => {
    expect(startLectureBeckon(base)).toEqual({ paused: false, glow: false });
  });

  it('glows once the room exists, until Start lecture is clicked in it', () => {
    expect(startLectureBeckon({ ...base, roomCode: 'bio-p2' }).glow).toBe(true);
    expect(startLectureBeckon({ ...base, roomCode: 'bio-p2', startClickedFor: 'bio-p2' }).glow).toBe(false);
  });

  it('never glows while the lecture is running', () => {
    expect(startLectureBeckon({ ...base, roomCode: 'bio-p2', listening: true, listenedFor: 'bio-p2' })).toEqual({
      paused: false,
      glow: false,
    });
  });

  it('glows as Resume lecture whenever the lecture is paused', () => {
    expect(
      startLectureBeckon({ ...base, roomCode: 'bio-p2', startClickedFor: 'bio-p2', listenedFor: 'bio-p2' })
    ).toEqual({ paused: true, glow: true });
  });

  it('starts over in a new room', () => {
    expect(
      startLectureBeckon({ ...base, roomCode: 'bio-p3', startClickedFor: 'bio-p2', listenedFor: 'bio-p2' })
    ).toEqual({ paused: false, glow: true });
  });

  it('offline, where rooms cannot be made, glows on Start with no room', () => {
    expect(startLectureBeckon({ ...base, online: false }).glow).toBe(true);
    expect(startLectureBeckon({ ...base, online: false, listenedFor: LOCAL_LECTURE })).toEqual({
      paused: true,
      glow: true,
    });
  });

  it('a lecture paused on this device glows Resume even before a room exists', () => {
    expect(startLectureBeckon({ ...base, listenedFor: LOCAL_LECTURE })).toEqual({ paused: true, glow: true });
  });
});

describe('createRoomBeckon', () => {
  const create = { online: true, roomCode: null, listening: false, formOpen: false };
  it('glows until a room exists', () => {
    expect(createRoomBeckon(create)).toBe(true);
    expect(createRoomBeckon({ ...create, roomCode: 'bio-p2' })).toBe(false);
  });
  it('hands the glow to the open form', () => {
    expect(createRoomBeckon({ ...create, formOpen: true })).toBe(false);
  });
  it('stays dark offline and while listening', () => {
    expect(createRoomBeckon({ ...create, online: false })).toBe(false);
    expect(createRoomBeckon({ ...create, listening: true })).toBe(false);
  });
});

describe('showJoinBeckon', () => {
  it('glows once a room exists, until the code is shown for that room', () => {
    expect(showJoinBeckon({ roomCode: null, listening: false, joinShownFor: null })).toBe(false);
    expect(showJoinBeckon({ roomCode: 'bio-p2', listening: false, joinShownFor: null })).toBe(true);
    expect(showJoinBeckon({ roomCode: 'bio-p2', listening: false, joinShownFor: 'bio-p2' })).toBe(false);
    expect(showJoinBeckon({ roomCode: 'bio-p3', listening: false, joinShownFor: 'bio-p2' })).toBe(true);
  });
  it('waits while the lecture is running', () => {
    expect(showJoinBeckon({ roomCode: 'bio-p2', listening: true, joinShownFor: null })).toBe(false);
  });
});
