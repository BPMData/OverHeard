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
            ['guide-modes', 'Views'],
            ['guide-rooms', 'Student Rooms'],
            ['guide-students', 'What Students See'],
            ['guide-shortcuts', 'Shortcuts & Floating Window'],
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

          <div className="p-3.5 rounded-[3px] border border-[#5843A5]/40 dark:border-[#A78BFA]/40 bg-[#F5F3FF] dark:bg-[#2E2356]/35 space-y-2">
            <div className="text-xs sm:text-sm text-slate-700 dark:text-slate-200">
              New to OverHeard? The tour points at each main button and switches views for you. It takes about a minute.
            </div>
            <TourReplayButton kind="teacher" label="Take the tour" hint="" onBeforeReplay={onClose} />
          </div>

          {/* Section 1: Quick Start */}
          <section id="guide-start" className="space-y-2.5">
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-[#F8FAFC]">
              <BookOpen className="w-4 h-4 text-[#5843A5] dark:text-[#A78BFA]" />
              <h3>Quick Start (30 Seconds)</h3>
            </div>
            <ol className="list-decimal list-inside space-y-1.5 text-slate-600 dark:text-[#94A3B8]">
              <li>
                Open OverHeard in <B>Google Chrome</B> or <B>Microsoft Edge</B> and click <B>Languages</B> to pick up to
                3 languages. Untick them all for English-only captions.
              </li>
              <li>
                Click <B>Start Listening</B> (or press <K>Space</K>) and allow microphone access if prompted. Your words
                show up in English and every language you picked.
              </li>
              <li>
                Pick a view on the top bar: <B>Columns</B>, <B>Subtitle</B>, <B>Lecture</B>, or <B>Conversation</B> (see
                below).
              </li>
              <li>
                Want students to follow along on their own Chromebooks or phones? Open <B>Lecture</B> and click{' '}
                <B>Create student room</B>.
              </li>
              <li>
                Need quiet testing? Click <B>Test Input</B> to type or fire sample classroom sentences without speaking
                out loud.
              </li>
              <li>
                Bookmark the page URL (like <K>?langs=es,pt</K>) to save language setups for different class periods.
              </li>
            </ol>
          </section>

          {/* Section 2: Views */}
          <section id="guide-modes" className="space-y-2.5">
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-[#F8FAFC]">
              <Users className="w-4 h-4 text-[#5843A5] dark:text-[#A78BFA]" />
              <h3>Which View Should I Use?</h3>
            </div>
            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <ModeCard title="Columns / Subtitle">
                Best for projecting to the whole class. <B>Columns</B> puts each language side by side (or English
                alone); <B>Subtitle</B> is a single caption strip. Add <B>Pop out captions</B> to float them over your
                slides.
              </ModeCard>
              <ModeCard title="Lecture (+ student rooms)">
                Keeps a running transcript of the lesson. Open a <B>student room</B> and students read it live on their
                own devices, each in their own language. A new teacher starts here. <B>Show all controls</B> reveals the
                rest of the lecture tools.
              </ModeCard>
              <ModeCard title="Conversation (Convo on phones)">
                For 1-on-1 meetings across two languages, like a parent conference. Turn-taking is <B>Hands-free</B> or{' '}
                <B>Tap to switch (or Space)</B>, or type messages below the thread.
              </ModeCard>
              <ModeCard title="Face to face">
                Inside Conversation, <B>Face to face</B> splits the screen so the other person reads their half upside
                down from across the table.
              </ModeCard>
            </div>
          </section>

          {/* Section 3: Student Rooms */}
          <section id="guide-rooms" className="space-y-2.5">
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-[#F8FAFC]">
              <Link2 className="w-4 h-4 text-[#5843A5] dark:text-[#A78BFA]" />
              <h3>Student Rooms &amp; Student Links</h3>
            </div>
            <ul className="space-y-2 text-slate-600 dark:text-[#94A3B8]">
              <li>
                <B>Open a room:</B> In Lecture, click <B>Create student room</B>, choose a room name and a PIN (4+
                characters). Students open <K>bpmdata.github.io/your-room-name</K> and pick their language. They need no
                account.
              </li>
              <li>
                <B>Reuse the room name every class.</B> The link you posted in Google Classroom then keeps working all
                year. <B>Rejoin room</B> reopens a room with its PIN; PINs are never saved.
              </li>
              <li>
                <B>Student links for each level of support:</B> the room&apos;s own link always gets everything. Open{' '}
                <B>Student links</B> to add up to three more:
                <ul className="mt-1 ml-4 list-disc space-y-0.5">
                  <li>
                    <K>-esl1</K> Full audio and text translations
                  </li>
                  <li>
                    <K>-esl2</K> English audio with text translations
                  </li>
                  <li>
                    <K>-esl3</K> English only; no translations
                  </li>
                </ul>
              </li>
              <li>
                <B>End of class:</B> when a lecture of 20 lines or more stops, one click on <B>Summarize and save</B>{' '}
                adds a short summary at the top and saves the lecture to Google Drive. Share that file with students.
              </li>
              <li>
                <B>After class:</B> a student link with no live room offers <B>Open lecture file</B>, so students can
                reread the saved lecture at their link&apos;s level, even offline.
              </li>
            </ul>
          </section>

          {/* Section 4: What students see */}
          <section id="guide-students" className="space-y-2.5">
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-[#F8FAFC]">
              <GraduationCap className="w-4 h-4 text-[#5843A5] dark:text-[#A78BFA]" />
              <h3>What Students See</h3>
            </div>
            <ul className="space-y-2 text-slate-600 dark:text-[#94A3B8]">
              <li>
                Each line of the lecture in English and their language, with <B>Read aloud</B> to hear it. Students who
                read Spanish or Portuguese can switch the page itself into that language, and the page has its own short
                tour on the first visit.
              </li>
              <li>
                <B>Ask AI: Content</B> and <B>Ask AI: Language</B> buttons on each line open Google AI Mode in a new tab
                to quiz them on the ideas or the words around that line. Students can hide them with{' '}
                <B>Show Ask AI buttons</B> in Settings.
              </li>
              <li>
                <B>Paste text</B> (on every link but <K>-esl3</K>) translates anything they paste, like a reading or an
                assignment, on a full page.
              </li>
              <li>
                <B>Pop out lecture</B> keeps the captions on top while they work in other windows, and{' '}
                <B>Export JSON</B> or <B>Save to Drive</B> keeps the lesson to read again later.
              </li>
            </ul>
          </section>

          {/* Section 5: Shortcuts & Floating Captions */}
          <section id="guide-shortcuts" className="space-y-2.5">
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-[#F8FAFC]">
              <Keyboard className="w-4 h-4 text-[#5843A5] dark:text-[#A78BFA]" />
              <h3>Shortcuts, Paste Text &amp; Always-On-Top Floating Captions</h3>
            </div>
            <ul className="space-y-2 text-slate-600 dark:text-[#94A3B8]">
              <li>
                <B>Spacebar Shortcut (Columns &amp; Subtitle views):</B> In <B>Columns</B> or <B>Subtitle</B>, press{' '}
                <K>Space</K> anytime (when not typing in a text box or menu) to toggle Start and Pause.
              </li>
              <li>
                <B>Spacebar in Conversation / Lecture Mode:</B> In <B>Conversation</B> with{' '}
                <B>Tap to switch (or Space)</B> turn-taking, <K>Space</K> switches to the next speaker instead of
                toggling Start/Pause (and <K>Left Shift</K> / <K>Right Shift</K> jumps to Speaker A or B). In{' '}
                <B>Lecture</B> mode, use the Start/Pause button.
              </li>
              <li>
                <B>
                  Floating Captions Everywhere (<K>Pop out captions</K>):
                </B>{' '}
                Click <B>Pop out captions</B> to open an always-on-top Picture-in-Picture caption bar that floats above
                everything on your screen — fullscreen Google Slides, PowerPoint, PDFs, browser tabs, and other desktop
                windows (exclusive fullscreen apps like some PC games may still stay on top).
              </li>
              <li>
                <B>Paste Text:</B> The gold <B>Paste text</B> button opens a full page: paste a handout or an email on
                the left and read the translation on the right, each with a Copy button. Press <K>Esc</K> or Back to
                return.
              </li>
              <li>
                <B>Fix a Misheard Line:</B> Click any finished English line (in Columns, Subtitle, Lecture, or the
                floating window) to correct it. The microphone pauses while you type. Press <K>Enter</K> or click away
                to save, or <K>Esc</K> to cancel. The line is translated again once, turns orange with an <B>edited</B>{' '}
                tag, and in a student room the students see the correction too. Translations can&apos;t be edited
                directly; fix the English instead.
              </li>
            </ul>
          </section>

          {/* Section 6: Voices, Saving & Google Drive */}
          <section id="guide-voices" className="space-y-2.5">
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-[#F8FAFC]">
              <Volume2 className="w-4 h-4 text-[#5843A5] dark:text-[#A78BFA]" />
              <h3>Voices, JSON Files &amp; Google Drive Saves</h3>
            </div>
            <ul className="space-y-2 text-slate-600 dark:text-[#94A3B8]">
              <li>
                <B>Settings (Voices &amp; Privacy) &amp; Click-to-Read:</B> Open <B>Settings</B> (gear icon on the main
                bar, in Conversation and Lecture, and on Student room pages) to pick default Piper neural voices for{' '}
                <B>English</B>, <B>Spanish</B>, and <B>Portuguese</B> with instant audio previews. In Conversation or
                Lecture, Settings also has <B>Always show all lecture controls</B> if you never want the simple lecture
                toolbar. Click any line&apos;s play button to read aloud from there, or toggle <B>Read aloud</B>.{' '}
                <B>Replay tour</B> in Settings shows the first-visit tour again.
              </li>
              <li>
                <B>Local JSON Export &amp; Import:</B> Both teachers and students can export portable <K>.json</K>{' '}
                transcripts, named by mode, room and date (for example <K>overheard_lecture_cs-1_2026-12-03.json</K>).
                Re-open them anytime via <B>Import JSON</B> in Columns, Subtitle, Lecture, or Conversation — no Google
                account required.
              </li>
              <li className="flex items-start gap-2">
                <Cloud className="w-4 h-4 shrink-0 text-[#5843A5] dark:text-[#A78BFA] mt-0.5" />
                <span>
                  <B>Google Drive Saves:</B> Everywhere Export JSON is (Columns, Subtitle, Lecture, Conversation, and
                  the student page), <B>Save to Drive</B> automatically creates or reuses an <B>OverHeard Saves</B>{' '}
                  folder in your Drive (or lets you pick/create another folder, update an existing file in place, or
                  save a new copy). <B>Open from Drive</B> sits beside every Import JSON. Saved files never contain
                  teacher room PINs or credentials.
                </span>
              </li>
            </ul>
          </section>

          {/* Section 7: FAQ & Privacy */}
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
                <strong className="text-slate-900 dark:text-white">Make summary</strong> or{' '}
                <strong className="text-slate-900 dark:text-white">Summarize and save</strong>, the lecture&apos;s
                English transcript is sent once to Anthropic&apos;s Claude through OpenRouter to write it, with data
                collection turned off; OverHeard doesn&apos;t keep or log the transcript or the summary. When a student
                clicks <strong className="text-slate-900 dark:text-white">Ask AI</strong>, the nearby lecture lines go
                to Google in that link, as a search they make in their own browser.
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
