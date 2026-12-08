// "On-device translation models" in Settings → Space used on this device: the Bergamot models
// saved in Cache Storage, plus the translation engine (WebAssembly) the service worker keeps.
import { formatBytes, type StorageCategory, type StoredItem } from '../../storage/registry';
import { RUNTIME_CACHE_NAME } from '../../tts/voiceStorage';
import { deleteAllBergamotModels, deleteBergamotModel } from './engine';
import { BERGAMOT_APPROXIMATE, BERGAMOT_ATTRIBUTION, modelBytes, ON_DEVICE_MODELS, OPUS_ATTRIBUTION } from './models';
import { BERGAMOT_LEFTOVERS_ID, savedModelSizes } from './store';
import { ui } from '../../i18n/ui';
import { hasChromeTranslator } from '../../onDevice';
import { languageName as nameOf } from '../../i18n/uiLanguage';

export const BERGAMOT_ENGINE_ITEM_ID = 'engine';
const isEnginePath = (pathname: string) => pathname.startsWith('/bergamot/');

type CacheLike = Pick<CacheStorage, 'open' | 'has'>;
const getCaches = (): CacheLike | null => (typeof caches === 'undefined' ? null : (caches as CacheLike));

const languageName = (code: string): string => nameOf(code);

/**
 * "English → Urdu" for a model key ('ur', or 'ur>en' for Urdu → English; see pairKey), with a
 * note for a model that only approximates the language.
 */
export function bergamotItemLabel(key: string): string {
  const [source, target] = key.includes('>') ? key.split('>') : ['en', key];
  const note = BERGAMOT_APPROXIMATE[key];
  return `${languageName(source)} → ${languageName(target)}${note ? ` (${note})` : ''}`;
}

/** Bytes of the translation engine files the service worker saved. */
export async function measureEngine(cacheStorage: CacheLike | null = getCaches()): Promise<number> {
  if (!cacheStorage || !(await cacheStorage.has(RUNTIME_CACHE_NAME).catch(() => false))) return 0;
  const cache = await cacheStorage.open(RUNTIME_CACHE_NAME);
  let bytes = 0;
  for (const request of await cache.keys()) {
    if (!isEnginePath(new URL(request.url).pathname)) continue;
    const response = await cache.match(request);
    if (!response) continue;
    const length = Number(response.headers.get('content-length'));
    bytes += Number.isFinite(length) && length > 0 ? length : (await response.blob()).size;
  }
  return bytes;
}

export async function removeEngine(cacheStorage: CacheLike | null = getCaches()): Promise<void> {
  if (!cacheStorage || !(await cacheStorage.has(RUNTIME_CACHE_NAME).catch(() => false))) return;
  const cache = await cacheStorage.open(RUNTIME_CACHE_NAME);
  for (const request of await cache.keys()) {
    if (isEnginePath(new URL(request.url).pathname)) await cache.delete(request);
  }
}

export function createBergamotStorageCategory(
  deps: {
    sizes?: typeof savedModelSizes;
    remove?: (lang: string) => Promise<void>;
    removeAll?: () => Promise<void>;
    cacheStorage?: () => CacheLike | null;
    /** True when Chrome's own translator (its language packs) runs in this browser */
    chromeTranslates?: () => boolean;
  } = {}
): StorageCategory {
  const sizes = deps.sizes ?? (() => savedModelSizes());
  const remove = deps.remove ?? deleteBergamotModel;
  const removeAllModels = deps.removeAll ?? deleteAllBergamotModels;
  const cacheStorage = deps.cacheStorage ?? getCaches;
  const chromeTranslates = deps.chromeTranslates ?? (() => hasChromeTranslator());
  const modelSizes = ON_DEVICE_MODELS.map(modelBytes);
  const typical = `${formatBytes(Math.min(...modelSizes)).replace(' MB', '')}–${formatBytes(Math.max(...modelSizes))}`;
  return {
    id: 'bergamot-models',
    // Getters, so the words follow the page's language
    get title() {
      return ui('bergamotStorage.title');
    },
    get description() {
      return `${ui('bergamotStorage.description')} ${BERGAMOT_ATTRIBUTION.text}; ${OPUS_ATTRIBUTION.text}.`;
    },
    get removeAllLabel() {
      return ui('bergamotStorage.removeAll');
    },
    get afterRemoveNote() {
      return ui('bergamotStorage.afterRemove', { size: typical });
    },
    get afterRemoveItemNote() {
      return ui('bergamotStorage.afterRemoveItem');
    },
    // In Chrome these models are only for languages Chrome can't translate, so an empty list is
    // normal there; say so rather than leave a bare "None" under Chrome's own packs.
    get emptyNote() {
      return chromeTranslates() ? ui('bergamotStorage.emptyWithChrome') : undefined;
    },
    list: async () => {
      const saved = await sizes().catch(() => []);
      const items: StoredItem[] = saved.map(({ lang, bytes }) =>
        lang
          ? { id: lang, label: bergamotItemLabel(lang), bytes, removable: true }
          : { id: BERGAMOT_LEFTOVERS_ID, label: ui('bergamotStorage.leftovers'), bytes, removable: true }
      );
      items.sort((a, b) => a.label.localeCompare(b.label));
      const engineBytes = await measureEngine(cacheStorage()).catch(() => 0);
      if (engineBytes > 0) {
        items.push({
          id: BERGAMOT_ENGINE_ITEM_ID,
          label: ui('bergamotStorage.engine'),
          bytes: engineBytes,
          removable: true,
        });
      }
      return items;
    },
    removeItem: async (id) => {
      if (id === BERGAMOT_ENGINE_ITEM_ID) return removeEngine(cacheStorage());
      await remove(id === BERGAMOT_LEFTOVERS_ID ? '' : id);
    },
    removeAll: async () => {
      await removeAllModels();
      await removeEngine(cacheStorage());
    },
  };
}
