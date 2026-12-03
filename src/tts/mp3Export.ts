// Joins reader-voice clips into one MP3 file. Ported from AllHail (`src/speech/mp3Export.ts`).
// Piper and Meta MMS voices return 16-bit WAV per sentence; browser voices can't be saved.
import { Mp3Encoder } from '@breezystack/lamejs';

export interface PcmChunk {
  samples: Float32Array;
  sampleRate: number;
}

/** Decodes a 16-bit PCM WAV (mono, or several channels mixed to mono) without an AudioContext. */
export function parsePcmWav(buffer: ArrayBuffer): PcmChunk {
  if (!buffer || buffer.byteLength < 44) throw new Error('WAV audio buffer is too small');
  const view = new DataView(buffer);
  if (view.getUint32(0, false) !== 0x52494646 || view.getUint32(8, false) !== 0x57415645) {
    throw new Error('Invalid RIFF/WAVE header');
  }
  let channels = 1;
  let sampleRate = 0;
  let bitsPerSample = 16;
  let audioFormat = 1;
  let dataOffset = -1;
  let dataSize = 0;
  let offset = 12;
  while (offset + 8 <= buffer.byteLength) {
    const chunkId = view.getUint32(offset, false);
    const chunkSize = view.getUint32(offset + 4, true);
    const payload = offset + 8;
    if (chunkId === 0x666d7420 && payload + 16 <= buffer.byteLength) {
      // "fmt "
      audioFormat = view.getUint16(payload, true);
      channels = Math.max(1, view.getUint16(payload + 2, true));
      sampleRate = view.getUint32(payload + 4, true);
      bitsPerSample = view.getUint16(payload + 14, true);
    } else if (chunkId === 0x64617461) {
      // "data"
      dataOffset = payload;
      dataSize = Math.min(chunkSize, Math.max(0, buffer.byteLength - payload));
      break;
    }
    offset = payload + chunkSize + (chunkSize % 2);
  }
  if (audioFormat !== 1 || bitsPerSample !== 16 || sampleRate <= 0 || dataOffset < 0 || dataSize <= 0) {
    throw new Error('Unsupported WAV format for MP3 export');
  }
  const frames = Math.floor(dataSize / (channels * 2));
  const samples = new Float32Array(frames);
  for (let i = 0; i < frames; i += 1) {
    let sum = 0;
    for (let ch = 0; ch < channels; ch += 1) sum += view.getInt16(dataOffset + (i * channels + ch) * 2, true) / 32768;
    samples[i] = sum / channels;
  }
  return { samples, sampleRate };
}

function resampleLinear(samples: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (fromRate === toRate || samples.length === 0) return samples;
  const ratio = fromRate / toRate;
  const out = new Float32Array(Math.max(1, Math.round(samples.length / ratio)));
  for (let i = 0; i < out.length; i += 1) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const s0 = samples[Math.min(idx, samples.length - 1)];
    const s1 = samples[Math.min(idx + 1, samples.length - 1)];
    out[i] = s0 + (s1 - s0) * (pos - idx);
  }
  return out;
}

function fadeEdges(samples: Float32Array, sampleRate: number, fadeMs = 5): Float32Array {
  const out = new Float32Array(samples);
  const fade = Math.min(Math.floor(out.length / 2), Math.round((sampleRate * fadeMs) / 1000));
  for (let i = 0; i < fade; i += 1) {
    const gain = (i + 1) / fade;
    out[i] *= gain;
    out[out.length - 1 - i] *= gain;
  }
  return out;
}

/** Joins clips (resampled to the first clip's rate) with short fades and a pause between sentences. */
export function stitchPcmChunks(chunks: readonly PcmChunk[], gapMs = 250): { samples: Int16Array; sampleRate: number } {
  if (chunks.length === 0) throw new Error('No audio chunks to encode');
  const rate = chunks[0].sampleRate;
  const gap = Math.max(0, Math.round((rate * gapMs) / 1000));
  const clips = chunks.map((chunk) => fadeEdges(resampleLinear(chunk.samples, chunk.sampleRate, rate), rate));
  const total = clips.reduce((sum, clip, i) => sum + clip.length + (i < clips.length - 1 ? gap : 0), 0);
  const pcm = new Int16Array(total);
  let at = 0;
  clips.forEach((clip, i) => {
    for (let n = 0; n < clip.length; n += 1) {
      const v = Math.max(-1, Math.min(1, clip[n]));
      pcm[at++] = v < 0 ? Math.round(v * 32768) : Math.round(v * 32767);
    }
    if (i < clips.length - 1) at += gap; // Int16Array starts zeroed: skipping writes silence
  });
  return { samples: pcm, sampleRate: rate };
}

/** Encodes mono 16-bit PCM as MP3 (plays in Schoology, Google Drive and phones). */
export function encodeMonoMp3(samples: Int16Array, sampleRate: number, kbps = 96): Blob {
  if (samples.length === 0) throw new Error('Cannot encode empty audio to MP3');
  const encoder = new Mp3Encoder(1, sampleRate, kbps);
  const parts: ArrayBuffer[] = [];
  for (let i = 0; i < samples.length; i += 1152) {
    const encoded = encoder.encodeBuffer(samples.subarray(i, Math.min(i + 1152, samples.length)));
    if (encoded.length > 0) parts.push(new Uint8Array(encoded).buffer);
  }
  const flushed = encoder.flush();
  if (flushed.length > 0) parts.push(new Uint8Array(flushed).buffer);
  return new Blob(parts, { type: 'audio/mpeg' });
}

/** WAV clips (one per sentence) → one MP3. */
export function wavClipsToMp3(clips: readonly ArrayBuffer[]): Blob {
  const stitched = stitchPcmChunks(clips.map(parsePcmWav));
  return encodeMonoMp3(stitched.samples, stitched.sampleRate);
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
