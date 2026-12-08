import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useModalDismiss } from './useModalDismiss';
import {
  CheckCircle2,
  CloudDownload,
  HardDrive,
  Languages,
  Settings,
  ShieldCheck,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { piperClient, type PlaybackHandle, type SpeechClient } from '../tts/piperClient';
import { VoiceSelect } from '../tts/VoiceSelect';
import { offlineTitle, useOnline } from '../app/useOnline';
import { StorageManager } from './StorageManager';
import { SettingsSection } from './SettingsSection';
import { LanguagePacksSetting } from './LanguagePacksSetting';
import { isOnDeviceTranslationSupported } from '../onDevice';
import { openProblemReport } from '../report/ProblemReportModal';
import { notifyStorageChanged, type StorageCategory } from '../storage/registry';
import {
  BROWSER_VOICE_ID,
  findPiperVoice,
  MMS_ATTRIBUTION,
  resolveVoiceId,
  useVoicePreferences,
  voiceDownloadLabel,
  voicePreviewText,
  type PiperLanguage,
} from '../tts/voices';
import { ui, uiRich } from '../i18n/ui';
import { UiLanguagePicker } from '../i18n/UiLanguagePicker';
import { MicPicker } from './MicPicker';

interface VoiceSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDark?: boolean;
  client?: SpeechClient;
  /** Show the privacy note about keeping everything on this device */
  showPrivacy?: boolean;
  /** Teacher pages: the Microphone row (which mic speech recognition listens to) */
  showMicPicker?: boolean;
  /** Settings for the page that opened this, shown above the reader voices */
  children?: React.ReactNode;
  /** Kinds of downloads listed under "Space used on this device" (default: all registered) */
  storageCategories?: StorageCategory[];
}

/** Each reader-voice language: its English name, and its own name for the second half of the title */
const VOICE_SETTINGS_LANGUAGES: ReadonlyArray<{ code: PiperLanguage; name: string; native?: string }> = [
  { code: 'en', name: 'English' },
  { code: 'es', name: 'Spanish', native: 'Español' },
  { code: 'pt', name: 'Portuguese', native: 'Português' },
  { code: 'vi', name: 'Vietnamese', native: 'Tiếng Việt' },
  { code: 'hi', name: 'Hindi', native: 'हिन्दी' },
  { code: 'bn', name: 'Bengali', native: 'বাংলা' },
  { code: 'ur', name: 'Urdu', native: 'اردو' },
  { code: 'id', name: 'Indonesian', native: 'Bahasa Indonesia' },
  { code: 'sw', name: 'Swahili', native: 'Kiswahili' },
  { code: 'tr', name: 'Turkish', native: 'Türkçe' },
  { code: 'ht', name: 'Haitian Creole', native: 'Kreyòl Ayisyen' },
  { code: 'so', name: 'Somali', native: 'Soomaali' },
  { code: 'zh', name: 'Chinese', native: '简体中文' },
  { code: 'ar', name: 'Arabic', native: 'العربية' },
  { code: 'fr', name: 'French', native: 'Français' },
  { code: 'uk', name: 'Ukrainian', native: 'Українська' },
  { code: 'ru', name: 'Russian', native: 'Русский' },
  { code: 'prs', name: 'Dari', native: 'دری' },
];

interface PreviewState {
  lang: PiperLanguage;
  status: 'downloading' | 'playing';
  progress: number | null;
}

