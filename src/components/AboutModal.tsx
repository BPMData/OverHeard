import React from 'react';
import { createPortal } from 'react-dom';
import { useModalDismiss } from './useModalDismiss';
import { BookOpen, Cloud, ExternalLink, HelpCircle, Keyboard, ShieldAlert, Users, Volume2, X } from 'lucide-react';
import { WhiteboatIcon } from './WhiteboatIcon';
import { openProblemReport } from '../report/ProblemReportModal';
import { BERGAMOT_ATTRIBUTION, OPUS_ATTRIBUTION } from '../translation/bergamot/models';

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
                How to Use OverHeard — Guide &amp; FAQ
              </h2>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-[#94A3B8]">
                <span>Part of the family:</span>
                <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-200">
                  <WhiteboatIcon app="overboard" size={15} />
                  <span>OverBoard</span>
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-200">
                  <WhiteboatIcon app="allaboard" size={15} />
                  <span>AllAboard</span>
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-semibold text-[#5843A5] dark:text-[#C4B5FD]">
                  <WhiteboatIcon app="overheard" size={15} />
                  <span>OverHeard</span>
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="oh-btn p-1.5 rounded-[2px] border border-transparent hover:border-[#CBD5E1] dark:hover:border-[#2B3952] text-slate-500 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white hover:bg-white dark:hover:bg-slate-800 transition-colors"
            aria-label="Close guide dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Jump Pills */}
        <div className="flex flex-wrap items-center gap-1.5 px-5 sm:px-6 py-2.5 border-b border-[#CBD5E1] dark:border-[#243044] bg-[#F8FAFC] dark:bg-[#0B1120] text-xs shrink-0">
          {[
            ['guide-start', 'Quick Start'],
            ['guide-shortcuts', 'Shortcuts & Floating Window'],
            ['guide-modes', 'Modes & Student Rooms'],
            ['guide-voices', 'Voices & Saves'],
            ['guide-faq', 'FAQ & Privacy'],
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
                Running inside an embedded frame? Open OverHeard in a full Chrome tab for the smoothest microphone and
                Picture-in-Picture experience.
              </div>
              <a
                href={window.location.href}
                target="_blank"
                rel="noopener noreferrer"
                className="oh-btn-primary inline-flex items-center gap-1.5 px-3 py-2 rounded-[2px] border border-[#443180] bg-[#5843A5] hover:bg-[#4B3891] dark:bg-[#6D56C6] dark:hover:bg-[#7D66D6] text-white font-semibold text-xs whitespace-nowrap shrink-0 transition-colors"
              >
                <span>Open Full Tab</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}

          {/* Section 1: Quick Start */}
          <section id="guide-start" className="space-y-2.5">
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-[#F8FAFC]">
              <BookOpen className="w-4 h-4 text-[#5843A5] dark:text-[#A78BFA]" />
              <h3>Quick Start (30 Seconds)</h3>
            </div>
            <ol className="list-decimal list-inside space-y-1.5 text-slate-600 dark:text-[#94A3B8]">
              <li>
                Open OverHeard in <strong className="text-slate-800 dark:text-slate-200">Google Chrome</strong> or{' '}
                <strong className="text-slate-800 dark:text-slate-200">Microsoft Edge</strong> and click{' '}
                <strong className="text-slate-800 dark:text-slate-200">Languages</strong> to pick 1–3 target languages.
              </li>
              <li>
                Click <strong className="text-slate-800 dark:text-slate-200">Start Listening</strong> (or press{' '}
                <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-xs">Space</code>)
                and allow microphone access if prompted.
              </li>
              <li>
                Need quiet testing? Click <strong className="text-slate-800 dark:text-slate-200">Test Input</strong> to
                type or fire sample classroom sentences without speaking out loud.
              </li>
              <li>
                Bookmark the page URL (like{' '}
                <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-xs">
                  ?langs=es,pt
                </code>
                ) to save language setups for different class periods.
              </li>
            </ol>
          </section>

          {/* Section 2: Shortcuts & Floating Captions */}
          <section id="guide-shortcuts" className="space-y-2.5">
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-[#F8FAFC]">
              <Keyboard className="w-4 h-4 text-[#5843A5] dark:text-[#A78BFA]" />
              <h3>Shortcuts &amp; Always-On-Top Floating Captions</h3>
            </div>
            <ul className="space-y-2 text-slate-600 dark:text-[#94A3B8]">
              <li>
                <strong className="text-slate-800 dark:text-slate-200">
                  Spacebar Shortcut (Columns &amp; Subtitle views):
                </strong>{' '}
                In the default <strong className="text-slate-800 dark:text-slate-200">Columns</strong> or{' '}
                <strong className="text-slate-800 dark:text-slate-200">Subtitle</strong> projector view, press{' '}
                <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-xs">Space</code>{' '}
                anytime (when not typing in a text box or menu) to toggle Start and Pause.
              </li>
              <li>
                <strong className="text-slate-800 dark:text-slate-200">Spacebar in Conversation / Lecture Mode:</strong>{' '}
                In <strong className="text-slate-800 dark:text-slate-200">Conversation</strong> with{' '}
                <strong className="text-slate-800 dark:text-slate-200">Manual (Press Space)</strong> turn-taking
                enabled,{' '}
                <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-xs">Space</code>{' '}
                switches to the next speaker instead of toggling Start/Pause (and{' '}
                <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-xs">
                  Left Shift
                </code>{' '}
                /{' '}
                <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-xs">
                  Right Shift
                </code>{' '}
                jumps to Speaker A or B). In <strong className="text-slate-800 dark:text-slate-200">Lecture</strong>{' '}
                mode, use the Start/Pause button.
              </li>
              <li>
                <strong className="text-slate-800 dark:text-slate-200">
                  Floating Captions Everywhere (
                  <code className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-xs">
                    Pop out captions
                  </code>
                  ):
                </strong>{' '}
                Click <strong className="text-slate-800 dark:text-slate-200">Pop out captions</strong> to open an
                always-on-top Picture-in-Picture caption bar that floats above everything on your screen — fullscreen
                Google Slides, PowerPoint, PDFs, browser tabs, and other desktop windows (exclusive fullscreen apps like
                some PC games may still stay on top).
              </li>
              <li>
                <strong className="text-slate-800 dark:text-slate-200">Fix a Misheard Line:</strong> Click any finished
                English line (in Columns, Subtitle, Lecture, or the floating window) to correct it. The microphone
                pauses while you type. Press{' '}
                <code className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-xs">Enter</code> or
                click away to save, or{' '}
                <code className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-xs">Esc</code> to
                cancel. The line is translated again once, turns orange with an{' '}
                <strong className="text-slate-800 dark:text-slate-200">edited</strong> tag, and in a student room the
                students see the correction too. Translations can&apos;t be edited directly; fix the English instead.
              </li>
            </ul>
          </section>

          {/* Section 3: Modes & Student Rooms */}
          <section id="guide-modes" className="space-y-2.5">
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-[#F8FAFC]">
              <Users className="w-4 h-4 text-[#5843A5] dark:text-[#A78BFA]" />
              <h3>Which Mode Should I Use?</h3>
            </div>
            <div className="grid sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-[3px] border border-[#CBD5E1] dark:border-[#243044] bg-[#F8FAFC] dark:bg-[#0B1120] space-y-1">
                <div className="font-bold text-slate-900 dark:text-[#F8FAFC]">Columns / Subtitle</div>
                <p className="text-slate-600 dark:text-[#94A3B8]">
                  Best for whole-class projection. Switch between multi-language{' '}
                  <strong className="text-slate-800 dark:text-slate-200">Columns</strong>, a single-line{' '}
                  <strong className="text-slate-800 dark:text-slate-200">Subtitle</strong> strip, or{' '}
                  <strong className="text-slate-800 dark:text-slate-200">Pop out captions</strong> over slides.
                </p>
              </div>
              <div className="p-3 rounded-[3px] border border-[#CBD5E1] dark:border-[#243044] bg-[#F8FAFC] dark:bg-[#0B1120] space-y-1">
                <div className="font-bold text-slate-900 dark:text-[#F8FAFC]">Lecture + Student Rooms</div>
                <p className="text-slate-600 dark:text-[#94A3B8]">
                  Keeps a running lesson transcript. Enter a 4+ character PIN and click{' '}
                  <strong className="text-slate-800 dark:text-slate-200">Create room</strong> to give students a live{' '}
                  <code className="font-mono">?room=...</code> link on their own devices (or use{' '}
                  <strong className="text-slate-800 dark:text-slate-200">Rejoin room</strong> later with the same code +
                  PIN).
                </p>
              </div>
              <div className="p-3 rounded-[3px] border border-[#CBD5E1] dark:border-[#243044] bg-[#F8FAFC] dark:bg-[#0B1120] space-y-1">
                <div className="font-bold text-slate-900 dark:text-[#F8FAFC]">Conversation</div>
                <p className="text-slate-600 dark:text-[#94A3B8]">
                  Built for 1-on-1 conferences across two languages. Choose auto speaker switching or{' '}
                  <strong className="text-slate-800 dark:text-slate-200">Manual (Press Space)</strong>, or type messages
                  directly below the thread.
                </p>
              </div>
            </div>
          </section>

          {/* Section 4: Voices, Saving & Google Drive */}
          <section id="guide-voices" className="space-y-2.5">
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-[#F8FAFC]">
              <Volume2 className="w-4 h-4 text-[#5843A5] dark:text-[#A78BFA]" />
              <h3>Voices, JSON Files &amp; Google Drive Saves</h3>
            </div>
            <ul className="space-y-2 text-slate-600 dark:text-[#94A3B8]">
              <li>
                <strong className="text-slate-800 dark:text-slate-200">
                  Settings (Voices &amp; Privacy) &amp; Click-to-Read:
                </strong>{' '}
                Open <strong className="text-slate-800 dark:text-slate-200">Settings</strong> (gear icon on the main
                bar, in Conversation and Lecture, and on Student room pages) to pick default Piper neural voices for{' '}
                <strong className="text-slate-800 dark:text-slate-200">English</strong>,{' '}
                <strong className="text-slate-800 dark:text-slate-200">Spanish</strong>, and{' '}
                <strong className="text-slate-800 dark:text-slate-200">Portuguese</strong> with instant audio previews.
                In Conversation or Lecture, Settings also has{' '}
                <strong className="text-slate-800 dark:text-slate-200">Always show all lecture controls</strong> if you
                never want the simple lecture toolbar. Click any line&apos;s play button to read aloud from there, or
                toggle <strong className="text-slate-800 dark:text-slate-200">Read aloud</strong>.
              </li>
              <li>
                <strong className="text-slate-800 dark:text-slate-200">Local JSON Export &amp; Import:</strong> Both
                teachers and students can export portable{' '}
                <code className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-xs">.json</code>{' '}
                transcripts, named by mode, room and date (for example{' '}
                <code className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-xs">
                  overheard_lecture_cs-1_2026-12-03.json
                </code>
                ). Re-open them anytime via <strong className="text-slate-800 dark:text-slate-200">Import JSON</strong>{' '}
                in Columns, Subtitle, Lecture, or Conversation — no Google account required.
              </li>
              <li className="flex items-start gap-2">
                <Cloud className="w-4 h-4 shrink-0 text-[#5843A5] dark:text-[#A78BFA] mt-0.5" />
                <span>
                  <strong className="text-slate-800 dark:text-slate-200">Google Drive Saves:</strong> Everywhere Export
                  JSON is (Columns, Subtitle, Lecture, Conversation, and the student page),{' '}
                  <strong className="text-slate-800 dark:text-slate-200">Save to Drive</strong> automatically creates or
                  reuses an <strong className="text-slate-800 dark:text-slate-200">OverHeard Saves</strong> folder in
                  your Drive (or lets you pick/create another folder, update an existing file in place, or save a new
                  copy). <strong className="text-slate-800 dark:text-slate-200">Open from Drive</strong> sits beside
                  every Import JSON. Saved files never contain teacher room PINs or credentials.
                </span>
              </li>
            </ul>
          </section>

          {/* Section 5: FAQ & Privacy */}
          <section id="guide-faq" className="space-y-3">
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-[#F8FAFC]">
              <HelpCircle className="w-4 h-4 text-[#5843A5] dark:text-[#A78BFA]" />
              <h3>Frequently Asked Questions</h3>
            </div>
            <div className="space-y-2.5 text-slate-600 dark:text-[#94A3B8]">
              <div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  Why isn&apos;t Start Listening working or why do I see a browser warning?
                </div>
                <p>
                  Live microphone speech recognition relies on the browser&apos;s Web Speech API, which is supported in{' '}
                  <strong className="text-slate-800 dark:text-slate-200">Chrome</strong> and{' '}
                  <strong className="text-slate-800 dark:text-slate-200">Edge</strong> over{' '}
                  <code className="font-mono text-xs">https://</code> (or{' '}
                  <code className="font-mono text-xs">localhost</code>). If Chrome blocks the mic, click the site
                  settings icon in the address bar and allow Microphone.
                </p>
              </div>
              <div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  What if my school Google account says Google Drive access is blocked by an administrator?
                </div>
                <p>
                  Some school Google Workspace domains block third-party OAuth apps until IT marks the app trusted. You
                  can still use a personal Google account for Drive saves, or use local{' '}
                  <strong className="text-slate-800 dark:text-slate-200">Export JSON</strong> /{' '}
                  <strong className="text-slate-800 dark:text-slate-200">Import JSON</strong> anytime.
                </p>
              </div>
              <div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  The speech recognizer misheard a word. Can I fix it after it&apos;s on screen?
                </div>
                <p>
                  Yes. Click the English line, type the correction, and press Enter. Only the teacher&apos;s page can
                  edit; students see the corrected line marked <em>edited</em> with fresh translations. Nothing is
                  translated until you save, so typing letter by letter doesn&apos;t send extra requests.
                </p>
              </div>
              <div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  Why did a voice pause for a few seconds the first time I played it?
                </div>
                <p>
                  Piper neural voices download their voice model once on first playback and cache it in your
                  browser&apos;s local storage so subsequent sentences play fast and work offline.
                </p>
              </div>
              <div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  How does translation work on this device without Chrome?
                </div>
                <p>
                  Where Chrome&apos;s built-in translator isn&apos;t available (Safari, Firefox, some Chromebooks, and
                  languages Chrome lacks such as Urdu), OverHeard can translate on this device with{' '}
                  <a href={BERGAMOT_ATTRIBUTION.sourceUrl} target="_blank" rel="noreferrer" className="underline">
                    Firefox Translations (Bergamot)
                  </a>{' '}
                  by Mozilla. Each language downloads its model once (about 20–48 MB) when you click its download
                  button, which shows the size first. Dari uses the Persian model, so its translations are approximate
                  (Iranian Persian, not Afghan Dari). Models and engine are licensed under the{' '}
                  <a href={BERGAMOT_ATTRIBUTION.licenseUrl} target="_blank" rel="noreferrer" className="underline">
                    Mozilla Public License 2.0
                  </a>
                  . Swahili, which Bergamot lacks, uses{' '}
                  <a href={OPUS_ATTRIBUTION.sourceUrl} target="_blank" rel="noreferrer" className="underline">
                    Opus-MT
                  </a>{' '}
                  by Helsinki-NLP (about 132 MB,{' '}
                  <a href={OPUS_ATTRIBUTION.licenseUrl} target="_blank" rel="noreferrer" className="underline">
                    Apache License 2.0
                  </a>
                  ), run with Transformers.js. Delete them anytime in{' '}
                  <strong className="text-slate-800 dark:text-slate-200">Settings → Space used on this device</strong>.
                </p>
              </div>
            </div>

            <div className="p-4 rounded-[3px] border border-amber-500/40 bg-amber-500/10 text-slate-800 dark:text-slate-100 space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-amber-700 dark:text-amber-300">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>Privacy Statement</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                OverHeard requires no login to caption or translate. Spoken audio is transcribed by your browser&apos;s
                speech service, and text is translated locally when{' '}
                <strong className="text-slate-900 dark:text-white">On-device first</strong> can use Chrome&apos;s
                on-device translator or a downloaded Firefox Translations model; otherwise text (including live interim
                phrases) is sent to Google Translate (the free endpoint first, then Google Cloud Translation). Choose{' '}
                <strong className="text-slate-900 dark:text-white">Only on this device</strong> in the Translator menu
                so speech, translation, and playback stay completely offline; that mode never falls back to an online
                translator — unless you actively start a live{' '}
                <strong className="text-slate-900 dark:text-white">Student Room</strong> (held only in temporary server
                memory to stream JSON updates, never saved to disk or a database) or use{' '}
                <strong className="text-slate-900 dark:text-white">Google Drive</strong> saves (which use Google&apos;s
                narrow <code className="font-mono text-xs">drive.file</code> scope). If you choose{' '}
                <strong className="text-slate-900 dark:text-white">Make summary</strong>, the lecture&apos;s English
                transcript is sent once to Anthropic&apos;s Claude through OpenRouter to write it, with data collection
                turned off; OverHeard doesn&apos;t keep or log the transcript or the summary.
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
            Something not working?
          </button>
          <button
            type="button"
            onClick={onClose}
            className="oh-btn-primary px-4 py-2 text-xs font-semibold rounded-[2px] border border-[#443180] bg-[#5843A5] hover:bg-[#4B3891] dark:bg-[#6D56C6] dark:hover:bg-[#7D66D6] text-white transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' && document.body ? createPortal(modal, document.body) : modal;
};
