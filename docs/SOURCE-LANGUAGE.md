# Lecture in another spoken language ("source swap")

Lecture and Columns used to assume the speaker talks English. Now the teacher can say which
language is being spoken, so OverHeard can caption someone talking Portuguese (or any of its 19
languages) in English, and in every other caption language.

This file is the plan for the whole build-out: what is built (Lecture in PR 148, Columns and the
explanation in the next PR), why it is built this way, and what is left.

## The idea: everything goes through English

A line heard in another language is translated into English first. That English becomes the
line's `english`, exactly like a line the teacher spoke in English, and the other caption languages
translate from it as before. The words as they were said are kept beside it.

```text
speaker (pt) ──► recognizer pt-BR ──► "Bom dia, turma"
                                            │ translate pt → en (one call per finished line)
                                            ▼
                         entry.english = "Good morning, class"
                         entry.heard   = { lang: 'pt', text: 'Bom dia, turma' }
                         entry.translations.pt = "Bom dia, turma"   (never re-translated)
                                            │ translate en → es, ar, … (unchanged code)
                                            ▼
              rooms, student pages, summaries, cleanup, read-aloud, exports: unchanged
```

Why English in the middle, rather than translating Portuguese straight into each language:

- **Everything downstream already works.** Rooms, student pages, the Haiku summary and cleanup,
  read-aloud, Drive files and exports all read `english`. Nothing there had to change.
- **Cheap.** One extra translation per finished line (the pt → en call). No AI calls.
- **On-device translation.** Bergamot only has models from English (plus Urdu and Dari into
  English). Chrome's Translator API can do other pairs, but English in the middle keeps one path.
- **Teacher corrections.** A teacher fixing the English still re-translates every language from it.

The cost: a translation of a translation for the third languages (pt → en → es), and a short wait
before each line shows (its English has to come back first; usually well under a second online).

## Data model

| Where | What |
|---|---|
| `ConversationSettings.spokenLang` (`src/components/conversationSettings.ts`) | The speaker's language, saved on this device and shared by Lecture and Columns. `'en'` by default, so nothing changes for anyone who never touches it. (Called `lectureSpoken` before Columns had it; a saved value under that name is still read.) |
| `CaptionSegment.heard` (`src/types.ts`) | Columns' version of `heard`. A heard segment shows its words as said at once, with `english` empty until the English is back. Exports and "bring over to Lecture" carry it. |
| `LectureEntry.heard` (`src/conversation/lectureState.ts`) | `{ lang, text }`: the words as said. Missing on English lines and on every line made before this change. |
| `LectureEntry.translations[heard.lang]` | Always the words as said. `withHeard()` puts them back after an edit, a cleanup fix or a restore, and a translation result for that language is ignored. |
| `parseHeard` (`src/rooms/protocol.ts`) | Reads `heard` from live rooms, lecture files and local storage. Malformed or unknown: left out, so old files still open. |

A lecture can mix English lines and lines heard in another language (the teacher switched mid-class).
Each line says for itself what it was.

## Speech and live captions

- `useLectureSpeech` takes a `locale` (`speechLocale()` from `src/conversation/locales.ts`). A
  change while listening starts a new recognizer on the same mic; the half-heard words are dropped.
- `useLectureMode` (`addHeardLine`): finished lines in another language wait in a queue until their
  English is back, so they are added in the order said even if a later one translates first. After
  `HEARD_ENGLISH_TIMEOUT_MS` (8 s) or a failed translation the line is added anyway, with the words
  as said standing in for its English, so nothing is lost.
- Live (still being spoken) text: `heardLive` is the words as said, including lines still waiting
  for their English. Live translations go from the spoken language straight into English and every
  other caption language (`useLiveTranslations`, free translators only, as before). The room's
  `interim` is the live English, and `liveTranslations[spoken]` is the words as said, so student
  pages show it like any other live line.
- Typed lines ("Type a line") stay English.

## Teacher screens

