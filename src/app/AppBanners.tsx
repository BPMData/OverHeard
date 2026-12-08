import type { ReactNode } from 'react';
import type { DisplayMode } from '../types';
import { AlertTriangle, ExternalLink } from 'lucide-react';
import { isAppleMobile, isAppleMobileNotSafari } from './appleDevice';
import { AppleSpeechSteps } from './AppleSpeechHelp';
import { ui, uiRich } from '../i18n/ui';

/** A Drive save that went through, with a link to the file */
export interface DriveNotice {
  message: string;
  link?: string;
}

interface AppBannersProps {
  displayMode: DisplayMode;
  isEmbeddedIframe: boolean;
  hasSpeechApi: boolean;
  isSupportedBrowser: boolean;
  importError: string;
  driveNotice: DriveNotice | null;
  setDriveNotice: (notice: DriveNotice | null) => void;
  pipNotice: string | null;
  permissionBanner: ReactNode;
  setImportError: (text: string) => void;
  setPipNotice: (notice: string | null) => void;
}

export function AppBanners({
  displayMode,
  isEmbeddedIframe,
  hasSpeechApi,
  isSupportedBrowser,
  importError,
  driveNotice,
  setDriveNotice,
  pipNotice,
  permissionBanner,
  setImportError,
  setPipNotice,
}: AppBannersProps) {
  const apple = isAppleMobile();
  return (
    <>
      {/* iPhone / iPad: only Safari can hear speech. Shown on every page, Lecture and Two-way too. */}
      {apple && (isAppleMobileNotSafari() || !hasSpeechApi) && (
        <div
          role="note"
          className="bg-amber-500/15 border-b border-amber-500/30 px-4 py-2.5 text-xs sm:text-sm flex items-start gap-2.5 text-amber-800 dark:text-amber-200"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          <span>
            {isAppleMobileNotSafari() ? (
              <>{uiRich('appBanners.onIpadOrIphoneOpen', {}, [<strong>{null}</strong>])} </>
            ) : (
              <strong>{ui('appBanners.speechRecognitionIsOffOn')} </strong>
            )}
            <AppleSpeechSteps />
          </span>
        </div>
      )}

      {/* Browser Compatibility Banner */}
      {!apple && displayMode !== 'conversation' && (!isSupportedBrowser || !hasSpeechApi) && (
        <div className="bg-amber-500/15 border-b border-amber-500/30 px-4 py-2.5 text-xs sm:text-sm flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-amber-800 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              {uiRich(
                'appBanners.browserCompatibilityNoticeOverheardIs',
                {
                  value:
                    !hasSpeechApi &&
                    ' SpeechRecognition is not available in this browser — use the Silent Test Bar below or open in Chrome/Edge.',
                },
                [<strong>{null}</strong>, <strong>{null}</strong>, <strong>{null}</strong>]
              )}
            </span>
          </div>
        </div>
      )}

      {displayMode !== 'conversation' && permissionBanner}

      {/* Pip Notice Banner */}
      {pipNotice && (
        <div className="bg-[#5843A5]/15 border-b border-[#5843A5]/30 px-4 py-2 text-xs flex items-center justify-between gap-4 text-[#3F2E80] dark:text-[#DDD6FE]">
          <span>{pipNotice}</span>
          <div className="flex items-center gap-2 shrink-0">
            {isEmbeddedIframe && (
              <a
                href={window.location.href}
                target="_blank"
                rel="noopener noreferrer"
                className="oh-btn-primary inline-flex items-center gap-1 px-2.5 py-1 rounded-[2px] bg-[#5843A5] dark:bg-[#6D56C6] text-white font-semibold"
              >
                <span>{ui('appBanners.openFullTab')}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
            <button type="button" onClick={() => setPipNotice(null)} className="underline hover:opacity-80">
              {ui('appBanners.dismiss')}
            </button>
          </div>
        </div>
      )}

      {driveNotice && displayMode !== 'conversation' && (
        <div
          role="status"
          className="bg-[#5843A5]/15 border-b border-[#5843A5]/30 px-4 py-2 text-xs flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[#3F2E80] dark:text-[#DDD6FE]"
        >
          <span className="min-w-0 break-words">{driveNotice.message}</span>
          <div className="flex items-center gap-3 shrink-0">
            {driveNotice.link && (
              <a href={driveNotice.link} target="_blank" rel="noopener noreferrer" className="underline">
                {ui('appBanners.openInDrive')}
              </a>
            )}
            <button type="button" onClick={() => setDriveNotice(null)} className="underline hover:opacity-80">
              {ui('appBanners.dismiss')}
            </button>
          </div>
        </div>
      )}

      {importError && displayMode !== 'conversation' && (
        <div
          role="alert"
          className="bg-amber-500/15 border-b border-amber-500/30 px-4 py-2 text-xs flex items-center justify-between gap-4 text-amber-800 dark:text-amber-200"
        >
          <span>{importError}</span>
          <button type="button" onClick={() => setImportError('')} className="underline hover:opacity-80">
            {ui('appBanners.dismiss')}
          </button>
        </div>
      )}
    </>
  );
}
