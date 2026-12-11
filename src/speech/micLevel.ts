/**
 * How loud each lecture line was, measured on the mic track speech recognition already listens
 * to (the mic chosen in Settings). Nothing opens the mic a second time. On the browser's default
 * mic there is no track to measure, so lines get no volume.
 *
 * A small audio worklet sums the track's signal about ten times a second; the main thread keeps
 * the last two minutes of readings. Messages from the worklet keep arriving when the tab is in
 * the background, unlike timers.
 */

/** One reading: when, and how loud in dBFS (0 is the loudest the mic can report) */
export interface LevelSample {
  at: number;
  db: number;
}

/** Quieter than this counts as silence */
export const SILENCE_DB = -100;
const KEEP_MS = 120_000;

export function rmsToDb(rms: number): number {
  if (!(rms > 0)) return SILENCE_DB;
  return Math.max(SILENCE_DB, 20 * Math.log10(rms));
}

/**
 * A line's volume: the loud end of its readings (90th percentile, in whole dBFS), so pauses
 * between words don't drag it down and one click doesn't push it up. undefined when no reading
 * falls inside the line's time span.
 */
export function lineLevel(samples: readonly LevelSample[], from: number, to: number): number | undefined {
  const levels = samples
    .filter((sample) => sample.at >= from && sample.at <= to)
    .map((sample) => sample.db)
    .sort((a, b) => a - b);
  if (!levels.length) return undefined;
  return Math.round(levels[Math.min(levels.length - 1, Math.floor(levels.length * 0.9))]);
}

const WORKLET = `
class OverheardMicLevel extends AudioWorkletProcessor {
  constructor() {
    super();
    this.sum = 0;
    this.count = 0;
    this.every = Math.round(sampleRate / 10);
  }
  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    if (channel) {
      for (let i = 0; i < channel.length; i++) this.sum += channel[i] * channel[i];
      this.count += channel.length;
    } else {
      this.count += 128;
    }
    if (this.count >= this.every) {
      this.port.postMessage(Math.sqrt(this.sum / this.count));
      this.sum = 0;
      this.count = 0;
    }
    return true;
  }
}
registerProcessor('overheard-mic-level', OverheardMicLevel);
`;

export interface MicLevelMeter {
  /** Measure this track (or nothing). Safe to call often: the same live track is left alone. */
  follow: (track: MediaStreamTrack | null) => void;
  /** The volume of a line spoken between these times, if it was measured */
  level: (from: number, to: number) => number | undefined;
  stop: () => void;
}

type AudioContextCtor = new () => AudioContext;

function audioContextCtor(): AudioContextCtor | undefined {
  if (typeof window === 'undefined') return undefined;
  return window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext;
}

export function createMicLevelMeter(now: () => number = Date.now): MicLevelMeter {
  let samples: LevelSample[] = [];
  let context: AudioContext | null = null;
  let moduleReady: Promise<void> | null = null;
  let followed: MediaStreamTrack | null = null;
  let detach: (() => void) | null = null;
  let broken = false;

  const record = (rms: number) => {
    const at = now();
    samples.push({ at, db: rmsToDb(rms) });
    if (samples.length > 1 && samples[0].at < at - KEEP_MS) samples = samples.filter((s) => s.at >= at - KEEP_MS);
  };

  const unhook = () => {
    detach?.();
    detach = null;
    followed = null;
  };

  const attach = (track: MediaStreamTrack) => {
    const Ctor = audioContextCtor();
    if (!Ctor || typeof AudioWorkletNode === 'undefined' || typeof MediaStream === 'undefined') {
      broken = true;
      return;
    }
    try {
      if (!context) {
        context = new Ctor();
        const url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }));
        moduleReady = context.audioWorklet.addModule(url).finally(() => URL.revokeObjectURL(url));
      }
      const ctx = context;
      followed = track;
      let cancelled = false;
      let nodes: AudioNode[] = [];
      detach = () => {
        cancelled = true;
        nodes.forEach((node) => node.disconnect());
        nodes = [];
      };
      void moduleReady!.then(
        () => {
          if (cancelled) return;
          const source = ctx.createMediaStreamSource(new MediaStream([track]));
          const meter = new AudioWorkletNode(ctx, 'overheard-mic-level');
          meter.port.onmessage = (event: MessageEvent<number>) => record(event.data);
          source.connect(meter);
          // Outputs silence; connected so the browser keeps running it
          meter.connect(ctx.destination);
          nodes = [source, meter];
          void ctx.resume().catch(() => undefined);
        },
        () => {
          broken = true;
          unhook();
        }
      );
    } catch {
      broken = true;
      unhook();
    }
  };

  return {
    follow(track) {
      if (broken) return;
      const live = track && track.readyState === 'live' ? track : null;
      if (live === followed) return;
      unhook();
      if (live) attach(live);
    },
    level: (from, to) => lineLevel(samples, from, to),
    stop() {
      unhook();
      samples = [];
      const ctx = context;
      context = null;
      moduleReady = null;
      if (ctx) void ctx.close().catch(() => undefined);
    },
  };
}
