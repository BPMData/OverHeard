import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  ClipboardCopy,
  Download,
  ExternalLink,
  Globe,
  Lock,
  Mail,
  MessageSquareWarning,
  X,
} from 'lucide-react';
import { useModalDismiss } from '../components/useModalDismiss';
import { collectDiagnostics, getReportContext } from './diagnostics';
import {
  DIAGNOSTIC_FIELDS,
  MAX_CONTACT,
  MAX_TEXT,
  privateEmailSubject,
  publicIssueTitle,
  REPORT_CATEGORIES,
  REPORT_INBOX,
  reportAsText,
  scrubPublicText,
  type Diagnostics,
  type ProblemReport,
} from './protocol';
import { ui, uiRich, useUiLanguage } from '../i18n/ui';

const OPEN_EVENT = 'overheard:open-problem-report';

/**
 * Open the "Something not working?" form from anywhere on the page. From inside another modal,
 * close that one first and pass `afterModalClose`: closing a modal steps browser history back,
 * and the form waits for that so the step doesn't close it straight away.
 */
export function openProblemReport(options: { afterModalClose?: boolean } = {}) {
  window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: options }));
}

/** Mount once per page. Opens the form when anything calls openProblemReport(). */
export function ProblemReportHost() {
  // Re-render when the page's language changes
  useUiLanguage();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let cancelWait: (() => void) | null = null;
    const onOpen = (event: Event) => {
      cancelWait?.();
      const afterModalClose = (event as CustomEvent<{ afterModalClose?: boolean }>).detail?.afterModalClose;
      if (!afterModalClose) {
        setOpen(true);
        return;
      }
      const show = () => {
        cancelWait?.();
        setOpen(true);
      };
      const timer = window.setTimeout(show, 400);
      window.addEventListener('popstate', show, { once: true });
      cancelWait = () => {
        window.clearTimeout(timer);
        window.removeEventListener('popstate', show);
        cancelWait = null;
      };
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => {
      cancelWait?.();
      window.removeEventListener(OPEN_EVENT, onOpen);
    };
  }, []);
  return open ? <ProblemReportModal onClose={() => setOpen(false)} /> : null;
}

type Step = 'category' | 'details' | 'private' | 'review' | 'result';
type Outcome =
  | { kind: 'sent'; issueUrl: string | null; emailed: boolean }
  | { kind: 'failed'; why: 'offline' | 'not-configured' | 'rate-limited' | 'error' };

interface ServerStatus {
  automatic: boolean;
  appVersion: string;
}

/** A category's name and hint on screen. The report itself keeps protocol.ts's English label. */
const categoryText = (id: string): { label: string; hint: string } => {
  const text: Record<string, { label: string; hint: string }> = {
    'mic-captions': {
      label: ui('problemReportModal.catMicCaptions'),
      hint: ui('problemReportModal.catMicCaptionsHint'),
    },
    translation: { label: ui('problemReportModal.catTranslation'), hint: ui('problemReportModal.catTranslationHint') },
    'read-aloud': { label: ui('problemReportModal.catReadAloud'), hint: ui('problemReportModal.catReadAloudHint') },
    'conversation-lecture': {
      label: ui('problemReportModal.catConversationLecture'),
      hint: ui('problemReportModal.catConversationLectureHint'),
    },
    'student-room': {
      label: ui('problemReportModal.catStudentRoom'),
      hint: ui('problemReportModal.catStudentRoomHint'),
    },
    'popout-display': {
      label: ui('problemReportModal.catPopoutDisplay'),
      hint: ui('problemReportModal.catPopoutDisplayHint'),
    },
    other: { label: ui('problemReportModal.catOther'), hint: ui('problemReportModal.catOtherHint') },
  };
  return text[id] ?? text.other;
};
const stepTitle = (step: Exclude<Step, 'result'>): string =>
  ({
    category: ui('problemReportModal.whatWentWrong'),
    details: ui('problemReportModal.whatHappened'),
    private: ui('problemReportModal.anythingPrivateToAdd'),
    review: ui('problemReportModal.checkBeforeSending'),
  })[step];
const STEP_ORDER: Array<Exclude<Step, 'result'>> = ['category', 'details', 'private', 'review'];

const fieldClass =
  'w-full rounded-[2px] border border-[#CBD5E1] dark:border-[#2B3952] bg-white dark:bg-[#0B1120] px-3 py-2 text-sm text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5843A5] dark:focus-visible:ring-[#A78BFA]';