export const VoiceSettingsModal: React.FC<VoiceSettingsModalProps> = ({
  isOpen,
  onClose,
  isDark,
  client = piperClient,
  showPrivacy = false,
  showMicPicker = false,
  children,
  storageCategories,
}) => {
  const [voicePrefs, updateVoicePref] = useVoicePreferences();
  const [previewState, setPreviewState] = useState<PreviewState | null>(null);
  const [previewError, setPreviewError] = useState('');
  const handleRef = useRef<PlaybackHandle | null>(null);
  const genRef = useRef(0);
  const online = useOnline();
  // Piper model ids already saved on this device (null until checked)
  const [savedModels, setSavedModels] = useState<ReadonlySet<string> | null>(null);
  // The voice being saved for offline use right now (one at a time)
  const [savingVoice, setSavingVoice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<{ lang: PiperLanguage; message: string } | null>(null);

  const refreshSaved = useCallback(() => {
    if (!client.listSavedModels) return Promise.resolve();
    return client.listSavedModels().then(
      (ids) => setSavedModels(new Set(ids)),
      () => setSavedModels(new Set())
    );
  }, [client]);

  useEffect(() => {
    if (isOpen) void refreshSaved();
  }, [isOpen, refreshSaved]);

  const stopPreview = useCallback(() => {
    genRef.current += 1;
    handleRef.current?.stop();
    handleRef.current = null;
    setPreviewState(null);
  }, []);

  useEffect(() => {
    if (!isOpen) stopPreview();
  }, [isOpen, stopPreview]);

  useEffect(() => () => stopPreview(), [stopPreview]);

  // Escape, backdrop tap, and Back close it; closing stops any preview (effect above)
  const onBackdropClick = useModalDismiss(isOpen, onClose);

  const playPreview = useCallback(
    (lang: PiperLanguage, voiceId: string) => {
      stopPreview();
      setPreviewError('');
      client.unlockAudio();
      if (voiceId !== BROWSER_VOICE_ID) {
        client.preloadVoice(voiceId);
      }

      const gen = genRef.current;
      const { spoken } = voicePreviewText(lang, voiceId);
      let settled = false;

      setPreviewState({ lang, status: 'playing', progress: null });

      const handle = client.speak(spoken, {
        lang,
        voiceId,
        onDownloading: (progress) => {
          if (settled || gen !== genRef.current) return;
          setPreviewState({ lang, status: 'downloading', progress });
        },
        onStart: () => {
          if (settled || gen !== genRef.current) return;
          setPreviewState({ lang, status: 'playing', progress: null });
        },
        onEnd: () => {
          if (settled || gen !== genRef.current) return;
          settled = true;
          handleRef.current = null;
          setPreviewState(null);
        },
        onError: (err) => {
          if (settled || gen !== genRef.current) return;
          settled = true;
          handleRef.current = null;
          setPreviewState(null);
          setPreviewError(err.message || ui('voiceSettingsModal.unableToPreviewVoice'));
        },
      });

      if (!settled && gen === genRef.current) {
        handleRef.current = handle;
      } else if (gen !== genRef.current) {
        handle.stop();
      }
    },
    [client, stopPreview]
  );

  const isSaved = (voiceId: string) => {
    const voice = findPiperVoice(voiceId);
    return Boolean(voice && savedModels?.has(voice.modelId));
  };

  // Save one language's voice for offline use. Only a click starts this, and only for the voice
  // asked for, so nobody downloads every language's voice (or, on a student page, the ~40 MB
  // voice runtime) without choosing to. The first save also stores that shared runtime.
  const saveForOffline = async (lang: PiperLanguage, voiceId: string) => {
    if (!client.saveForOffline || savingVoice) return;
    setSaveError(null);
    setSavingVoice(voiceId);
    try {
      await client.saveForOffline(voiceId);
    } catch {
      setSaveError({ lang, message: ui('voiceSettingsModal.couldNotSaveThisVoice') });
    }
    setSavingVoice(null);
    await refreshSaved();
    notifyStorageChanged();
  };

  if (!isOpen) return null;

  const darkMode =
    typeof isDark === 'boolean'
      ? isDark
      : typeof document !== 'undefined' && document.documentElement.classList.contains('dark');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={ui('voiceSettingsModal.settings')}
      onClick={onBackdropClick}
    >
      <div
        className={`w-full max-w-2xl max-h-[90vh] flex flex-col rounded-[3px] border-2 overflow-hidden ${
          darkMode ? 'border-[#334155] bg-[#111827] text-[#F8FAFC]' : 'border-[#94A3B8] bg-white text-slate-900'
        }`}
      >
        <div
          className={`oh-panel-header flex items-center justify-between px-6 py-3.5 border-b shrink-0 ${
            darkMode ? 'border-[#243044] bg-[#162033]' : 'border-[#CBD5E1] bg-[#F1F5F9]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Settings className="w-5 h-5 text-[#5843A5] dark:text-[#A78BFA]" aria-hidden="true" />
            <h2 className="text-lg font-bold tracking-tight">{ui('voiceSettingsModal.settings')}</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              stopPreview();
              onClose();
            }}
            className={`oh-btn p-1.5 rounded-[2px] border border-transparent transition-colors ${
              darkMode
                ? 'text-[#94A3B8] hover:text-white hover:border-[#2B3952] hover:bg-slate-800'
                : 'text-slate-500 hover:text-slate-900 hover:border-[#CBD5E1] hover:bg-white'
            }`}
            aria-label={ui('voiceSettingsModal.closeSettings')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 overflow-y-auto flex-1">
          <UiLanguagePicker darkMode={darkMode} />

          {showMicPicker && <MicPicker darkMode={darkMode} />}

          {children && <section aria-label={ui('voiceSettingsModal.controls')}>{children}</section>}

          {/* Reader Voices */}
          <SettingsSection
            title={ui('voiceSettingsModal.readerVoices')}
            icon={<Volume2 className="w-4 h-4 text-[#5843A5] dark:text-[#A78BFA]" aria-hidden="true" />}
            isDark={darkMode}
          >
            <p className={`text-sm ${darkMode ? 'text-[#94A3B8]' : 'text-slate-600'}`}>
              {ui('voiceSettingsModal.chooseYourDefaultReaderVoice')}
            </p>

            {previewError && (
              <p role="alert" className="text-xs font-medium text-amber-500">
                {previewError}
              </p>
            )}

            <div className="space-y-3">
              {VOICE_SETTINGS_LANGUAGES.map(({ code, name, native }) => {
                const title = native ? `${name} · ${native}` : name;
                const selectedVoiceId = resolveVoiceId(code, voicePrefs);
                const selectedVoice = findPiperVoice(selectedVoiceId);
                const canSave =
                  Boolean(client.saveForOffline) &&
                  savedModels !== null &&
                  findPiperVoice(selectedVoiceId) !== undefined &&
                  !isSaved(selectedVoiceId);
                const isSavingThis = savingVoice === selectedVoiceId;
                const preview = voicePreviewText(code, selectedVoiceId);
                const isThisLangActive = previewState?.lang === code;

                return (
                  <div
                    key={code}
                    className={`p-4 rounded-[3px] border space-y-2 ${
                      darkMode ? 'border-[#243044] bg-[#0D1422]' : 'border-[#CBD5E1] bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-2 font-semibold text-sm">
                        {title}
                        {selectedVoiceId !== BROWSER_VOICE_ID && isSaved(selectedVoiceId) && (
                          <span
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-500"
                            title={ui('voiceSettingsModal.thisVoiceIsSavedOn')}
                          >
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            {ui('voiceSettingsModal.saved')}
                          </span>
                        )}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <VoiceSelect
                          lang={code}
                          ariaLabel={ui('voiceSettingsModal.defaultLanguageVoice', { language: name })}
                          value={selectedVoiceId}
                          savedModelIds={savedModels}
                          className={`rounded-[2px] border px-2.5 py-1.5 text-xs font-medium outline-none cursor-pointer [&>option]:text-[#0F172A] ${
                            darkMode
                              ? 'border-[#2B3952] bg-[#111827] text-[#F8FAFC]'
                              : 'border-[#CBD5E1] bg-white text-slate-900'
                          }`}
                          onChange={(nextVoice) => {
                            updateVoicePref(code, nextVoice);
                            playPreview(code, nextVoice);
                          }}
                        />
                        {canSave && (
                          <button
                            type="button"
                            aria-label={ui('voiceSettingsModal.saveLanguageVoiceForOffline', { language: name })}
                            onClick={() => void saveForOffline(code, selectedVoiceId)}
                            disabled={savingVoice !== null || !online}
                            title={online ? ui('voiceSettingsModal.downloadThisVoiceNowSo') : offlineTitle()}
                            className={`oh-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] text-xs font-semibold border transition-colors disabled:opacity-60 ${
                              darkMode
                                ? 'border-[#2B3952] bg-[#162033] hover:bg-slate-800 text-[#F8FAFC]'
                                : 'border-[#CBD5E1] bg-white hover:bg-[#EDF2F7] text-slate-900'
                            }`}
                          >
                            <CloudDownload className="w-3.5 h-3.5" />
                            <span>
                              {isSavingThis
                                ? ui('voiceSettingsModal.saving')
                                : ui('voiceSettingsModal.saveOfflineVoicedownloadlabel', {
                                    voiceDownloadLabel: voiceDownloadLabel(selectedVoiceId),
                                  })}
                            </span>
                          </button>
                        )}
                        {isThisLangActive ? (
                          <button
                            type="button"
                            onClick={stopPreview}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] border border-amber-700 text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white transition-colors"
                          >
                            <Square className="w-3 h-3" />
                            <span>{ui('voiceSettingsModal.stopPreview')}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            aria-label={ui('voiceSettingsModal.previewLanguageVoice', { language: name })}
                            onClick={() => playPreview(code, selectedVoiceId)}
                            className="oh-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] border border-[#443180] text-xs font-semibold bg-[#5843A5] hover:bg-[#4B3891] text-white transition-colors"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>{ui('voiceSettingsModal.preview')}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {saveError?.lang === code && (
                      <p role="alert" className="text-xs font-medium text-amber-500">
                        {saveError.message}
                      </p>
                    )}

                    {isThisLangActive && previewState?.status === 'downloading' && (
                      <p role="status" className="text-xs font-medium text-[#A78BFA]">
                        {typeof previewState.progress === 'number'
                          ? ui('voiceSettingsModal.downloadingVoiceProgress', { progress: previewState.progress })
                          : ui('voiceSettingsModal.loadingVoice')}
                      </p>
                    )}

                    <div className={`text-xs space-y-0.5 ${darkMode ? 'text-[#94A3B8]' : 'text-slate-600'}`}>
                      <p className="italic">“{preview.spoken}”</p>
                      {code !== 'en' && <p className="opacity-75">{preview.englishHint}</p>}
                      {selectedVoice?.engine === 'mms' && selectedVoice.mmsIso3 && (
                        <p className="opacity-75" data-testid="mms-attribution">
                          {ui('voiceSettingsModal.voice')}{' '}
                          <a
                            href={MMS_ATTRIBUTION.modelUrl(selectedVoice.mmsIso3)}
                            target="_blank"
                            rel="noreferrer"
                            className="underline"
                          >
                            {MMS_ATTRIBUTION.text}
                          </a>{' '}
                          {uiRich('voiceSettingsModal.licenseNonCommercialUseOnly', {}, [
                            <a href={MMS_ATTRIBUTION.licenseUrl} target="_blank" rel="noreferrer" className="underline">
                              {null}
                            </a>,
                          ])}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </SettingsSection>

          {isOnDeviceTranslationSupported() && (
            <SettingsSection
              title={ui('languagePacks.title')}
              icon={<Languages className="w-4 h-4 text-[#5843A5] dark:text-[#A78BFA]" aria-hidden="true" />}
              isDark={darkMode}
            >
              <LanguagePacksSetting isDark={darkMode} />
            </SettingsSection>
          )}

          <SettingsSection
            title={ui('storageManager.spaceUsedOnThisDevice')}
            icon={<HardDrive className="w-4 h-4 text-[#5843A5] dark:text-[#A78BFA]" aria-hidden="true" />}
            isDark={darkMode}
          >
            <StorageManager
              isDark={darkMode}
              categories={storageCategories}
              onChanged={() => void refreshSaved()}
              showHeading={false}
            />
          </SettingsSection>

          {/* On-device privacy */}
          {showPrivacy && (
            <section className={`pt-5 border-t space-y-3 ${darkMode ? 'border-[#1E293B]' : 'border-slate-200'}`}>
              <div
                className={`p-3 rounded-[3px] border text-xs leading-relaxed space-y-1 ${
                  darkMode
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-100'
                    : 'border-emerald-600/25 bg-emerald-50 text-emerald-950'
                }`}
              >
                <div
                  className={`flex items-center gap-1.5 font-semibold ${
                    darkMode ? 'text-emerald-300' : 'text-emerald-800'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>{ui('voiceSettingsModal.zeroCloudOnDeviceGuarantee')}</span>
                </div>
                <p>
                  {uiRich('voiceSettingsModal.ifYouSelectOnlyOn', {}, [
                    <strong>{null}</strong>,
                    <strong>{null}</strong>,
                    <strong>{null}</strong>,
                    <strong>{null}</strong>,
                    <strong>{null}</strong>,
                  ])}
                </p>
              </div>
            </section>
          )}
        </div>

        <div
          className={`px-6 py-3 border-t flex items-center justify-between gap-3 shrink-0 ${
            darkMode ? 'border-[#243044] bg-[#0B1120]' : 'border-[#CBD5E1] bg-[#F1F5F9]'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              stopPreview();
              onClose();
              openProblemReport({ afterModalClose: true });
            }}
            className={`oh-btn px-3 py-2 text-xs font-semibold rounded-[2px] border transition-colors ${
              darkMode ? 'border-[#2B3952] bg-[#162033] text-[#DDD6FE]' : 'border-[#CBD5E1] bg-white text-[#443180]'
            }`}
          >
            {ui('voiceSettingsModal.somethingNotWorking')}
          </button>
          <button
            type="button"
            onClick={() => {
              stopPreview();
              onClose();
            }}
            className="oh-btn-primary px-4 py-2 text-xs font-semibold rounded-[2px] border border-[#443180] bg-[#5843A5] hover:bg-[#4B3891] text-white transition-colors"
          >
            {ui('voiceSettingsModal.done')}
          </button>
        </div>
      </div>
    </div>
  );
};