- **Speaker picker** (`src/components/SpeakerLanguagePicker.tsx`): "Speaker: English ▾ ⓘ", in the
  Lecture toolbar beside Start lecture and in the Columns header beside Languages. Hovering it,
  focusing the ⓘ or tapping the ⓘ shows what it does: for English, that it's the language of the
  person at the microphone; for another language, that OverHeard listens in it, translates each
  line into English and then into the other caption languages, and that its column shows the
  speaker's own words. Picking a language other than English also adds it to the caption languages
  (first; past the limit of 3 the last one drops off), so its column shows the words as said next
  to their English.
- **Phone (Lecture and Captions):** tapping either pill at the top ("English → Português") opens
  its language list, and the first row of both lists is "Swap languages". The first pill's list
  ("Language being spoken") picks the speaker's language directly. After a swap the pills read
  "Português → English": English is read big with the words as said under each line. On a 360px
  phone the Lecture pills take a row of their own, with Create room and the icons on a second row.
- The English column's subtitle reads "Translated from Portuguese" instead of "en-US · Teacher",
  in Lecture, on student pages (which go by the newest heard line) and in Columns.
- The footer (Lecture) and the empty English column (Columns) say "Listening… in Portuguese".
- Columns' test bar (typed lines, samples, Fast Burst) stays English: it stands for typed English,
  not for the speaker.
- The pop-out caption window shows the English of the live words.

## Not done yet (next steps, roughly in order)

1. ~~**Columns mode**~~ Done: same pattern as Lecture (`useCaptionSpeech` takes the speaker's
   language and restarts the mic in it when it changes; `useCaptionTranscript` translates each
   finished segment into English first).
2. **Try it with real speakers and mics.** Recognition quality in each locale varies by browser and
   device; some locales (Haitian Creole `ht-HT`, Somali, Pashto) may not be offered by Chrome at all.
   The app should say so instead of failing quietly: check `SpeechRecognition.available()` for the
   chosen locale where Chrome has it and show a warning beside the Speaker dropdown.
3. **Direct translation for third languages.** If pt → en → es quality is a problem, finished lines
   could translate from `heard.text` with `source = heard.lang` when the provider is online. Keep
   English as the fallback, and note that a teacher's correction of the English should then
   re-translate from the English.
4. **Correcting the words as said.** Today the teacher edits the English only. A second editable
   field for `heard.text` would need: re-translate into English (unless the English was edited by
   hand), then everything else.
5. **Student links for non-English lectures.** The server allows 5 extra student links per room
   (`MAX_ROOM_ALIASES`) and the panel offers 3 (-esl1/2/3). The 2 spare slots were kept for this. With
   English in the middle, the existing levels still make sense ("English audio with text
   translations" = the English translation read aloud). A level that shows only the words as said
   (e.g. for heritage speakers) would be a new `StudentLimit`.
6. **Summaries in the speaker's language.** The Haiku summary and cleanup read the English, so they
   work, but their fixes may "correct" translation wording rather than mishearings. If that shows up,
   send `heard.text` alongside each line in the same single call (never a call per line).
7. **Read-aloud of the words as said.** Works through the voice for that language (it is a caption
   language), but live read-aloud ("While I talk") still reads English and the other languages only.
8. **On-device only mode.** Bergamot has no model into English for most languages, so "Only on this
   device" needs Chrome's Translator API for the pt → en step; the "needs online translation" warning
   already names the spoken language when that pair is missing.

## Tests

`src/captions/sourceLanguage.test.tsx`: Columns (words as said first, then English, then the rest;
corrections, typed lines, a missing English, live words, bringing lines over to Lecture) and the
picker's explanation. `src/conversation/sourceLanguage.test.ts`: the data model (edit, cleanup, resolve keep the words as
said), room/file/storage round trips, phone lines, the saved setting, the offline pair check, and the
hook (recognizer locale, lines kept in the order said, a line whose English never comes, switching
language mid-lecture).
