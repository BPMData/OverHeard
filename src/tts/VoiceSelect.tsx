import { Pause, Play, Square } from 'lucide-react';
import type { ConversationLanguage } from '../types';
import { BROWSER_VOICE_ID, BROWSER_VOICE_LABEL, voiceDownloadLabel, voicesForLanguage } from './voices';
import { ENGLISH_PAGE, type PageText } from '../rooms/pageText';
import type { PlaybackStatus } from './useSpeechPlayback';
import { ui } from '../i18n/ui';

interface VoiceSelectProps {
  lang: ConversationLanguage;
  value: string;
  ariaLabel: string;
  disabled?: boolean;
  className?: string;
  onChange: (voiceId: string) => void;
  /** Model ids already saved on this device; those options say "saved" instead of a size */
  savedModelIds?: ReadonlySet<string> | null;
}

/** Option text with the download size, so people know what a voice takes up before it downloads. */
export function voiceOptionLabel(
  voice: { id: string; label: string; modelId: string },
  savedModelIds?: ReadonlySet<string> | null
): string {
  if (savedModelIds?.has(voice.modelId)) return ui('voiceSelect.labelSaved', { label: voice.label });
  const size = voiceDownloadLabel(voice.id);
  return size ? `${voice.label} — ${size}` : voice.label;
}

export function VoiceSelect({
  lang,
  value,
  ariaLabel,
  disabled = false,
  className,
  onChange,
  savedModelIds,
}: VoiceSelectProps) {
  const piperVoices = voicesForLanguage(lang);
  return (
    <select
      aria-label={ariaLabel}
      value={value}
      disabled={disabled}
      className={className}
      onChange={(event) => onChange(event.target.value)}
    >
      {piperVoices.map((voice) => (
        <option key={voice.id} value={voice.id}>
          {voiceOptionLabel(voice, savedModelIds)}
        </option>
      ))}
      <option value={BROWSER_VOICE_ID}>{BROWSER_VOICE_LABEL}</option>
    </select>
  );
}

interface PlaybackToolbarProps {
  status: PlaybackStatus;
  downloadProgress: number | null;
  onTogglePause: () => void;
  onStop: () => void;
  page?: PageText;
  /** Show pause/play/stop icons beside the words (the student room's large reading controls) */
  withIcons?: boolean;
}

export function PlaybackToolbar({
  status,
  downloadProgress,
  onTogglePause,
  onStop,
  page: { t } = ENGLISH_PAGE,
  withIcons = false,
}: PlaybackToolbarProps) {
  const iconProps = { size: 18, 'aria-hidden': true } as const;
  if (status === 'idle') return null;
  return (
    <>
      {status === 'downloading' && (
        <span className="tts-status-badge" role="status">
          {typeof downloadProgress === 'number'
            ? t('downloadingVoice', { percent: downloadProgress })
            : t('loadingVoice')}
        </span>
      )}
      {status !== 'downloading' && (
        <button type="button" className={withIcons ? 'reading-toggle' : undefined} onClick={onTogglePause}>
          {withIcons && (status === 'paused' ? <Play {...iconProps} /> : <Pause {...iconProps} />)}
          {status === 'paused' ? t('resume') : t('pause')}
        </button>
      )}
      <button type="button" onClick={onStop}>
        {withIcons && <Square {...iconProps} />}
        {t('stop')}
      </button>
    </>
  );
}
