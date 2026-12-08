import type { PageText, PageTextKey } from '../rooms/pageText';
import type { DisplayMode, LanguageCode } from '../types';
import {
  SLOW_TRANSLATION_MS,
  TRANSLATED_BY,
  overBy,
  type MtProviderId,
  type TranslatorId,
  type MtPreference,
} from '../app/settings';
import { hasChromeTranslator, prepareOnDeviceTranslators } from '../onDevice';
import { useOnline } from '../app/useOnline';
import { fromEnglish, needOnlineText, useLanguagesNeedingOnline } from '../translation/useLanguagesNeedingOnline';
import { ui, uiRich } from '../i18n/ui';

/** A translator choice's name on the teacher page */
export const providerLabel = (preference: MtPreference): string =>
  ({
    auto: ui('translatorPicker.auto'),
    'google-cloud': ui('translatorPicker.googleCloud'),
    gtx: ui('translatorPicker.freeUnofficial'),
    'on-device': ui('translatorPicker.onlyOnThisDevice'),
  })[preference];

/** Who did the last translation, on the teacher page: a short label and a sentence */
const translatedBy = (provider: TranslatorId): { label: string; title: string } =>
  ({
    'on-device': { label: ui('translatorPicker.byThisDevice'), title: ui('translatorPicker.byThisDeviceTip') },
    gtx: { label: ui('translatorPicker.byGoogleFree'), title: ui('translatorPicker.byGoogleFreeTip') },
    'google-cloud': { label: ui('translatorPicker.byGoogleCloud'), title: ui('translatorPicker.byGoogleCloudTip') },
  })[provider];

/** What each translator choice does, shown as its tooltip. */
export function translatorTooltip(
  preference: MtPreference,
  onDeviceSupported: boolean,
  firstProvider: MtProviderId | undefined
): string {
  switch (preference) {
    case 'auto':
      return onDeviceSupported
        ? ui('translatorPicker.autoTip')
        : firstProvider
          ? ui('translatorPicker.autoOnlineFirstTip', { translator: providerLabel(firstProvider) })
          : ui('translatorPicker.autoOnlineTip');
    case 'on-device':
      return onDeviceSupported
        ? hasChromeTranslator()
          ? `${ui('translatorPicker.onDeviceTip')} ${ui('translatorPicker.chromeSpeechOnDevice')}`
          : ui('translatorPicker.onDeviceTip')
        : ui('translatorPicker.onlyOnThisDeviceNeeds');
    case 'gtx':
      return ui('translatorPicker.freeUnofficialAlwaysTranslatesOnline');
    case 'google-cloud':
      return ui('translatorPicker.googleCloudAlwaysTranslatesOnline');
  }
}

interface TranslatorPickerProps {
  displayMode: DisplayMode;
  selectedLangs: LanguageCode[];
  onDeviceSupported: boolean;
  speechIsLocal: boolean | null;
  lastTranslateMs: number | null;
  lastUsedProvider: TranslatorId | null;
  availableProviders: MtProviderId[];
  effectiveMtPreference: MtPreference;
  setMtPreference: (preference: MtPreference) => void;
  reportPack: (key: string, fraction: number | null) => void;
  /** "Only on this device" translation failed most recently (it never falls back to the server) */
  onDeviceFailing?: boolean;
}

