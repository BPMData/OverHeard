import type { TourStep } from './GuidedTour';

/** Where a teacher tour step is: the caption views, or one of the two workspaces */
export type TeacherTourView = 'columns' | 'lecture' | 'conversation';

const where = (text: string) => <p>{text}</p>;

/**
 * The teacher tour on a computer or tablet. It starts in Columns, visits Lecture and Conversation,
 * and the page goes back to where it was when the tour ends.
 */
export const TEACHER_TOUR_STEPS: TourStep<TeacherTourView>[] = [
  {
    id: 'welcome',
    view: 'columns',
    title: 'Welcome to OverHeard',
    body: (
      <>
        <p>OverHeard turns what you say into live captions, translated for your students.</p>
        <p>This short tour points out the main buttons. Nothing changes while it runs.</p>
      </>
    ),
  },
  {
    id: 'listen',
    view: 'columns',
    target: 'listen',
    title: 'Start listening',
    body: where(
      'Click this, or press the Space bar, and talk. Your words appear in English with the translations beside them.'
    ),
  },
  {
    id: 'languages',
    view: 'columns',
    target: 'languages',
    title: 'Pick languages',
    body: where('Choose up to 3 languages to translate into. Columns can also show English only.'),
  },
  {
    id: 'views',
    view: 'columns',
    target: 'views',
    title: 'Three ways to show captions',
    body: (
      <ul>
        <li>
          <strong>Columns:</strong> each language side by side, for the projector.
        </li>
        <li>
          <strong>Subtitle:</strong> one language in a strip at the bottom.
        </li>
        <li>
          <strong>Lecture/Conversation:</strong> a running transcript and student rooms, or a 1-on-1 talk.
        </li>
      </ul>
    ),
  },
  {
    id: 'pop-out',
    view: 'columns',
    target: 'pop-out',
    title: 'Pop out captions',
    body: where('Opens a small caption window that stays on top of your slides, PDFs and other apps.'),
  },
  {
    id: 'paste',
    view: 'columns',
    target: 'paste',
    title: 'Paste text',
    body: where(
      'Paste a reading or the directions for an assignment. You get the translation beside it, ready to read aloud or copy.'
    ),
  },
  {
    id: 'file',
    view: 'columns',
    target: 'file',
    title: 'Save and open',
    body: where(
      'Export or import a transcript as a JSON file, or save it to and open it from Google Drive. No account is needed for JSON files.'
    ),
  },
  {
    id: 'lecture',
    view: 'lecture',
    target: 'start-lecture',
    title: 'Lecture',
    body: where(
      'Lecture keeps a timestamped transcript of the whole lesson. Start lecture begins listening. Click a line to fix a misheard word.'
    ),
  },
  {
    id: 'student-room',
    view: 'lecture',
    target: ['create-room', 'room-controls'],
    title: 'Student room',
    body: (
      <>
        <p>
          Open a room and students follow along on their own Chromebooks or phones, in their own language. Use the same
          room name each class so the link you posted keeps working.
        </p>
        <p>Once it's open, Student links makes a link for each level of support:</p>
        <ul>
          <li>
            <strong>-esl1:</strong> full audio and text translations
          </li>
          <li>
            <strong>-esl2:</strong> English audio with text translations
          </li>
          <li>
            <strong>-esl3:</strong> English only
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'lecture-file',
    view: 'lecture',
    title: 'After class',
    body: where(
      'When a long lecture ends, OverHeard offers to add a short AI summary at the top and save it to Drive. Students can open that file later from their link.'
    ),
  },
  {
    id: 'conversation',
    view: 'conversation',
    target: 'conversation-mode',
    title: 'Conversation',
    body: where(
      'For a 1-on-1 talk, like a parent meeting: each person speaks their own language and reads the other’s words translated.'
    ),
  },
  {
    id: 'face-to-face',
    view: 'conversation',
    target: 'face-to-face',
    title: 'Face to face',
    body: where(
      'Tablet flat on the table between you? This turns the far half upside down so each person reads their own side.'
    ),
  },
  {
    id: 'help',
    view: 'conversation',
    target: 'help',
    title: 'Help is always here',
    body: where('The ? button opens the full guide. Replay this tour anytime from the guide or from Settings.'),
  },
];

/** The phone layout has one big button and a settings sheet, so its tour is short. */
export const PHONE_TEACHER_TOUR_STEPS: TourStep<TeacherTourView>[] = [
  {
    view: 'columns',
    id: 'welcome',
    title: 'Welcome to OverHeard',
    body: where('OverHeard turns what you say into live captions in another language. Here are the 4 things to know.'),
  },
  {
    view: 'columns',
    id: 'phone-language',
    target: 'phone-languages',
    title: 'Pick a language',
    body: where('Your words are translated into this language. Tap it to pick another one.'),
  },
  {
    view: 'columns',
    id: 'phone-mic',
    target: 'phone-mic',
    title: 'Tap to talk',
    body: where('Tap the big button to start or stop. Press and hold it to switch to Lecture or Convo.'),
  },
  {
    view: 'columns',
    id: 'phone-paste',
    target: 'paste',
    title: 'Paste text',
    body: where('Paste any text to translate it and read it aloud.'),
  },
  {
    view: 'columns',
    id: 'phone-settings',
    target: 'phone-settings',
    title: 'Settings and more',
    body: where('Text size, dark mode, saving, help, and Replay tour are all in here.'),
  },
];
