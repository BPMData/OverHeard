// On-device translation fallback (Bergamot; Opus-MT for Swahili): whether a language can run
// here, its shared download, and translator instances for src/onDevice.ts, which tries
// Chrome's built-in translator first.
// Nothing here sends caption text anywhere; only model files are downloaded.
import { notifyStorageChanged } from '../../storage/registry';
import { bergamotModelFor, modelForKey, pairKey } from './models';
import { downloadAndSaveModel, isModelSaved, readSavedModel, removeAllSavedModels, removeSavedModel } from './store';
import { OpusWorkers } from './opus';
import { BergamotWorker } from './worker';

export type BergamotAvailability = 'unavailable' | 'downloadable' | 'downloading' | 'available';

export interface BergamotTranslator {
  engine: 'bergamot' | 'opus';
  translate(text: string): Promise<string>;
  destroy(): void;
}

/** A model that isn't saved is checked again after this long (another tab may have saved it). */
const NOT_SAVED_RECHECK_MS = 30_000;

let worker = new BergamotWorker();
let opus = new OpusWorkers();
const saved = new Map<string, boolean | number>(); // true, or the time "not saved" was checked
const downloads = new Map<string, Promise<void>>();

/** Can this browser run Bergamot at all (Worker + WebAssembly + Cache Storage + SubtleCrypto)? */
export function isBergamotRunnable(): boolean {
  return (
    typeof Worker !== 'undefined' &&
    typeof WebAssembly !== 'undefined' &&
    typeof caches !== 'undefined' &&
    typeof globalThis.crypto?.subtle?.digest === 'function'
  );
}

export const hasBergamotModel = (lang: string, source = 'en'): boolean =>
  isBergamotRunnable() && bergamotModelFor(lang, source) !== null;

export async function bergamotAvailability(lang: string, source = 'en'): Promise<BergamotAvailability> {
  const model = bergamotModelFor(lang, source);
  if (!model || !isBergamotRunnable()) return 'unavailable';
  const key = pairKey(lang, source);
  if (downloads.has(key)) return 'downloading';
  const known = saved.get(key);
  if (known === true) return 'available';
  if (typeof known === 'number' && Date.now() - known < NOT_SAVED_RECHECK_MS) return 'downloadable';
  const isSaved = await isModelSaved(model).catch(() => false);
  saved.set(key, isSaved || Date.now());
  return isSaved ? 'available' : 'downloadable';
}

/**
 * Download and save the `source` → `lang` model. Calls for the same model share one download.
 * `onProgress` gets 0–1 by bytes.
 */
export function downloadBergamotModel(
  lang: string,
  onProgress?: (fraction: number) => void,
  source = 'en'
): Promise<void> {
  const model = bergamotModelFor(lang, source);
  if (!model) return Promise.reject(new Error(`No on-device model for ${source} → ${lang}`));
  const key = pairKey(lang, source);
  const listeners = progressListeners.get(key) ?? new Set<(fraction: number) => void>();
  progressListeners.set(key, listeners);
  if (onProgress) listeners.add(onProgress);
  const running = downloads.get(key);
  if (running) return running;
  const promise = downloadAndSaveModel(model, (fraction) => {
    for (const listener of listeners) listener(fraction);
  }).then(() => {
    saved.set(key, true);
    notifyStorageChanged();
  });
  downloads.set(key, promise);
  const done = () => {
    downloads.delete(key);
    progressListeners.delete(key);
  };
  promise.then(done, done);
  return promise;
}
const progressListeners = new Map<string, Set<(fraction: number) => void>>();

/** A translator for a saved model. Rejects when the model isn't saved (or can't load). */
export async function createBergamotTranslator(lang: string, source = 'en'): Promise<BergamotTranslator> {
  const model = bergamotModelFor(lang, source);
  if (!model) throw new Error(`No on-device model for ${source} → ${lang}`);
  if (model.engine === 'opus') return createOpusTranslator(lang);
  const load = async () => {
    if (worker.isLoaded(model.pair)) return;
    const buffers = await readSavedModel(model);
    if (!buffers) {
      saved.delete(pairKey(lang, source));
      throw new Error(`The ${lang} translation model isn't downloaded`);
    }
    await worker.load(model.pair, buffers);
  };
  await load();
  const started = performance.now();
  // Warm up: the first sentence after loading is slower, so don't spend it on a caption.
  await worker.translate(model.pair, 'Hello.').catch(() => '');
  console.info(`[bergamot] ${model.pair} ready in ${Math.round(performance.now() - started)} ms`);
  return {
    engine: 'bergamot',
    translate: async (text: string) => {
      // Another language may have pushed this model out of the worker; load it again.
      await load();
      return worker.translate(model.pair, text);
    },
    destroy: () => {},
  };
}

/** Opus-MT (Swahili): the worker reads the saved files itself. */
async function createOpusTranslator(lang: string): Promise<BergamotTranslator> {
  const model = bergamotModelFor(lang)!;
  if (!(await isModelSaved(model).catch(() => false))) {
    saved.delete(lang);
    throw new Error(`The ${lang} translation model isn't downloaded`);
  }
  const started = performance.now();
  await opus.load(lang);
  // Warm up: the first sentence after loading is slower, so don't spend it on a caption.
  await opus.translate(lang, 'Hello.').catch(() => '');
  console.info(`[opus-mt] ${model.pair} ready in ${Math.round(performance.now() - started)} ms`);
  return {
    engine: 'opus',
    translate: (text: string) => opus.translate(lang, text),
    destroy: () => {},
  };
}

/** True for this module's translators (Bergamot or Opus-MT), as opposed to Chrome's. */
export const isBergamotTranslator = (value: unknown): value is BergamotTranslator => {
  const engine = typeof value === 'object' && value !== null ? (value as { engine?: unknown }).engine : undefined;
  return engine === 'bergamot' || engine === 'opus';
};

/**
 * Delete a saved model by its key (see pairKey; Settings → Space used on this device).
 * '' deletes leftover files.
 */
export async function deleteBergamotModel(key: string): Promise<void> {
  await removeSavedModel(key);
  if (key) {
    saved.delete(key);
    const model = modelForKey(key);
    if (model?.engine === 'opus') opus.unload(model.lang);
    else if (model) worker.unload(model.pair);
  }
}

export async function deleteAllBergamotModels(): Promise<void> {
  await removeAllSavedModels();
  saved.clear();
  worker.reset('Translation models deleted');
  worker = new BergamotWorker();
  opus.reset('Translation models deleted');
  opus = new OpusWorkers();
}

/** For tests */
export function resetBergamotForTests(
  next: BergamotWorker = new BergamotWorker(),
  nextOpus: OpusWorkers = new OpusWorkers()
): void {
  worker.reset();
  worker = next;
  opus.reset();
  opus = nextOpus;
  saved.clear();
  downloads.clear();
  progressListeners.clear();
}
