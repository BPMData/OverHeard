import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, CloudDownload } from 'lucide-react';
import { rejectAfter } from '../app/settings';
import { offlineTitle, useOnline } from '../app/useOnline';
import { SUPPORTED_LANGUAGES } from '../constants';
import { ui } from '../i18n/ui';
import { languageName } from '../i18n/uiLanguage';
import {
  getChromeAvailability,
  getOnDeviceTranslator,
  hasChromeTranslator,
  PACK_NEEDS_CLICK,
  startWaitingPack,
  waitingPackSize,
} from '../onDevice';
import { notifyStorageChanged } from '../storage/registry';
import { bergamotAvailability, downloadBergamotModel, hasBergamotModel } from '../translation/bergamot/engine';
import { BERGAMOT_APPROXIMATE, bergamotDownloadLabel } from '../translation/bergamot/models';

type Status = 'checking' | 'available' | 'downloadable' | 'downloading' | 'unavailable' | 'failed';
type Engine = 'chrome' | 'bergamot';

interface Row {
  status: Status;
  engine: Engine | null;
  /** 0–1 while downloading, when the browser reports it */
  progress?: number;
  /** A Chrome pack whose download is waiting for another click */
  waitingClick?: boolean;
}

/** Everything that touches the browser's translators, so tests can stand in for it. */
export interface LanguagePackDeps {
  chromeTranslates: () => boolean;
  chromeStatus: (code: string) => Promise<Row['status']>;
  hasModel: (code: string) => boolean;
  modelStatus: (code: string) => Promise<Row['status']>;
  modelSize: (code: string) => string;
  /** Start Chrome's pack download. Call straight from the click. Resolves true when installed. */
  installChrome: (code: string, onProgress: (fraction: number | null) => void) => Promise<boolean>;
  downloadModel: (code: string, onProgress: (fraction: number) => void) => Promise<void>;
  startWaiting: (code: string) => void;
}

/** Chrome's availability() can hang; don't leave a row on "Checking…" forever. */
const CHECK_TIMEOUT_MS = 3000;

const defaultDeps: LanguagePackDeps = {
  chromeTranslates: () => hasChromeTranslator(),
  chromeStatus: (code) =>
    rejectAfter(getChromeAvailability(code, 'en'), CHECK_TIMEOUT_MS).catch(() => 'unavailable' as const),
  hasModel: (code) => hasBergamotModel(code),
  modelStatus: (code) => bergamotAvailability(code).catch(() => 'unavailable' as const),
  modelSize: bergamotDownloadLabel,
  installChrome: (code, onProgress) =>
    getOnDeviceTranslator(code, 'en', (key, fraction) => {
      if (key !== code) return;
      // Chrome couldn't and OverHeard's own model took over: the click already said yes
      if (fraction === PACK_NEEDS_CLICK && waitingPackSize(key)) startWaitingPack(key);
      else onProgress(fraction);
    }).then((translator) => translator !== null),
  downloadModel: (code, onProgress) => downloadBergamotModel(code, onProgress),
  startWaiting: startWaitingPack,
};

const LANGUAGES: string[] = SUPPORTED_LANGUAGES.map((lang) => lang.code);

/**
 * Settings → Language packs: download a language's on-device translation ahead of time, so
 * "Only on this device" works the moment class starts (and offline). Chrome's own pack where
 * Chrome can translate the language, otherwise OverHeard's model (Bergamot / Opus-MT).
 */