export function TranslatorPicker({
  displayMode,
  selectedLangs,
  onDeviceSupported,
  speechIsLocal,
  lastTranslateMs,
  lastUsedProvider,
  availableProviders,
  effectiveMtPreference,
  setMtPreference,
  reportPack,
  onDeviceFailing = false,
}: TranslatorPickerProps) {
  const online = useOnline();
  // Lecture/Conversation shows these notices in its own always-visible row
  const needOnline = useLanguagesNeedingOnline(
    fromEnglish(selectedLangs),
    effectiveMtPreference === 'on-device' && onDeviceSupported && displayMode !== 'conversation'
  );
  const needOnlineNotice = needOnlineText(needOnline, { rooms: true });
  const tip = (preference: MtPreference) => translatorTooltip(preference, onDeviceSupported, availableProviders[0]);
  return (
    <label
      className="oh-btn inline-flex items-center gap-1.5 px-3 py-2 rounded-[2px] text-xs font-semibold border border-[#CBD5E1] dark:border-[#2B3952] bg-[#F8FAFC] dark:bg-[#162033] text-[#0F172A] dark:text-[#F8FAFC] whitespace-nowrap"
      title={
        tip(effectiveMtPreference) +
        (lastUsedProvider
          ? `\n\n${ui('translatorPicker.lastCaptionTranslatedBy', { translator: translatedBy(lastUsedProvider).label })}`
          : '')
      }
    >
      <span className="hidden 2xl:inline text-[#64748B] dark:text-[#94A3B8]">{ui('translatorPicker.translator')}</span>
      <select
        value={effectiveMtPreference}
        onChange={(e) => {
          const next = e.target.value as MtPreference;
          setMtPreference(next);
          // Choosing it is a user gesture, so start downloading language packs now
          if ((next === 'on-device' || (next === 'auto' && onDeviceSupported)) && displayMode !== 'conversation') {
            prepareOnDeviceTranslators(selectedLangs, reportPack);
          }
        }}
        className="oh-fit-select bg-transparent font-semibold rounded-[2px] outline-none focus-visible:ring-2 focus-visible:ring-[#5843A5] dark:focus-visible:ring-[#A78BFA] cursor-pointer text-[#0F172A] dark:text-[#F8FAFC] [&>option]:text-[#0F172A]"
      >
        <option value="auto" title={tip('auto')}>
          {onDeviceSupported
            ? ui('translatorPicker.onDeviceFirst')
            : availableProviders[0]
              ? ui('translatorPicker.autoTranslator', { translator: providerLabel(availableProviders[0]) })
              : ui('translatorPicker.auto')}
        </option>
        <option value="on-device" disabled={!onDeviceSupported} title={tip('on-device')}>
          {onDeviceSupported
            ? providerLabel('on-device')
            : ui('translatorPicker.needsANewerBrowser', { translator: providerLabel('on-device') })}
        </option>
        {availableProviders.map((p) => (
          <option key={p} value={p} disabled={!online} title={tip(p)}>
            {online ? providerLabel(p) : ui('translatorPicker.needsInternet', { translator: providerLabel(p) })}
          </option>
        ))}
      </select>
      {lastTranslateMs !== null && (
        <span
          className={`font-mono ${
            lastTranslateMs > SLOW_TRANSLATION_MS
              ? 'text-amber-600 dark:text-amber-400'
              : 'text-[#64748B] dark:text-[#94A3B8]'
          }`}
          title={ui('translatorPicker.timeForTheMostRecent')}
        >
          {uiRich('translatorPicker.lasttranslatemsMsOverby', { lastTranslateMs, overBy: overBy(lastTranslateMs) })}
        </span>
      )}
      {displayMode !== 'conversation' && effectiveMtPreference === 'on-device' && speechIsLocal !== null && (
        <span
          className={`font-mono ${
            speechIsLocal ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
          }`}
          title={
            speechIsLocal
              ? ui('translatorPicker.speechRecognitionIsRunningOn')
              : ui('translatorPicker.onDeviceSpeechIsNot')
          }
        >
          🎙<span className="hidden xl:inline"> {speechIsLocal ? 'local' : 'cloud'}</span>
        </span>
      )}
      {needOnline.length > 0 && (
        <span
          role="status"
          className="px-1.5 py-0.5 rounded-[2px] bg-red-600 text-white font-semibold"
          title={needOnlineNotice.title}
        >
          {needOnlineNotice.label}
        </span>
      )}
      {needOnline.length === 0 &&
        displayMode !== 'conversation' &&
        effectiveMtPreference === 'on-device' &&
        onDeviceFailing && (
          <span
            role="status"
            className="px-1.5 py-0.5 rounded-[2px] bg-red-600 text-white font-semibold"
            title={ui('translatorPicker.translationOnThisDeviceFailed')}
          >
            {ui('translatorPicker.onDeviceTranslationFailing')}
          </span>
        )}
      {lastUsedProvider && <TranslatedByBadge provider={lastUsedProvider} compact />}
    </label>
  );
}

const TONE_CLASSES = {
  local: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
  free: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  paid: 'bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-300',
} as const;

/** Always-visible answer to "which translator just ran?" `compact` shrinks it for the teacher toolbar. */
const TRANSLATED_BY_TEXT = {
  'on-device': ['byThisDevice', 'byThisDeviceTip'],
  gtx: ['byGoogleFree', 'byGoogleFreeTip'],
  'google-cloud': ['byGoogleCloud', 'byGoogleCloudTip'],
} as const satisfies Record<TranslatorId, readonly [PageTextKey, PageTextKey]>;

/** Pass `page` on the student page; the teacher page uses its own table. */
export function TranslatedByBadge({
  provider,
  compact = false,
  page,
}: {
  provider: TranslatorId;
  compact?: boolean;
  page?: PageText;
}) {
  const info = TRANSLATED_BY[provider];
  if (!compact) {
    return (
      <span
        className={`px-1.5 py-0.5 rounded-[2px] font-semibold ${TONE_CLASSES[info.tone]}`}
        title={page ? page.t(TRANSLATED_BY_TEXT[provider][1]) : translatedBy(provider).title}
      >
        {page
          ? page.t('lastTranslation', { translator: page.t(TRANSLATED_BY_TEXT[provider][0]) })
          : ui('translatorPicker.lastTranslationLabel', { label: translatedBy(provider).label })}
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 rounded-[2px] font-semibold ${TONE_CLASSES[info.tone]}`}
      title={ui('translatorPicker.lastTranslationLabelTitle', {
        label: translatedBy(provider).label,
        title: translatedBy(provider).title,
      })}
    >
      <span className="xl:hidden w-2 h-2 rounded-full bg-current" aria-hidden="true" />
      <span className="hidden xl:inline">
        <span className="hidden 2xl:inline">{ui('translatorPicker.lastTranslation')} </span>
        {translatedBy(provider).label}
      </span>
    </span>
  );
}
