# TODO

## How OverHeard is used

1. **Projector / smartboard:** the teacher presents, and captions float over the slides in the
   pop-out (Document Picture-in-Picture) window.
2. **Laptop on the desk:** the teacher carries the laptop to a student or small group, sets it
   down in front of everyone, and shows live captions in the column view.
3. **Conversation mode:** a one-on-one, two-way conversation with a student, or English ↔
   English with a deaf or hard-of-hearing person.

---

## Open

### Lecture in another spoken language

Started: Lecture and Columns can hear a speaker in any of OverHeard's languages and caption them in English and
every caption language, by translating each line into English first. The plan, what's built and the
next steps are in [`docs/SOURCE-LANGUAGE.md`](docs/SOURCE-LANGUAGE.md).

- [x] Columns mode can hear another language too.
- [ ] Warn when the browser has no speech recognition for the chosen spoken language.
- [ ] Let the teacher correct the words as said, not only their English.

### Student link limits: listen in the teacher's spoken language

Student links (`ROOMS.md`, "Student links with limits") can limit read-aloud to English. "English"
really means "the language the teacher speaks", which is always English today.

- [ ] When lectures can be spoken in another language, make the limited read-aloud language follow
      the lecture's spoken language, and let the teacher choose it per link if needed.

### End-of-lecture summary

Started: the teacher sees how many students are connected (now, per link, the most at once, and how
many different students joined), and **End room** reports them (`ROOMS.md`, "Connected students").

- [ ] Decide what else the summary shows (length, lines, languages used…) and whether it goes into
      the JSON export. The counts are server-side today and are not exported.

### Practice questions and lecture summaries (teacher feedback, 2026-12-07)

Both need a text-generating AI model. The server has none today (translation is MT only).

