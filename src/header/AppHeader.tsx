import { type ComponentProps, type ReactNode, type Dispatch, type SetStateAction } from 'react';
import type { DisplayMode, CaptionSegment, ConversationLanguage, LanguageCode } from '../types';
import { SpeakerLanguagePicker } from '../components/SpeakerLanguagePicker';
import {
  FlaskConical,
  Globe,
  HelpCircle,
  History,
  MessageSquareWarning,
  Moon,
  PictureInPicture2,
  Settings,
  Sun,
} from 'lucide-react';
import { openProblemReport } from '../report/ProblemReportModal';
import { PackProgressPanel } from '../components/PackProgressPanel';
import { WhiteboatIcon } from '../components/WhiteboatIcon';
import { JoinRoomForm } from '../rooms/StudentRoom';
import { TestInputBar } from '../captions/TestInputBar';
import { ListenButton } from './ListenButton';
import { FontSizeControls } from './FontSizeControls';
import { ClearTranscriptButton } from './ClearTranscriptButton';
import { DisplayModeSwitch } from './DisplayModeSwitch';
import { PhoneLayoutReturn } from '../phone/PhoneLayoutReturn';
import { openPastePage, PasteTextButton } from '../paste/PasteTextButton';
import { ui } from '../i18n/ui';

interface AppHeaderProps {
  selectedLangs: LanguageCode[];
  isDark: boolean;
  hasPipApi: boolean;
  showPreviousLine: boolean;
  isTestBarOpen: boolean;
  packProgress: Record<string, number>;
  packStartedAt: number | null;
  segments: CaptionSegment[];
  pipWindow: Window | null;
  speechStatusNotice: string | null;
  translatorPicker: ReactNode;
  /** File menu: import, export, Drive and clear (built by App, shared with the phone sheet) */
  fileMenu: ReactNode;
  setIsDark: Dispatch<SetStateAction<boolean>>;
  setIsTestBarOpen: Dispatch<SetStateAction<boolean>>;
  setShowPreviousLine: Dispatch<SetStateAction<boolean>>;
  setDisplayMode: (mode: DisplayMode) => void;
  handleTogglePip: () => Promise<void>;
  setIsVoiceSettingsOpen: (open: boolean) => void;
  setIsLangModalOpen: (open: boolean) => void;
  setIsAboutModalOpen: (open: boolean) => void;
  listen: ComponentProps<typeof ListenButton>;
  sizing: ComponentProps<typeof FontSizeControls>;
  modes: ComponentProps<typeof DisplayModeSwitch>;
  clear: ComponentProps<typeof ClearTranscriptButton> & { segments: CaptionSegment[]; interimTranscript: string };
  testInput: ComponentProps<typeof TestInputBar>;
  /** The language the speaker talks in */
  speaker: { value: ConversationLanguage; onChange: (lang: ConversationLanguage) => void };
}

