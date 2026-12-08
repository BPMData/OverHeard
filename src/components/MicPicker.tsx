import { Check, Copy, Mic } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ui, useUiLanguage } from '../i18n/ui';
import { chooseMic, chosenMicInUse, recognitionCanUseChosenMic, savedMicId } from '../speech/micSource';

interface MicList {
  /** Real mics, without Chrome's "default" and "communications" stand-ins */
  devices: MediaDeviceInfo[];
  /** The browser hides mic names (and ids) until the mic is allowed */
  hidden: boolean;
}

async function listMics(): Promise<MicList> {
  const all = (await navigator.mediaDevices?.enumerateDevices?.()) ?? [];
  const inputs = all.filter((device) => device.kind === 'audioinput');
  return {
    devices: inputs.filter(
      (device) => device.deviceId && device.deviceId !== 'default' && device.deviceId !== 'communications'
    ),
    hidden: inputs.length > 0 && inputs.every((device) => !device.label),
  };
}

/** The browser's own mic setting page, for desktop Chrome and Edge (null elsewhere) */
export function browserMicSettingsPage(userAgent = navigator.userAgent): string | null {
  if (!/Chrome\//.test(userAgent) || /Android|iPhone|iPad|Mobile/i.test(userAgent)) return null;
  return /Edg\//.test(userAgent) ? 'edge://settings/content/microphone' : 'chrome://settings/content/microphone';
}

/** Steps to set the mic in the browser itself. Pages can't open chrome:// addresses, so it's copy and paste. */
function BrowserMicSteps({ darkMode, page }: { darkMode: boolean; page: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(page);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };
  const muted = darkMode ? 'text-[#94A3B8]' : 'text-slate-600';
  return (
    <div className={`space-y-1.5 text-sm ${muted}`}>
      <p>{ui('micPicker.browserStepsIntro')}</p>
      <ol className="list-decimal ps-5 space-y-1">
        <li>
          <span>{ui('micPicker.step1')}</span>{' '}
          <code
            className={`rounded-[2px] px-1 py-0.5 text-xs ${darkMode ? 'bg-[#162033] text-[#F8FAFC]' : 'bg-slate-100 text-slate-900'}`}
          >
            {page}
          </code>{' '}
          <button
            type="button"
            onClick={() => void copy()}
            className={`oh-btn inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] text-[11px] font-semibold border ${
              darkMode
                ? 'border-[#2B3952] bg-[#162033] hover:bg-slate-800 text-[#F8FAFC]'
                : 'border-[#CBD5E1] bg-white hover:bg-[#EDF2F7] text-slate-900'
            }`}
          >
            {copied ? (
              <Check className="w-3 h-3" aria-hidden="true" />
            ) : (
              <Copy className="w-3 h-3" aria-hidden="true" />
            )}
            {copied ? ui('micPicker.copied') : ui('micPicker.copy')}
          </button>
        </li>
        <li>{ui('micPicker.step2')}</li>
        <li>{ui('micPicker.step3')}</li>
        <li>{ui('micPicker.step4')}</li>
      </ol>
    </div>
  );
}

/** Settings row: which mic speech recognition listens to on this device */
export function MicPicker({ darkMode }: { darkMode: boolean }) {
  useUiLanguage();
  const supported = useMemo(() => recognitionCanUseChosenMic(), []);
  const settingsPage = useMemo(() => browserMicSettingsPage(), []);
  const [mics, setMics] = useState<MicList | null>(null);
  const [chosen, setChosen] = useState(savedMicId);
  const [switchedWhileOn, setSwitchedWhileOn] = useState(false);

  const refresh = useCallback(() => {
    listMics().then(setMics, () => setMics({ devices: [], hidden: false }));
  }, []);

  useEffect(() => {
    const media = navigator.mediaDevices;
    if (!supported || !media) return;
    refresh();
    // Plugging a receiver in or out updates the list
    media.addEventListener?.('devicechange', refresh);
    return () => media.removeEventListener?.('devicechange', refresh);
  }, [supported, refresh]);

  const muted = darkMode ? 'text-[#94A3B8]' : 'text-slate-600';
  const heading = (
    <label className="flex items-center gap-2 font-semibold text-sm" htmlFor="oh-mic-picker">
      <Mic className="w-4 h-4 text-[#5843A5] dark:text-[#A78BFA]" aria-hidden="true" />
      {ui('micPicker.microphone')}
    </label>
  );

  if (!supported) {
    return (
      <section className="space-y-2" data-testid="mic-picker">
        <h3 className="flex items-center gap-2 font-semibold text-sm">
          <Mic className="w-4 h-4 text-[#5843A5] dark:text-[#A78BFA]" aria-hidden="true" />
          {ui('micPicker.microphone')}
        </h3>
        <p className={`text-sm ${muted}`}>{ui('micPicker.unsupported')}</p>
        {settingsPage && <BrowserMicSteps darkMode={darkMode} page={settingsPage} />}
      </section>
    );
  }

  const devices = mics?.devices ?? [];
  const hidden = mics?.hidden ?? false;
  const listed = devices.some((device) => device.deviceId === chosen);
  const missing = Boolean(chosen) && mics !== null && !hidden && !listed;

  const showNames = () => {
    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((stream) => stream.getTracks().forEach((track) => track.stop()))
      .catch(() => undefined)
      .finally(refresh);
  };

  return (
    <section className="space-y-2" data-testid="mic-picker">
      {heading}
      <p className={`text-sm ${muted}`}>{ui('micPicker.hint')}</p>
      <select
        id="oh-mic-picker"
        value={chosen}
        className={`w-full max-w-sm rounded-[2px] border px-2.5 py-1.5 text-sm font-medium outline-none cursor-pointer [&>option]:text-[#0F172A] ${
          darkMode ? 'border-[#2B3952] bg-[#111827] text-[#F8FAFC]' : 'border-[#CBD5E1] bg-white text-slate-900'
        }`}
        onChange={(event) => {
          const id = event.target.value;
          chooseMic(id);
          setChosen(id);
          setSwitchedWhileOn(chosenMicInUse());
        }}
      >
        <option value="">{ui('micPicker.defaultMic')}</option>
        {devices.map((device, index) => (
          <option key={device.deviceId} value={device.deviceId}>
            {device.label || ui('micPicker.unnamedMic', { number: index + 1 })}
          </option>
        ))}
        {chosen && !listed && (
          <option value={chosen}>{hidden ? ui('micPicker.savedMic') : ui('micPicker.savedMicMissing')}</option>
        )}
      </select>
      {hidden && (
        <div className="flex flex-wrap items-center gap-2">
          <p className={`text-xs ${muted}`}>{ui('micPicker.namesHidden')}</p>
          <button
            type="button"
            onClick={showNames}
            className={`oh-btn rounded-[2px] border px-2.5 py-1 text-xs font-semibold ${
              darkMode
                ? 'border-[#2B3952] text-[#E2E8F0] hover:bg-slate-800'
                : 'border-[#CBD5E1] text-slate-800 hover:bg-slate-50'
            }`}
          >
            {ui('micPicker.showNames')}
          </button>
        </div>
      )}
      {missing && <p className={`text-xs ${muted}`}>{ui('micPicker.missing')}</p>}
      {switchedWhileOn && <p className={`text-xs ${muted}`}>{ui('micPicker.restartToSwitch')}</p>}
      {settingsPage && (
        <details className="text-sm">
          <summary className="cursor-pointer font-medium">{ui('micPicker.wrongMic')}</summary>
          <div className="mt-2">
            <BrowserMicSteps darkMode={darkMode} page={settingsPage} />
          </div>
        </details>
      )}
    </section>
  );
}
