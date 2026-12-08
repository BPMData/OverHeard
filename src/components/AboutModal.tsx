import React from 'react';
import { createPortal } from 'react-dom';
import { useModalDismiss } from './useModalDismiss';
import {
  BookOpen,
  Cloud,
  ExternalLink,
  GraduationCap,
  HelpCircle,
  Keyboard,
  Link2,
  ShieldAlert,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import { WhiteboatIcon } from './WhiteboatIcon';
import { openProblemReport } from '../report/ProblemReportModal';
import { BERGAMOT_ATTRIBUTION, OPUS_ATTRIBUTION } from '../translation/bergamot/models';
import { TourReplayButton } from '../tour/TourReplayButton';
import { ui, uiRich } from '../i18n/ui';

/** A button or setting name, as it appears on screen */
const B = ({ children }: { children: React.ReactNode }) => (
  <strong className="text-slate-800 dark:text-slate-200">{children}</strong>
);

/** A key, link or file name */
const K = ({ children }: { children: React.ReactNode }) => (
  <code className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-xs">{children}</code>
);

const ModeCard = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="p-3 rounded-[3px] border border-[#CBD5E1] dark:border-[#243044] bg-[#F8FAFC] dark:bg-[#0B1120] space-y-1">
    <div className="font-bold text-slate-900 dark:text-[#F8FAFC]">{title}</div>
    <p className="text-slate-600 dark:text-[#94A3B8]">{children}</p>
  </div>
);

interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
  isEmbeddedIframe?: boolean;
}

