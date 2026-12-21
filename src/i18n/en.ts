/**
 * The teacher page's words in English, grouped by the file that shows them. See ui.ts for how
 * {placeholders}, <0>tags</0> and .one/.other plural lines work.
 */
export const ENGLISH_UI = {
  // app/AppBanners.tsx
  'appBanners.onIpadOrIphoneOpen':
    "<0>On iPad or iPhone, open OverHeard in Safari.</0> Other browsers there (Chrome included) can't hear speech.",
  'appBanners.speechRecognitionIsOffOn': 'Speech recognition is off on this device.',
  'appBanners.browserCompatibilityNoticeOverheardIs':
    '<0>Browser Compatibility Notice:</0> OverHeard is designed for <1>Google Chrome</1> or <2>Microsoft Edge</2> using the Web Speech API.',
  'appBanners.openFullTab': 'Open Full Tab',
  'appBanners.dismiss': 'Dismiss',
  'appBanners.openInDrive': 'Open in Drive',
  'appBanners.speechRecognitionNotAvailable':
    'SpeechRecognition is not available in this browser — use the Silent Test Bar below or open in Chrome/Edge.',

  // app/AppleSpeechHelp.tsx
  'appleSpeechHelp.inSafariTurnOnDictation':
    "In Safari, turn on <0>Dictation</0>: Settings → General → Keyboard → <1>Enable Dictation</1>. If speech still isn't heard, also turn on <2>Siri</2> (Settings → Siri, or Apple Intelligence & Siri). Then allow the microphone: tap <3>aA</3> in Safari's address bar → Website Settings → <4>Microphone</4> → Allow, and reload the page.",

  // app/PermissionBanner.tsx
  'permissionBanner.microphoneUnavailableOnThisAddress':
    '<0>Microphone unavailable on this address:</0> browsers only allow the microphone on <1>https://</1> pages (or localhost). Open OverHeard from its https link instead of {origin}.',
  'permissionBanner.speechIsBlockedOnThis': 'Speech is blocked on this iPad or iPhone.',
  'permissionBanner.startConversation': 'Start conversation',
  'permissionBanner.startListening': 'Start Listening',
  'permissionBanner.microphonePermissionBlockedTheBrowser':
    "<0>Microphone Permission Blocked:</0> the browser didn't allow the microphone. On a computer, click the tune/lock icon in the address bar and set <1>Microphone</1> to <2>Allow</2>. On Android, tap the tune/lock icon → <3>Permissions</3> → <4>Microphone</4> → Allow (in the installed app: long-press its icon → App info → Permissions). If Chrome itself lacks mic access, enable it in Android Settings → Apps → Chrome → Permissions.",
  'permissionBanner.noteMicrophonesAreOftenBlocked':
    '(Note: Microphones are often blocked inside embedded preview panes — open OverHeard in a full browser tab.)',
  'permissionBanner.openFullTab': 'Open Full Tab',
  'permissionBanner.thenPressAgain': 'Then press <0>{button}</0> again.',

  // captionColors.tsx
  'captionColors.correctedAfterItWasSpoken': 'Corrected after it was spoken',

  // captions/BringOverOffer.tsx
  'bringOverOffer.bringOverWhatYouSaid': 'Bring over what you said',
  'bringOverOffer.bringOverWhatISaid': 'Bring over what I said',
  'bringOverOffer.noThanks': 'No thanks',
  'bringOverOffer.youSaidLines.one': 'You said {count} line before switching to Lecture.',
  'bringOverOffer.youSaidLines.other': 'You said {count} lines before switching to Lecture.',

  // captions/ColumnsView.tsx
  'columnsView.englishCaptions': 'English Captions',
  'columnsView.english': 'English',
  'columnsView.enUsTeacher': 'en-US · Teacher',
  'columnsView.previousLine': 'Previous line',
  'columnsView.noPrecedingSentenceYet': 'No preceding sentence yet',
  'columnsView.listeningSpeakNaturallyInEnglish': 'Listening… speak naturally in English.',
  'columnsView.pressStartListeningOrSpacebar': 'Press Start Listening (or Spacebar) to begin live classroom captions.',
  'columnsView.wantToTestSilentlyFirst':
    'Want to test silently first? Click <0>Test Input</0> in the top bar to try sample Science, Math, or History sentences.',
  'columnsView.speakingLive': 'Speaking live…',
  'columnsView.nameTranslation': '{name} Translation',
  'columnsView.rtl': 'RTL',
  'columnsView.stopReadingNameTranslation': 'Stop reading {name} translation',
  'columnsView.readNameTranslationAloud': 'Read {name} translation aloud',
  'columnsView.stopReading': 'Stop reading',
  'columnsView.translationAppearsHereAfterA': 'Translation appears here after a sentence finishes',
  'columnsView.loading': 'Loading…',
  'columnsView.stop': 'Stop',
  'columnsView.play': 'Play',
  'columnsView.translationUnavailable': 'translation unavailable',
  'columnsView.translating': 'Translating…',
  'columnsView.nameTranslationWillAppearHere': '{name} translation will appear here as each sentence completes.',

  // captions/TestInputBar.tsx
  'testInputBar.typeAnEnglishClassroomSentence': 'Type an English classroom sentence to test translation silently…',
  'testInputBar.translate': 'Translate',
  'testInputBar.samples': 'Samples:',
  'testInputBar.send5RapidSentencesTo':
    'Send 5 rapid sentences to test concurrent in-order rendering and the >4 in-flight backlog guard',
  'testInputBar.fastBurst5x': 'Fast Burst (5x)',

  // components/AboutModal.tsx
  'aboutModal.howToUseOverheardGuide': 'How to Use OverHeard — Guide & FAQ',
  'aboutModal.partOfTheFamily': 'Part of the family:',
  'aboutModal.closeGuideDialog': 'Close guide dialog',
  'aboutModal.quickStart': 'Quick Start',
  'aboutModal.views': 'Views',
  'aboutModal.studentRooms': 'Student Rooms',
  'aboutModal.whatStudentsSee': 'What Students See',
  'aboutModal.shortcutsFloatingWindow': 'Shortcuts & Floating Window',
  'aboutModal.voicesSaves': 'Voices & Saves',
  'aboutModal.faqPrivacy': 'FAQ & Privacy',
  'aboutModal.runningInsideAnEmbeddedFrame':
    'Running inside an embedded frame? Open OverHeard in a full Chrome tab for the smoothest microphone and Picture-in-Picture experience.',
  'aboutModal.openFullTab': 'Open Full Tab',
  'aboutModal.newToOverheardTheTour':
    'New to OverHeard? The tour points at each main button and switches views for you. It takes about a minute.',
  'aboutModal.takeTheTour': 'Take the tour',
  'aboutModal.quickStart30Seconds': 'Quick Start (30 Seconds)',
  'aboutModal.openOverheardInGoogleChrome':
    'Open OverHeard in <0>Google Chrome</0> or <1>Microsoft Edge</1> and click <2>Languages</2> to pick up to 3 languages. Untick them all for English-only captions.',
  'aboutModal.clickStartListeningOrPress':
    'Click <0>Start Listening</0> (or press <1>Space</1>) and allow microphone access if prompted. Your words show up in English and every language you picked.',
  'aboutModal.pickAViewOnThe':
    'Pick a view on the top bar: <0>Columns</0>, <1>Lecture</1>, or <2>Conversation</2> (see below).',
  'aboutModal.wantStudentsToFollowAlong':
    'Want students to follow along on their own Chromebooks or phones? Open <0>Lecture</0> and click <1>Create student room</1>.',
  'aboutModal.needQuietTestingClickTest':
    'Need quiet testing? Click <0>Test Input</0> to type or fire sample classroom sentences without speaking out loud.',
  'aboutModal.bookmarkThePageUrlLike':
    'Bookmark the page URL (like <0>?langs=es,pt</0>) to save language setups for different class periods.',
  'aboutModal.whichViewShouldIUse': 'Which View Should I Use?',
  'aboutModal.bestForProjectingToThe':
    'Best for projecting to the whole class. <0>Columns</0> puts each language side by side (or English alone). Add <1>Pop out captions</1> to float them over your slides.',
  'aboutModal.keepsARunningTranscriptOf':
    'Keeps a running transcript of the lesson. Open a <0>student room</0> and students read it live on their own devices, each in their own language. A new teacher starts here. <1>Show all controls</1> reveals the rest of the lecture tools.',
  'aboutModal.lectureStudentRooms': 'Lecture (+ student rooms)',
  'aboutModal.for1On1Meetings':
    'For 1-on-1 meetings across two languages, like a parent conference. Turn-taking is <0>Hands-free</0> or <1>Tap to switch (or Space)</1>, or type messages below the thread.',
  'aboutModal.conversationConvoOnPhones': 'Conversation (Convo on phones)',
  'aboutModal.insideConversationFaceToFace':
    'Inside Conversation, <0>Face to face</0> splits the screen so the other person reads their half upside down from across the table.',
  'aboutModal.faceToFace': 'Face to face',
  'aboutModal.studentRoomsStudentLinks': 'Student Rooms & Student Links',
  'aboutModal.openARoomInLecture':
    '<0>Open a room:</0> In Lecture, click <1>Create student room</1>, choose a room name and a PIN (4+ characters). Students open <2>bpmdata.github.io/your-room-name</2> and pick their language. They need no account.',
  'aboutModal.reuseTheRoomNameEvery':
    '<0>Reuse the room name every class.</0> The link you posted in Google Classroom then keeps working all year. <1>Rejoin room</1> reopens a room with its PIN; PINs are never saved.',
  'aboutModal.studentLinksForEachLevel':
    "<0>Student links for each level of support:</0> the room's own link always gets everything. Open <1>Student links</1> to add up to three more:",
  'aboutModal.esl1FullAudioAndText': '<0>-esl1</0> Full audio and text translations',
  'aboutModal.esl2EnglishAudioWithText': '<0>-esl2</0> English audio with text translations',
  'aboutModal.esl3EnglishOnlyNoTranslations': '<0>-esl3</0> English only; no translations',
  'aboutModal.endOfClassWhenA':
    '<0>End of class:</0> when a lecture of 20 lines or more stops, one click on <1>Summarize and save</1> adds a short summary at the top and saves the lecture to Google Drive. Share that file with students.',
  'aboutModal.afterClassAStudentLink':
    "<0>After class:</0> a student link with no live room offers <1>Open lecture file</1>, so students can reread the saved lecture at their link's level, even offline.",
  'aboutModal.eachLineOfTheLecture':
    'Each line of the lecture in English and their language, with <0>Read aloud</0> to hear it. Students who read Spanish or Portuguese can switch the page itself into that language, and the page has its own short tour on the first visit.',
  'aboutModal.askAiContentAndAsk':
    '<0>Ask AI: Content</0> and <1>Ask AI: Language</1> buttons on each line open Google AI Mode in a new tab to quiz them on the ideas or the words around that line. Students can hide them with <2>Show Ask AI buttons</2> in Settings.',
  'aboutModal.pasteTextOnEveryLink':
    '<0>Paste text</0> (on every link but <1>-esl3</1>) translates anything they paste, like a reading or an assignment, on a full page.',
  'aboutModal.popOutLectureKeepsThe':
    '<0>Pop out lecture</0> keeps the captions on top while they work in other windows, and <1>Export JSON</1> or <2>Save to Drive</2> keeps the lesson to read again later.',
  'aboutModal.shortcutsPasteTextAlwaysOn': 'Shortcuts, Paste Text & Always-On-Top Floating Captions',
  'aboutModal.spacebarShortcutColumnsView':
    '<0>Spacebar Shortcut (Columns view):</0> In <1>Columns</1>, press <2>Space</2> anytime (when not typing in a text box or menu) to toggle Start and Pause.',
  'aboutModal.spacebarInConversationLectureMode':
    '<0>Spacebar in Conversation / Lecture Mode:</0> In <1>Conversation</1> with <2>Tap to switch (or Space)</2> turn-taking, <3>Space</3> switches to the next speaker instead of toggling Start/Pause (and <4>Left Shift</4> / <5>Right Shift</5> jumps to Speaker A or B). In <6>Lecture</6> mode, use the Start/Pause button.',
  'aboutModal.floatingCaptionsEverywherePopOut':
    '<0>Floating Captions Everywhere (<1>Pop out captions</1>):</0> Click <2>Pop out captions</2> to open an always-on-top Picture-in-Picture caption bar that floats above everything on your screen — fullscreen Google Slides, PowerPoint, PDFs, browser tabs, and other desktop windows (exclusive fullscreen apps like some PC games may still stay on top).',
  'aboutModal.pasteTextTheGoldPaste':
    '<0>Paste Text:</0> The gold <1>Paste text</1> button opens a full page: paste a handout or an email on the left and read the translation on the right, each with a Copy button. Press <2>Esc</2> or Back to return.',
  'aboutModal.fixAMisheardLineClick':
    "<0>Fix a Misheard Line:</0> Click any finished English line (in Columns, Lecture, or the floating window) to correct it. The microphone pauses while you type. Press <1>Enter</1> or click away to save, or <2>Esc</2> to cancel. The line is translated again once, turns orange with an <3>edited</3> tag, and in a student room the students see the correction too. Translations can't be edited directly; fix the English instead.",
  'aboutModal.voicesJsonFilesGoogleDrive': 'Voices, JSON Files & Google Drive Saves',
  'aboutModal.settingsVoicesPrivacyClickTo':
    "<0>Settings (Voices & Privacy) & Click-to-Read:</0> Open <1>Settings</1> (gear icon on the main bar, in Conversation and Lecture, and on Student room pages) to pick default Piper neural voices for <2>English</2>, <3>Spanish</3>, and <4>Portuguese</4> with instant audio previews. In Conversation or Lecture, Settings also has <5>Always show all lecture controls</5> if you never want the simple lecture toolbar. Click any line's play button to read aloud from there, or toggle <6>Read aloud</6>. <7>Replay tour</7> in Settings shows the first-visit tour again.",
  'aboutModal.localJsonExportImportBoth':
    '<0>Local JSON Export & Import:</0> Both teachers and students can export portable <1>.json</1> transcripts, named by mode, room and date (for example <2>overheard_lecture_cs-1_2026-12-03.json</2>). Re-open them anytime via <3>Import JSON</3> in Columns, Lecture, or Conversation — no Google account required.',
  'aboutModal.googleDriveSavesEverywhereExport':
    '<0>Google Drive Saves:</0> Everywhere Export JSON is (Columns, Lecture, Conversation, and the student page), <1>Save to Drive</1> automatically creates or reuses an <2>OverHeard Saves</2> folder in your Drive (or lets you pick/create another folder, update an existing file in place, or save a new copy). <3>Open from Drive</3> sits beside every Import JSON. Saved files never contain teacher room PINs or credentials.',
  'aboutModal.frequentlyAskedQuestions': 'Frequently Asked Questions',
  'aboutModal.whyIsnTStartListening': "Why isn't Start Listening working or why do I see a browser warning?",
  'aboutModal.liveMicrophoneSpeechRecognitionRelies':
    "Live microphone speech recognition relies on the browser's Web Speech API, which is supported in <0>Chrome</0> and <1>Edge</1> over <2>https://</2> (or <3>localhost</3>). If Chrome blocks the mic, click the site settings icon in the address bar and allow Microphone.",
  'aboutModal.whatIfMySchoolGoogle':
    'What if my school Google account says Google Drive access is blocked by an administrator?',
  'aboutModal.someSchoolGoogleWorkspaceDomains':
    'Some school Google Workspace domains block third-party OAuth apps until IT marks the app trusted. You can still use a personal Google account for Drive saves, or use local <0>Export JSON</0> / <1>Import JSON</1> anytime.',
  'aboutModal.theSpeechRecognizerMisheardA':
    "The speech recognizer misheard a word. Can I fix it after it's on screen?",
  'aboutModal.yesClickTheEnglishLine':
    "Yes. Click the English line, type the correction, and press Enter. Only the teacher's page can edit; students see the corrected line marked <0>edited</0> with fresh translations. Nothing is translated until you save, so typing letter by letter doesn't send extra requests.",
  'aboutModal.whyDidAVoicePause': 'Why did a voice pause for a few seconds the first time I played it?',
  'aboutModal.piperNeuralVoicesDownloadTheir':
    "Piper neural voices download their voice model once on first playback and cache it in your browser's local storage so subsequent sentences play fast and work offline.",
  'aboutModal.howDoesTranslationWorkOn': 'How does translation work on this device without Chrome?',
  'aboutModal.whereChromeBuiltInTranslator':
    "Where Chrome's built-in translator isn't available (Safari, Firefox, some Chromebooks, and languages Chrome lacks such as Urdu), OverHeard can translate on this device with <0>Firefox Translations (Bergamot)</0> by Mozilla. Each language downloads its model once (about 20–48 MB) when you click its download button, which shows the size first. Dari uses the Persian model, so its translations are approximate (Iranian Persian, not Afghan Dari). Models and engine are licensed under the <1>Mozilla Public License 2.0</1>. Swahili, which Bergamot lacks, uses <2>Opus-MT</2> by Helsinki-NLP (about 132 MB, <3>Apache License 2.0</3>), run with Transformers.js. Delete them anytime in <4>Settings → Space used on this device</4>.",
  'aboutModal.privacyStatement': 'Privacy Statement',
  'aboutModal.overheardRequiresNoLoginTo':
    "OverHeard requires no login to caption or translate. Spoken audio is transcribed by your browser's speech service, and text is translated locally when <0>On-device first</0> can use Chrome's on-device translator or a downloaded Firefox Translations model; otherwise text (including live interim phrases) is sent to Google Translate (the free endpoint first, then Google Cloud Translation). Choose <1>Only on this device</1> in the Translator menu so speech, translation, and playback stay completely offline; that mode never falls back to an online translator — unless you actively start a live <2>Student Room</2> (held only in temporary server memory to stream JSON updates, never saved to disk or a database) or use <3>Google Drive</3> saves (which use Google's narrow <4>drive.file</4> scope). If you choose <5>Make summary</5> or <6>Summarize and save</6>, the lecture's English transcript is sent once to Anthropic's Claude through OpenRouter to write it, with data collection turned off; OverHeard doesn't keep or log the transcript or the summary. When a student clicks <7>Ask AI</7>, the nearby lecture lines go to Google in that link, as a search they make in their own browser.",
  'aboutModal.somethingNotWorking': 'Something not working?',
  'aboutModal.close': 'Close',

  // components/ConversationMode.tsx
  'conversationMode.lecture': 'Lecture',
  'conversationMode.conversation': 'Conversation',
  'conversationMode.fullScreenIsUnavailableIn': 'Full screen is unavailable in this browser.',
  'conversationMode.columns': 'Columns',
  'conversationMode.onDeviceTranslationFailedOnly':
    'On-device translation failed. “Only on this device” never uses online translators, so these lines stay untranslated.',
  'conversationMode.lectureSettingsAndRoom': 'Lecture settings and room',
  'conversationMode.conversationSettings': 'Conversation settings',
  'conversationMode.speechRecognitionIsUnavailableOpen':
    'Speech recognition is unavailable. Open ⚙ to type a line instead.',
  'conversationMode.writingASummaryOfThe': 'Writing a summary of the lecture…',

  // components/ConversationToolbar.tsx
  'conversationToolbar.englishOnly': 'English only',
  'conversationToolbar.openSettingsControlsReaderVoices': 'Open settings: controls, reader voices, and privacy',
  'conversationToolbar.settings': 'Settings',
  'conversationToolbar.workspace': 'Workspace',
  'conversationToolbar.overheardGoToColumnsView': 'OverHeard — Go to Columns view',
  'conversationToolbar.backToMainColumnsView': 'Back to main Columns view',
  'conversationToolbar.conversationWorkspaceMode': 'Conversation workspace mode',
  'conversationToolbar.conversation': 'Conversation',
  'conversationToolbar.convo': 'Convo',
  'conversationToolbar.lecture': 'Lecture',
  'conversationToolbar.teachingControls': 'Teaching controls',
  'conversationToolbar.pauseLecture': 'Pause lecture',
  'conversationToolbar.startLecture': 'Start lecture',
  'conversationToolbar.resumeLecture': 'Resume lecture',
  'conversationToolbar.languages': 'Languages',
  'conversationToolbar.languagesLangnames': 'Languages: {langNames}',
  'conversationToolbar.createStudentRoom': 'Create student room',
  'conversationToolbar.clearLecture': 'Clear lecture',
  'conversationToolbar.saveThisConversationAsAn': 'Save this conversation as an OverHeard JSON file in Google Drive',
  'conversationToolbar.openAnOverheardConversationJson': 'Open an OverHeard Conversation JSON from Google Drive',
  'conversationToolbar.openASavedConversationJson': 'Open a saved Conversation JSON file from Google Drive',
  'conversationToolbar.displaySettings': 'Display settings',
  'conversationToolbar.exitFullScreen': 'Exit full screen',
  'conversationToolbar.fullScreen': 'Full screen',
  'conversationToolbar.textSize': 'Text size',
  'conversationToolbar.smallerConversationText': 'Smaller conversation text',
  'conversationToolbar.largerConversationText': 'Larger conversation text',
  'conversationToolbar.switchToLightMode': 'Switch to light mode',
  'conversationToolbar.switchToDarkMode': 'Switch to dark mode',
  'conversationToolbar.light': 'Light',
  'conversationToolbar.dark': 'Dark',
  'conversationToolbar.navigation': 'Navigation',
  'conversationToolbar.useSimpleControls': 'Use simple controls',
  'conversationToolbar.showAllControls': 'Show all controls',
  'conversationToolbar.simple': 'Simple',
  'conversationToolbar.allControls': 'All controls',
  'conversationToolbar.backToReturnviewnameView': 'Back to {returnViewName} view',
  'conversationToolbar.howToUseOverheardGuide': 'How to use OverHeard: Guide, FAQ, and Privacy',
  'conversationToolbar.howToUseOverheardGuide2': 'How to use OverHeard: Guide, FAQ, and Privacy Notice',
  'conversationToolbar.help': 'Help',
  'conversationToolbar.guideFaq': 'Guide & FAQ',
  'conversationToolbar.leaveLectureAndGoBack': 'Leave Lecture and go back to {returnViewName} view',
  'conversationToolbar.leaveConversationAndGoBack': 'Leave Conversation and go back to {returnViewName} view',
  'conversationToolbar.backToView': '<0>Back to </0>{view}<1> view</1>',

  // components/DriveLectureActions.tsx
  'driveLectureActions.replaceWhatIsOnScreen':
    'Replace what is on screen with "{name}" from Google Drive? Export or save first to keep it.',
  'driveLectureActions.openFromDrive': 'Open from Drive',
  'driveLectureActions.opening': 'Opening...',
  'driveLectureActions.openASavedOverheardJson': 'Open a saved OverHeard JSON file from Google Drive',
  'driveLectureActions.openASavedOverheardLecture': 'Open a saved OverHeard lecture JSON file from Google Drive',
  'driveLectureActions.replaceTheCurrentLectureWith':
    'Replace the current lecture with "{name}" from Google Drive? Export or save first to keep the current transcript.',
  'driveLectureActions.saveToDrive': 'Save to Drive',
  'driveLectureActions.saveThisJsonToGoogle': 'Save this JSON to Google Drive',
  'driveLectureActions.connecting': 'Connecting...',
  'driveLectureActions.saveThisLectureJsonTo': 'Save this lecture JSON to Google Drive',

  // components/DriveSaveModal.tsx
  'driveSaveModal.saveLectureToGoogleDrive': 'Save lecture to Google Drive',
  'driveSaveModal.portableOverheardJsonNoRoom': 'Portable OverHeard JSON (no room PINs or teacher credentials)',
  'driveSaveModal.closeGoogleDriveSaveModal': 'Close Google Drive save modal',
  'driveSaveModal.googleAccount': 'Google Account',
  'driveSaveModal.signedInWithGoogle': 'Signed in with Google',
  'driveSaveModal.switchAccount': 'Switch account',
  'driveSaveModal.fileName': 'File name',
  'driveSaveModal.lectureJson': 'Lecture.json',
  'driveSaveModal.willSaveAs': 'Will save as',
  'driveSaveModal.driveFolder': 'Drive folder',
  'driveSaveModal.change': 'Change...',
  'driveSaveModal.newFolder': 'New folder...',
  'driveSaveModal.automaticallyCreatesOrReusesDefault':
    'Automatically creates or reuses "{DEFAULT_DRIVE_FOLDER_NAME}" in My Drive when saving.',
  'driveSaveModal.newDriveFolderName': 'New Drive folder name',
  'driveSaveModal.create': 'Create',
  'driveSaveModal.updateExistingFile': 'Update existing file',
  'driveSaveModal.saveAsNewCopy': 'Save as new copy',
  'driveSaveModal.cancel': 'Cancel',
  'driveSaveModal.saving': 'Saving...',
  'driveSaveModal.updateInDrive': 'Update in Drive',
  'driveSaveModal.saveToDrive': 'Save to Drive',
  'driveSaveModal.savedCopyExists': 'A saved copy named <0>{name}</0> already exists in <1>{folder}</1>.',

  // components/EditableCaption.tsx
  'editableCaption.correctThisEnglishLine': 'Correct this English line',
  'editableCaption.enterToSaveEscTo': 'Enter to save · Esc to cancel · Shift+Enter for a new line',
  'editableCaption.emptyItToDelete': 'Empty it to delete the line',
  'editableCaption.clickToCorrectThisLine': 'Click to correct this line',
  'editableCaption.correctLineText': 'Correct line: {text}',
  'editableCaption.translationsFollowTheEnglishClick':
    'Translations follow the English. Click the English line to correct it.',

  // components/FaceToFaceView.tsx
  'faceToFaceView.moveOriginalToName': 'Move "{original}" to {name}',
  'faceToFaceView.moveToName': 'Move to {name}',
  'faceToFaceView.translating': 'Translating…',
  'faceToFaceView.translationUnavailable': 'translation unavailable',
  'faceToFaceView.nameSHalfOfThe': '{name}’s half of the screen',
  'faceToFaceView.conversationForName': 'Conversation for {name}',
  'faceToFaceView.listeningToYouGoAhead': 'Listening to you — go ahead and talk.',
  'faceToFaceView.listeningToNameTheirWords': 'Listening to {name} — their words will appear here.',
  'faceToFaceView.tapYourButtonBelowThen': 'Tap your button below, then talk.',
  'faceToFaceView.nameSpeaking': '{name} · speaking…',
  'faceToFaceView.switchLiveSpeechToName': 'Switch live speech to {name}',
  'faceToFaceView.switchToName': 'Switch to {name}',
  'faceToFaceView.listeningToName': '🎙 Listening to {name}',
  'faceToFaceView.tapWhenDone': 'Tap when done',
  'faceToFaceView.nameTapThenTalk': '{name}: tap, then talk',
  'faceToFaceView.speechRecognitionIsUnavailableIn': 'Speech recognition is unavailable in this browser.',
  'faceToFaceView.speechRecognitionIsUnavailableIn2':
    'Speech recognition is unavailable in this browser. Switch Layout to Side by side to type messages.',
  'faceToFaceView.conversationControls': 'Conversation controls',
  'faceToFaceView.listeningToName2': 'Listening to {name}',
  'faceToFaceView.stopped': 'Stopped',
  'faceToFaceView.stop': 'Stop',
  'faceToFaceView.start': 'Start',
  'faceToFaceView.tapButtonsToSwitchSpeakers': 'Tap buttons to switch speakers. Click for hands-free auto-switching.',
  'faceToFaceView.autoSwitchesAfterSeconds': 'Auto-switches after a {seconds}s pause. Click to switch by tapping.',
  'faceToFaceView.turnsTap': 'Turns: Tap',
  'faceToFaceView.turnsAuto': 'Turns: Auto',
  'faceToFaceView.smallerText': 'Smaller text',
  'faceToFaceView.largerText': 'Larger text',
  'faceToFaceView.exitFullScreen': 'Exit full screen',
  'faceToFaceView.fullScreen': 'Full screen',
  'faceToFaceView.backToNormalView': 'Back to normal view',
  'faceToFaceView.backToTheNormalView': 'Back to the normal view, everyone reading the same way up',
  'faceToFaceView.normalView': 'Normal view',
  'faceToFaceView.conversationSettings': 'Conversation settings',
  'faceToFaceView.hideControls': 'Hide controls',
  'faceToFaceView.showControls': 'Show controls',

  // components/LanguageModal.tsx
  'languageModal.targetClassroomLanguages': 'Target Classroom Languages',
  'languageModal.englishOnly': 'English only',
  'languageModal.lengthMaxLanguagesSelected': '{length} / {MAX_LANGUAGES} selected',
  'languageModal.maxLanguages': 'Max {MAX_LANGUAGES} languages',
  'languageModal.closeLanguageSettings': 'Close language settings',
  'languageModal.selectUpToMaxLanguages':
    'Select up to {MAX_LANGUAGES} languages to translate simultaneously alongside English. Right-to-left scripts (Arabic, Dari, Pashto, Urdu) render automatically in RTL layout.',
  'languageModal.untickThemAllForEnglish': 'Untick them all to show only English across the whole screen.',
  'languageModal.choosingALanguageStartsDownloading':
    "Choosing a language starts downloading its on-device translation pack (first time only, usually about a minute). Pick your languages before class so captions translate on this device, for free, from the first sentence. Each pack takes space on this device ({size}; Chrome doesn't say exactly). Settings lists the packs you have.",
  'languageModal.rtl': 'RTL',
  'languageModal.needsOnlineTranslation': 'Needs online translation',
  'languageModal.bookmarkableClassroomSetupUrl': 'Bookmarkable Classroom Setup URL',
  'languageModal.copiedUrl': 'Copied URL',
  'languageModal.copyBookmarkLink': 'Copy Bookmark Link',
  'languageModal.done': 'Done',

  // components/LectureControlsSetting.tsx
  'lectureControlsSetting.alwaysShowAllLectureControls': 'Always show all lecture controls',
  'lectureControlsSetting.lectureModeOpensWithEvery':
    'Lecture mode opens with every control visible and hides the simple-controls button.',

  // components/LectureToolbar.tsx
  'lectureToolbar.saveRoomArchiveToDrive': 'Save room archive to Drive',
  'lectureToolbar.openRoomArchiveFromDrive': 'Open room archive from Drive',
  'lectureToolbar.additionalLectureControls': 'Additional lecture controls',
  'lectureToolbar.activeAudioPlayback': 'Active audio playback',

  // components/LectureTranscript.tsx
  'lectureTranscript.rtl': 'RTL',
  'lectureTranscript.startLectureOrTypeA':
    'Start lecture or type a line below. Spoken English and live translations stay saved here in side-by-side columns until you clear them.',
  'lectureTranscript.deleteLineNumber': 'Delete line #{line}',
  'lectureTranscript.deleteThisLineAndIts': 'Delete this line and its translations',
  'lectureTranscript.listeningContinuouslyInEnglish': 'Listening continuously in English…',
  'lectureTranscript.lectureStopped': 'Lecture stopped',
  'lectureTranscript.typeALine': 'Type a line',
  'lectureTranscript.lectureLineText': 'Lecture line text',
  'lectureTranscript.typeAnEnglishSentenceTo': 'Type an English sentence to add to the lecture transcript',
  'lectureTranscript.send': 'Send',
  'lectureTranscript.deleteLine': 'Delete line #{rowNum} and its translations?\n\n“{preview}”',

  // components/LectureView.tsx
  'lectureView.lectureActions': 'Lecture actions',
  'lectureView.file': 'File',
  'lectureView.clearExportOrImportThe': 'Clear, export, or import the lecture transcript',
  'lectureView.transcriptFiles': 'Transcript files',
  'lectureView.clearLecture': 'Clear lecture',
  'lectureView.haveAiWriteAShort':
    'Have AI write a short summary of the lesson. It goes at the top of the transcript and in exported files.',
  'lectureView.aSummaryNeedsALecture': 'A summary needs a lecture of at least {MIN_SUMMARY_LINES} lines.',
  'lectureView.writingSummary': 'Writing summary…',
  'lectureView.makeSummaryAgain': 'Make summary again',
  'lectureView.makeSummary': 'Make summary',
  'lectureView.removeSummary': 'Remove summary',
  'lectureView.readAloudControls': 'Read aloud controls',
  'lectureView.read': 'Read',
  'lectureView.readAloudValue': 'Read aloud: {value}',
  'lectureView.readTranslationsAloudAndChoose': 'Read translations aloud, and choose the reading voice',
  'lectureView.readAloud': 'Read aloud',
  'lectureView.readsAlongWhileYouTalk':
    'Reads along while you talk instead of after each pause. The microphone keeps listening, so use headphones.',
  'lectureView.voiceFor': 'Voice for',
  'lectureView.playbackLanguage': 'Playback language',
  'lectureView.english': 'English',
  'lectureView.voice': 'Voice',
  'lectureView.madeFromLinecountLinesThe': 'Made from {lineCount} lines; the lecture has {length} now.',
  'lectureView.writing': 'Writing…',
  'lectureView.makeAgain': 'Make again',
  'lectureView.remove': 'Remove',
  'cleanupReview.title': 'Transcript cleanup: removed {removed}, corrected {corrected}, asides {asides}',
  'cleanupReview.intro':
    'The AI made these changes when it wrote the summary. Students, lecture files and Drive saves get the cleaned lines. Only this computer keeps this list.',
  'cleanupReview.removed': 'Removed “{text}”',
  'cleanupReview.corrected': 'Changed “{before}” to “{after}”',
  'cleanupReview.aside': 'Folded away as an aside: {label}',
  'cleanupReview.putBack': 'Put back',
  'cleanupReview.undo': 'Undo',
  'cleanupReview.unfold': 'Unfold',
  'cleanupReview.undone': 'Undone',
  'lectureView.openInDrive': 'Open in Drive',
  'lectureView.dismiss': 'Dismiss',
  'lectureView.speechRecognitionIsUnavailableYou': 'Speech recognition is unavailable. You can type a line below.',
  'lectureView.readOff': 'Off',
  'lectureView.readAfterIFinish': 'After I finish speaking',
  'lectureView.readWhileITalk': 'While I talk (headphones)',
  'lectureView.readAfterShort': 'After',
  'lectureView.readLiveShort': 'Live',

  // components/PackProgressPanel.tsx
  'packProgressPanel.theseLanguagesCanTranslateOn':
    'These languages can translate on this device after a one-time download. Click each one to download it; until then its captions stay untranslated or use online translation.',
  'packProgressPanel.chromeStartsOnlyOneDownload':
    'Chrome starts only one download per click. Click each language to start it; until then its captions stay untranslated or use online translation.',
  'packProgressPanel.thisUsesARelatedLanguages': 'This uses a related language’s model ({note}).',
  'packProgressPanel.downloadingOnDeviceLanguagePacks': 'Downloading on-device language packs',
  'packProgressPanel.firstTimeOnlyUsuallyAbout':
    'First time only — usually about a minute. They’re kept on this device for next time. Tip: pick languages before class; choosing one starts its download.',
  'packProgressPanel.downloadPack': 'Download {packLabel}',
  'packProgressPanel.downloadPackSize': 'Download {packLabel} ({size})',
  'packProgressPanel.downloadPackNoteSize': 'Download {packLabel} ({note}, {size})',
  'packProgressPanel.packsWaiting.one': '{count} language pack is waiting for you',
  'packProgressPanel.packsWaiting.other': '{count} language packs are waiting for you',

  // components/PipSubtitlePortal.tsx
  'pipSubtitlePortal.translating': 'Translating…',
  'pipSubtitlePortal.listening': 'Listening',
  'pipSubtitlePortal.startMic': 'Start Mic',
  'pipSubtitlePortal.pressStartMicToCaption': 'Press Start Mic to caption over your slides. Hover for controls.',

  // components/StorageManager.tsx
  'storageManager.couldntCheckThisRightNow': 'Couldn’t check this right now.',
  'storageManager.doneFreedSizetext': 'Done. Freed {sizeText}.',
  'storageManager.deletedLabelFreedSizetext': 'Deleted {label}. Freed {sizeText}.',
  'storageManager.deletedLabel': 'Deleted {label}.',
  'storageManager.couldntDeleteEverythingCloseOther':
    'Couldn’t delete everything. Close other OverHeard tabs and try again.',
  'storageManager.deleteAllWhat': 'Delete all {what}?',
  'storageManager.deleteWhat': 'Delete {what}?',
  'storageManager.thisFreesSize': 'This frees <0>{size}</0> on this device.',
  'storageManager.theyWillBeGoneFrom': 'They will be gone from this device.',
  'storageManager.itWillBeGoneFrom': 'It will be gone from this device.',
  'storageManager.youWillHaveToDownload': 'You will have to download them again to use them.',
  'storageManager.youWillHaveToDownload2': 'You will have to download it again to use it.',
  'storageManager.deleting': 'Deleting…',
  'storageManager.yesDeleteAndFreeSizetext': 'Yes, delete and free {sizeText}',
  'storageManager.yesDelete': 'Yes, delete',
  'storageManager.cancel': 'Cancel',
  'storageManager.spaceUsedOnThisDevice': 'Space used on this device',
  'storageManager.checking': 'Checking…',
  'storageManager.downloadsTakeUp': 'Downloads from OverHeard take up <0>{size}</0>.',
  'storageManager.downloadsTakeUpPlusChrome':
    'Downloads from OverHeard take up <0>{size}</0>, plus Chrome language packs (size not reported).',
  'storageManager.onlyChromeLanguagePacksAre':
    'Only Chrome language packs are downloaded (Chrome doesn’t report their size).',
  'storageManager.nothingIsDownloadedYet': 'Nothing is downloaded yet.',
  'storageManager.chromeReportsBytesUsedBy': 'Chrome reports {bytes} used by this site in total.',
  'storageManager.none': 'None',
  'storageManager.installed.one': '{count} installed',
  'storageManager.installed.other': '{count} installed',
  'storageManager.sizeNotReported': 'size not reported',
  'storageManager.delete': 'Delete',
  'storageManager.deleteLabel': 'Delete {label}',
  'storageManager.freeUpSpace': 'Free up space: {action}',
  'storageManager.freeUpSpaceSize': 'Free up space: {action} ({size})',
  'storageManager.copied': 'Copied',
  'storageManager.copyChromeAddress': 'Copy Chrome address',

  // components/TwoWayView.tsx
  'twoWayView.sideSide': 'Side {side}',
  'twoWayView.sideSideName': 'Side {side} name',
  'twoWayView.sideSideLanguage': 'Side {side} language',
  'twoWayView.english': 'English',
  'twoWayView.sideSideVoice': 'Side {side} voice',
  'twoWayView.myTurn': 'My turn',
  'twoWayView.turnTaking': 'Turn-taking',
  'twoWayView.valueTurn': "{value}'s turn",
  'twoWayView.handsFree': 'Hands-free',
  'twoWayView.tapToSwitchOrSpace': 'Tap to switch (or Space)',
  'twoWayView.switchAfter': 'Switch after',
  'twoWayView.layout': 'Layout',
  'twoWayView.bubblesOn': 'Bubbles on',
  'twoWayView.sideBySide': 'Side by side',
  'twoWayView.faceToFaceSitAcross': 'Face to face (sit across the device)',
  'twoWayView.speakerSide': "Speaker's side",
  'twoWayView.readerSide': "Reader's side",
  'twoWayView.pauseConversation': 'Pause conversation',
  'twoWayView.startConversation': 'Start conversation',
  'twoWayView.clearConversation': 'Clear conversation',
  'twoWayView.exportJson': 'Export JSON',
  'twoWayView.importJson': 'Import JSON',
  'twoWayView.importJsonFile': 'Import JSON file',
  'twoWayView.readAloud': 'Read aloud',
  'twoWayView.stopReadingOriginal': 'Stop reading {original}',
  'twoWayView.readAloudOriginal': 'Read aloud: {original}',
  'twoWayView.stopReading': 'Stop reading',
  'twoWayView.playTranslatedSpeech': 'Play translated speech',
  'twoWayView.loading': 'Loading…',
  'twoWayView.stop': 'Stop',
  'twoWayView.play': 'Play',
  'twoWayView.correctSpeakerForOriginal': 'Correct speaker for {original}',
  'twoWayView.moveToTheOtherSpeaker': 'Move to the other speaker',
  'twoWayView.translating': 'Translating…',
  'twoWayView.translationUnavailable': 'translation unavailable',
  'twoWayView.eachMessageUsesTheCurrent': 'Each message uses the current speaker’s name.',
  'twoWayView.tapNextSpeakerOrSpace': 'Tap Next speaker (or press Space) to pass the turn.',
  'twoWayView.pauseOrTapNextSpeaker': 'Pause or tap Next speaker to pass the turn.',
  'twoWayView.useArrowsToMove': 'Use ⇄ to move a message to the other speaker.',
  'twoWayView.openInDrive': 'Open in Drive',
  'twoWayView.dismiss': 'Dismiss',
  'twoWayView.speechRecognitionIsUnavailableYou': 'Speech recognition is unavailable. You can type messages below.',
  'twoWayView.conversationMessages': 'Conversation messages',
  'twoWayView.startAConversationOrType':
    'Start a conversation or type a message. Messages stay here until you clear them.',
  'twoWayView.nameSpeaking': '{name} · speaking…',
  'twoWayView.switchLiveSpeechToName': 'Switch live speech to {name}',
  'twoWayView.switchToName': 'Switch to {name}',
  'twoWayView.newMessage': '↓ New message',
  'twoWayView.listeningForName': 'Listening for {name}…',
  'twoWayView.conversationStopped': 'Conversation stopped',
  'twoWayView.pause': 'Pause',
  'twoWayView.start': 'Start',
  'twoWayView.nextSpeakerName': 'Next speaker · {name}',
  'twoWayView.faceToFace': 'Face to face',
  'twoWayView.forTwoPeopleSittingAcross':
    'For two people sitting across the device from each other: the far half turns upside down',
  'twoWayView.conversationSettings': 'Conversation settings',
  'twoWayView.typeAMessage': 'Type a message',
  'twoWayView.messageSender': 'Message sender',
  'twoWayView.messageText': 'Message text',
  'twoWayView.typeAndPressEnter': 'Type and press Enter',
  'twoWayView.send': 'Send',
  'twoWayView.clearTheWholeConversation': 'Clear the whole conversation?',

  // components/VoiceSettingsModal.tsx
  'voiceSettingsModal.unableToPreviewVoice': 'Unable to preview voice.',
  'voiceSettingsModal.couldNotSaveThisVoice': 'Could not save this voice. Check the connection and try again.',
  'voiceSettingsModal.settings': 'Settings',
  'voiceSettingsModal.closeSettings': 'Close settings',
  'voiceSettingsModal.controls': 'Controls',
  'voiceSettingsModal.readerVoices': 'Reader Voices',
  'voiceSettingsModal.chooseYourDefaultReaderVoice':
    "Choose your default reader voice for each language that has one. Your choices save automatically on this device and neural voice models (Piper, and Meta MMS for Swahili, Haitian Creole, Somali, Indonesian and Turkish) download on demand. To use read-aloud offline, click Save offline on a voice while you're online. Each Piper voice takes about 60 MB (a few take up to 115 MB), each Meta MMS voice about 28 MB, and the first one also downloads the voice engine (about 40 MB). The list shows each voice's size.",
  'voiceSettingsModal.saved': 'Saved',
  'voiceSettingsModal.thisVoiceIsSavedOn': 'This voice is saved on this device and works offline',
  'voiceSettingsModal.downloadThisVoiceNowSo': 'Download this voice now so read-aloud works offline',
  'voiceSettingsModal.saving': 'Saving…',
  'voiceSettingsModal.saveOfflineVoicedownloadlabel': 'Save offline ({voiceDownloadLabel})',
  'voiceSettingsModal.stopPreview': 'Stop preview',
  'voiceSettingsModal.preview': 'Preview',
  'voiceSettingsModal.downloadingVoiceProgress': 'Downloading voice ({progress}%)…',
  'voiceSettingsModal.loadingVoice': 'Loading voice…',
  'voiceSettingsModal.voice': 'Voice:',
  'voiceSettingsModal.licenseNonCommercialUseOnly': '(<0>license</0>). Non-commercial use only.',
  'voiceSettingsModal.zeroCloudOnDeviceGuarantee': 'Zero-Cloud / On-Device Guarantee',
  'voiceSettingsModal.ifYouSelectOnlyOn':
    'If you select <0>Only on this device</0> in the <1>Translator</1> menu (with supported browser speech and language packs installed, plus local Piper or Meta MMS reader voices), speech recognition, translation, and playback all stay inside your browser — <2>truly none of your student or classroom data goes online anywhere</2> unless you actively host a live <3>Student Room</3> (which relays the lecture JSON through server memory to connected students without saving it to disk or a database) or click <4>Save to Drive</4>. That mode never uses an online translator: if on-device translation fails, the header says so and the line stays untranslated.',
  'voiceSettingsModal.somethingNotWorking': 'Something not working?',
  'voiceSettingsModal.done': 'Done',
  'voiceSettingsModal.saveLanguageVoiceForOffline': 'Save {language} voice for offline',
  'voiceSettingsModal.defaultLanguageVoice': 'Default {language} voice',
  'voiceSettingsModal.previewLanguageVoice': 'Preview {language} voice',

  // header/AppHeader.tsx
  'appHeader.overheardGoToColumnsView': 'OverHeard — Go to Columns view',
  'appHeader.backToMainColumnsView': 'Back to main Columns view',
  'appHeader.showOrHideThePreceding': 'Show or hide the preceding caption line',
  'appHeader.prevLine': 'Prev Line',
  'appHeader.openFloatingAlwaysOnTop': 'Open floating always-on-top caption window over slides',
  'appHeader.closePopOut': 'Close Pop-out',
  'appHeader.popOutCaptions': 'Pop out captions',
  'appHeader.chooseWhichLanguagesTheCaptions': 'Choose which languages the captions are translated into',
  'appHeader.languages': 'Languages',
  'appHeader.enOnly': 'EN only',
  'appHeader.openVoiceAndPrivacySettings': 'Open voice and privacy settings',
  'appHeader.settings': 'Settings',
  'appHeader.toggleSilentTextInputSample': 'Toggle silent text input & sample classroom phrases',
  'appHeader.testInput': 'Test Input',
  'appHeader.switchToLightMode': 'Switch to light mode',
  'appHeader.switchToDarkMode': 'Switch to dark mode',
  'appHeader.switchToLightMode2': 'Switch to Light Mode',
  'appHeader.switchToDarkMode2': 'Switch to Dark Mode',
  'appHeader.somethingNotWorkingReportA': 'Something not working? Report a problem',
  'appHeader.somethingNotWorkingTellUs': 'Something not working? Tell us in a few short steps',
  'appHeader.reportAProblem': 'Report a problem',
  'appHeader.howToUseOverheardGuide': 'How to use OverHeard: Guide, FAQ, and Privacy',
  'appHeader.guideFaqHowToUse': 'Guide & FAQ: how to use OverHeard, plus the privacy notice',
  'appHeader.languagesList': 'Languages ({list})',
  'appHeader.languagesNone': 'Languages (none, English only)',

  // header/ClearTranscriptButton.tsx
  'clearTranscriptButton.clearAll': 'Clear all?',
  'clearTranscriptButton.yes': 'Yes',
  'clearTranscriptButton.no': 'No',

  // header/DisplayModeSwitch.tsx
  'displayModeSwitch.columns': 'Columns',
  'displayModeSwitch.lectureConversation': 'Lecture/Conversation',

  // header/FileMenu.tsx
  'fileMenu.importExportOrClearThe': 'Import, export, or clear the lecture transcript',
  'fileMenu.file': 'File',
  'fileMenu.openAnExportedOverheardLecture': 'Open an exported OverHeard lecture JSON file',
  'fileMenu.importJson': 'Import JSON',
  'fileMenu.exportTranscriptAsOverheardJson': 'Export transcript as OverHeard JSON',
  'fileMenu.exportJson': 'Export JSON',
  'fileMenu.saveTheCaptionsAsAn': 'Save the captions as an OverHeard JSON file in Google Drive',
  'fileMenu.clearCaptionsAndTranscript': 'Clear captions and transcript',
  'fileMenu.clear': 'Clear',
  'fileMenu.importLectureJsonOnHome': 'Import lecture JSON on home screen',
  'fileMenu.replaceTheSavedLectureWithImported':
    'Replace the saved lecture with the imported file? Export JSON first to keep the current transcript.',
  'fileMenu.roomFileTooLarge': 'Room file is too large (8 MB maximum).',
  'fileMenu.couldNotReadRoomFile': 'Could not read room file.',
  'fileMenu.couldNotExport': 'Could not export the transcript.',

  // header/FontSizeControls.tsx
  'fontSizeControls.captionFontSize': 'Caption font size',
  'fontSizeControls.decreaseFontSizeA': 'Decrease font size (A-)',
  'fontSizeControls.fontsizePx': '{fontSize}px',
  'fontSizeControls.increaseFontSizeA': 'Increase font size (A+)',

  // header/ListenButton.tsx
  'listenButton.toggleMicrophoneShortcutSpacebar': 'Toggle microphone (Shortcut: Spacebar)',
  'listenButton.stopListening': 'Stop Listening',
  'listenButton.startListening': 'Start Listening',

  // header/TranslatorPicker.tsx
  'translatorPicker.onlyOnThisDeviceNeeds': 'Only on this device: needs a newer browser, such as a recent Chrome.',
  'translatorPicker.freeUnofficialAlwaysTranslatesOnline':
    'Free (unofficial): always translates online with Google’s free translator. The text is sent to Google.',
  'translatorPicker.googleCloudAlwaysTranslatesOnline':
    'Google Cloud: always translates online with Google Cloud Translation, which costs money. The text is sent to Google.',
  'translatorPicker.translator': 'Translator',
  'translatorPicker.onDeviceFirst': 'On-device first',
  'translatorPicker.auto': 'Auto',
  'translatorPicker.needsANewerBrowser': '{translator} (needs a newer browser)',
  'translatorPicker.needsInternet': '{translator} (needs internet)',
  'translatorPicker.lasttranslatemsMsOverby': '{lastTranslateMs} ms{overBy}',
  'translatorPicker.timeForTheMostRecent':
    'Time for the most recent translation, measured in this browser. Every translation is also logged in the browser console.',
  'translatorPicker.speechRecognitionIsRunningOn': 'Speech recognition is running on this device',
  'translatorPicker.onDeviceSpeechIsNot': 'On-device speech is not available here; using Google’s speech service',
  'translatorPicker.onDeviceTranslationFailing': '⚠ On-device translation failing',
  'translatorPicker.translationOnThisDeviceFailed':
    'Translation on this device failed. Only on this device never uses online translators, so these lines stay untranslated. Choose On-device first or an online translator to use one.',
  'translatorPicker.lastTranslationLabel': 'Last translation: {label}',
  'translatorPicker.lastTranslationLabelTitle': 'Last translation: {label}. {title}',
  'translatorPicker.lastTranslation': 'Last translation:',
  'translatorPicker.autoTranslator': 'Auto ({translator})',
  'translatorPicker.autoTip':
    'On-device first: translates on this computer when it can (private, free, works offline). Languages this computer can’t translate, and packs still downloading, use online translation.',
  'translatorPicker.autoOnlineFirstTip':
    'Auto: translates online, with {translator} first. This browser can’t translate on the device.',
  'translatorPicker.autoOnlineTip': 'Auto: translates online. This browser can’t translate on the device.',
  'translatorPicker.onDeviceTip':
    'Only on this device: translation never goes online. Languages this computer can’t translate stay untranslated.',
  'translatorPicker.chromeSpeechOnDevice': 'In Chrome, speech recognition also runs on this computer.',
  'translatorPicker.googleCloud': 'Google Cloud',
  'translatorPicker.freeUnofficial': 'Free (unofficial)',
  'translatorPicker.onlyOnThisDevice': 'Only on this device',
  'translatorPicker.byThisDevice': 'this device',
  'translatorPicker.byThisDeviceTip':
    'Translated on this device, by Chrome or by Firefox Translations (Bergamot). The text did not leave this computer.',
  'translatorPicker.byGoogleFree': 'Google, free',
  'translatorPicker.byGoogleFreeTip': 'Translated online by Google’s free translator. The text was sent to Google.',
  'translatorPicker.byGoogleCloud': 'Google Cloud, paid',
  'translatorPicker.byGoogleCloudTip':
    'Translated online by Google Cloud Translation, which costs money. The text was sent to Google.',
  'translatorPicker.lastCaptionTranslatedBy': 'Last caption translated by: {translator}',

  // phone/CaptionStream.tsx
  'captionStream.captions': 'Captions',

  // phone/LanguagePills.tsx
  'languagePills.english': 'English',
  'languagePills.languages': 'Languages',
  'languagePills.translatingIntoNameChangeLanguage': 'Translating into {name}. Change language',
  'languagePills.translateInto': 'Translate into',

  // phone/MicButton.tsx
  'micButton.modes': 'Modes',
  'micButton.tapToStopHoldForModes': 'Tap to stop · hold for modes',
  'micButton.tapToStartHoldForModes': 'Tap to start · hold for modes',
  'micButton.actionPressAndHold': '{action}. Press and hold for modes',

  // phone/PhoneCaptions.tsx
  'phoneCaptions.captions': 'Captions',
  'phoneCaptions.lecture': 'Lecture',
  'phoneCaptions.convo': 'Convo',
  'phoneCaptions.mode': 'Mode',
  'phoneCaptions.readAloud': 'Read aloud',
  'phoneCaptions.pause': 'Pause',
  'phoneCaptions.settingsAndMore': 'Settings and more',
  'phoneCaptions.tapTheButtonAndTalk': 'Tap the button and talk.',
  'phoneCaptions.yourWordsAppearHereIn': 'Your words appear here in <0>{language}</0>.',
  'phoneCaptions.startListening': 'Start listening',
  'phoneCaptions.stopListening': 'Stop listening',
  'phoneCaptions.languages': 'Languages',
  'phoneCaptions.chooseUpToMaxLanguages': 'Choose up to {MAX_LANGUAGES} languages',
  'phoneCaptions.text': 'Text',
  'phoneCaptions.smallerText': 'Smaller text',
  'phoneCaptions.fontsizePx': '{fontSize}px',
  'phoneCaptions.largerText': 'Larger text',
  'phoneCaptions.switchToLightMode': 'Switch to light mode',
  'phoneCaptions.switchToDarkMode': 'Switch to dark mode',
  'phoneCaptions.light': 'Light',
  'phoneCaptions.dark': 'Dark',
  'phoneCaptions.joinAStudentRoom': 'Join a student room',
  'phoneCaptions.help': 'Help',
  'phoneCaptions.voicesAndSettings': 'Voices and settings',
  'phoneCaptions.guide': 'Guide',
  'phoneCaptions.replayTour': 'Replay tour',
  'phoneCaptions.reportAProblem': 'Report a problem',
  'phoneCaptions.useTheFullLayoutOn': 'Use the full layout on this phone',

  // phone/PhoneLecture.tsx
  'phoneLecture.readAloudFromHere': 'Read aloud from here',
  'phoneLecture.createRoom': 'Create room',
  'phoneLecture.studentRoomActiveroomcodeShowRoom': 'Student room {activeRoomCode}. Show room controls',
  'phoneLecture.lectureSettingsAndRoom': 'Lecture settings and room',
  'phoneLecture.lectureTranscript': 'Lecture transcript',
  'phoneLecture.tapTheButtonToStart': 'Tap the button to start the lecture.',
  'phoneLecture.studentsCanFollowAlongNow': 'Students can follow along now.',
  'phoneLecture.createARoomToShare': 'Create a room to share the captions with students.',
  'phoneLecture.readingAloud': 'Reading aloud',
  'phoneLecture.pause': 'Pause',
  'phoneLecture.startLecture': 'Start lecture',
  'phoneLecture.pauseLecture': 'Pause lecture',

  // phone/PhoneSheet.tsx
  'phoneSheet.closeTitle': 'Close {title}',

  // phone/TypeLineForm.tsx
  'typeLineForm.typeALine': 'Type a line',
  'typeLineForm.sayItInEnglish': 'Say it in English',
  'typeLineForm.add': 'Add',

  // report/ProblemReportModal.tsx
  'problemReportModal.copyOrDownloadTheReport': 'Copy or download the report, then email it to <0>{inbox}</0>.',
  'problemReportModal.copyReport': 'Copy report',
  'problemReportModal.downloadReport': 'Download report',
  'problemReportModal.openAnEmail': 'Open an email',
  'problemReportModal.whatWentWrong': 'What went wrong?',
  'problemReportModal.pickTheClosestOneNothing': 'Pick the closest one. Nothing is sent until you check it at the end.',
  'problemReportModal.next': 'Next',
  'problemReportModal.theseAnswersWillBePublic':
    'These answers will be <0>public</0> on GitHub. Skip anything you don’t know. Don’t write student names, room codes or PINs.',
  'problemReportModal.whatHappenedOptional': 'What happened? (optional)',
  'problemReportModal.exampleSpanishCaptionsStoppedAfter': 'Example: Spanish captions stopped after a few minutes.',
  'problemReportModal.howCanWeMakeIt': 'How can we make it happen again? (optional)',
  'problemReportModal.exampleChooseSpanishPressStart':
    'Example: Choose Spanish, press Start Listening, talk for 5 minutes.',
  'problemReportModal.back': 'Back',
  'problemReportModal.skip': 'Skip',
  'problemReportModal.theseArePrivateTheyGo':
    'These are <0>private</0>. They go only to the OverHeard maintainer by email, never to GitHub.',
  'problemReportModal.otherCommentsOptional': 'Other comments (optional)',
  'problemReportModal.yourEmailIfYouWant': 'Your email, if you want to hear when it’s fixed (optional)',
  'problemReportModal.publicOnGithubAnyoneCan': 'Public on GitHub: anyone can see this',
  'problemReportModal.title': 'Title',
  'problemReportModal.whatHappened': 'What happened?',
  'problemReportModal.notGiven': 'Not given.',
  'problemReportModal.howToMakeItHappen': 'How to make it happen again',
  'problemReportModal.diagnostics': 'Diagnostics',
  'problemReportModal.neverIncludedAudioCaptionsTranslations':
    'Never included: audio, captions, translations, student information, room codes, PINs or saved lessons.',
  'problemReportModal.privateEmailedOnlyToThe': 'Private: emailed only to the maintainer',
  'problemReportModal.otherComments': 'Other comments',
  'problemReportModal.none': 'None.',
  'problemReportModal.yourEmail': 'Your email',
  'problemReportModal.iCheckedThisSendIt': 'I checked this. Send it.',
  'problemReportModal.automaticSendingIsntSetUp': 'Automatic sending isn’t set up on this server yet.',
  'problemReportModal.youreOfflineSoThisCant': 'You’re offline, so this can’t be sent right now.',
  'problemReportModal.sending': 'Sending…',
  'problemReportModal.sendReport': 'Send report',
  'problemReportModal.checking': 'Checking…',
  'problemReportModal.thankYouYourReportWas': 'Thank you. Your report was sent.',
  'problemReportModal.seeItOnGithub': 'See it on GitHub',
  'problemReportModal.yourPrivateCommentsOrEmail': 'Your private comments or email didn’t go through.',
  'problemReportModal.youreOfflineSoTheReport': 'You’re offline, so the report wasn’t sent.',
  'problemReportModal.tooManyReportsWereSent': 'Too many reports were sent from here just now.',
  'problemReportModal.theReportCouldntBeSent': 'The report couldn’t be sent.',
  'problemReportModal.close': 'Close',
  'problemReportModal.reportSent': 'Report sent',
  'problemReportModal.sendItAnotherWay': 'Send it another way',
  'problemReportModal.closeProblemReport': 'Close problem report',
  'problemReportModal.anythingPrivateToAdd': 'Anything private to add?',
  'problemReportModal.checkBeforeSending': 'Check before sending',
  'problemReportModal.copiedPasteIntoEmail': 'Copied. Paste it into an email.',
  'problemReportModal.couldntCopyUseDownload': 'Couldn’t copy here. Use Download instead.',
  'problemReportModal.somethingNotWorking': 'Something not working?',
  'problemReportModal.somethingNotWorkingStep': 'Something not working? Step {step} of {total}',
  'problemReportModal.catMicCaptions': 'Microphone or captions',
  'problemReportModal.catMicCaptionsHint': 'Listening won’t start, stops, or captions are wrong or missing.',
  'problemReportModal.catTranslation': 'Translation',
  'problemReportModal.catTranslationHint': 'A language doesn’t translate, is slow, or says it needs the internet.',
  'problemReportModal.catReadAloud': 'Read-aloud voices',
  'problemReportModal.catReadAloudHint': 'A voice won’t download, play, or sounds wrong.',
  'problemReportModal.catConversationLecture': 'Conversation or Lecture',
  'problemReportModal.catConversationLectureHint': 'Speaker switching, the lecture transcript, or saving it.',
  'problemReportModal.catStudentRoom': 'Student rooms',
  'problemReportModal.catStudentRoomHint': 'Students can’t join, or captions don’t reach their devices.',
  'problemReportModal.catPopoutDisplay': 'Pop-out or display',
  'problemReportModal.catPopoutDisplayHint': 'The floating caption window, text size, or dark mode.',
  'problemReportModal.catOther': 'Something else',
  'problemReportModal.catOtherHint': 'Anything that doesn’t fit above.',

  // rooms/LectureFiles.tsx
  'lectureFiles.importJson': 'Import JSON',
  'lectureFiles.importLectureJson': 'Import lecture JSON',
  'lectureFiles.replaceThisLectureWithImported':
    'Replace this lecture with the imported file? Export JSON first to keep the current transcript.',

  // rooms/LecturePip.tsx
  'lecturePip.translationUnavailable': 'translation unavailable',
  'lecturePip.overheardLectureCaptions': 'OverHeard — Lecture captions',
  'lecturePip.popOutLecture': 'Pop out<0> lecture</0>',

  // rooms/StudentLinks.tsx
  'studentLinks.copyLinkForLinkcode': 'Copy link for {linkCode}',
  'studentLinks.copied': 'Copied',
  'studentLinks.copy': 'Copy',
  'studentLinks.showJoinInfoForLinkcode': 'Show join info for {linkCode}',
  'studentLinks.showJoinInfo': 'Show join info',
  'studentLinks.joinLinksForThisRoom':
    'Join links for this room, e.g. one for ESL students that reads aloud only in English',
  'studentLinks.studentLinks': 'Student links',
  'studentLinks.closeStudentLinks': 'Close student links',
  'studentLinks.close': 'Close',
  'studentLinks.linksToThisRoomFor': 'Links to this room for different groups. Everyone sees the same live captions.',
  'studentLinks.theRoomOwnLinkAlways': "The room's own link, always live. {full}.",
  'studentLinks.removeLinkCode': 'Remove link {code}',
  'studentLinks.removeThisLinkStudentsOn': 'Remove this link (students on it are disconnected)',
  'studentLinks.aRoomCanHaveUp': 'A room can have up to {MAX_PANEL_LINKS} extra links.',
  'studentLinks.studentsOnThisLinkGet': 'Students on this link get',
  'studentLinks.studentLinkLimit': 'Student link limit',
  'studentLinks.newLinkCode': 'New link code',
  'studentLinks.newStudentLinkCode': 'New student link code',
  'studentLinks.addAStudentLink': 'Add a student link',
  'studentLinks.levelFull': 'Full audio and text translations',
  'studentLinks.levelListenEnglish': 'English audio with text translations',
  'studentLinks.levelEnglishOnly': 'English only; no translations',
  'studentLinks.levelFullHint': 'Captions in their language, read aloud in their language',
  'studentLinks.levelListenEnglishHint': 'Captions in their language, but read aloud only in English',
  'studentLinks.levelEnglishOnlyHint': 'English captions and English audio; no translation',
  'studentLinks.connected.one': '{count} connected',
  'studentLinks.connected.other': '{count} connected',
  'studentLinks.studentLinksCount': 'Student links ({count})',

  // rooms/TeacherRoomControls.tsx
  'teacherRoomControls.live': 'Live',
  'teacherRoomControls.endedRejoinable': 'Ended · rejoinable',
  'teacherRoomControls.expired': 'Expired',
  'teacherRoomControls.statusUnknown': 'Status unknown',
  'teacherRoomControls.checking': 'Checking…',
  'teacherRoomControls.roomCode': 'Room: {code}',
  'teacherRoomControls.studentRoomLink': 'Student room link',
  'teacherRoomControls.linkCopied': 'Link copied',
  'teacherRoomControls.copyStudentLink': 'Copy student link',
  'teacherRoomControls.copyStudentLink2': 'Copy<0> student</0> link',
  'teacherRoomControls.showJoinCode': 'Show join code',
  'teacherRoomControls.joinCode': 'Join code',
  'teacherRoomControls.joinThisRoom': 'Join this room',
  'teacherRoomControls.closeJoinInfo': 'Close join info',
  'teacherRoomControls.followTheLiveCaptionsIn': 'Follow the live captions in English',
  'teacherRoomControls.followTheLiveCaptionsIn2': 'Follow the live captions in your language',
  'teacherRoomControls.dismissUnavailableRoom': 'Dismiss unavailable room',
  'teacherRoomControls.endRoom': 'End room',
  'teacherRoomControls.enterARoomCodeAnd': 'Enter a room code and PIN to open a room for students',
  'teacherRoomControls.connecting': 'Connecting…',
  'teacherRoomControls.createRoom': 'Create room',
  'teacherRoomControls.rejoinRoom': 'Rejoin room',
  'teacherRoomControls.reopenARoomYouCreated': 'Reopen a room you created before, with its code and PIN',
  'teacherRoomControls.createARoom': 'Create a room',
  'teacherRoomControls.rejoinARoom': 'Rejoin a room',
  'teacherRoomControls.closeWithoutCreatingARoom': 'Close without creating a room',
  'teacherRoomControls.closeWithoutRejoining': 'Close without rejoining',
  'teacherRoomControls.close': 'Close',
  'teacherRoomControls.roomCodeBlankRandom': 'Room code (blank = random)',
  'teacherRoomControls.roomCode2': 'Room code',
  'teacherRoomControls.roomCodeBlankPicksA': 'Room code (blank picks a random one)',
  'teacherRoomControls.eGMurphyP3': 'e.g. murphy-p3',
  'teacherRoomControls.pin4Characters': 'PIN (4+ characters)',
  'teacherRoomControls.roomPin': 'Room PIN',
  'teacherRoomControls.pin': 'PIN',
  'teacherRoomControls.hideRoomPin': 'Hide room PIN',
  'teacherRoomControls.showRoomPin': 'Show room PIN',
  'teacherRoomControls.hidePin': 'Hide PIN',
  'teacherRoomControls.showPin': 'Show PIN',
  'teacherRoomControls.create': 'Create',
  'teacherRoomControls.rejoin': 'Rejoin',
  'teacherRoomControls.history': 'History',
  'teacherRoomControls.recentRoomHistory': 'Recent room history',
  'teacherRoomControls.recentRooms': 'Recent rooms',
  'teacherRoomControls.liveOnly': 'Live only',
  'teacherRoomControls.refreshRoomStatus': 'Refresh room status',
  'teacherRoomControls.refreshStatus': 'Refresh status',
  'teacherRoomControls.clear': 'Clear',
  'teacherRoomControls.clickARoomNameEnter':
    'Click a room name, enter your PIN, and click Rejoin room. PINs are never saved.',
  'teacherRoomControls.noRoomsCreatedOnThis': 'No rooms created on this browser yet.',
  'teacherRoomControls.noLiveRoomsRightNow':
    'No live rooms right now. Uncheck Live only to see ended or expired rooms.',
  'teacherRoomControls.sharingLive': 'Sharing live',
  'teacherRoomControls.nowConnectedMostAtOnce':
    '· {now} connected<0> (most at once: {peak}, {joined} joined in all)</0>',
  'teacherRoomControls.studentsWithThisRoomOpen':
    'Students with this room open now, the most at once, and how many different students have joined. A student counts once however many tabs or reconnects, and an open tab counts even if no one is looking at it. Updated every few seconds.',
  'teacherRoomControls.retry': 'Retry',
  'teacherRoomControls.youreOfflineRoomsNeedAn':
    'You’re offline. Rooms need an internet connection; you can still start the lecture on this device.',
  'teacherRoomControls.createOrRejoinThenStart':
    'Create or rejoin a room, then click Start lecture. You can share the join code before you start.',
  'teacherRoomControls.useTheSameRoomCode':
    'Use the same room code every day (e.g. murphy-p3) and post its link once; students who open it early wait until you start. Create room reopens a code that is still active when the PIN matches. Export JSON to keep a copy.',
  'teacherRoomControls.howRoomsWork': 'How rooms work',
  'teacherRoomControls.orOpenAndEnterCode': 'or open <0>{host}</0> and enter code <1>{code}</1>',

  // summary/SummaryOffer.tsx
  'summaryOffer.theLectureChangedLinecountLines': 'The lecture changed ({lineCount} lines now).',
  'summaryOffer.thisLectureHasLinecountLines': 'This lecture has {lineCount} lines.',
  'summaryOffer.updateSummaryAndSave': 'Update the summary and save it to Google Drive?',
  'summaryOffer.addSummaryAndSave': 'Add a summary at the top and save it to Google Drive?',
  'summaryOffer.makeItsSummaryAgain': 'Make its summary again?',
  'summaryOffer.addASummaryAtThe': 'Add a summary at the top for students?',
  'summaryOffer.saveItToGoogleDrive': 'Save it to Google Drive?',
  'summaryOffer.updateAndSave': 'Update and save',
  'summaryOffer.summarizeAndSave': 'Summarize and save',
  'summaryOffer.makeItAgain': 'Make it again',
  'summaryOffer.makeSummary': 'Make summary',
  'summaryOffer.saveToDrive': 'Save to Drive',
  'summaryOffer.endOfLecture': 'End of lecture',
  'summaryOffer.noThanks': 'No thanks',

  // summary/SummaryRow.tsx
  'summaryRow.writingASummaryOfThe': 'Writing a summary of the lecture…',

  // tour/GuidedTour.tsx
  'guidedTour.stepNumber': 'Step {step}',
  'guidedTour.next': 'Next',
  'guidedTour.back': 'Back',
  'guidedTour.done': 'Done',
  'guidedTour.skipTour': 'Skip tour',
  'guidedTour.overheardTour': 'OverHeard tour',

  // tour/TourReplayButton.tsx
  'tourReplayButton.replayTour': 'Replay tour',
  'tourReplayButton.aShortWalkThroughThe': 'A short walk through the main buttons, like on your first visit.',

  // tour/teacherSteps.tsx (the desktop tour's words are Bryan's own; keep his voice)
  'teacherSteps.welcomeToOverheard': 'Welcome to OverHeard!',
  'teacherSteps.welcomeBody':
    'OverHeard turns what you say into live English captions, and can provide automatic translations for your students.',
  'teacherSteps.welcomeTourNote': 'This short tour highlights key features and how to use them.',
  'teacherSteps.listenTitle': 'Start listening',
  'teacherSteps.clickThisButtonOrPress':
    'Click this button, or press the Space bar, and start talking! Your words will be transcribed in English while translations appear side-by-side automatically.',
  'teacherSteps.pickLanguagesForTranslation': 'Pick languages for translation',
  'teacherSteps.chooseUpToThreeLanguages':
    'Choose up to three languages for simultaneous live translations. You can also just show the English captions, like subtitles.',
  'teacherSteps.viewsTitle': 'Three ways to show captions',
  'teacherSteps.viewsColumns': '<0>Columns:</0> Languages side-by-side. Great for projectors, SmartBoards, etc.',
  'teacherSteps.viewsLectureConversation':
    '<0>Lecture/Conversation:</0> A running lecture transcript with live student rooms, perfect for distance learning or when students have their own devices, OR a 1-on-1 conversation across languages.',
  'teacherSteps.popOutTitle': 'Pop out captions',
  'teacherSteps.popOutUpToThreeLanguages':
    'Up to three languages in an always-on-top window that allows you to show slideshows, videos, PDFs, etc., while continuing to provide linguistic accessibility.',
  'teacherSteps.settingsTitle': 'Settings',
  'teacherSteps.settingsBody':
    "Choose the language of OverHeard's own interface, default reader voices for every supported language, install language packs ahead of time, and control how OverHeard uses your device storage and microphone(s).",
  'teacherSteps.pasteTitle': 'Paste text',
  'teacherSteps.pasteTextFromOtherSources':
    'Paste text (a reading, directions, etc.) from other sources directly into OverHeard. Get an immediate translation in a language of your choice, with the ability to hear the text read aloud, AND the option to download an MP3 of the text being read in English or the language of translation.',
  'teacherSteps.saveAndOpen': 'Save and Open',
  'teacherSteps.saveALectureTranscript':
    'Save a lecture transcript directly to your Google Drive account, and import a past lecture the same way. Or, export or import lectures as JSON files to keep a local copy with no accounts needed!',
  'teacherSteps.lectureTitle': 'Lecture',
  'teacherSteps.createATimestampedTranscript':
    'Create a timestamped transcript of an entire lesson or class period with automatic live translation into up to three languages. Click a transcribed line to fix misheard speech.',
  'teacherSteps.studentRooms': 'Student rooms',
  'teacherSteps.createARoomToAllow':
    'Create a room to allow students to follow along with your lecture on their own devices, in their own languages. Use a unique, consistent room name for each of your classes so you can post a single link for students to access.',
  'teacherSteps.youCanAlsoCreateStudentRooms':
    'You can also create student rooms with structured language supports. After creating a room, clicking “<0/> Student links” makes a link for each of the following levels of support:',
  'teacherSteps.esl1FullAudioAndText': '<0>-esl1:</0> full audio and text translations',
  'teacherSteps.esl2EnglishAudioWithText': '<0>-esl2:</0> English audio with text translations',
  'teacherSteps.esl3EnglishOnly': '<0>-esl3:</0> English only',
  'teacherSteps.lectureFileTitle': 'After class',
  'teacherSteps.whenALongLectureEnds':
    "When a long lecture ends, OverHeard offers to add a short AI summary of the day's lesson to the top of its transcript and to save that transcript to Google Drive. Students can open that transcript file later to re-read or re-listen to your lecture.",
  'teacherSteps.conversationTitle': 'Conversation',
  'teacherSteps.theModeToFacilitate':
    "The mode to facilitate a 1-on-1 talk, like a parent-teacher meeting or a student check-in. Each speaker can talk in their own language, and have their speech automatically translated into the other person's language of choice. Choose to have the translations presented silently or have them read out loud.",
  'teacherSteps.faceToFaceView': 'Face-to-Face View',
  'teacherSteps.isThereATabletOrScreen':
    'Is there a tablet or screen flat on the table between you two? Activate this view to turn the far half of the screen upside down so each person can read the conversation right-side-up.',
  'teacherSteps.helpIsAllYouNeed': 'Help is all you need',
  'teacherSteps.thisButtonAvailableFromAll':
    "This button, available from all views, opens the full guide to OverHeard's features and functionality. Replay this very tour anytime from the guide, or from the Settings page!",
  'teacherSteps.pickALanguageForTranslation': 'Pick a language for translation',
  'teacherSteps.chooseALanguageForLiveTranslation':
    'Choose a language for live translation. Tap it to pick another one.',
  'teacherSteps.tapThisButtonAndStartTalking':
    'Tap this button and start talking! Your words will be transcribed in English while translations appear automatically. Press and hold it to switch to Lecture or Conversation.',
  'teacherSteps.replayThisTourAnytime': 'Replay this very tour anytime from the guide, or from the Settings page!',

  // tts/VoiceSelect.tsx
  'voiceSelect.labelSaved': '{label} — saved',
  // rooms/roomCodeText.ts (a room or student link code that can't be used)
  'roomCode.notAllowed':
    'Codes can’t have {characters}. Use only letters (a–z), numbers, hyphens (-) and underscores (_).',
  'roomCode.spaces': 'spaces',
  'roomCode.length': 'Codes need 3–40 characters. This one has {length}.',
  'roomCode.start': 'Codes must start with a letter or number, not a hyphen or underscore.',
  'roomCode.reserved': '“{code}” is already used by another page. Choose another code.',

  // rooms/useTeacherRoom.ts
  'useTeacherRoom.theOverheardServerIsTemporarily':
    'The OverHeard server is temporarily busy or restarting. Please try again in a moment.',
  'useTeacherRoom.youAppearToBeOffline': 'You appear to be offline. Reconnect to the internet and try again.',
  'useTeacherRoom.theServerTookTooLong':
    'The server took too long to respond. Please check your connection and try again.',
  'useTeacherRoom.couldNotReachTheOverheard':
    'Could not reach the OverHeard server. Check your internet connection or refresh the page, then try again.',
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
  'useTeacherRoom.couldNotEndRoom': 'Could not end room.',
  'useTeacherRoom.roomEndedJoined.one': 'Room {code} ended. {count} student joined; most at once: {peak}.',
  'useTeacherRoom.roomEndedJoined.other': 'Room {code} ended. {count} different students joined; most at once: {peak}.',

  // rooms/roomHistory.ts
  'roomHistory.justNow': 'Just now',
  'roomHistory.minsMAgo': '{mins}m ago',
  'roomHistory.hoursHAgo': '{hours}h ago',
  'roomHistory.daysDAgo': '{days}d ago',

  // summary/useLectureSummary.ts
  'useLectureSummary.couldntMakeTheSummary': 'Couldn’t make the summary.',
  'useLectureSummary.removeTheLectureSummary': 'Remove the lecture summary? You can make a new one from the File menu.',
  'useLectureMode.clearTheEntireLectureTranscript': 'Clear the entire lecture transcript?',

  // speech/useCaptionSpeech.ts
  'useCaptionSpeech.reconnectingSpeechService': 'Reconnecting speech service…',
  'useCaptionSpeech.speechServiceUnavailableRetrying': 'Speech service unavailable — retrying…',
  'useCaptionSpeech.onDeviceSpeechNotAvailable': 'On-device speech not available here — using Google’s speech service.',
  'useCaptionSpeech.offlineNoOnDeviceSpeech': 'Offline, and on-device speech isn’t installed on this device.',

  // pip/usePipWindow.ts
  'usePipWindow.floatingPictureInPictureRequires':
    'Floating Picture-in-Picture requires desktop Chrome or Edge. Try tiling windows side-by-side instead.',
  'usePipWindow.overheardLiveCaptions': 'OverHeard — Live Captions',
  'usePipWindow.popOutWindowsAreBlocked':
    'Pop-out windows are blocked inside embedded preview frames. Click "Open Full Tab" in the top banner to pop out captions over slides.',
  'usePipWindow.couldNotOpenFloatingWindow': 'Could not open floating window. Try again, or tile windows side-by-side.',

  // conversation/useLectureSpeech.ts
  'useLectureSpeech.speechRecognitionIsUnavailableIn':
    'Speech recognition is unavailable in this browser. You can type a line below.',
  'useLectureSpeech.microphonePermissionIsRequiredYou': 'Microphone permission is required. You can type a line below.',
  'useLectureSpeech.reconnectingSpeechService': 'Reconnecting speech service…',
  'useLectureSpeech.speechServiceUnavailableRetrying': 'Speech service unavailable — retrying…',

  // conversation/useTwoWayWorkspace.ts
  'useTwoWayWorkspace.speechRecognitionDoesnTSupport':
    "Speech recognition doesn't support {language} in this browser. You can type a message below.",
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
  'googleDrive.savedInDrive': 'Saved "{name}" in Google Drive ({folder}).',
  'googleDrive.updatedInDrive': 'Updated "{name}" in Google Drive ({folder}).',
  'googleDrive.openedFromDrive': 'Opened "{name}" from Google Drive.',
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
  'packStorage.description':
    'Translation packs Chrome downloaded for “Only on this device” translation. Chrome keeps them for every website and doesn’t tell websites how big they are.',
  'packStorage.cannotRemove':
    'Chrome doesn’t let websites delete these packs, so OverHeard can’t do it for you. To remove them, copy {page} into Chrome’s address bar, press Enter, and click Uninstall next to each language. Chrome downloads a pack again the next time you pick that language with “Only on this device” translation.',
  'packStorage.sizeHint': 'tens of MB each',

  // translation/useLanguagesNeedingOnline.ts

  // translation/useLanguagesNeedingOnline.ts
  'needOnline.label.one': '⚠ {names}: needs online translation',
  'needOnline.label.other': '⚠ {names}: need online translation',
  'needOnline.cantTranslateHere.one':
    '{names} can’t be translated on this device alone, so it stays untranslated on this screen. Choose On-device first or an online translator to translate it.',
  'needOnline.cantTranslateHere.other':
    '{names} can’t be translated on this device alone, so they stay untranslated on this screen. Choose On-device first or an online translator to translate them.',
  'needOnline.studentsStillTranslate':
    'Students in a live room still get these translations on their own devices, online, unless they chose Only on this device.',
  'needOnline.onlyDeviceCantTranslate.one':
    '⚠ {names}: “Only on this device” can’t translate this language, so it stays untranslated on this screen.',
  'needOnline.onlyDeviceCantTranslate.other':
    '⚠ {names}: “Only on this device” can’t translate these languages, so they stay untranslated on this screen.',
  'needOnline.onlyDeviceCantTranslateLecture.one':
    '⚠ {names}: “Only on this device” can’t translate this language, so it stays untranslated on this screen (students in a live room still get it online).',
  'needOnline.onlyDeviceCantTranslateLecture.other':
    '⚠ {names}: “Only on this device” can’t translate these languages, so they stay untranslated on this screen (students in a live room still get them online).',
  'needOnline.chooseTranslator': 'Choose On-device first or an online translator.',
  'needOnline.openAllControlsAndChoose': 'Open all controls and choose On-device first or an online translator.',
  'needOnline.openAllControlsToChoose': 'Open all controls to choose another translator.',
  'needOnline.chooseInTranslatorMenu': 'Choose <0>On-device first</0> or an online translator in the Translator menu.',

  // translation/bergamot/storage.ts
  'bergamotStorage.title': 'On-device translation models',
  'bergamotStorage.description':
    'Translation models saved on this device so captions can translate here, without sending the text online, where Chrome’s built-in translator can’t (Safari, Firefox, some Chromebooks, and languages like Urdu and Swahili).',
  'bergamotStorage.removeAll': 'delete all on-device translation models',
  'bergamotStorage.afterRemove':
    'Each language will need to download its model again ({size} each) before it can translate on this device. Until then captions use online translation, or stay untranslated with “Only on this device”.',
  'bergamotStorage.afterRemoveItem':
    'This language will need to download its model again before it can translate on this device. Until then its captions use online translation, or stay untranslated with “Only on this device”.',
  'bergamotStorage.leftovers': 'Unfinished or old translation downloads',
  'bergamotStorage.engine': 'Translation engine (shared by every language except Swahili)',
  'bergamotStorage.emptyWithChrome':
    'Nothing needed here yet: in this browser, Chrome’s language packs above do the on-device translating. OverHeard saves a model here only for a language Chrome can’t translate, such as Urdu or Swahili, after you click its download button.',
  'languagePacks.title': 'Language packs',
  'languagePacks.description':
    'Download a language ahead of time so “Only on this device” translation is ready the moment class starts, even without internet. Chrome downloads its own pack for most languages; for the rest, and in other browsers, OverHeard saves its own model (size shown).',
  'languagePacks.installed': 'Installed',
  'languagePacks.download': 'Download',
  'languagePacks.downloadLanguage': 'Download {language}',
  'languagePacks.downloading': 'Downloading…',
  'languagePacks.downloadingPercent': 'Downloading {percent}%',
  'languagePacks.unavailable': 'Not available on this device',
  'languagePacks.failed': 'Didn’t download. Try again.',
  'languagePacks.clickAgain': 'Chrome needs one more click',

  // tts/voiceStorage.ts
  'voiceStorage.title': 'Downloaded voices',
  'voiceStorage.description':
    'Reader voices saved on this device so read-aloud starts fast and works offline. A deleted voice downloads again the next time it reads aloud (you need to be online).',
  'voiceStorage.removeAll': 'delete all downloaded voices',
  'voiceStorage.afterRemove':
    'Read-aloud will need to download each voice again (about 60–120 MB each) before it can speak, and won’t work offline until you save the voices again.',
  'voiceStorage.afterRemoveItem':
    'Read-aloud will need to download it again before this voice can speak, and it won’t work offline until you save it again.',
  'voiceStorage.leftovers': 'Unfinished voice downloads',
  'voiceStorage.engine': 'Voice engine (shared by every voice and on-device Swahili translation)',
  'voiceStorage.noLongerOffered': 'Voice no longer offered ({id})',
  'voiceStorage.mmsTitle': 'Downloaded Meta MMS voices',
  'voiceStorage.mmsDescription':
    'Meta MMS reader voices (Swahili, Haitian Creole, Somali, Indonesian, Turkish) saved on this device so read-aloud starts fast and works offline. They use the same voice engine as the voices above. A deleted voice downloads again the next time it reads aloud (you need to be online).',
  'voiceStorage.mmsRemoveAll': 'delete all downloaded Meta MMS voices',
  'voiceStorage.mmsAfterRemove':
    'Read-aloud will need to download each Meta MMS voice again ({size} each) before it can speak, and won’t work offline until you save the voices again.',
  'voiceStorage.mmsAfterRemoveItem':
    'Read-aloud will need to download it again ({size}) before this voice can speak, and it won’t work offline until you save it again.',
  'voiceStorage.mmsLeftovers': 'Unfinished Meta MMS voice downloads',

  // useOnline
  'useOnline.needsInternet': 'Needs an internet connection',

  // summaryApi
  'summaryApi.notConfigured': 'Summaries aren’t set up on this OverHeard server yet.',
  'summaryApi.tooShort': 'A summary needs a lecture of at least {lines} lines.',
  'summaryApi.tooLong': 'This lecture is too long to summarize in one go.',
  'summaryApi.invalid': 'Couldn’t make the summary: the server didn’t accept the transcript.',
  'summaryApi.rateLimited': 'Too many summaries were asked for in the last few minutes. Try again in a minute.',
  'summaryApi.dailyLimit': 'OverHeard has made all the summaries it can today. Try again tomorrow.',
  'summaryApi.noLesson': 'The AI didn’t find a lesson to summarize in this transcript.',
  'summaryApi.failed': 'Couldn’t make the summary just now. Try again in a moment.',
  'summaryApi.offline': 'You’re offline. Summaries need the internet.',

  // uiLanguagePicker
  'uiLanguagePicker.pageLanguage': 'Page language',
  'uiLanguagePicker.hint': 'Menus, buttons and help. Captions keep the languages you chose for them.',
  'uiLanguagePicker.drafted':
    'This translation was drafted by machine, so some wording may be off. You can switch back to English here at any time.',

  // micPicker
  'micPicker.microphone': 'Microphone',
  'micPicker.hint':
    'Which mic OverHeard listens to on this device. Pick your wireless receiver here if captions hear the laptop instead.',
  'micPicker.defaultMic': 'Default microphone',
  'micPicker.unnamedMic': 'Microphone {number}',
  'micPicker.savedMic': 'Your saved mic',
  'micPicker.savedMicMissing': 'Your saved mic (not plugged in)',
  'micPicker.namesHidden': 'The browser hides mic names until you allow the mic.',
  'micPicker.showNames': 'Show mic names',
  'micPicker.missing': 'Your saved mic isn’t plugged in, so OverHeard listens to the default mic until it’s back.',
  'micPicker.restartToSwitch': 'The mic is on. Stop and start it to switch right away.',
  'micPicker.unsupported':
    'This browser’s speech recognition always uses its own default mic. To change it, set the default input in your computer’s sound settings, or the microphone in the browser’s site settings for this page.',
  'micPicker.wrongMic': 'Still hearing the wrong mic?',
  'micPicker.browserStepsIntro': 'Set the mic in the browser itself:',
  'micPicker.step1': 'Copy this address:',
  'micPicker.copy': 'Copy',
  'micPicker.copied': 'Copied',
  'micPicker.step2': 'Open a new tab, paste it into the address bar and press Enter.',
  'micPicker.step3': 'In the menu at the top, choose your mic (for example your wireless receiver).',
  'micPicker.step4': 'Come back to this tab and reload the page.',
  'speakerLanguage.speaker': 'Speaker',
  'speakerLanguage.speakerLanguage': "Speaker's language",
  'lectureTranscript.listeningContinuouslyInLanguage': 'Listening continuously in {language}…',
  'languagePills.speakerTalksNameChangeLanguage': 'Spoken language: {name}. Change language',
  'languagePills.swapLanguages': 'Swap languages',
  'languagePills.languageBeingSpoken': 'Language being spoken',
  'speakerLanguage.whatIsThis': 'What does Speaker mean?',
  'speakerLanguage.tipEnglish':
    'The language the person at the microphone speaks. Leave it on English for an English speaker. Pick another language and OverHeard listens in that language, translates each line into English, then into your caption languages.',
  'speakerLanguage.tipOther':
    "OverHeard listens in {language}. Each line is translated into English, then into your other caption languages. The {language} column shows the speaker's own words.",
  'columnsView.translatedFromLanguage': 'Translated from {language}',
  'columnsView.listeningSpeakNaturallyInLanguage': 'Listening… speak naturally in {language}.',
};