**Model: start with Claude Haiku 5.5, on the server (owner's decision, 2026-12-07).** Local or
on-device models (e.g. Chrome's Gemini Nano) are ruled out: school Chromebooks can't run them. Haiku
won AllHail's image tests, which doesn't prove it's the best or cheapest for lecture text, so a
bake-off (below) can still replace it.

Copy AllHail's setup (`BPMData/AllHail`, read as a reference only): `server/describe.ts` calls
OpenRouter (`https://openrouter.ai/api/v1/chat/completions`) as `anthropic/claude-haiku-5.5` with
`OPENROUTER_API_KEY`, and `server/visionConfig.ts` keeps the model settings in config. In AllHail's
bake-offs (its `PLAN.md`) Haiku answered in about 0.5 s and gave the most natural answers.

Lecture summaries are built (`docs/SUMMARIES.md`, `server/summary.ts`); practice questions are not.

- [x] Send `reasoning: { enabled: false }`: with thinking on, Haiku can think until it runs out of
      room and return nothing (AllHail).
- [ ] Haiku made confident factual slips in AllHail (wrong titles, wrong series numbers). The summary
      prompt tells it to use only what the transcript says (done). Still to do: try the prompts on a few real exported lectures before
      release (summary and both kinds of questions), checking each fact against the transcript.
- [ ] Run a text bake-off before or soon after release, like AllHail's `tools/vision-bakeoff/`: a few
      real exported lectures, the summary and both kinds of questions, from Haiku 5.5 and cheaper or
      different candidates (e.g. GLM 5.3 Flash, Gemini 3.5 Flash-Lite, Qwen 3.7 Flash). Judge them
      blind against the transcript, and compare cost and speed per lecture.
- [ ] Decide whether to keep a fallback model for Haiku outages, the way AllHail does (GLM 5.3 Flash,
      Gemini 3.5 Flash-Lite), or show "not available right now".
- [x] `deploy.yml` attaches `OPENROUTER_API_KEY` once the secret exists; `SUMMARY_DAILY_LIMIT`
      caps summaries per day. Without a key, the app still starts and summaries are hidden.
- [x] Owner: create the secret `overheard-openrouter-api-key` and grant access
      (`docs/SUMMARIES.md`). Created 2026-12-08: `overheard-run` can read it, `github-deployer`
      can see it. Summaries turn on at the next deploy.
- [ ] Measure the cost per lecture once the prompts exist. AllHail's photo answers cost a fraction of
      a cent each; a full lecture transcript is a longer input.

**1. Follow-up practice questions (student room).** A student selects some lines, or the whole
transcript, and asks for practice questions.

- [ ] Decide the kinds: **content** (about what the lecture said) and/or **language** (vocabulary,
      grammar or comprehension practice built from the sentences, whatever the topic). Possibly a
      choice in the request.
- [ ] Decide which language the questions are in: the student's caption language, English, or both
      (useful for ESL).
- [ ] Rate-limit it per room and per student (the reader ID used for the counts).
- [ ] Decide whether the teacher can turn it off per room or per student link (e.g. not during a
      test), and whether the teacher sees what was asked.
- [ ] Cache identical requests (same lines, kind and language) so a class asking for "the whole
      lecture" at the bell does not make 30 calls.

**2. Lecture summary, generated once per lecture.** The teacher and every student get the same
summary from one model call.

- [x] Made when the teacher clicks: one bar, when listening stops or the room ends (20+ lines),
      makes the summary and then opens the Drive save window. Also File → Make summary.
- [x] Stored on the room and sent with room updates, and saved at the top of the JSON export and
      Drive save.
- [x] Translated point by point with the existing MT path, not by the model.
- [ ] Decide whether the teacher can review or edit it before students see it. Today it reaches a
      live room at once; the teacher can remove it or make it again, but not edit it.
- [x] Lines added or deleted afterwards mark it out of date (by line count); the teacher can make
      it again. Editing a line's words doesn't.
- [ ] A summary made after **End room** isn't sent to students (the room no longer takes updates);
      it's only in the export.
- [ ] Rooms that end after an hour drop the summary with the transcript; students who come back
      later need the teacher's export. Revisit with durable storage (`If many teachers use it`).

Both should fit the end-of-lecture summary above: the counts, the summary and maybe the practice
questions could be one "after class" panel.

### Student page language: more languages

Students can switch the student room's own words (buttons, labels, status messages) to another
language with **Página en español** or **Página em português**. This is separate from the caption
language. The words are in `src/rooms/pageText.ts`, `pageText.es.ts` and `pageText.pt.ts`.

- [ ] Fix any Spanish or Brazilian Portuguese wording that students or families report. AI wrote both
      translations. No fluent speaker was available to check them, and the owner chose to offer them anyway.
- [ ] Add the other supported languages one at a time. Longer words
      can wrap the toolbar or outgrow buttons, so check each one at phone, Chromebook and zoomed sizes.
- [ ] Before adding Arabic, Dari, Pashto or Urdu, support right-to-left page text without
      mirroring the caption columns.
- [ ] Still in English: Settings, the problem report form, voice names, caption-language names in
      the menu, the browser tab title, and detailed export errors.

### Google Drive lecture saves — Cloud Console verification

Browser-side **Save to Drive** and **Open from Drive** are implemented (`src/lib/googleDrive.ts`, `src/components/DriveLectureActions.tsx`, `src/components/DriveSaveModal.tsx`, guarded by `src/lib/googleScopes.test.ts` for `drive.file`-only scope). Remaining checklist before relying on it in classrooms:

- [ ] Walk through the Google Cloud Console prerequisites: verify authorized OverHeard origins on the shared OAuth client / Picker API key (or set OverHeard's own `VITE_GOOGLE_*` config), branding/consent screen, and school-domain access without copying secrets into Git.
- [ ] Smoke-test real Chrome sign-in, cancellation/expired authorization, `OverHeard Saves` folder creation, save/update/`Save as`, selecting and importing a saved lecture, and switching accounts. (Local JSON export/import remains usable without Google sign-in.)

Durable saves to OverHeard's own server remain a separate future item. Live room state is temporary and discarded on server restart; Google Drive saves do not provide multi-instance room synchronization.

### Test a dedicated Android tablet for Grandpa (Fully Kiosk Browser)

Goal: a tablet that only runs OverHeard Conversation mode, survives reboots, and needs no
help from him.

1. First, check speech on any Android phone in Chrome: run the Grandpa scenario for 5+
   minutes. Watch for dropped turns, restart chimes, and the 2.5 s pause handoff.
2. Serve OverHeard over HTTPS, then install it as a PWA (Chrome menu → Install app).
3. Install Fully Kiosk Browser (Plus license, about €8). Set: start URL = OverHeard, launch
   on boot, keep screen on, hide status/navigation bars, PIN to exit, auto-grant microphone.
4. Try motion/camera wake, a power-cycle (does it come back on its own?), and remote admin.
5. Hardware: stand, always-on charger, and a clip-on mic if he speaks softly.
6. Fallback if Fully Kiosk isn't needed: Android screen pinning with a PIN to unpin.

If Chrome's speech handling on Android is the weak point, consider a Capacitor wrapper that
uses Android's native `SpeechRecognizer`.

### Face-to-face layout for a tablet (pinned)

Pinned until OverHeard is used on a tablet. In Conversation mode, split the screen top and
bottom and rotate the top half 180°. Two people facing each other across a tablet lying flat
can then each read their own side of the conversation right way up.

### Mobile layout, starting with the student room

Almost every page is hard to use at phone width. The student room comes first: a phone is a
good fit for a student who only reads along with the live translation. Once it works on a
phone, a QR code beside the student link becomes worth adding.

### Paste text to translate, read aloud, and save as MP3

Built in `src/paste/` (requested by ESL teachers, 2026-12-03). **Paste text** is in the teacher's
Lecture toolbar (All controls) and the student room (toolbar; phone settings sheet). It translates
**on this device only** (Chrome's translator, then Bergamot/Opus-MT) and never calls `/api/mt`.
Either side reads aloud from any sentence. The teacher page can save either side as an MP3 (Piper
or MMS voices; encoder ported from AllHail's `mp3Export.ts`).

- [ ] Try a full-length handout on a school Chromebook: translation speed and MP3 time.
- [ ] Languages with no on-device model (Haitian Creole, Somali, Pashto) show a "can't translate
      on this device" message. Revisit if small models appear.

### Rework the column view for the "laptop on the desk" use case

Not specified yet. Starting points: readable from across a desk at a slight angle, less
chrome around the captions, and possibly a one-language-at-a-time layout for a single
student. Decide after using it with a small group.

### Remaining modular cleanups (`ConversationMode.tsx`, `voices.ts`, Playwright E2E)

`src/App.tsx` (now ~299 lines), `server/app.ts`, and `server/routes/mt.ts` are extracted. Planned next cleanups (specs in `docs/plans/`):

- [x] Split `src/components/ConversationMode.tsx` into Two-Way and Lecture workspace hooks and toolbars while preserving state across sub-modes (`docs/plans/CONVERSATION_MODE_SPLIT.md`).
- [x] Split `src/tts/voices.ts` into static catalog data (`voiceCatalog.ts`) and runtime selection/preference helpers (`docs/plans/CONVERSATION_MODE_SPLIT.md`).
- [x] Add shared `/api/mt` & `/api/config` contract types (`docs/plans/TYPED_MT_CONTRACT.md`).
- [ ] Expand the Playwright browser suite with picture-in-picture and preference persistence coverage (`docs/plans/PLAYWRIGHT_E2E.md`). Live-room SSE has browser coverage.

### More international languages and reader voices

The first twelve languages came from the languages most spoken at home in the U.S. The
international additions so far are Hindi, Bengali, Urdu, Indonesian, Japanese, Swahili and
Turkish. Piper reader voices exist for English, Spanish, Portuguese, Vietnamese, Hindi, Bengali,
Urdu, Indonesian and Turkish; Meta MMS voices for Swahili, Haitian Creole, Somali, Indonesian
and Turkish (the default for all five).

- [x] **Reader voices for Arabic, Chinese, French, Ukrainian, Russian and Dari** are picked and in
      `src/tts/voices.ts` (Dari uses Iranian Persian voices; Chinese needs `src/tts/pinyin.ts`).
      Dropped: Ukrainian `ukrainian_tts` (a `text`-type model the bundled phonemizer can't run),
      French `gilles`/`mls_1840`, Russian `denis`/`ruslan`, Persian `gyro`/`reza_ibrahim`/`ganji`.
- [x] **Meta MMS as a second voice engine** (`src/tts/mmsEngine.ts`): Swahili (replaced Piper's
      Lanfrica), Haitian Creole, Somali, Indonesian, Turkish. Skipped: Arabic (no better than
      Kareem), Persian for Dari (poor), the community Swahili female voice. Names (Baraka, Jean,
      Abdi, Budi, Emre) are placeholders for the owner to vet.
- [x] **On-device Swahili translation** with Opus-MT (Transformers.js), alongside the Bergamot
      models; hosted on `BPMData/overheard-translation-models` (see `docs/offline-translation.md`).
- [x] **On-device Urdu → English and Dari → English** for Two-way (Mozilla `uren`, `faen`).
      Swahili → English stays online: only multilingual Opus-MT models exist (`mul-en`, `bnt-en`).
- [ ] **Native-speaker check of on-device Urdu, Swahili and Dari** before relying on them.
- [ ] **Haitian Creole, Somali, Pashto on-device:** no small model good enough yet (see
      `docs/offline-translation-spike.md`).
- [ ] **Bengali has 16 speakers in one model.** Speakers 0 and 3 (Arif) are offered; listen to the rest.
- [ ] **Japanese has no usable Piper voice.** `ja_JP-hi_fi_captain` needs the OpenJTalk
      phonemizer, not eSpeak, so Japanese uses the browser voice.

### Small cleanups

- `getOnDeviceTranslator`, `prepareOnDeviceTranslators` and `translateGoogleCloud` / `translateGtx`
  take an argument that can be a language code *or* a helper function. It works but is
  confusing; switch to an options object.
- Old branches in the repo: `ci-tests`, `fast-live-translation`, `popout-compact`,
  `popout-lines` and merged feature branches. Delete once you're sure nothing is on them.
- `PLAN.md` was Codex's plan for Conversation mode and is finished. Delete it, or keep it as
  history (the Conversation mode spec below links to nothing there).
- `ON_DEVICE_TIMEOUT_MS` in `src/App.tsx` is 10 s for the "On this device" mode, deliberately
  longer than the online translators' 2.5 s so slow results can be measured. Revisit it once
  you've seen real timings on the school MacBooks.

### If many teachers use it

- The Cloud Run service is set to a maximum of **1 instance**. That's fine for dozens of
  teachers, since the server mostly waits on other services. If you raise it, each instance
  keeps its own rate limits, translation cache, daily spending guards and "benched translator"
  list, so the guards become *per instance*. Divide the daily caps accordingly.
  Shared lecture rooms additionally require a shared room store and pub/sub before raising
  this limit; otherwise teachers and students can land on different instances.
- [ ] **Prove room recovery across two instances in staging.** Give both instances access to
  one room store and a pub/sub channel for teacher updates. Create a room on instance A,
  connect students to instance B, and confirm they receive live captions. Restart A
  mid-lecture, rejoin as the teacher with the same code and PIN, and publish another line.
  Check that every student sees the full transcript in order, including the new line, with
  no gaps or duplicates. Keep production at one instance until this passes and a capacity
  test or planned rollout justifies raising the limit.
  [Cloud Run guidance on synchronizing instances](https://docs.cloud.google.com/run/docs/triggering/websockets#synchronizing_data_between_instances)
- Watch the `[usage]` lines in the Cloud Run logs: active tabs, requests per translator,
  throttling, and how much of today's spending guards are used.
- If the link spreads beyond people you trust, add an access code. Anyone with the URL can
  currently use your translation quota.
- Gemini was removed (November 2026): on the free tier it allowed 5 requests a minute and may use
  what it receives to improve Google's products. If an LLM clean-up of finished lines comes back,
  use the owner's OpenRouter key with a small, fast model (the owner suggested Claude Haiku or
  GLM Flash), server-side only, with its own daily cap, and never in "On this device" mode.
  **Tested and dropped (November 2026):** a bake-off on a real 492-line lecture transcript asked
  Claude Haiku 5.5 and GLM 5.3 Flash (via OpenRouter) to fix misheard English only, with guards
  (no number or name changes, at most 3 words). About a quarter of the accepted fixes were wrong
  but plausible ("please definitely taxes" became "take notes"), and only 3–8% of lines improved.
  Not worth the privacy exception. A better microphone is the fix for recognition errors.
- Set a characters-per-day quota on the Cloud Translation API in Google Cloud (the "v2 and v3
  general model characters per day" row). `CLOUD_TRANSLATE_DAILY_CHARS` is counted in server
  memory and starts over on every restart, so it is not a hard cap on its own.

### Cut room stream bandwidth (after school; each step redeploys the server)

At scale, outbound bandwidth costs more than any server or Redis choice. Every room patch goes
to every student, about 3 a second while the teacher talks. Each patch is roughly 1 KB and
carries the live translation for **every** selected language, not just the student's own.
Rough estimate: 50,000 connected students would mean terabytes a month of egress, at about
$0.12/GB once past the free tier. The department pilot (~900 students) is a small fraction of
that. Measure before changing anything.

- [ ] **Measure.** Count bytes written to student streams in `server/rooms.ts` and add
      `bytesPerMinute` (and bytes per student) to the `[rooms]` log line. Read a few real
      lessons with `gcloud logging read` before deciding what to cut.
- [ ] **Send each student only their language.** Add `?lang=xx` to the student
      `EventSource` URL (`src/rooms/useStudentRoom.ts`). For that stream, keep English plus that
      one language in `entries[].translations` and `liveTranslations`. Changing **My language**
      reconnects for a fresh snapshot. Keep serialize-once: group a room's readers by language
      and build each frame once per language, not once per student. Languages the teacher
      didn't select still translate on the student's device or through GTX, as they do now.
      The teacher's own stream, Export JSON and the room snapshot stay complete.
- [ ] **Compress the stream.** Try gzip or Brotli on `/api/rooms/:code/events`, flushing after
      every event so captions aren't held back. Check that Cloud Run's front end passes the
      flushes through. Compare bytes and caption delay before and after.
- [ ] **Smaller patches (only if still needed).** Send interim text as an append rather than
      the full string each time. This is the riskiest step for correctness, so do it last.

---

## Done

### Conversation mode

Built from the spec below (PRs #9 and #10). Turns switch automatically after silence, or
manually with Space / **Next speaker**. Each side has a typed name and language, saved between
visits. Messages never expire, and the thread scrolls all the way back. It also has ⇄ to
correct a misattributed message, full screen, read aloud, CSV export and import, and typed
messages. Translation works from any language, not just English, on all three online
translators and on Chrome's on-device translator. With **On this device**, Start downloads
every pack both people need (translation in both directions and a speech pack for each
language) and shows the download progress.

Code: `src/conversation/` (state, locales, speech hook, translation chunking) and
`src/components/ConversationMode.tsx`.

The checklist in section 1.7 is for re-testing on a new device. It isn't ticked off here.

<details>
<summary>Original spec (implemented), kept for reference</summary>

#### Spec: turn-based, text-message-style live translation

> Written as an implementation spec for an AI coding agent. Follow it closely; where it says
> "must", treat that as an acceptance criterion.

### 1.1 Goal

A new display mode, **Conversation**, for two people taking turns talking. It looks like a
text-message thread. When one person finishes speaking, their words "arrive" as a message
bubble in the other person's language, with the original underneath in smaller text.

Example: the teacher (English) talks with a student (Spanish).
- The teacher speaks English. A bubble appears on the student's side in Spanish, with the
  English original underneath.
- The student speaks Spanish. A bubble appears on the teacher's side in English, with the
  Spanish original underneath.

**English ↔ English must be supported.** Both sides are English and nothing is translated, so
it works as a two-way live captioner with names on each side. Intended use: talking with a
deaf or hard-of-hearing relative, who reads what the other person says and replies by
speaking.

**It must work hands-free.** After someone stops talking, the app switches to listening for
the other person on its own. The deaf/elderly user must never have to press anything. The
person running the app learns to leave a few seconds of silence at the end of each turn.

**Layout:** the conversation thread fills the screen, like a full-screen chat app. Unlike
the column view, nothing ever times out or disappears. The whole conversation stays
scrollable, so anyone can scroll back up to reread earlier messages at any time.

### 1.2 Requirements

**Sides and names**
- There are exactly two sides, **A** (left, normally the teacher) and **B** (right).
- Each side has a **display name** that the user types into a text field in a small
  settings bar above the thread, for example "Mr. Murphy" / "Students" or
  "Bryan" / "Grandpa". Defaults: `"Me"` and `"Student"`. The name labels that side's
  bubbles, turn button and "Listening for…" indicator.
- Each side has a **language**: English (`en`) plus every language in `SUPPORTED_LANGUAGES`
  (`src/constants.ts`). Defaults: A = `en`, B = the first language in the current `?langs=`
  selection, or `es` if there is none.
- Both sides may use the same language. When they do, no translation happens: bubbles show
  the text only, with no "original" line.
- Names and languages must persist across reloads in `localStorage` under the key
  `overheard.conversation`. Store
  `{ a: { name, lang }, b: { name, lang }, switchAfterMs, readAloud }`. Wrap every read and
  write in try/catch; the app must work if storage is blocked.

**Taking turns: automatic, hands-free**
- The Web Speech API can't tell *who* is speaking or which language is being spoken, and
  one recognizer listens for one language at a time. So the app keeps track of whose turn
  it is and switches turns automatically after silence.
- A single **Start conversation** / **Stop conversation** button controls everything. Start
  begins listening for side A (whoever is set as the starting speaker; default A).
- **The turn loop:**
  1. Set `recognition.lang` to the current speaker's locale (see 1.4) and call `start()`
     with `continuous = true` and `interimResults = true`.
  2. While they talk, show their words live in a "typing" bubble on their side of the
     thread.
  3. Final results are appended, space-separated, to the speaker's **draft**.
  4. Once the speaker has said something, a silence lasting `switchAfterMs` sends the
     draft. Silence is measured from the last result of any kind, interim or final, so a
     long word or slow phrase doesn't count as silence. The default is 2500 ms; a setting
     offers 1.5 s, 2.5 s, 3.5 s and 5 s.
  5. Sending stops the recognizer and immediately starts step 1 for the **other** side.
- **Waiting for a reply never times out.** If the current side hasn't said anything yet,
  keep listening indefinitely. Treat Chrome's `no-speech` error and `onend` as "restart and
  keep waiting", using the backoff in `src/speechRestart.ts`. Grandpa may take a while to
  answer, and the app must still be listening when he does.
- A clear **"Listening for {name}…"** indicator shows whose turn it is: a large pulsing
  label in that side's color at the bottom of the screen.
- **Manual overrides** for the person running the app (never required):
  - Each side has a small **"{name}'s turn"** button that switches the turn immediately,
    sending any current draft first.
  - **Left Shift** = A's turn, **Right Shift** = B's turn. Ignore these while focus is in an
    `<input>`, `<textarea>` or `<select>`.
  - Use these when the same person wants to say two things in a row, or the app switched
    too early.
- **Known limitation, show in the UI help text:** the speaker is decided by whose turn it
  is, not by voice. If both people talk at once, or the wrong person answers, the bubble
  lands on the wrong side. Each bubble gets a small **⇄** button that moves it to the other
  side. If the languages differ, it is re-translated in the other direction.
- Errors:
  - `not-allowed`: show the existing microphone-permission banner and stop the
    conversation.
  - `language-not-supported`: stop the conversation and show "Speech recognition doesn't
    support {language} in this browser."

**Typing (secondary, for when speech can't be used)**
- A collapsed "Type a message" row under the thread. When opened, it shows a text box and a
  sender picker (A or B). Enter sends. Typed messages are translated and shown exactly like
  spoken ones. Typing doesn't change whose turn it is.

**Message bubbles**
- Thread layout: side A's messages are left-aligned and side B's are right-aligned, like a
  phone chat. Each bubble shows:
  - The sender's name and a timestamp (`HH:MM`), in small text.
  - The **text in the reader's language**, large. It uses the global font size from the
    existing `A-` / `A+` controls (`fontSize` state). It is colored from
    `src/captionColors.tsx`: side A uses `ENGLISH_CAPTION_COLOR` when its language is
    English, otherwise `languageCaptionColor(0)`; side B uses `languageCaptionColor(1)`.
    Use `captionTextStyle()` so light mode gets the black highlight.
  - The **original text**, about 60% size and muted, only when the two languages differ.
  - While translating: the original shown large, with a pulsing "Translating…" label. When
    the translation arrives it replaces the large text.
  - On failure: the original large, plus a small amber "translation unavailable" note.
- Right-to-left languages (`ar`, `prs`, `ps`, `ur`) must render their text with `dir="rtl"`, using
  `LANGUAGE_MAP[code].dir`.
- **Nothing is ever removed automatically.** Keep every message for the whole session, and
  keep the thread scrollable all the way back to the first message.
- The thread auto-scrolls to the newest message unless the user has scrolled up. In that
  case show a "↓ New message" pill that scrolls down when clicked. Scrolling back down to
  the bottom resumes auto-scroll.
- Conversation mode is full-screen: the thread fills the window. Only a thin settings bar
  (names, languages, switch delay, Start/Stop, Clear, Export, Exit) sits above it, and the
  "Listening for…" indicator and collapsed typing row sit below it. Use the browser's
  Fullscreen API with a **Full screen** button, and exit cleanly on Esc.
- A **Clear conversation** button asks for confirmation, then empties the thread. This is
  the only way messages are removed.
- **Export:** a download button saves the conversation as CSV (UTF-8 with BOM, same as the
  existing transcript export). Columns: timestamp, sender name, original language, original
  text, translated language, translated text.

**Optional, only once everything above works**
- **Read aloud:** a toggle that speaks each received message in the listener's language with
  `speechSynthesis`, picking a voice whose `lang` starts with the target language code.
  Pause the recognizer while the voice is speaking, so the app doesn't caption itself or
  count its own voice as the next speaker. Off by default.

### 1.3 Where it lives in the code

- Add `'conversation'` to `DisplayMode` in `src/types.ts`. Add a third button next to the
  existing **Columns** / **Subtitle** buttons in `src/App.tsx` (search for
  `setDisplayMode('subtitle')`).
- **Entering conversation mode** must stop the main caption recognizer: call the existing
  `stopListening()`. It also hides the Start Listening button, the language picker and the
  pop-out button. **Leaving** returns to the previous mode with captioning stopped.
- The global **Spacebar** start/stop shortcut in `src/App.tsx` must do nothing while in
  conversation mode. Conversation mode uses the Shift keys instead.
- `src/App.tsx` is already very large, so do **not** build the mode inside it. Create:
  - `src/components/ConversationMode.tsx`: the whole UI. Receives `fontSize`, `isDark`
    and the translate function as props.
  - `src/conversation/useConversationSpeech.ts`: a hook that owns its own
    `SpeechRecognition` instance, the turn loop, drafts, the silence timer and error
    handling.
  - `src/conversation/state.ts`: pure functions and a reducer for messages and turns, so
    they can be unit tested without a browser.
  - `src/conversation/locales.ts`: maps language codes to speech locales (see 1.4).

### 1.4 Speech recognition locales

`recognition.lang` needs a BCP-47 locale, not our two-letter codes. Use this map, and fall
back to the bare code when a language isn't in it:

| Code | Speech locale | Note |
|---|---|---|
| `en` | `en-US` | |
| `es` | `es-US` | US Spanish; `es-MX` is an alternative |
| `pt` | `pt-BR` | |
| `ar` | `ar-SA` | Consider a dialect setting later, e.g. `ar-EG` |
| `zh` | `zh-CN` | Mandarin, Simplified |
| `vi` | `vi-VN` | |
| `fr` | `fr-FR` | |
| `uk` | `uk-UA` | |
| `ru` | `ru-RU` | |
| `ht` | `ht-HT` | **Unverified**, may be unsupported |
| `so` | `so-SO` | **Unverified** |
| `prs` | `fa-AF` | **Unverified**; Dari. `fa-IR` (Persian) is the closest fallback |
| `ps` | `ps-AF` | **Unverified** |
| `hi` | `hi-IN` | |
| `bn` | `bn-BD` | Bangladesh; `bn-IN` is the alternative |
| `ur` | `ur-PK` | `ur-IN` is the alternative |
| `id` | `id-ID` | |
| `ja` | `ja-JP` | |
| `sw` | `sw-KE` | Kenya; `sw-TZ` is the alternative |
| `tr` | `tr-TR` | |

The unverified ones rely on the `language-not-supported` handling in 1.2, which sends the
user to the text box. Do not hide them from the picker.

### 1.5 Translation must work from any language, not just English

Every translator currently assumes English is the source language. Generalize it:

- **Client:** in `src/App.tsx`, `fetchMT(text, lang)` becomes
  `fetchMT(text, target, source = 'en')`. Include `source` in the client cache key.
  Existing caption code keeps calling it without `source`. Pass `fetchMT` into
  `ConversationMode`. If `source === target`, return the text unchanged without calling
  anything.
- **Server, `/api/mt` in `server.ts`:**
  - Accept an optional `source` field. Default `'en'`. It must be `'en'` or a key of
    `SUPPORTED_LANGUAGES`; return 400 otherwise.
  - Reject `source === lang` with a 400; the client never sends that.
  - Pass `source` through `machineTranslator.translate(text, lang, preferred, source)`.
- **`server/mt.ts`:**
  - `translateGtx(text, code, source = 'en')`: replace the hard-coded `sl=en` with
    `sl=${toGoogleCode(source)}`.
  - `translateGoogleCloud(text, code, apiKey, source = 'en')`: replace `source: 'en'`.
  - `createMachineTranslator().translate(text, code, preferred?, source = 'en')`: add
    `source` to the cache key and pass it to `callProvider`.
  - The Gemini single-translation prompt in `server.ts`
    (`` `Translate into ${...}` ``) becomes
    `Translate from {source name} into {target name}`. Use `'English'` for `en`.
- **On-device, `src/onDevice.ts`:**
  - `getOnDeviceTranslator(code)` becomes `getOnDeviceTranslator(target, source = 'en')`.
  - Cache key: `` `${source}>${target}` ``.
  - Call `availability()` and `create()` with
    `{ sourceLanguage: toTranslatorCode(source), targetLanguage: toTranslatorCode(target) }`.
  - Make the same change to `translateOnDevice` and `prepareOnDeviceTranslators`.
  - In conversation mode with "On this device" selected, prepare both directions
    (A→B and B→A) when the user presses **Start conversation**, since downloads need a user
    gesture.
  - On-device **speech** in conversation mode: call
    `prepareOnDeviceSpeech(locale)` for the speaking side's locale at the start of each
    turn, and set `recognition.processLocally` from the result. Fall back to cloud speech,
    and show the existing 🎙 local/cloud badge.
- **Skip the Gemini refinement pass** (`/api/translate`) in conversation mode for now. It
  assumes English input.
- The translator picker (Auto / On this device / Free / Google Cloud / Gemini) applies in
  conversation mode as well.

### 1.6 Tests (must pass in CI: `npm run lint`, `npm test`, `npm run build`, `bash scripts/smoke.sh`)

- `src/conversation/state.test.ts`:
  - Appending final results to a draft.
  - Sending a draft creates a message with the correct side, languages and status.
  - Switching turns manually sends the current speaker's draft first.
  - An empty draft sends nothing and doesn't switch turns.
  - With fake timers: after a result, `switchAfterMs` of silence sends the draft and moves
    the turn to the other side. An interim result inside the window resets the timer.
  - With fake timers: with no speech at all, the turn never switches, however long it waits.
  - ⇄ moves a message to the other side and swaps its languages.
  - Same-language messages need no translation.
- `src/conversation/locales.test.ts`: the mapping table and the fallback to the bare code.
- `server/mt.test.ts`:
  - `translateGtx` puts `sl=es` in the URL when `source` is `es`.
  - `translateGoogleCloud` sends `source`.
  - The translator cache keeps `es→en` and `en→es` apart for the same text.
- `src/onDevice.test.ts`:
  - The translator cache keys on the language pair.
  - `availability()` receives the right `sourceLanguage`.
- `scripts/smoke.sh`: add checks that `/api/mt` returns 400 for `{"text":"hola","lang":"es","source":"xx"}`
  and for `source` equal to `lang`. Keep the existing checks. Do not call real translation
  services in the smoke test.
- Existing tests must keep passing. Existing caption behavior must be unchanged.

### 1.7 Acceptance checklist (manual, in desktop Chrome, using the published URL in its own tab)

- [ ] English ↔ Spanish: teacher speaks, and a Spanish bubble appears on the student's side
      with the English underneath. Student speaks Spanish, and an English bubble appears on
      the teacher's side.
- [ ] English ↔ English with custom names ("Bryan" / "Grandpa"): bubbles show plain captions,
      no "original" line, no translation calls (check the Network tab).
- [ ] Hands-free: press Start once, then take turns talking with about 3 s pauses. Turns
      alternate A → B → A with no button presses.
- [ ] The second person can wait 30+ seconds before answering, and their reply is still
      captioned on their side.
- [ ] The manual "{name}'s turn" buttons and Shift keys override the turn.
- [ ] ⇄ moves a misattributed bubble to the other side.
- [ ] After 50+ messages, you can scroll back to the first one, and nothing has been removed.
- [ ] The Full screen button works, and Esc exits.
- [ ] Typing a message (collapsed row) works for both sides.
- [ ] Names and languages survive a page reload.
- [ ] Arabic messages render right-to-left.
- [ ] Light mode shows the black caption highlight; dark mode doesn't.
- [ ] With "On this device" selected on the school MacBook, `en↔es` translates without
      network calls to `/api/mt`.
- [ ] Switching back to Columns works, and normal captioning starts with
      Start Listening.

</details>
