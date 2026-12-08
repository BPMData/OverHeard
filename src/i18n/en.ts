/**
 * The teacher page's words in English, grouped by the file that shows them. See ui.ts for how
 * {placeholders}, <0>tags</0> and .one/.other plural lines work.
 */
export const ENGLISH_UI = {
  // rooms/useTeacherRoom.ts
  'useTeacherRoom.theOverheardServerIsTemporarily':
    'The OverHeard server is temporarily busy or restarting. Please try again in a moment.',
  'useTeacherRoom.youAppearToBeOffline': 'You appear to be offline. Reconnect to the internet and try again.',
  'useTeacherRoom.theServerTookTooLong':
    'The server took too long to respond. Please check your connection and try again.',
  'useTeacherRoom.couldNotReachTheOverheard':
    'Could not reach the OverHeard server. Check your internet connection or refresh the page, then try again.',
  'useTeacherRoom.use340LettersNumbersOr': 'Use 3–40 letters, numbers, or hyphens for the link code.',
  'useTeacherRoom.couldNotAddTheStudent': 'Could not add the student link.',
  'useTeacherRoom.couldNotRemoveTheStudent': 'Could not remove the student link.',
  'useTeacherRoom.sharingLive': 'Sharing live',
  'useTeacherRoom.thisRoomIsNoLonger': 'This room is no longer available.',
  'useTeacherRoom.connectionInterruptedRetrying': 'Connection interrupted — retrying…',
  'useTeacherRoom.connectionInterruptedRetryingAttemptLength':
    'Connection interrupted — retrying ({attempt}/{length})…',
  'useTeacherRoom.enterTheRoomCodeYou': 'Enter the room code you want to rejoin.',
  'useTeacherRoom.enterTheRoomPin420': 'Enter the room PIN (4–20 characters).',
  'useTeacherRoom.rejoining': 'Rejoining…',
  'useTeacherRoom.thatRoomCodeIsAlready':
    'That room code is already in use with a different PIN. Enter its PIN or choose another code.',
  'useTeacherRoom.couldNotRejoinRoom': 'Could not rejoin room.',
  'useTeacherRoom.enterARoomPin420': 'Enter a room PIN (4–20 characters) so you can rejoin if disconnected.',
  'useTeacherRoom.connecting': 'Connecting…',
  'useTeacherRoom.couldNotCreateRoom': 'Could not create room.',
  'useTeacherRoom.roomCodeEndedJoinedValue': 'Room {code} ended. {joined} {value} joined; most at once: {peak}.',
  'useTeacherRoom.couldNotEndRoom': 'Could not end room.',

  // rooms/roomHistory.ts
  'roomHistory.justNow': 'Just now',
  'roomHistory.minsMAgo': '{mins}m ago',
  'roomHistory.hoursHAgo': '{hours}h ago',
  'roomHistory.daysDAgo': '{days}d ago',

  // summary/useLectureSummary.ts
  'useLectureSummary.couldntMakeTheSummary': 'Couldn’t make the summary.',

  // speech/useCaptionSpeech.ts
  'useCaptionSpeech.reconnectingSpeechService': 'Reconnecting speech service…',
  'useCaptionSpeech.speechServiceUnavailableRetrying': 'Speech service unavailable — retrying…',
  'useCaptionSpeech.onDeviceSpeechNotAvailable': 'On-device speech not available here — using Google’s speech service.',

  // pip/usePipWindow.ts
  'usePipWindow.floatingPictureInPictureRequires':
    'Floating Picture-in-Picture requires desktop Chrome or Edge. Use Subtitle Mode or tile windows side-by-side.',
  'usePipWindow.overheardLiveCaptions': 'OverHeard — Live Captions',
  'usePipWindow.popOutWindowsAreBlocked':
    'Pop-out windows are blocked inside embedded preview frames. Click "Open Full Tab" in the top banner to pop out captions over slides.',
  'usePipWindow.couldNotOpenFloatingWindow':
    'Could not open floating window. Try Subtitle Mode at the bottom of the screen.',

  // conversation/useLectureSpeech.ts
  'useLectureSpeech.speechRecognitionIsUnavailableIn':
    'Speech recognition is unavailable in this browser. You can type a line below.',
  'useLectureSpeech.microphonePermissionIsRequiredYou': 'Microphone permission is required. You can type a line below.',
  'useLectureSpeech.reconnectingSpeechService': 'Reconnecting speech service…',
  'useLectureSpeech.speechServiceUnavailableRetrying': 'Speech service unavailable — retrying…',

  // conversation/useTwoWayWorkspace.ts
  'useTwoWayWorkspace.speechRecognitionDoesnTSupport':
    "Speech recognition doesn't support {value} in this browser. You can type a message below.",
  'useTwoWayWorkspace.couldNotImportJson': 'Could not import JSON.',

  // conversation/useConversationSpeech.ts
  'useConversationSpeech.speechRecognitionIsUnavailableIn':
    'Speech recognition is unavailable in this browser. You can type a message.',
  'useConversationSpeech.microphonePermissionIsRequiredYou':
    'Microphone permission is required. You can type a message.',
  'useConversationSpeech.speechRecognitionDoesnTSupport': "Speech recognition doesn't support {lang} in this browser.",
  'useConversationSpeech.microphoneIsUnavailableOrIn':
    'Microphone is unavailable or in use by another app. You can type a message.',
  'useConversationSpeech.reconnectingSpeechService': 'Reconnecting speech service…',

  // lib/googleDrive.ts
  'googleDrive.googleDriveRequestFailed': 'Google Drive request failed.',
  'googleDrive.googleSignInWasCancelled': 'Google sign-in was cancelled before finishing.',
  'googleDrive.yourBrowserBlockedTheGoogle':
    'Your browser blocked the Google sign-in popup. Allow popups for this site and try again.',
  'googleDrive.googleDriveAccessWasDenied':
    'Google Drive access was denied. Approve file access in the Google prompt to continue.',
  'googleDrive.yourSchoolOrOrganizationAdministrator':
    'Your school or organization administrator has not approved this app for Google Drive yet.',
  'googleDrive.thisSiteUrlIsNot': 'This site URL is not authorized in the Google Cloud OAuth settings yet.',
  'googleDrive.googleAccount': 'Google Account',
  'googleDrive.openAnOverheardLectureJson': 'Open an OverHeard lecture JSON from Google Drive',

  // packProgress.ts
  'packProgress.english': 'English',
  'packProgress.englishSpeech': 'English speech',
  'packProgress.languagenameSpeech': '{languageName} speech',
  'packProgress.languagenameLanguagename2Translation': '{languageName} → {languageName2} translation',
  'packProgress.languagenameTranslation': '{languageName} translation',

  // translation/packStorage.ts
  'packStorage.chromeLanguagePacks': 'Chrome language packs',
  'packStorage.englishName': 'English ↔ {name}',

  // translation/useLanguagesNeedingOnline.ts
  'useLanguagesNeedingOnline.namesValueOnlineTranslation': '⚠ {names}: {value} online translation',
};
