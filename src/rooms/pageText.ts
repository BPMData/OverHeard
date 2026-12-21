import { LANGUAGE_MAP } from '../constants';
import type { ConversationLanguage } from '../types';
import { SPANISH_TEXT } from './pageText.es';
import { PORTUGUESE_TEXT } from './pageText.pt';

/**
 * The student room's own words: buttons, labels and status messages. This is separate from the
 * caption language. Words in {braces} are filled in by the app; a translation must keep every one.
 * Teacher pages share some of these controls and always use English.
 *
 * Only Spanish and Portuguese for now. Each new language also needs its layout checked, and
 * right-to-left languages need more work first (see TODO.md).
 */
export const ENGLISH_TEXT = {
  // Each language names itself here: this is the button that switches the page to it
  pageInThisLanguage: 'Page in English',

  // Toolbar
  brandLabel: 'OverHeard — Go to main Columns page',
  brandTip: 'Back to OverHeard Columns view',
  room: 'Room {code}',
  myLanguage: 'My language',
  englishOnly: 'English only',
  translate: 'Translate',
  deviceFirst: 'On-device first',
  deviceFirstTip:
    'On-device first: this page translates on your device when it can. Otherwise it uses Google’s free online translator, which means the text is sent to Google.',
  onlyDevice: 'Only on this device',
  onlyDeviceUnsupported: 'Only on this device (needs a newer browser)',
  onlyDeviceTip:
    'Only on this device: this page never sends text to an online translator. Translations your teacher’s computer already made still show. Languages your device can’t translate stay untranslated.',
  downloadLanguage: 'Download language for this device',
  downloadLanguageSize: 'Download {language} for this device ({size})',
  dariIsApproximate: 'approximate: Iranian Persian, not Afghan Dari',
  downloadingLanguage: 'Downloading {language}… {percent}%',
  voice: 'Voice',
  settings: 'Settings',
  settingsTip: 'Choose default reader voices',
  readAloud: 'Read aloud',
  exportJson: 'Export JSON',
  exportFailed: 'Could not export the lecture.',
  saveToDrive: 'Save to Drive',
  saveToDriveTip: 'Save this lecture as a JSON file in your Google Drive',
  savedToDrive: 'Saved "{name}" to Google Drive.',
  openInDrive: 'Open in Drive',
  driveFailed: 'Could not save to Google Drive.',
  smallerText: 'Smaller text',
  largerText: 'Larger text',
  lightMode: 'Switch to light mode',
  darkMode: 'Switch to dark mode',
  reportProblem: 'Report a problem',
  reportProblemTip: 'Something not working? Tell us in a few short steps',
  leaveRoom: 'Leave room',

  // Reading aloud
  downloadingVoice: 'Downloading voice ({percent}%)…',
  loadingVoice: 'Loading voice…',
  pause: 'Pause',
  resume: 'Resume',
  stop: 'Stop',
  readingNow: 'Reading',
  readingPaused: 'Paused',
  readingLoading: 'Loading…',
  readLine: 'Read from #{row} in {language}',
  pauseLine: 'Pause reading #{row} in {language}',
  resumeLine: 'Resume reading #{row} in {language}',
  stopLine: 'Stop reading #{row} in {language}',
  readLineTip: 'Read aloud from here',
  pauseLineTip: 'Pause reading',
  resumeLineTip: 'Resume reading',
  stopLineTip: 'Stop reading',

  // Study buttons on each line: Google AI Mode in a new tab
  askAiContent: 'Ask AI: Content',
  askAiContentTip: 'Google AI asks you 3 questions about the ideas here. Opens a new tab.',
  askAiLanguage: 'Ask AI: Language',
  askAiLanguageTip: 'Google AI asks you 3 questions about the words and grammar here. Opens a new tab.',
  showAskAi: 'Show Ask AI buttons',
  showAskAiTip: 'Buttons on each line that open Google AI to quiz you. Untick to hide them.',

  // Guided tour: shown once on the first visit, again from Settings. The step text is Bryan's own
  // wording; keep his voice.
  tourName: 'Page tour',
  tourNext: 'Next',
  tourBack: 'Back',
  tourDone: 'Done',
  tourSkip: 'Skip',
  tourStep: 'Step {step}',
  tourReplay: 'Replay tour',
  tourReplayHint: 'See the short tour of this page again.',
  tourWelcomeTitle: 'Welcome!',
  tourWelcomeBody: 'Your teacher’s words show up on this page, in English and in the language you select.',
  tourLanguageTitle: 'Your language',
  tourLanguageBody: 'Choose the language you want to read.',
  tourReadTitle: 'Listen',
  tourReadBody:
    'Turn this on to hear the text read out loud, in your language of choice (if your teacher allows it), or in English any time.',
  tourAskAiTitle: 'Ask AI',
  tourAskAiBody:
    'Google AI asks you practice questions about the lesson. You decide if it asks you questions about the content itself or about the language of the lesson.',
  tourPasteTitle: 'Paste text',
  tourPasteBody:
    'Paste text (a reading, directions, etc.) from other sources directly into OverHeard. Get an immediate translation in a language of your choice, with the ability to hear the text read aloud (if your teacher enabled that option).',
  tourPopOutTitle: 'Pop-Out subtitles',
  tourPopOutBody: 'Keep OverHeard’s text on top of your screen while you work in other windows.',
  tourSaveTitle: 'Save',
  tourSaveBody: 'Save the lesson as a local file to always have it to read again later.',
  tourSettingsTitle: 'Settings',
  tourSettingsBody:
    'Choose the language of OverHeard’s own interface, default reader voices for every supported language, install language packs ahead of time, and control how OverHeard uses your device storage. Replay this very tour anytime from here!',
  tourPhoneSettingsBody: 'Your language, sound, text size and this tour are all in here.',
  tourOpenBody:
    'Load the save file of one of your teacher’s past lectures to read or listen to it again, or ask the AI for help with practice questions based on the lecture.',
  tourOpenTitle: 'Open a past lecture',
  tourPageLanguageBody:
    'Choose the language for the user interface settings on this web page. OverHeard tries to remember your choices for next time.',
  tourPageLanguageTitle: 'Page Interface Language',

  // Connection and lecture status
  help: 'Follow your teacher’s captions in your language. Pop them out to keep reading while you work.',
  connecting: 'Connecting to your teacher…',
  waitingForRoom: 'Waiting for your teacher to start room {code}…',
  // Limits a teacher can set on a student link
  limitListenEnglish:
    'Your teacher set this link to English listening. Captions can be in your language, but read aloud is in English.',
  limitEnglishOnly: 'Your teacher set this link to English only. Captions and read aloud are in English.',
  setByTeacher: 'Set by your teacher',
  waitingHint: 'This page joins automatically when your teacher starts. Keep it open.',
  stoppedChecking:
    'Room {code} isn’t open, so this page stopped checking for your teacher. Reload the page when class starts.',
  openSavedHint: 'Class over? Open the lecture file your teacher shared to read it here.',
  openSavedFile: 'Open lecture file',
  openSavedDrive: 'Open from Drive',
  openingFile: 'Opening…',
  openSavedFailed: 'Could not open that file. Choose an OverHeard lecture file (.json).',
  savedLectureStatus: 'Saved lecture: {name}. Not live.',
  closeSavedLecture: 'Close file',
  classLiveNow: 'Your class is live now.',
  goToLiveClass: 'Go to the live class',
  connectionLost: 'Connection lost. Reconnecting…',
  streamUnreadable: 'Could not read the lecture stream. Rejoin the room.',
  updateUnreadable: 'Could not read the lecture update. Rejoin the room.',
  lectureEnded: 'This lecture has ended.',
  teacherDisconnected: 'Teacher disconnected. Waiting for them to reconnect…',
  lectureLive: 'Connected · Lecture live',
  lecturePaused: 'Connected · Teacher paused',
  teacherSpeaking: 'Teacher is speaking · Live captions',
  waitingToResume: 'Waiting for teacher to resume',

  // Translation status
  needsOnline:
    '{language}: “Only on this device” can’t translate this language here. Lines your teacher’s computer already translated still show; the rest stay untranslated. Choose On-device first to translate them online.',
  needsOnlineTip:
    '{language} can’t be translated on this device alone, so it stays untranslated on this screen. Choose On-device first or an online translator to translate it.',
  retryTranslations: 'Retry unavailable translations',
  lastTranslation: 'Last translation: {translator}',
  byThisDevice: 'this device',
  byThisDeviceTip:
    'Translated on this device, by Chrome or by Firefox Translations (Bergamot). The text did not leave this computer.',
  byGoogleFree: 'Google, free',
  byGoogleFreeTip: 'Translated online by Google’s free translator. The text was sent to Google.',
  byGoogleCloud: 'Google Cloud, paid',
  byGoogleCloudTip: 'Translated online by Google Cloud Translation, which costs money. The text was sent to Google.',

  // Join form
  roomCodeLabel: 'Room code to join',
  roomCodePlaceholder: 'Student room code',
  joinRoom: 'Join room',
  roomCodeNotAllowed: 'Room codes can’t have {characters}. Use only letters, numbers, - and _.',
  roomCodeSpaces: 'spaces',
  roomCodeLength: 'Room codes have 3 to 40 characters. This one has {length}.',
  roomCodeStart: 'Room codes start with a letter or a number.',
  roomCodeReserved: '“{code}” is not a room code. Check the code your teacher gave you.',

  // Transcript
  transcript: 'Lecture transcript',
  english: 'English',
  englishSource: 'en-US · Teacher',
  englishTranslatedFrom: 'Translated from {language}',
  noCaptionsYet: 'Waiting for your teacher. Captions will appear here as the lecture begins.',
  speakingLive: 'Speaking live…',
  translating: 'Translating…',
  edited: 'edited',
  editedTip: 'Your teacher corrected this line after it was spoken',
  translationUnavailable: 'translation unavailable',
  summaryLabel: 'Lecture summary',
  summaryNotSaid: 'Written by AI from the transcript. Not said in class.',
  aside: 'Aside: {label}',
  asideLines: '{count} lines, not part of the lesson',
  showAside: 'Show the aside about {label}',
  hideAside: 'Hide the aside about {label}',
  jumpToLatest: 'Jump to latest',

  // Pop-out window
  popOut: 'Pop out lecture',
  closePopOut: 'Close pop-out',
  popOutTip: 'Open an always-on-top caption window that floats over slides and other apps',
  popOutUnsupported:
    'Floating captions are unavailable in this browser. Keep this lecture tab open beside your schoolwork.',
  popOutFailed: 'Could not open floating captions. Open the room in a full browser tab and try again.',
  linesToShow: 'Lines to show',
  tooManyLines: 'Up to {count} lines — hide one first',
  hideLine: 'Hide {language}',
  showLine: 'Show {language}',
  sideBySide: 'Side by side',
  sideBySideOff: 'Side by side columns',
  sideBySideOn: 'Side by side columns (switch to stacked)',
  stackLinesTip: 'Stack caption lines vertically',
  sideBySideTip: 'Arrange caption lines side by side',
  decreaseFont: 'Decrease font size',
  increaseFont: 'Increase font size',
  returnToPage: 'Return to main window',
  listeningForTeacher: 'Listening for teacher speech…',
  waitingForCaptions: 'Waiting for lecture captions…',
  translationAppearsHere: '{language} translation appears here as sentences complete',

  // Phone layout
  joining: 'Joining…',
  lectureCaptions: 'Lecture captions',
  waitingForTeacher: 'Waiting for your teacher.',
  captionsAppearIn: 'Captions appear here in {language}.',
  readingAloud: 'Reading aloud',
  phoneTip: 'Pinch to change the text size · ⚙ for language and sound · tap a line to hear it',
  ok: 'OK',
  closeSettings: 'Close settings',
  closeMyLanguage: 'Close my language',
  languageSection: 'Language',
  showEnglishToo: 'Show the English too',
  textSection: 'Text',
  soundSection: 'Sound',
  roomSection: 'Room',
  useFullLayout: 'Use the full layout on this phone',
  phoneLayout: 'Phone layout',
  phoneLayoutTip: 'Go back to the simple captions layout for phones',
  lineUnavailable: 'Translation unavailable',
  latest: 'Latest',

  // Paste text to translate (translates on this device only)
  pasteText: 'Paste text',
  pasteTextTip: 'Paste text to translate and read aloud. Translates on this device only.',
  pasteTitle: 'Paste text to translate',
  pasteBack: 'Back',
  pasteFrom: 'From',
  pasteTo: 'To',
  pasteTranslate: 'Translate',
  pasteShowRows: 'Show paragraphs',
  pasteClear: 'Clear',
  pasteDeviceOnly: 'Translates on this device only. Nothing you paste is sent to a translation service.',
  pastePlaceholder: 'Paste or type text here',
  pasteCount: '{count} / {max} characters',
  pasteDownloading: 'Downloading the {language} translator… {percent}%',
  pasteDownloadingWait: 'Downloading the {language} translator…',
  pasteTranslating: 'Translating {done} of {total}…',
  pasteNoDevice:
    'This device can’t translate {from} to {to} by itself, and this tool never uses an online translator. Try another language or a newer browser.',
  pasteFailed: 'Translation stopped. Try again.',
  pasteReadFrom: 'Read from #{row} in {language}',
  pasteSaveMp3: 'Save {language} as MP3',
  pasteSavingMp3: 'Making the MP3… {done} of {total}',
  pasteNoMp3Voice: 'Pick a voice other than the browser voice to save {language} as a file',
  pasteCopy: 'Copy',
  pasteCopied: 'Copied',
  pasteCopyTip: 'Copy all the {language} text',
  pasteCopyFailed: 'Could not copy. Select the text and copy it yourself.',
  pasteTranslation: '{language} translation',
  pasteMp3Failed: 'The MP3 could not be made. Try again.',
};