const secondaryButton =
  'oh-btn inline-flex items-center gap-1.5 px-3 py-2 rounded-[2px] text-xs font-semibold border border-[#CBD5E1] dark:border-[#2B3952] bg-[#F8FAFC] dark:bg-[#162033] text-[#0F172A] dark:text-[#F8FAFC] hover:bg-[#EDF2F7] dark:hover:bg-[#1E293B] disabled:opacity-50 transition-colors';
const primaryButton =
  'oh-btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-[2px] text-xs font-semibold border border-[#443180] bg-[#5843A5] hover:bg-[#4B3891] dark:bg-[#6D56C6] dark:hover:bg-[#7D66D6] text-white disabled:opacity-50 transition-colors';

function downloadText(text: string) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `overheard-problem-report-${new Date().toISOString().slice(0, 10)}.txt`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function mailtoLink(report: ProblemReport, text: string): string {
  const subject = `subject=${encodeURIComponent(privateEmailSubject(report))}`;
  const body = encodeURIComponent(text);
  // Long mailto links get cut off or refused by some mail apps; Copy covers those.
  return `mailto:${REPORT_INBOX}?${subject}${body.length < 1800 ? `&body=${body}` : ''}`;
}

/** Copy, Download and an email link: the way to send a report when automatic sending can't. */
function ManualSend({ report, text, intro }: { report: ProblemReport; text: string; intro: string }) {
  const [copyStatus, setCopyStatus] = useState('');
  return (
    <div className="space-y-2.5">
      <p>{intro}</p>
      <p>
        {uiRich('problemReportModal.copyOrDownloadTheReport', { inbox: REPORT_INBOX }, [
          <strong className="font-semibold select-all">{null}</strong>,
        ])}
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={secondaryButton}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text);
              setCopyStatus(ui('problemReportModal.copiedPasteIntoEmail'));
            } catch {
              setCopyStatus(ui('problemReportModal.couldntCopyUseDownload'));
            }
          }}
        >
          <ClipboardCopy className="w-3.5 h-3.5" aria-hidden="true" /> {ui('problemReportModal.copyReport')}
        </button>
        <button type="button" className={secondaryButton} onClick={() => downloadText(text)}>
          <Download className="w-3.5 h-3.5" aria-hidden="true" /> {ui('problemReportModal.downloadReport')}
        </button>
        <a className={secondaryButton} href={mailtoLink(report, text)}>
          <Mail className="w-3.5 h-3.5" aria-hidden="true" /> {ui('problemReportModal.openAnEmail')}
        </a>
      </div>
      <p role="status" aria-live="polite" className="text-xs text-slate-600 dark:text-[#94A3B8] min-h-[1rem]">
        {copyStatus}
      </p>
    </div>
  );
}

interface ProblemReportModalProps {
  onClose: () => void;
  fetchImpl?: typeof fetch;
}

