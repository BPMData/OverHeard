// Translates pasted rows on this device only (Chrome's built-in translator, then Bergamot or
// Opus-MT). It never calls /api/mt, so pasting a whole handout costs nothing and stays private.
import {
  getOnDeviceTranslator,
  OnDeviceUnavailableError,
  PACK_NEEDS_CLICK,
  startWaitingPack,
  translateOnDevice,
} from '../onDevice';
import type { ConversationLanguage } from '../types';
import { sentenceJoiner, translationChunks } from './splitParagraphs';

export interface PastedRow {
  source: string;
  /** null until translated; the source itself when both languages are the same */
  target: string | null;
  paragraphStart: boolean;
}

export interface TranslateCallbacks {
  /** 0–1 while a language pack downloads, null when no download is running */
  onPack?: (fraction: number | null) => void;
  /** Called after each row, with the list so far */
  onRow?: (rows: PastedRow[], done: number) => void;
  isCancelled?: () => boolean;
}

/**
 * Call this straight from the click that starts it: a language pack that still has to download
 * needs that click (user activation). Rejects with OnDeviceUnavailableError when this device
 * can't translate the pair on its own.
 */
export async function translatePasted(
  rows: PastedRow[],
  from: ConversationLanguage,
  to: ConversationLanguage,
  { onPack, onRow, isCancelled = () => false }: TranslateCallbacks = {}
): Promise<PastedRow[]> {
  const out = rows.map((s) => ({ ...s, target: from === to ? s.source : null }));
  if (from === to) {
    onRow?.(out, out.length);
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
  // A few sentences at a time: enough context for pronouns and gender, short enough for every
  // on-device translator (Opus-MT models stop at about 500 tokens)
  for (let i = 0; i < out.length; i += 1) {
    const pieces: string[] = [];
    for (const chunk of translationChunks(out[i].source)) {
      if (isCancelled()) return out;
      pieces.push((await translateOnDevice(chunk, to, from)).trim());
    }
    out[i] = { ...out[i], target: pieces.filter(Boolean).join(sentenceJoiner(to)) };
    onRow?.([...out], i + 1);
  }
  return out;
}
