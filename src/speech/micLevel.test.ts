import { describe, expect, it } from 'vitest';
import { lineLevel, rmsToDb, SILENCE_DB } from './micLevel';

describe('rmsToDb', () => {
  it('turns a signal level into dBFS', () => {
    expect(rmsToDb(1)).toBe(0);
    expect(rmsToDb(0.1)).toBeCloseTo(-20);
    expect(rmsToDb(0.01)).toBeCloseTo(-40);
  });

  it('treats no signal as silence', () => {
    expect(rmsToDb(0)).toBe(SILENCE_DB);
    expect(rmsToDb(Number.NaN)).toBe(SILENCE_DB);
    expect(rmsToDb(1e-9)).toBe(SILENCE_DB);
  });
});

describe('lineLevel', () => {
  const samples = [
    { at: 0, db: -90 },
    { at: 100, db: -20 },
    { at: 200, db: -60 },
    { at: 300, db: -22 },
    { at: 400, db: -25 },
    { at: 500, db: -80 },
    { at: 600, db: -21 },
    { at: 700, db: -70 },
    { at: 800, db: -24 },
    { at: 900, db: -23 },
    { at: 2000, db: -10 },
  ];

  it('reports the loud end of the line, so pauses between words do not drag it down', () => {
    expect(lineLevel(samples, 0, 1000)).toBe(-20);
  });

  it('looks only inside the line', () => {
    expect(lineLevel(samples, 450, 750)).toBe(-21);
    expect(lineLevel(samples, 1500, 2500)).toBe(-10);
  });

  it('gives nothing when no reading falls inside the line', () => {
    expect(lineLevel(samples, 1000, 1900)).toBeUndefined();
    expect(lineLevel([], 0, 1000)).toBeUndefined();
  });
});

describe('createMicLevelMeter', () => {
  it('measures the track it follows and reports each line from its readings', async () => {
    const { createMicLevelMeter } = await import('./micLevel');
    const ports: { onmessage: ((event: { data: number }) => void) | null }[] = [];
    const connect = () => undefined;
    class FakeContext {
      audioWorklet = { addModule: async () => undefined };
      destination = {};
      createMediaStreamSource = () => ({ connect, disconnect: connect });
      resume = async () => undefined;
      close = async () => undefined;
    }
    class FakeNode {
      port = { onmessage: null };
      connect = connect;
      disconnect = connect;
      constructor() {
        ports.push(this.port);
      }
    }
    const globals = globalThis as Record<string, unknown>;
    const saved = {
      window: globals.window,
      AudioWorkletNode: globals.AudioWorkletNode,
      MediaStream: globals.MediaStream,
    };
    globals.window = { AudioContext: FakeContext };
    globals.AudioWorkletNode = FakeNode;
    globals.MediaStream = class {};
    const blobUrl = URL.createObjectURL;
    URL.createObjectURL = () => 'blob:level';
    try {
      let clock = 1000;
      const meter = createMicLevelMeter(() => clock);
      const track = { readyState: 'live' } as MediaStreamTrack;
      meter.follow(track);
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(ports).toHaveLength(1);
      meter.follow(track); // same track: left alone
      expect(ports).toHaveLength(1);
      for (const rms of [0.1, 0.001, 0.1]) {
        ports[0].onmessage?.({ data: rms });
        clock += 100;
      }
      expect(meter.level(900, 1300)).toBe(-20);
      meter.follow(null);
      meter.stop();
      expect(meter.level(900, 1300)).toBeUndefined();
    } finally {
      URL.createObjectURL = blobUrl;
      Object.assign(globals, saved);
    }
  });
});

describe('createQuietTracker', () => {
  it('reports a long stretch of near-silence once the sound comes back', async () => {
    const { createQuietTracker } = await import('./micLevel');
    const quiet = createQuietTracker(-80, 15_000);
    quiet.add({ at: 0, db: -30 });
    for (let at = 1000; at <= 21_000; at += 100) quiet.add({ at, db: -100 });
    expect(quiet.take()).toEqual([]); // still going on
    quiet.add({ at: 21_100, db: -35 });
    expect(quiet.take()).toEqual([{ from: 1000, to: 21_000 }]);
    expect(quiet.take()).toEqual([]);
  });

  it('ignores short pauses and ordinary room noise', async () => {
    const { createQuietTracker } = await import('./micLevel');
    const quiet = createQuietTracker(-80, 15_000);
    for (let at = 0; at < 5000; at += 100) quiet.add({ at, db: -100 }); // 5 s gap
    quiet.add({ at: 5000, db: -30 });
    for (let at = 6000; at < 60_000; at += 100) quiet.add({ at, db: -62 }); // quiet room
    quiet.add({ at: 60_000, db: -30 });
    expect(quiet.take()).toEqual([]);
  });

  it('ends a stretch still going on when the mic closes', async () => {
    const { createQuietTracker } = await import('./micLevel');
    const quiet = createQuietTracker(-80, 15_000);
    for (let at = 0; at <= 20_000; at += 100) quiet.add({ at, db: -95 });
    expect(quiet.flush()).toEqual([{ from: 0, to: 20_000 }]);
  });
});