export function ProblemReportModal({ onClose, fetchImpl = (...args) => fetch(...args) }: ProblemReportModalProps) {
  const onBackdropClick = useModalDismiss(true, onClose);
  const [step, setStep] = useState<Step>('category');
  const [category, setCategory] = useState('');
  const [summary, setSummary] = useState('');
  const [steps, setSteps] = useState('');
  const [comments, setComments] = useState('');
  const [contact, setContact] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [sending, setSending] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [server, setServer] = useState<ServerStatus | null>(null);
  const [diagnostics, setDiagnostics] = useState<Diagnostics>({});
  const headingRef = useRef<HTMLHeadingElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const [dark] = useState(() => getReportContext().isDark ?? document.documentElement.classList.contains('dark'));

  // Is automatic sending set up, and which version is running?
  useEffect(() => {
    let cancelled = false;
    fetchImpl('/api/report/status', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((data: Partial<ServerStatus>) => {
        if (!cancelled)
          setServer({ automatic: data.automatic === true, appVersion: String(data.appVersion ?? 'unknown') });
      })
      .catch(() => {
        if (!cancelled) setServer({ automatic: false, appVersion: 'unknown' });
      });
    return () => {
      cancelled = true;
    };
  }, [fetchImpl]);

  useEffect(() => {
    if (!server) return;
    let cancelled = false;
    void collectDiagnostics(server.appVersion).then((d) => {
      if (!cancelled) setDiagnostics(d);
    });
    return () => {
      cancelled = true;
    };
  }, [server]);

  // Move focus to each step's heading so screen readers announce it
  useEffect(() => {
    headingRef.current?.focus();
  }, [step]);

  // Keys typed here belong to the form: don't let Space start or stop listening, or Shift switch
  // speakers, behind it. Escape still reaches the close handler.
  useEffect(() => {
    const node = overlayRef.current;
    if (!node) return;
    const stop = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') event.stopPropagation();
    };
    node.addEventListener('keydown', stop);
    return () => node.removeEventListener('keydown', stop);
  }, []);

  const report: ProblemReport = { category, summary, steps, diagnostics, comments, contact };
  const fullText = reportAsText(report, outcome?.kind === 'sent' ? (outcome.issueUrl ?? undefined) : undefined);
  const hasPrivate = Boolean(comments.trim() || contact.trim());
  const online = typeof navigator === 'undefined' || navigator.onLine !== false;
  const canSendAutomatically = Boolean(server?.automatic) && online;

  const send = async () => {
    if (!confirmed || sending) return;
    if (!online) {
      setOutcome({ kind: 'failed', why: 'offline' });
      setStep('result');
      return;
    }
    setSending(true);
    try {
      const response = await fetchImpl('/api/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...report, consent: true }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        issueUrl?: string | null;
        emailed?: boolean;
        reason?: string;
      };
      if (response.ok && data.ok) {
        setOutcome({ kind: 'sent', issueUrl: data.issueUrl ?? null, emailed: data.emailed === true });
      } else {
        const why =
          data.reason === 'not-configured' ? 'not-configured' : response.status === 429 ? 'rate-limited' : 'error';
        setOutcome({ kind: 'failed', why });
      }
    } catch {
      setOutcome({ kind: 'failed', why: navigator.onLine === false ? 'offline' : 'error' });
    } finally {
      setSending(false);
      setStep('result');
    }
  };

  const stepIndex = step === 'result' ? STEP_ORDER.length : STEP_ORDER.indexOf(step);
  const goBack = () => setStep(STEP_ORDER[Math.max(0, stepIndex - 1)]);
  const goNext = () => setStep(STEP_ORDER[Math.min(STEP_ORDER.length - 1, stepIndex + 1)]);

  const publicSummary = scrubPublicText(summary.trim());
  const publicSteps = scrubPublicText(steps.trim());

  let body: ReactNode;
  let footer: ReactNode;
  if (step === 'category') {
    body = (
      <fieldset className="space-y-2">
        <legend className="sr-only">{ui('problemReportModal.whatWentWrong')}</legend>
        <p className="text-slate-600 dark:text-[#94A3B8]">{ui('problemReportModal.pickTheClosestOneNothing')}</p>
        {REPORT_CATEGORIES.map((c) => (
          <label
            key={c.id}
            className={`flex items-start gap-3 p-3 rounded-[3px] border cursor-pointer ${
              category === c.id
                ? 'border-[#5843A5] dark:border-[#A78BFA] bg-[#EDE9FE] dark:bg-[#2E2356]'
                : 'border-[#CBD5E1] dark:border-[#243044] bg-[#F8FAFC] dark:bg-[#0B1120]'
            }`}
          >
            <input
              type="radio"
              name="problem-category"
              value={c.id}
              checked={category === c.id}
              onChange={() => setCategory(c.id)}
              className="mt-1 accent-[#5843A5]"
            />
            <span>
              <span className="block font-semibold text-slate-900 dark:text-[#F8FAFC]">{categoryText(c.id).label}</span>
              <span className="block text-xs text-slate-600 dark:text-[#94A3B8]">{categoryText(c.id).hint}</span>
            </span>
          </label>
        ))}
      </fieldset>
    );
    footer = (
      <button type="button" className={primaryButton} disabled={!category} onClick={goNext}>
        {ui('problemReportModal.next')}
      </button>
    );
  } else if (step === 'details') {
    body = (
      <div className="space-y-4">
        <p className="flex items-start gap-2 text-slate-600 dark:text-[#94A3B8]">
          <Globe className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            {uiRich('problemReportModal.theseAnswersWillBePublic', {}, [
              <strong className="text-slate-900 dark:text-white">{null}</strong>,
            ])}
          </span>
        </p>
        <label className="block space-y-1">
          <span className="font-semibold">{ui('problemReportModal.whatHappenedOptional')}</span>
          <textarea
            className={fieldClass}
            rows={3}
            maxLength={MAX_TEXT}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder={ui('problemReportModal.exampleSpanishCaptionsStoppedAfter')}
          />
        </label>
        <label className="block space-y-1">
          <span className="font-semibold">{ui('problemReportModal.howCanWeMakeIt')}</span>
          <textarea
            className={fieldClass}
            rows={3}
            maxLength={MAX_TEXT}
            value={steps}
            onChange={(e) => setSteps(e.target.value)}
            placeholder={ui('problemReportModal.exampleChooseSpanishPressStart')}
          />
        </label>
      </div>
    );
    footer = (
      <>
        <button type="button" className={secondaryButton} onClick={goBack}>
          {ui('problemReportModal.back')}
        </button>
        <button type="button" className={primaryButton} onClick={goNext}>
          {summary.trim() || steps.trim() ? ui('problemReportModal.next') : ui('problemReportModal.skip')}
        </button>
      </>
    );
  } else if (step === 'private') {
    body = (
      <div className="space-y-4">
        <p className="flex items-start gap-2 text-slate-600 dark:text-[#94A3B8]">
          <Lock className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            {uiRich('problemReportModal.theseArePrivateTheyGo', {}, [
              <strong className="text-slate-900 dark:text-white">{null}</strong>,
            ])}
          </span>
        </p>
        <label className="block space-y-1">
          <span className="font-semibold">{ui('problemReportModal.otherCommentsOptional')}</span>
          <textarea
            className={fieldClass}
            rows={3}
            maxLength={MAX_TEXT}
            value={comments}
            onChange={(e) => setComments(e.target.value)}
          />
        </label>
        <label className="block space-y-1">
          <span className="font-semibold">{ui('problemReportModal.yourEmailIfYouWant')}</span>
          <input
            type="email"
            className={fieldClass}
            maxLength={MAX_CONTACT}
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            autoComplete="email"
          />
        </label>
      </div>
    );
    footer = (
      <>
        <button type="button" className={secondaryButton} onClick={goBack}>
          {ui('problemReportModal.back')}
        </button>
        <button type="button" className={primaryButton} onClick={goNext}>
          {hasPrivate ? ui('problemReportModal.next') : ui('problemReportModal.skip')}
        </button>
      </>
    );
  } else if (step === 'review') {
    const diagnosticRows = DIAGNOSTIC_FIELDS.filter(({ key }) => diagnostics[key]);
    body = (
      <div className="space-y-4">
        <section
          aria-labelledby="report-public-heading"
          className="p-3 rounded-[3px] border border-[#CBD5E1] dark:border-[#243044] bg-[#F8FAFC] dark:bg-[#0B1120] space-y-2"
        >
          <h3 id="report-public-heading" className="flex items-center gap-2 font-bold">
            <Globe className="w-4 h-4" aria-hidden="true" /> {ui('problemReportModal.publicOnGithubAnyoneCan')}
          </h3>
          <dl className="space-y-1.5 text-xs sm:text-sm">
            <div>
              <dt className="font-semibold">{ui('problemReportModal.title')}</dt>
              <dd>{publicIssueTitle(report)}</dd>
            </div>
            <div>
              <dt className="font-semibold">{ui('problemReportModal.whatHappened')}</dt>
              <dd className="whitespace-pre-wrap">{publicSummary || ui('problemReportModal.notGiven')}</dd>
            </div>
            <div>
              <dt className="font-semibold">{ui('problemReportModal.howToMakeItHappen')}</dt>
              <dd className="whitespace-pre-wrap">{publicSteps || ui('problemReportModal.notGiven')}</dd>
            </div>
            <div>
              <dt className="font-semibold">{ui('problemReportModal.diagnostics')}</dt>
              <dd>
                <ul className="list-disc list-inside">
                  {diagnosticRows.map(({ key, label }) => (
                    <li key={key}>
                      {label}: {diagnostics[key]}
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
          </dl>
          <p className="text-xs text-slate-600 dark:text-[#94A3B8]">
            {ui('problemReportModal.neverIncludedAudioCaptionsTranslations')}
          </p>
        </section>
        <section
          aria-labelledby="report-private-heading"
          className="p-3 rounded-[3px] border border-[#CBD5E1] dark:border-[#243044] bg-[#F8FAFC] dark:bg-[#0B1120] space-y-2"
        >
          <h3 id="report-private-heading" className="flex items-center gap-2 font-bold">
            <Lock className="w-4 h-4" aria-hidden="true" /> {ui('problemReportModal.privateEmailedOnlyToThe')}
          </h3>
          <dl className="space-y-1.5 text-xs sm:text-sm">
            <div>
              <dt className="font-semibold">{ui('problemReportModal.otherComments')}</dt>
              <dd className="whitespace-pre-wrap">{comments.trim() || ui('problemReportModal.none')}</dd>
            </div>
            <div>
              <dt className="font-semibold">{ui('problemReportModal.yourEmail')}</dt>
              <dd>{contact.trim() || ui('problemReportModal.none')}</dd>
            </div>
          </dl>
        </section>
        {canSendAutomatically ? (
          <label className="flex items-start gap-2 font-semibold">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              className="mt-1 accent-[#5843A5]"
            />
            <span>{ui('problemReportModal.iCheckedThisSendIt')}</span>
          </label>
        ) : (
          server && (
            <ManualSend
              report={report}
              text={fullText}
              intro={
                online
                  ? ui('problemReportModal.automaticSendingIsntSetUp')
                  : ui('problemReportModal.youreOfflineSoThisCant')
              }
            />
          )
        )}
      </div>
    );
    footer = (
      <>
        <button type="button" className={secondaryButton} onClick={goBack}>
          {ui('problemReportModal.back')}
        </button>
        {canSendAutomatically && (
          <button type="button" className={primaryButton} disabled={!confirmed || sending} onClick={send}>
            {sending ? ui('problemReportModal.sending') : ui('problemReportModal.sendReport')}
          </button>
        )}
        {!server && (
          <span role="status" className="text-xs">
            {ui('problemReportModal.checking')}
          </span>
        )}
      </>
    );
  } else {
    if (outcome?.kind === 'sent') {
      body = (
        <div className="space-y-3" role="status" aria-live="polite">
          <p className="flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="w-5 h-5" aria-hidden="true" /> {ui('problemReportModal.thankYouYourReportWas')}
          </p>
          {outcome.issueUrl && (
            <p>
              <a
                href={outcome.issueUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 underline font-semibold"
              >
                {ui('problemReportModal.seeItOnGithub')} <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </p>
          )}
          {!outcome.emailed && hasPrivate && (
            <ManualSend report={report} text={fullText} intro={ui('problemReportModal.yourPrivateCommentsOrEmail')} />
          )}
        </div>
      );
    } else {
      const intro =
        outcome?.why === 'offline'
          ? ui('problemReportModal.youreOfflineSoTheReport')
          : outcome?.why === 'not-configured'
            ? ui('problemReportModal.automaticSendingIsntSetUp')
            : outcome?.why === 'rate-limited'
              ? ui('problemReportModal.tooManyReportsWereSent')
              : ui('problemReportModal.theReportCouldntBeSent');
      body = (
        <div role="alert">
          <ManualSend report={report} text={fullText} intro={intro} />
        </div>
      );
    }
    footer = (
      <button type="button" className={primaryButton} onClick={onClose}>
        {ui('problemReportModal.close')}
      </button>
    );
  }

  const title =
    step === 'result'
      ? outcome?.kind === 'sent'
        ? ui('problemReportModal.reportSent')
        : ui('problemReportModal.sendItAnotherWay')
      : stepTitle(step);

  const modal = (
    <div ref={overlayRef} className={dark ? 'dark' : ''}>
      <div
        className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-3 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="problem-report-title"
        onClick={onBackdropClick}
      >
        <div className="w-full max-w-xl max-h-[88vh] flex flex-col rounded-[3px] border-2 border-[#94A3B8] dark:border-[#334155] bg-white dark:bg-[#111827] text-slate-900 dark:text-[#F8FAFC] overflow-hidden">
          <div className="oh-panel-header flex items-center justify-between px-5 py-3.5 border-b border-[#CBD5E1] dark:border-[#243044] bg-[#F1F5F9] dark:bg-[#162033] shrink-0">
            <div className="flex items-center gap-2.5">
              <MessageSquareWarning className="w-5 h-5 text-[#5843A5] dark:text-[#A78BFA]" aria-hidden="true" />
              <div>
                <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                  {step === 'result'
                    ? ui('problemReportModal.somethingNotWorking')
                    : ui('problemReportModal.somethingNotWorkingStep', {
                        step: stepIndex + 1,
                        total: STEP_ORDER.length,
                      })}
                </p>
                <h2
                  id="problem-report-title"
                  ref={headingRef}
                  tabIndex={-1}
                  className="text-base sm:text-lg font-bold tracking-tight focus:outline-none"
                >
                  {title}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="oh-btn p-1.5 rounded-[2px] border border-transparent hover:border-[#CBD5E1] dark:hover:border-[#2B3952] text-slate-500 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white"
              aria-label={ui('problemReportModal.closeProblemReport')}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="p-5 space-y-4 text-sm leading-relaxed overflow-y-auto">{body}</div>
          <div className="px-5 py-3 border-t border-[#CBD5E1] dark:border-[#243044] bg-[#F1F5F9] dark:bg-[#0B1120] flex items-center justify-end gap-2 shrink-0">
            {footer}
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
}