export function AppHeader({
  selectedLangs,
  isDark,
  hasPipApi,
  showPreviousLine,
  isTestBarOpen,
  packProgress,
  packStartedAt,
  segments,
  pipWindow,
  speechStatusNotice,
  translatorPicker,
  fileMenu,
  setIsDark,
  setIsTestBarOpen,
  setShowPreviousLine,
  setDisplayMode,
  handleTogglePip,
  setIsVoiceSettingsOpen,
  setIsLangModalOpen,
  setIsAboutModalOpen,
  listen,
  sizing,
  modes,
  clear,
  testInput,
  speaker,
}: AppHeaderProps) {
  return (
    <header className="oh-chrome-bar border-b border-[#CBD5E1] dark:border-[#243044] bg-white dark:bg-[#111827] px-4 lg:px-6 py-3">
      {/* Two rows: brand, Listen and display controls; then translation and session controls */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          {/* Left: Brand & Primary Start/Stop Mic Action */}
          <div className="flex items-center gap-3 xl:gap-4">
            <button
              type="button"
              onClick={() => setDisplayMode('columns')}
              aria-label={ui('appHeader.overheardGoToColumnsView')}
              title={ui('appHeader.backToMainColumnsView')}
              className="flex items-center gap-2.5 shrink-0 cursor-pointer rounded-[2px] px-1 py-0.5 -mx-1 hover:opacity-85 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5843A5] dark:focus-visible:ring-[#A78BFA] transition-opacity"
            >
              <WhiteboatIcon app="overheard" size={28} />
              <span className="text-xl font-extrabold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] whitespace-nowrap">
                {'OverHeard'}
              </span>
            </button>

            {/* Primary Start/Stop Button + Pulsing Mic Indicator */}
            <ListenButton {...listen} />

            {speechStatusNotice && (
              <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">{speechStatusNotice}</span>
            )}

            <PackProgressPanel progress={packProgress} startedAt={packStartedAt} />
          </div>

          {/* Display: how captions look on the projector */}
          <div className="flex flex-wrap items-center gap-2">
            <FontSizeControls {...sizing} />
            <button
              type="button"
              onClick={() => setShowPreviousLine((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-[2px] text-xs font-semibold border transition-colors whitespace-nowrap ${
                showPreviousLine
                  ? 'oh-btn-active border-[#5843A5] dark:border-[#A78BFA] bg-[#EDE9FE] dark:bg-[#2E2356] text-[#443180] dark:text-[#DDD6FE]'
                  : 'oh-btn border-[#CBD5E1] dark:border-[#2B3952] bg-[#F8FAFC] dark:bg-[#162033] text-[#475569] dark:text-[#CBD5E1] hover:bg-[#EDF2F7] dark:hover:bg-[#1E293B] hover:text-[#0F172A] dark:hover:text-white'
              }`}
              title={ui('appHeader.showOrHideThePreceding')}
            >
              <History className="w-3.5 h-3.5" />
              <span>{ui('appHeader.prevLine')}</span>
            </button>
            <DisplayModeSwitch {...modes} />
            <PasteTextButton
              onClick={openPastePage}
              className="oh-btn inline-flex items-center gap-1.5 px-3 py-2 rounded-[2px] text-xs font-semibold border border-[#CBD5E1] dark:border-[#2B3952] bg-[#F8FAFC] dark:bg-[#162033] text-[#A16207] dark:text-[#FACC15] hover:bg-[#EDF2F7] dark:hover:bg-[#1E293B] transition-colors whitespace-nowrap"
              labelClassName="hidden xl:inline"
            />
            {hasPipApi && (
              <button
                type="button"
                onClick={handleTogglePip}
                data-tour="pop-out"
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-[2px] text-xs font-semibold border transition-colors whitespace-nowrap ${
                  pipWindow
                    ? 'border-emerald-600 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'oh-btn border-[#CBD5E1] dark:border-[#2B3952] bg-[#F8FAFC] dark:bg-[#162033] text-[#A16207] dark:text-[#FACC15] hover:bg-[#EDF2F7] dark:hover:bg-[#1E293B]'
                }`}
                title={ui('appHeader.openFloatingAlwaysOnTop')}
                aria-label={pipWindow ? ui('appHeader.closePopOut') : ui('appHeader.popOutCaptions')}
              >
                <PictureInPicture2 className="w-3.5 h-3.5" />
                <span>{pipWindow ? ui('appHeader.closePopOut') : ui('appHeader.popOutCaptions')}</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          {/* Translation: which languages, which translator */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsLangModalOpen(true)}
              data-tour="languages"
              aria-label={
                selectedLangs.length > 0
                  ? ui('appHeader.languagesList', { list: selectedLangs.join(', ') })
                  : ui('appHeader.languagesNone')
              }
              title={ui('appHeader.chooseWhichLanguagesTheCaptions')}
              className="oh-btn oh-lang-accent inline-flex items-center gap-1.5 px-3 py-2 rounded-[2px] text-xs font-semibold border transition-colors whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5" />
              <span className="hidden 2xl:inline">{ui('appHeader.languages')}</span>
              <span className="px-1.5 py-px rounded-[2px] bg-[#EAEFF6] dark:bg-[#0B111C] text-[10.5px] font-bold uppercase tracking-wide text-[#475569] dark:text-[#A5B4CB]">
                {selectedLangs.length > 0 ? selectedLangs.join(' · ') : ui('appHeader.enOnly')}
              </span>
            </button>
            {translatorPicker}
            <SpeakerLanguagePicker
              value={speaker.value}
              onChange={speaker.onChange}
              className="text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]"
              textClassName="hidden 2xl:inline"
              selectClassName="oh-btn px-2 py-2 rounded-[2px] text-xs font-semibold border border-[#CBD5E1] dark:border-[#2B3952] bg-[#F8FAFC] dark:bg-[#162033] text-[#0F172A] dark:text-[#F8FAFC]"
            />
            <button
              type="button"
              onClick={() => setIsVoiceSettingsOpen(true)}
              data-tour="settings"
              className="oh-btn oh-settings-btn inline-flex items-center gap-1.5 px-3 py-2 rounded-[2px] text-xs border transition-colors whitespace-nowrap"
              title={ui('appHeader.openVoiceAndPrivacySettings')}
              aria-label={ui('appHeader.settings')}
            >
              <Settings className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{ui('appHeader.settings')}</span>
            </button>
          </div>

          {/* Session: join a room, lecture file, testing, theme, help */}
          <div className="flex flex-wrap items-center gap-2">
            <PhoneLayoutReturn className="oh-btn px-3 py-2 rounded-[2px] text-xs font-semibold border border-[#CBD5E1] dark:border-[#2B3952] bg-[#F8FAFC] dark:bg-[#162033] text-[#0F172A] dark:text-[#F8FAFC]" />
            <JoinRoomForm />
            {fileMenu}
            <ClearTranscriptButton {...clear} />
            <button
              type="button"
              onClick={() => setIsTestBarOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-[2px] text-xs font-semibold border transition-colors whitespace-nowrap ${
                isTestBarOpen
                  ? 'oh-btn-active border-[#5843A5] dark:border-[#A78BFA] bg-[#EDE9FE] dark:bg-[#2E2356] text-[#443180] dark:text-[#DDD6FE]'
                  : 'oh-btn border-[#CBD5E1] dark:border-[#2B3952] bg-[#F8FAFC] dark:bg-[#162033] text-[#475569] dark:text-[#CBD5E1] hover:bg-[#EDF2F7] dark:hover:bg-[#1E293B] hover:text-[#0F172A] dark:hover:text-white'
              }`}
              title={ui('appHeader.toggleSilentTextInputSample')}
              aria-label={ui('appHeader.testInput')}
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">{ui('appHeader.testInput')}</span>
            </button>
            <button
              type="button"
              onClick={() => setIsDark((d) => !d)}
              className="oh-btn p-2 rounded-[2px] border border-[#CBD5E1] dark:border-[#2B3952] bg-[#F8FAFC] dark:bg-[#162033] text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-white hover:bg-[#EDF2F7] dark:hover:bg-[#1E293B] transition-colors"
              aria-label={isDark ? ui('appHeader.switchToLightMode') : ui('appHeader.switchToDarkMode')}
              title={isDark ? ui('appHeader.switchToLightMode2') : ui('appHeader.switchToDarkMode2')}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => openProblemReport()}
              className="oh-btn inline-flex items-center gap-1.5 px-3 py-2 rounded-[2px] text-xs font-semibold border border-[#CBD5E1] dark:border-[#2B3952] bg-[#F8FAFC] dark:bg-[#162033] text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-white hover:bg-[#EDF2F7] dark:hover:bg-[#1E293B] transition-colors whitespace-nowrap"
              aria-label={ui('appHeader.somethingNotWorkingReportA')}
              title={ui('appHeader.somethingNotWorkingTellUs')}
            >
              <MessageSquareWarning className="w-4 h-4" aria-hidden="true" />
              <span className="hidden 2xl:inline">{ui('appHeader.reportAProblem')}</span>
            </button>
            <button
              type="button"
              onClick={() => setIsAboutModalOpen(true)}
              data-tour="help"
              className="oh-btn p-2 rounded-[2px] border border-[#CBD5E1] dark:border-[#2B3952] bg-[#F8FAFC] dark:bg-[#162033] text-[#5843A5] dark:text-[#A78BFA] hover:bg-[#EDF2F7] dark:hover:bg-[#1E293B] transition-colors"
              aria-label={ui('appHeader.howToUseOverheardGuide')}
              title={ui('appHeader.guideFaqHowToUse')}
            >
              <HelpCircle className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Collapsible Silent Test Input Bar */}
      {isTestBarOpen && <TestInputBar {...testInput} />}
    </header>
  );
}
