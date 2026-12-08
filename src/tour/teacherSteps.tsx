import type { TourStep } from './GuidedTour';
import { ui, uiRich } from '../i18n/ui';

/** Where a teacher tour step is: the caption views, or one of the two workspaces */
export type TeacherTourView = 'columns' | 'lecture' | 'conversation';

const where = (text: string) => <p>{text}</p>;

/**
 * The teacher tour on a computer or tablet. It starts in Columns, visits Lecture and Conversation,
 * and the page goes back to where it was when the tour ends.
 */
export const teacherTourSteps = (): TourStep<TeacherTourView>[] => [
  {
    id: 'welcome',
    view: 'columns',
    title: ui('teacherSteps.welcomeTitle'),
    body: (
      <>
        <p>{ui('teacherSteps.overheardTurnsWhatYouSay')}</p>
        <p>{ui('teacherSteps.thisShortTourPointsOut')}</p>
      </>
    ),
  },
  {
    id: 'listen',
    view: 'columns',
    target: 'listen',
    title: ui('teacherSteps.listenTitle'),
    body: where(ui('teacherSteps.listenBody')),
  },
  {
    id: 'languages',
    view: 'columns',
    target: 'languages',
    title: ui('teacherSteps.languagesTitle'),
    body: where(ui('teacherSteps.languagesBody')),
  },
  {
    id: 'views',
    view: 'columns',
    target: 'views',
    title: ui('teacherSteps.viewsTitle'),
    body: (
      <ul>
        <li>{uiRich('teacherSteps.columnsEachLanguageSideBy', {}, [<strong>{null}</strong>])}</li>
        <li>{uiRich('teacherSteps.subtitleOneLanguageInA', {}, [<strong>{null}</strong>])}</li>
        <li>{uiRich('teacherSteps.lectureConversationARunningTranscript', {}, [<strong>{null}</strong>])}</li>
      </ul>
    ),
  },
  {
    id: 'pop-out',
    view: 'columns',
    target: 'pop-out',
    title: ui('teacherSteps.popOutTitle'),
    body: where(ui('teacherSteps.popOutBody')),
  },
  {
    id: 'paste',
    view: 'columns',
    target: 'paste',
    title: ui('teacherSteps.pasteTitle'),
    body: where(ui('teacherSteps.pasteBody')),
  },
  {
    id: 'file',
    view: 'columns',
    target: 'file',
    title: ui('teacherSteps.fileTitle'),
    body: where(ui('teacherSteps.fileBody')),
  },
  {
    id: 'lecture',
    view: 'lecture',
    target: 'start-lecture',
    title: ui('teacherSteps.lectureTitle'),
    body: where(ui('teacherSteps.lectureBody')),
  },
  {
    id: 'student-room',
    view: 'lecture',
    target: ['create-room', 'room-controls'],
    title: ui('teacherSteps.studentRoomTitle'),
    body: (
      <>
        <p>{ui('teacherSteps.openARoomAndStudents')}</p>
        <p>{ui('teacherSteps.onceItOpenStudentLinks')}</p>
        <ul>
          <li>{uiRich('teacherSteps.esl1FullAudioAndText', {}, [<strong>{null}</strong>])}</li>
          <li>{uiRich('teacherSteps.esl2EnglishAudioWithText', {}, [<strong>{null}</strong>])}</li>
          <li>{uiRich('teacherSteps.esl3EnglishOnly', {}, [<strong>{null}</strong>])}</li>
        </ul>
      </>
    ),
  },
  {
    id: 'lecture-file',
    view: 'lecture',
    title: ui('teacherSteps.lectureFileTitle'),
    body: where(ui('teacherSteps.lectureFileBody')),
  },
  {
    id: 'conversation',
    view: 'conversation',
    target: 'conversation-mode',
    title: ui('teacherSteps.conversationTitle'),
    body: where(ui('teacherSteps.conversationBody')),
  },
  {
    id: 'face-to-face',
    view: 'conversation',
    target: 'face-to-face',
    title: ui('teacherSteps.faceToFaceTitle'),
    body: where(ui('teacherSteps.faceToFaceBody')),
  },
  {
    id: 'help',
    view: 'conversation',
    target: 'help',
    title: ui('teacherSteps.helpTitle'),
    body: where(ui('teacherSteps.helpBody')),
  },
];

/** The phone layout has one big button and a settings sheet, so its tour is short. */
export const phoneTeacherTourSteps = (): TourStep<TeacherTourView>[] => [
  {
    view: 'columns',
    id: 'welcome',
    title: ui('teacherSteps.phoneWelcomeTitle'),
    body: where(ui('teacherSteps.phoneWelcomeBody')),
  },
  {
    view: 'columns',
    id: 'phone-language',
    target: 'phone-languages',
    title: ui('teacherSteps.phoneLanguageTitle'),
    body: where(ui('teacherSteps.phoneLanguageBody')),
  },
  {
    view: 'columns',
    id: 'phone-mic',
    target: 'phone-mic',
    title: ui('teacherSteps.phoneMicTitle'),
    body: where(ui('teacherSteps.phoneMicBody')),
  },
  {
    view: 'columns',
    id: 'phone-paste',
    target: 'paste',
    title: ui('teacherSteps.phonePasteTitle'),
    body: where(ui('teacherSteps.phonePasteBody')),
  },
  {
    view: 'columns',
    id: 'phone-settings',
    target: 'phone-settings',
    title: ui('teacherSteps.phoneSettingsTitle'),
    body: where(ui('teacherSteps.phoneSettingsBody')),
  },
];
