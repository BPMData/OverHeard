import { describe, expect, it } from 'vitest';
import { encodeWav } from './wav';
import { encodeMonoMp3, parsePcmWav, stitchPcmChunks, wavClipsToMp3 } from './mp3Export';

const tone = (rate: number, seconds: number) =>
  Float32Array.from({ length: Math.round(rate * seconds) }, (_, i) => 0.25 * Math.sin((2 * Math.PI * 440 * i) / rate));

describe('MP3 export', () => {
  it('reads back a WAV written by encodeWav', async () => {
    const wav = await encodeWav([Float32Array.from([0.5, -0.5])], 22050, 0).arrayBuffer();
    const pcm = parsePcmWav(wav);
    expect(pcm.sampleRate).toBe(22050);
    expect(Array.from(pcm.samples)).toEqual([16383 / 32768, -16384 / 32768]);
  });

  it('rejects files that are not WAV', () => {
    expect(() => parsePcmWav(new ArrayBuffer(10))).toThrow(/too small/);
    expect(() => parsePcmWav(new ArrayBuffer(64))).toThrow(/RIFF/);
  });

  it('joins clips at the first rate with a silent gap', () => {
    const out = stitchPcmChunks(
      [
        { samples: new Float32Array(100).fill(0.5), sampleRate: 1000 },
        { samples: new Float32Array(200).fill(0.5), sampleRate: 2000 },
      ],
      50
    );
    expect(out.sampleRate).toBe(1000);
    expect(out.samples.length).toBe(100 + 50 + 100);
    expect(out.samples[120]).toBe(0);
    expect(out.samples[50]).toBeGreaterThan(0);
  });

  it('encodes MP3 frames', async () => {
    const blob = encodeMonoMp3(new Int16Array(22050), 22050);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect(blob.type).toBe('audio/mpeg');
    expect(bytes[0]).toBe(0xff); // MPEG frame sync
    expect(bytes[1] & 0xe0).toBe(0xe0);
  });

  it('turns sentence WAVs into one MP3', async () => {
    const clips = await Promise.all([0.2, 0.3].map((s) => encodeWav([tone(16000, s)], 16000, 0).arrayBuffer()));
    expect(wavClipsToMp3(clips).size).toBeGreaterThan(1000);
  });
});