export const LanguagePacksSetting: React.FC<{ isDark: boolean; deps?: LanguagePackDeps }> = ({
  isDark,
  deps = defaultDeps,
}) => {
  const [rows, setRows] = useState<Record<string, Row>>(() =>
    Object.fromEntries(LANGUAGES.map((code) => [code, { status: 'checking', engine: null } as Row]))
  );
  const online = useOnline();
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const setRow = useCallback((code: string, row: Partial<Row>) => {
    if (!mounted.current) return;
    setRows((prev) => ({ ...prev, [code]: { ...prev[code], ...row } }));
  }, []);

  useEffect(() => {
    for (const code of LANGUAGES) {
      void (async () => {
        const chrome = deps.chromeTranslates() ? await deps.chromeStatus(code) : 'unavailable';
        if (chrome !== 'unavailable') return setRow(code, { engine: 'chrome', status: chrome });
        if (!deps.hasModel(code)) return setRow(code, { engine: null, status: 'unavailable' });
        setRow(code, { engine: 'bergamot', status: await deps.modelStatus(code) });
      })();
    }
  }, [deps, setRow]);

  const download = (code: string) => {
    const row = rows[code];
    if (row.engine === 'chrome' && row.waitingClick) {
      setRow(code, { waitingClick: false, status: 'downloading', progress: undefined });
      deps.startWaiting(code);
      return;
    }
    setRow(code, { status: 'downloading', progress: undefined });
    const done = (ok: boolean) => {
      setRow(code, { status: ok ? 'available' : 'failed', progress: undefined });
      if (ok) notifyStorageChanged();
    };
    if (row.engine === 'chrome') {
      deps
        .installChrome(code, (fraction) => {
          if (fraction === PACK_NEEDS_CLICK) setRow(code, { status: 'failed', waitingClick: true });
          else if (fraction !== null && fraction >= 0) setRow(code, { progress: fraction });
        })
        .then(done, () => done(false));
    } else {
      deps
        .downloadModel(code, (fraction) => setRow(code, { progress: fraction }))
        .then(
          () => done(true),
          () => done(false)
        );
    }
  };

  const muted = isDark ? 'text-[#94A3B8]' : 'text-slate-600';
  const card = isDark ? 'border-[#243044] bg-[#0D1422]' : 'border-[#CBD5E1] bg-[#F8FAFC]';
  const button = `oh-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] text-xs font-semibold border transition-colors disabled:opacity-60 ${
    isDark
      ? 'border-[#2B3952] bg-[#162033] hover:bg-slate-800 text-[#F8FAFC]'
      : 'border-[#CBD5E1] bg-white hover:bg-[#EDF2F7] text-slate-900'
  }`;

  const statusText = (code: string, row: Row) => {
    switch (row.status) {
      case 'checking':
        return ui('storageManager.checking');
      case 'available':
        return null;
      case 'downloading':
        return typeof row.progress === 'number'
          ? ui('languagePacks.downloadingPercent', { percent: Math.round(row.progress * 100) })
          : ui('languagePacks.downloading');
      case 'unavailable':
        return ui('languagePacks.unavailable');
      case 'failed':
        return row.waitingClick ? ui('languagePacks.clickAgain') : ui('languagePacks.failed');
      default:
        return row.engine === 'bergamot' ? deps.modelSize(code) : null;
    }
  };

  return (
    <div className="space-y-3">
      <p className={`text-sm ${muted}`}>{ui('languagePacks.description')}</p>
      <ul className={`p-3 rounded-[3px] border divide-y divide-slate-500/20 text-sm ${card}`}>
        {LANGUAGES.map((code) => {
          const row = rows[code];
          const name = languageName(code);
          const note = row.engine === 'bergamot' ? BERGAMOT_APPROXIMATE[code] : undefined;
          const canDownload = row.status === 'downloadable' || (row.status === 'failed' && row.engine !== null);
          const text = statusText(code, row);
          return (
            <li
              key={code}
              className="flex flex-wrap items-center justify-between gap-2 py-1.5"
              data-testid={`language-pack-${code}`}
            >
              <span className="min-w-0">
                {name}
                {note && <span className={`text-xs ${muted}`}> ({note})</span>}
              </span>
              <span className="flex items-center gap-2 shrink-0 text-xs">
                {row.status === 'available' ? (
                  <span className="inline-flex items-center gap-1 font-medium text-emerald-500">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    {ui('languagePacks.installed')}
                  </span>
                ) : (
                  text && (
                    <span
                      className={`font-mono ${row.status === 'failed' ? 'text-amber-500' : muted}`}
                      role={row.status === 'failed' ? 'alert' : undefined}
                    >
                      {text}
                    </span>
                  )
                )}
                {canDownload && (
                  <button
                    type="button"
                    className={button}
                    disabled={!online}
                    title={online ? undefined : offlineTitle()}
                    aria-label={ui('languagePacks.downloadLanguage', { language: name })}
                    onClick={() => download(code)}
                  >
                    <CloudDownload className="w-3.5 h-3.5" aria-hidden="true" />
                    {ui('languagePacks.download')}
                  </button>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
