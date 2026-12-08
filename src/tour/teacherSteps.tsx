import { Link2 } from 'lucide-react';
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
    title: ui('teacherSteps.welcomeToOverheard'),
    body: (
      <>
        <p>{ui('teacherSteps.welcomeBody')}</p>
        <p>{ui('teacherSteps.welcomeTourNote')}</p>
      </>
    ),
  },
  {
    id: 'listen',
    view: 'columns',
    target: 'listen',
    title: ui('teacherSteps.listenTitle'),
    body: where(ui('teacherSteps.clickThisButtonOrPress')),
  },
  {
    id: 'languages',
    view: 'columns',
    target: 'languages',
    title: ui('teacherSteps.pickLanguagesForTranslation'),
    body: where(ui('teacherSteps.chooseUpToThreeLanguages')),
  },
  {
    id: 'views',
    view: 'columns',
    target: 'views',
    title: ui('teacherSteps.viewsTitle'),
    body: (
      <ul>
        <li>{uiRich('teacherSteps.viewsColumns', {}, [<strong>{null}</strong>])}</li>
        <li>{uiRich('teacherSteps.viewsLectureConversation', {}, [<strong>{null}</strong>])}</li>
      </ul>
    ),
  },
  {
    id: 'pop-out',
    view: 'columns',
    target: 'pop-out',
    title: ui('teacherSteps.popOutTitle'),
    body: where(ui('teacherSteps.popOutUpToThreeLanguages')),
  },
  {
    id: 'settings',
    view: 'columns',
    target: 'settings',
    title: ui('teacherSteps.settingsTitle'),
    body: where(ui('teacherSteps.settingsBody')),
  },
  {
    id: 'paste',
    view: 'columns',
    target: 'paste',
    title: ui('teacherSteps.pasteTitle'),
    body: where(ui('teacherSteps.pasteTextFromOtherSources')),
  },
  {
    id: 'file',
    view: 'columns',
    target: 'file',
    title: ui('teacherSteps.saveAndOpen'),
    body: where(ui('teacherSteps.saveALectureTranscript')),
  },
  {
    id: 'lecture',
    view: 'lecture',
    target: 'start-lecture',
    title: ui('teacherSteps.lectureTitle'),
    body: where(ui('teacherSteps.createATimestampedTranscript')),
  },
  {
    id: 'student-room',
    view: 'lecture',
    target: ['create-room', 'room-controls'],
    title: ui('teacherSteps.studentRooms'),
    body: (
      <>
        <p>{ui('teacherSteps.createARoomToAllow')}</p>
        <p>
          {uiRich('teacherSteps.youCanAlsoCreateStudentRooms', {}, [
            <Link2 className="oh-tour-inline-icon" aria-hidden="true" />,
          ])}
        </p>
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
    body: where(ui('teacherSteps.whenALongLectureEnds')),
  },
  {
    id: 'conversation',
    view: 'conversation',
    target: 'conversation-mode',
    title: ui('teacherSteps.conversationTitle'),
    body: where(ui('teacherSteps.theModeToFacilitate')),
  },
  {
    id: 'face-to-face',
    view: 'conversation',
    target: 'face-to-face',
    title: ui('teacherSteps.faceToFaceView'),
    body: where(ui('teacherSteps.isThereATabletOrScreen')),
  },
  {
    id: 'help',
    view: 'conversation',
    target: 'help',
    title: ui('teacherSteps.helpIsAllYouNeed'),
    body: where(ui('teacherSteps.thisButtonAvailableFromAll')),
  },
];

/**
 * The phone layout has one big button and a settings sheet, so its tour is short. It reuses Bryan's
 * desktop wording, trimmed where a phone works differently (one language, a tap, no Space bar).
 */
export const phoneTeacherTourSteps = (): TourStep<TeacherTourView>[] => [
  {
    view: 'columns',
    id: 'welcome',
    title: ui('teacherSteps.welcomeToOverheard'),
    body: (
      <>
        <p>{ui('teacherSteps.welcomeBody')}</p>
        <p>{ui('teacherSteps.welcomeTourNote')}</p>
      </>
    ),
  },
  {
    view: 'columns',
    id: 'phone-language',
    target: 'phone-languages',
    title: ui('teacherSteps.pickALanguageForTranslation'),
    body: where(ui('teacherSteps.chooseALanguageForLiveTranslation')),
  },
  {
    view: 'columns',
    id: 'phone-mic',
    target: 'phone-mic',
    title: ui('teacherSteps.listenTitle'),
    body: where(ui('teacherSteps.tapThisButtonAndStartTalking')),
  },
  {
    view: 'columns',
    id: 'phone-paste',
    target: 'paste',
    title: ui('teacherSteps.pasteTitle'),
    body: where(ui('teacherSteps.pasteTextFromOtherSources')),
  },
  {
    view: 'columns',
    id: 'phone-settings',
    target: 'phone-settings',
    title: ui('teacherSteps.settingsTitle'),
    body: (
      <>
        <p>{ui('teacherSteps.settingsBody')}</p>
        <p>{ui('teacherSteps.replayThisTourAnytime')}</p>
      </>
    ),
  },
];
