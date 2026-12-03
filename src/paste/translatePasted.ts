// Translates pasted sentences on this device only (Chrome's built-in translator, then Bergamot or
// Opus-MT). It never calls /api/mt, so pasting a whole handout costs nothing and stays private.
import {
  getOnDeviceTranslator,
  OnDeviceUnavailableError,
  PACK_NEEDS_CLICK,
  startWaitingPack,
  translateOnDevice,
} from '../onDevice';
import type { ConversationLanguage } from '../types';

export interface PastedSentence {
  source: string;
  /** null until translated; the source itself when both languages are the same */
  target: string | null;
  paragraphStart: boolean;
}

export interface TranslateCallbacks {
  /** 0–1 while a language pack downloads, null when no download is running */
  onPack?: (fraction: number | null) => void;
  /** Called after each sentence, with the list so far */
  onSentence?: (sentences: PastedSentence[], done: number) => void;
  isCancelled?: () => boolean;
}

/**
 * Call this straight from the click that starts it: a language pack that still has to download
 * needs that click (user activation). Rejects with OnDeviceUnavailableError when this device
 * can't translate the pair on its own.
 */
export async function translatePasted(
  sentences: PastedSentence[],
  from: ConversationLanguage,
  to: ConversationLanguage,
  { onPack, onSentence, isCancelled = () => false }: TranslateCallbacks = {}
): Promise<PastedSentence[]> {
  const out = sentences.map((s) => ({ ...s, target: from === to ? s.source : null }));
  if (from === to) {
    onSentence?.(out, out.length);
    return out;
  }
  // Starts any download inside the click. Bergamot models wait for a click too (to show their
  // size first); the Translate click already is one, so start them at once.
  const translator = await getOnDeviceTranslator(to, from, (code, fraction) => {
    if (fraction === PACK_NEEDS_CLICK) {
      startWaitingPack(code);
      onPack?.(0);
    } else onPack?.(fraction !== null && fraction >= 1 ? null : fraction);
  });
  onPack?.(null);
  if (!translator) throw new OnDeviceUnavailableError(`No on-device translator for ${from} → ${to}`);
  for (let i = 0; i < out.length; i += 1) {
    if (isCancelled()) break;
    out[i] = { ...out[i], target: (await translateOnDevice(out[i].source, to, from)).trim() };
    onSentence?.([...out], i + 1);
  }
  return out;
}
