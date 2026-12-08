import type { DisplayMode } from '../types';
import { AlertTriangle, ExternalLink } from 'lucide-react';
import { isAppleMobile } from './appleDevice';
import { AppleSpeechSteps } from './AppleSpeechHelp';
import { ui, uiRich } from '../i18n/ui';

interface PermissionBannerProps {
  displayMode: DisplayMode;
  isEmbeddedIframe: boolean;
  micInsecure: boolean;
}

export function PermissionBanner({ displayMode, isEmbeddedIframe, micInsecure }: PermissionBannerProps) {
  return (
    <div className="bg-red-500/15 border-b border-red-500/30 px-4 py-3 text-xs sm:text-sm flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-start sm:items-center gap-2.5 text-red-800 dark:text-red-200">
        <AlertTriangle className="w-5 h-5 shrink-0 text-red-600 dark:text-red-400 mt-0.5 sm:mt-0" />
        <div>
          {micInsecure ? (
            <>
              {uiRich('permissionBanner.microphoneUnavailableOnThisAddress', { origin: window.location.origin }, [
                <strong>{null}</strong>,
                <strong>{null}</strong>,
              ])}
            </>
          ) : isAppleMobile() ? (
            <>
              <strong>{ui('permissionBanner.speechIsBlockedOnThis')}</strong> <AppleSpeechSteps />{' '}
              {ui('permissionBanner.thenPress')}{' '}
              <strong>
                {displayMode === 'conversation'
                  ? ui('permissionBanner.startConversation')
                  : ui('permissionBanner.startListening')}
              </strong>{' '}
              {ui('permissionBanner.again')}
            </>
          ) : (
            <>
              {uiRich('permissionBanner.microphonePermissionBlockedTheBrowser', {}, [
                <strong>{null}</strong>,
                <strong>{null}</strong>,
                <strong>{null}</strong>,
                <strong>{null}</strong>,
                <strong>{null}</strong>,
              ])}{' '}
              <strong>
                {displayMode === 'conversation'
                  ? ui('permissionBanner.startConversation')
                  : ui('permissionBanner.startListening')}
              </strong>{' '}
              {ui('permissionBanner.again')}
            </>
          )}
          {isEmbeddedIframe && <span> {ui('permissionBanner.noteMicrophonesAreOftenBlocked')}</span>}
        </div>
      </div>
      {isEmbeddedIframe && (
        <a
          href={window.location.href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] bg-red-600 text-white font-semibold text-xs hover:bg-red-500 transition-colors whitespace-nowrap shrink-0"
        >
          <span>{ui('permissionBanner.openFullTab')}</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      )}
    </div>
  );
}