export const AboutModal: React.FC<AboutModalProps> = ({ isOpen, onClose, isEmbeddedIframe }) => {
  const onBackdropClick = useModalDismiss(isOpen, onClose);
  if (!isOpen) return null;

  const embedded =
    isEmbeddedIframe ??
    (() => {
      try {
        return typeof window !== 'undefined' && window.self !== window.top;
      } catch {
        return true;
      }
    })();

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const modal = (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-modal-title"
      onClick={onBackdropClick}
    >
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-[3px] border-2 border-[#94A3B8] dark:border-[#334155] bg-white dark:bg-[#111827] text-slate-900 dark:text-[#F8FAFC] overflow-hidden">
        {/* Sticky Header */}
        <div className="oh-panel-header flex items-center justify-between px-5 sm:px-6 py-3.5 border-b border-[#CBD5E1] dark:border-[#243044] bg-[#F1F5F9] dark:bg-[#162033] shrink-0">
          <div className="flex items-center gap-3">
            <WhiteboatIcon app="overheard" size={32} />
            <div>
              <h2 id="about-modal-title" className="text-base sm:text-lg font-bold tracking-tight">
                {ui('aboutModal.howToUseOverheardGuide')}
              </h2>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-[#94A3B8]">
                <span>{ui('aboutModal.partOfTheFamily')}</span>
                <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-200">
                  <WhiteboatIcon app="overboard" size={15} />
                  <span>{ui('aboutModal.overboard')}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-200">
                  <WhiteboatIcon app="allaboard" size={15} />
                  <span>{ui('aboutModal.allaboard')}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-semibold text-[#5843A5] dark:text-[#C4B5FD]">
                  <WhiteboatIcon app="overheard" size={15} />
                  <span>{ui('aboutModal.overheard')}</span>
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="oh-btn p-1.5 rounded-[2px] border border-transparent hover:border-[#CBD5E1] dark:hover:border-[#2B3952] text-slate-500 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white hover:bg-white dark:hover:bg-slate-800 transition-colors"
            aria-label={ui('aboutModal.closeGuideDialog')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Jump Pills */}
        <div className="flex flex-wrap items-center gap-1.5 px-5 sm:px-6 py-2.5 border-b border-[#CBD5E1] dark:border-[#243044] bg-[#F8FAFC] dark:bg-[#0B1120] text-xs shrink-0">
          {[
            ['guide-start', ui('aboutModal.quickStart')],
            ['guide-modes', ui('aboutModal.views')],
            ['guide-rooms', ui('aboutModal.studentRooms')],
            ['guide-students', ui('aboutModal.whatStudentsSee')],
            ['guide-shortcuts', ui('aboutModal.shortcutsFloatingWindow')],
            ['guide-voices', ui('aboutModal.voicesSaves')],
            ['guide-faq', ui('aboutModal.faqPrivacy')],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => scrollToSection(id)}
              className="oh-btn px-2.5 py-1 rounded-[2px] font-semibold border border-[#CBD5E1] dark:border-[#2B3952] bg-white dark:bg-[#162033] text-slate-700 dark:text-slate-200 hover:border-[#5843A5] dark:hover:border-[#A78BFA] transition-colors"
            >
              {label}
            </button>
          ))}
        </div>

        {/* Scrollable Content */}
        <div className="p-5 sm:p-6 space-y-6 text-xs sm:text-sm leading-relaxed overflow-y-auto">
          {embedded && (
            <div className="p-3.5 rounded-[3px] border border-[#5843A5]/40 dark:border-[#A78BFA]/40 bg-[#EDE9FE] dark:bg-[#2E2356]/55 flex items-center justify-between gap-4">
              <div className="text-xs text-slate-700 dark:text-slate-200">
                {ui('aboutModal.runningInsideAnEmbeddedFrame')}
              </div>
              <a
                href={window.location.href}
                target="_blank"
                rel="noopener noreferrer"
                className="oh-btn-primary inline-flex items-center gap-1.5 px-3 py-2 rounded-[2px] border border-[#443180] bg-[#5843A5] hover:bg-[#4B3891] dark:bg-[#6D56C6] dark:hover:bg-[#7D66D6] text-white font-semibold text-xs whitespace-nowrap shrink-0 transition-colors"
              >
                <span>{ui('aboutModal.openFullTab')}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}

          <div className="p-3.5 rounded-[3px] border border-[#5843A5]/40 dark:border-[#A78BFA]/40 bg-[#F5F3FF] dark:bg-[#2E2356]/35 space-y-2">
            <div className="text-xs sm:text-sm text-slate-700 dark:text-slate-200">
              {ui('aboutModal.newToOverheardTheTour')}
            </div>
            <TourReplayButton kind="teacher" label={ui('aboutModal.takeTheTour')} hint="" onBeforeReplay={onClose} />
          </div>

          {/* Section 1: Quick Start */}
          <section id="guide-start" className="space-y-2.5">
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-[#F8FAFC]">
              <BookOpen className="w-4 h-4 text-[#5843A5] dark:text-[#A78BFA]" />
              <h3>{ui('aboutModal.quickStart30Seconds')}</h3>
            </div>
            <ol className="list-decimal list-inside space-y-1.5 text-slate-600 dark:text-[#94A3B8]">
              <li>
                {uiRich('aboutModal.openOverheardInGoogleChrome', {}, [<B>{null}</B>, <B>{null}</B>, <B>{null}</B>])}
              </li>
              <li>{uiRich('aboutModal.clickStartListeningOrPress', {}, [<B>{null}</B>, <K>{null}</K>])}</li>
              <li>
                {uiRich('aboutModal.pickAViewOnThe', {}, [<B>{null}</B>, <B>{null}</B>, <B>{null}</B>, <B>{null}</B>])}
              </li>
              <li>{uiRich('aboutModal.wantStudentsToFollowAlong', {}, [<B>{null}</B>, <B>{null}</B>])}</li>
              <li>{uiRich('aboutModal.needQuietTestingClickTest', {}, [<B>{null}</B>])}</li>
              <li>{uiRich('aboutModal.bookmarkThePageUrlLike', {}, [<K>{null}</K>])}</li>
            </ol>
          </section>

          {/* Section 2: Views */}
          <section id="guide-modes" className="space-y-2.5">
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-[#F8FAFC]">
              <Users className="w-4 h-4 text-[#5843A5] dark:text-[#A78BFA]" />
              <h3>{ui('aboutModal.whichViewShouldIUse')}</h3>
            </div>
            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <ModeCard title={ui('aboutModal.columnsSubtitle')}>
                {uiRich('aboutModal.bestForProjectingToThe', {}, [<B>{null}</B>, <B>{null}</B>, <B>{null}</B>])}
              </ModeCard>
              <ModeCard title={ui('aboutModal.lectureStudentRooms')}>
                {uiRich('aboutModal.keepsARunningTranscriptOf', {}, [<B>{null}</B>, <B>{null}</B>])}
              </ModeCard>
              <ModeCard title={ui('aboutModal.conversationConvoOnPhones')}>
                {uiRich('aboutModal.for1On1Meetings', {}, [<B>{null}</B>, <B>{null}</B>])}
              </ModeCard>
              <ModeCard title={ui('aboutModal.faceToFace')}>
                {uiRich('aboutModal.insideConversationFaceToFace', {}, [<B>{null}</B>])}
              </ModeCard>
            </div>
          </section>

          {/* Section 3: Student Rooms */}
          <section id="guide-rooms" className="space-y-2.5">
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-[#F8FAFC]">
              <Link2 className="w-4 h-4 text-[#5843A5] dark:text-[#A78BFA]" />
              <h3>{ui('aboutModal.studentRoomsStudentLinks')}</h3>
            </div>
            <ul className="space-y-2 text-slate-600 dark:text-[#94A3B8]">
              <li>{uiRich('aboutModal.openARoomInLecture', {}, [<B>{null}</B>, <B>{null}</B>, <K>{null}</K>])}</li>
              <li>{uiRich('aboutModal.reuseTheRoomNameEvery', {}, [<B>{null}</B>, <B>{null}</B>])}</li>
              <li>
                <B>Student links for each level of support:</B> the room&apos;s own link always gets everything. Open{' '}
                <B>Student links</B> to add up to three more:
                <ul className="mt-1 ml-4 list-disc space-y-0.5">
                  <li>{uiRich('aboutModal.esl1FullAudioAndText', {}, [<K>{null}</K>])}</li>
                  <li>{uiRich('aboutModal.esl2EnglishAudioWithText', {}, [<K>{null}</K>])}</li>
                  <li>{uiRich('aboutModal.esl3EnglishOnlyNoTranslations', {}, [<K>{null}</K>])}</li>
                </ul>
              </li>
              <li>{uiRich('aboutModal.endOfClassWhenA', {}, [<B>{null}</B>, <B>{null}</B>])}</li>
              <li>{uiRich('aboutModal.afterClassAStudentLink', {}, [<B>{null}</B>, <B>{null}</B>])}</li>
            </ul>
          </section>

          {/* Section 4: What students see */}
          <section id="guide-students" className="space-y-2.5">
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-[#F8FAFC]">
              <GraduationCap className="w-4 h-4 text-[#5843A5] dark:text-[#A78BFA]" />
              <h3>{ui('aboutModal.whatStudentsSee')}</h3>
            </div>
            <ul className="space-y-2 text-slate-600 dark:text-[#94A3B8]">
              <li>{uiRich('aboutModal.eachLineOfTheLecture', {}, [<B>{null}</B>])}</li>
              <li>{uiRich('aboutModal.askAiContentAndAsk', {}, [<B>{null}</B>, <B>{null}</B>, <B>{null}</B>])}</li>
              <li>{uiRich('aboutModal.pasteTextOnEveryLink', {}, [<B>{null}</B>, <K>{null}</K>])}</li>
              <li>{uiRich('aboutModal.popOutLectureKeepsThe', {}, [<B>{null}</B>, <B>{null}</B>, <B>{null}</B>])}</li>
            </ul>
          </section>

          {/* Section 5: Shortcuts & Floating Captions */}
          <section id="guide-shortcuts" className="space-y-2.5">
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-[#F8FAFC]">
              <Keyboard className="w-4 h-4 text-[#5843A5] dark:text-[#A78BFA]" />
              <h3>{ui('aboutModal.shortcutsPasteTextAlwaysOn')}</h3>
            </div>
            <ul className="space-y-2 text-slate-600 dark:text-[#94A3B8]">
              <li>
                {uiRich('aboutModal.spacebarShortcutColumnsSubtitleViews', {}, [
                  <B>{null}</B>,
                  <B>{null}</B>,
                  <B>{null}</B>,
                  <K>{null}</K>,
                ])}
              </li>
              <li>
                {uiRich('aboutModal.spacebarInConversationLectureMode', {}, [
                  <B>{null}</B>,
                  <B>{null}</B>,
                  <B>{null}</B>,
                  <K>{null}</K>,
                  <K>{null}</K>,
                  <K>{null}</K>,
                  <B>{null}</B>,
                ])}
              </li>
              <li>
                <B>{uiRich('aboutModal.floatingCaptionsEverywherePopOut', {}, [<K>{null}</K>])}</B> Click{' '}
                <B>{ui('aboutModal.popOutCaptions')}</B> to open an always-on-top Picture-in-Picture caption bar that
                floats above everything on your screen — fullscreen Google Slides, PowerPoint, PDFs, browser tabs, and
                other desktop windows (exclusive fullscreen apps like some PC games may still stay on top).
              </li>
              <li>{uiRich('aboutModal.pasteTextTheGoldPaste', {}, [<B>{null}</B>, <B>{null}</B>, <K>{null}</K>])}</li>
              <li>
                {uiRich('aboutModal.fixAMisheardLineClick', {}, [
                  <B>{null}</B>,
                  <K>{null}</K>,
                  <K>{null}</K>,
                  <B>{null}</B>,
                ])}
              </li>
            </ul>
          </section>

          {/* Section 6: Voices, Saving & Google Drive */}
          <section id="guide-voices" className="space-y-2.5">
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-[#F8FAFC]">
              <Volume2 className="w-4 h-4 text-[#5843A5] dark:text-[#A78BFA]" />
              <h3>{ui('aboutModal.voicesJsonFilesGoogleDrive')}</h3>
            </div>
            <ul className="space-y-2 text-slate-600 dark:text-[#94A3B8]">
              <li>
                {uiRich('aboutModal.settingsVoicesPrivacyClickTo', {}, [
                  <B>{null}</B>,
                  <B>{null}</B>,
                  <B>{null}</B>,
                  <B>{null}</B>,
                  <B>{null}</B>,
                  <B>{null}</B>,
                  <B>{null}</B>,
                  <B>{null}</B>,
                ])}
              </li>
              <li>
                {uiRich('aboutModal.localJsonExportImportBoth', {}, [
                  <B>{null}</B>,
                  <K>{null}</K>,
                  <K>{null}</K>,
                  <B>{null}</B>,
                ])}
              </li>
              <li className="flex items-start gap-2">
                <Cloud className="w-4 h-4 shrink-0 text-[#5843A5] dark:text-[#A78BFA] mt-0.5" />
                <span>
                  {uiRich('aboutModal.googleDriveSavesEverywhereExport', {}, [
                    <B>{null}</B>,
                    <B>{null}</B>,
                    <B>{null}</B>,
                    <B>{null}</B>,
                  ])}
                </span>
              </li>
            </ul>
          </section>

          {/* Section 7: FAQ & Privacy */}
          <section id="guide-faq" className="space-y-3">
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-[#F8FAFC]">
              <HelpCircle className="w-4 h-4 text-[#5843A5] dark:text-[#A78BFA]" />
              <h3>{ui('aboutModal.frequentlyAskedQuestions')}</h3>
            </div>
            <div className="space-y-2.5 text-slate-600 dark:text-[#94A3B8]">
              <div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  {ui('aboutModal.whyIsnTStartListening')}
                </div>
                <p>
                  {uiRich('aboutModal.liveMicrophoneSpeechRecognitionRelies', {}, [
                    <strong className="text-slate-800 dark:text-slate-200">{null}</strong>,
                    <strong className="text-slate-800 dark:text-slate-200">{null}</strong>,
                    <code className="font-mono text-xs">{null}</code>,
                    <code className="font-mono text-xs">{null}</code>,
                  ])}
                </p>
              </div>
              <div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  {ui('aboutModal.whatIfMySchoolGoogle')}
                </div>
                <p>
                  {uiRich('aboutModal.someSchoolGoogleWorkspaceDomains', {}, [
                    <strong className="text-slate-800 dark:text-slate-200">{null}</strong>,
                    <strong className="text-slate-800 dark:text-slate-200">{null}</strong>,
                  ])}
                </p>
              </div>
              <div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  {ui('aboutModal.theSpeechRecognizerMisheardA')}
                </div>
                <p>{uiRich('aboutModal.yesClickTheEnglishLine', {}, [<em>{null}</em>])}</p>
              </div>
              <div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  {ui('aboutModal.whyDidAVoicePause')}
                </div>
                <p>{ui('aboutModal.piperNeuralVoicesDownloadTheir')}</p>
              </div>
              <div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  {ui('aboutModal.howDoesTranslationWorkOn')}
                </div>
                <p>
                  {uiRich('aboutModal.whereChromeBuiltInTranslator', {}, [
                    <a href={BERGAMOT_ATTRIBUTION.sourceUrl} target="_blank" rel="noreferrer" className="underline">
                      {null}
                    </a>,
                    <a href={BERGAMOT_ATTRIBUTION.licenseUrl} target="_blank" rel="noreferrer" className="underline">
                      {null}
                    </a>,
                    <a href={OPUS_ATTRIBUTION.sourceUrl} target="_blank" rel="noreferrer" className="underline">
                      {null}
                    </a>,
                    <a href={OPUS_ATTRIBUTION.licenseUrl} target="_blank" rel="noreferrer" className="underline">
                      {null}
                    </a>,
                    <strong className="text-slate-800 dark:text-slate-200">{null}</strong>,
                  ])}
                </p>
              </div>
            </div>

            <div className="p-4 rounded-[3px] border border-amber-500/40 bg-amber-500/10 text-slate-800 dark:text-slate-100 space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-amber-700 dark:text-amber-300">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{ui('aboutModal.privacyStatement')}</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                {uiRich('aboutModal.overheardRequiresNoLoginTo', {}, [
                  <strong className="text-slate-900 dark:text-white">{null}</strong>,
                  <strong className="text-slate-900 dark:text-white">{null}</strong>,
                  <strong className="text-slate-900 dark:text-white">{null}</strong>,
                  <strong className="text-slate-900 dark:text-white">{null}</strong>,
                  <code className="font-mono text-xs">{null}</code>,
                  <strong className="text-slate-900 dark:text-white">{null}</strong>,
                  <strong className="text-slate-900 dark:text-white">{null}</strong>,
                  <strong className="text-slate-900 dark:text-white">{null}</strong>,
                ])}
              </p>
            </div>
          </section>
        </div>

        {/* Sticky Footer */}
        <div className="px-5 sm:px-6 py-3 border-t border-[#CBD5E1] dark:border-[#243044] bg-[#F1F5F9] dark:bg-[#0B1120] flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              onClose();
              openProblemReport({ afterModalClose: true });
            }}
            className="oh-btn px-3 py-2 text-xs font-semibold rounded-[2px] border border-[#CBD5E1] dark:border-[#2B3952] bg-white dark:bg-[#162033] text-[#443180] dark:text-[#DDD6FE] transition-colors"
          >
            {ui('aboutModal.somethingNotWorking')}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="oh-btn-primary px-4 py-2 text-xs font-semibold rounded-[2px] border border-[#443180] bg-[#5843A5] hover:bg-[#4B3891] dark:bg-[#6D56C6] dark:hover:bg-[#7D66D6] text-white transition-colors"
          >
            {ui('aboutModal.close')}
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' && document.body ? createPortal(modal, document.body) : modal;
};