export type PageTextKey = keyof typeof ENGLISH_TEXT;
export type PageStrings = Record<PageTextKey, string>;
type Values = Record<string, string | number>;

export type TranslatedPageLanguage = 'es' | 'pt';
export type PageLanguage = 'en' | TranslatedPageLanguage;

export type PageTranslations = Record<TranslatedPageLanguage, Partial<PageStrings>>;

/** Written by AI and not checked by a fluent speaker. The owner chose to offer them anyway. */
export const PAGE_TRANSLATIONS: PageTranslations = { es: SPANISH_TEXT, pt: PORTUGUESE_TEXT };

const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join();

/** Lines that are missing, blank, or have lost or gained a {placeholder}. */
export function incompleteKeys(strings: Partial<PageStrings>): PageTextKey[] {
  return (Object.keys(ENGLISH_TEXT) as PageTextKey[]).filter((key) => {
    const value = strings[key];
    return !value?.trim() || placeholders(value) !== placeholders(ENGLISH_TEXT[key]);
  });
}

/** Whether students can switch the page to this language: only when every line is ready. */
export function isPageLanguageOffered(
  lang: ConversationLanguage,
  translations: PageTranslations = PAGE_TRANSLATIONS
): lang is PageLanguage {
  if (lang === 'en') return true;
  return (lang === 'es' || lang === 'pt') && incompleteKeys(translations[lang]).length === 0;
}

export interface PageText {
  lang: PageLanguage;
  t: (key: PageTextKey, values?: Values) => string;
  /** A language's name: in English on the English page, otherwise in that language itself */
  languageName: (code: ConversationLanguage) => string;
}

export function pageTextFor(lang: PageLanguage, translations: PageTranslations = PAGE_TRANSLATIONS): PageText {
  const strings: PageStrings = { ...ENGLISH_TEXT };
  if (lang !== 'en') {
    for (const [key, value] of Object.entries(translations[lang])) {
      if (value?.trim()) strings[key as PageTextKey] = value;
    }
  }
  const t: PageText['t'] = (key, values = {}) =>
    strings[key].replace(/\{(\w+)\}/g, (match, name: string) => (name in values ? String(values[name]) : match));
  return {
    lang,
    t,
    languageName: (code) =>
      code === 'en' ? t('english') : lang === 'en' ? LANGUAGE_MAP[code].name : LANGUAGE_MAP[code].nativeName,
  };
}

/** What shared controls use unless the student page passes something else. */
export const ENGLISH_PAGE = pageTextFor('en');
