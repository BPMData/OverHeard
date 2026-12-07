# OverHeard

Real-time classroom speech transcription, multi-language translation, neural read-aloud, two-person conversations, and shared student lecture rooms — built for teachers and schools with zero required logins or accounts.

---

## Key Features

- **Caption views (`Columns` & `Subtitle`)**: Live English speech-to-text captions alongside 1–3 target languages from 19 supported languages (Spanish, Portuguese, Arabic, Simplified Chinese, Vietnamese, Haitian Creole, French, Ukrainian, Russian, Somali, Dari, Pashto, Hindi, Bengali, Urdu, Indonesian, Japanese, Swahili, and Turkish), with RTL support, bookmarkable `?langs=...` URLs, `A-` / `A+` font controls, `Prev Line`, silent `Test Input` (including subject samples and 5x burst testing), and **JSON export**.
- **Always-On-Top Floating Captions (`Pop out captions`)**: Opens a Chrome Document Picture-in-Picture strip that floats over everything on your screen (Google Slides, PowerPoint, PDFs, browser tabs, and other desktop windows, aside from exclusive fullscreen apps like some games), with selectable lines and stacked or side-by-side layout.
- **Correct Misheard Lines**: On the teacher page, click any finished English caption (Columns, Subtitle, Lecture, or the pop-out) to fix it. The mic pauses while editing; Enter or clicking away saves, Esc cancels. The corrected line is translated again once (never per keystroke), shown in orange with an **edited** tag, and pushed to live student rooms. Student pages stay read-only, and clicking a translation gives a small shake and quiet blip as a reminder to correct the English instead.
- **Conversation & Lecture Mode**:
  - **Lecture Mode + Live Student Rooms**: Records continuous timestamped English + multi-language transcripts. Create a PIN-protected room (`4–20` characters) to share a live `?room=CODE` stream with up to 200 students on their own devices (`Create room`, `Rejoin room`, `End room`). Students customize their language, dark/light theme, voice settings, read-aloud playback, and export readable lecture JSON (`Lecture for [room] on [date].json`).
  - **Conversation**: Side-by-side translation for 1-on-1 conferences with auto turn-taking or **Manual (`Space`)** turn switching (`Left Shift` / `Right Shift` select Speaker A or B), speaker/reader bubble placement, typed input, and JSON export/import.
- **Neural Text-to-Speech (Piper TTS + Meta MMS + Browser Fallback)**:
  - Runs Piper ONNX voice models locally in a browser Web Worker (`@mintplex-labs/piper-tts-web`, `@diffusionstudio/piper-wasm`, `onnxruntime-web`) and caches models in OPFS so previously downloaded voices play offline, falling back cleanly to `window.speechSynthesis` when needed.
  - Swahili, Haitian Creole, Somali, Indonesian and Turkish default to Meta MMS voices (int8 ONNX conversions of `facebook/mms-tts-<iso3>`, CC BY-NC 4.0, non-commercial), run in the same worker with ONNX Runtime and served from `bpmdata.github.io/overheard-voices`. See `docs/mms-voices.md`.
  - Persistent per-language default voices for **English**, **Spanish**, and **Portuguese** via **Voice settings** (available on the home bar, Lecture/Conversation toolbar, and Student rooms) with one-click voice previews, click-to-read from any line/bubble, and live **Read aloud**.
- **On-Device & Multi-Provider Translation**:
  - The default **On-device first (online fallback)** gives the browser 5 seconds to translate and up to 10 extra seconds for an active pack download. After a translator failure, three successful local sample translations restore it for new captions. The explicit **On this device** setting keeps translation local. The automatic mode can fall back to `/api/mt` (`gtx` -> optional `google-cloud`; live in-progress text and student pages send `freeOnly` and never use the paid provider) with request coalescing, a daily Cloud Translation character cap, and per-session + IP rate limits.
- **Portable JSON & Optional Google Drive Saves**:
  - Local **Export JSON** / **Import JSON** uses the portable `overheard-lecture` v1 format without teacher room credentials or PINs and works without signing in.
  - Browser-only Google Drive integration (`https://www.googleapis.com/auth/drive.file` scope only, scripts loaded lazily on click) automatically creates/reuses an **`OverHeard Saves`** folder by default, remembers per-account folder and last-save state (`Update existing file` vs `Save as new copy`), and lets teachers reopen lessons via **Open from Drive** from either the home screen or Lecture mode. The picker's **Shared with me** tab lets students open lectures from a teacher's shared `OverHeard Saves` folder (still `drive.file`: picking a file grants access to that file only).
- **Problem reports (`Something not working?`)**: A few short steps to report a bug without a GitHub account. The reporter sees exactly what will be public (a GitHub issue) and what stays private (an email to the shared reporting inbox) before sending, and gets Copy/Download and an email address when automatic sending isn't available. Setup: [docs/REPORTS.md](docs/REPORTS.md).
- **Built-In Guide & FAQ**: Accessible via **Guide & FAQ** on the home bar and on the far right of Lecture/Conversation mode (and click the **OverHeard** brand header from Subtitle, Lecture/Conversation, or Student views to return to Columns view).

---

## Requirements & Quick Start

OverHeard runs on **Node.js 22** (production runs TypeScript directly via Node 22 native type stripping without a separate server build step).

```bash
# Install the versions recorded in package-lock.json
npm ci

# Start development server (Express + Vite middleware on http://localhost:3000)
npm run dev
```

Open `http://localhost:3000` in **Google Chrome** or **Microsoft Edge** (Web Speech API speech recognition requires Chrome/Edge over `https://` or `localhost`).

### Production & Verification Commands

```bash
npm test -- --run                # Run all Vitest unit, server, and UI suites
npm run lint                      # tsc --noEmit, then oxlint (React hooks rules only)
npm run build                     # Build client assets into dist/ (includes /ort/ and /piper/ WASM assets)
npm run test:e2e                  # Chromium tests against the build (first run: npx playwright install chromium)
NODE_ENV=production node --check server.ts
npm start                         # Run production server directly on 0.0.0.0:3000
bash scripts/smoke.sh             # Start production Node server and verify API + room SSE flow
```

---

## Configuration

Copy `.env.example` to `.env` for local configuration. OverHeard starts with zero required secrets using the free `gtx` translator fallback, local JSON export/import, and browser/Piper voices.

| Variable | Purpose | Default |
| --- | --- | --- |
| `GOOGLE_TRANSLATE_API_KEY` | Optional Google Cloud Translation API key | Unset |
| `MT_PROVIDER` | Primary server translator (`gtx` or `google-cloud`) | `gtx` |
| `CLOUD_TRANSLATE_DAILY_CHARS` | Daily character cap for Cloud Translation (`0` = unlimited) | `1000000` |
| `TRUST_PROXY_HOPS` | Proxy hops trusted for client IP rate-limit checks | `1` |
| `RATE_LIMIT_MT_PER_SESSION` | Per-minute `/api/mt` requests per browser tab | `900` |
| `RATE_LIMIT_IP_MULTIPLIER` | Per-IP multiplier over per-session limits | `10` |
| `REPORT_RELAY_URL` / `REPORT_RELAY_SECRET` | The shared report relay (OverBoard's Apps Script) that files problem-report issues and emails the shared inbox. Set from Secret Manager by the deploy ([docs/REPORTS.md](docs/REPORTS.md)) | Unset |
| `OPENROUTER_API_KEY` | Lecture summaries by Claude Haiku 5.5 through OpenRouter. Set from Secret Manager by the deploy ([docs/SUMMARIES.md](docs/SUMMARIES.md)); without it the summary button is hidden | Unset |
| `SUMMARY_MODEL` / `SUMMARY_DAILY_LIMIT` | The OpenRouter model for summaries, and summaries per day for the whole service (`0` = unlimited) | `anthropic/claude-haiku-5.5` / `200` |
| `VITE_GOOGLE_CLIENT_ID` | Optional build-time override for Google OAuth Web Client ID | Shared default in `src/lib/googleConfig.ts` |
| `VITE_GOOGLE_API_KEY` | Optional build-time override for Google Picker API key | Shared default in `src/lib/googleConfig.ts` |
| `VITE_GOOGLE_APP_ID` | Optional build-time override for Google Cloud Project number | Shared default in `src/lib/googleConfig.ts` |

---

## Architecture & Key Files

```text
server.ts                     # Express server (0.0.0.0:3000), /api/config, /api/mt, /ort & /piper dev routes
server/
  rooms.ts                    # In-memory teacher/student room store, salted PIN auth, SSE streaming
  mt.ts                       # Translation provider chain + pending request coalescing
  budget.ts / rateLimit.ts    # Daily caps and sliding-window session/IP rate limiters
src/
  App.tsx                     # Caption views (Columns/Subtitle), header controls, Guide/Voice modals, PiP portal
  onDevice.ts                 # Chrome on-device Translator integration
  components/
    AboutModal.tsx            # How to Use OverHeard — Guide, FAQ & Privacy modal
    ConversationMode.tsx      # Lecture & Conversation modes
    VoiceSettingsModal.tsx    # Per-language Piper & browser voice defaults with previews
    DriveSaveModal.tsx        # Save to Google Drive modal (folder picker, OverHeard Saves, update vs copy)
    DriveLectureActions.tsx   # Save to Drive / Open from Drive buttons
  rooms/
    StudentRoom.tsx           # Student view (?room=CODE), language/voice/theme controls, JSON export
    TeacherRoomControls.tsx   # Teacher Create/Rejoin/End room controls
    protocol.ts               # Validated portable overheard-lecture JSON v1 format
  tts/
    piperClient.ts            # Main-thread audio scheduler, OPFS check, and Web Speech fallback
    piperWorker.ts            # Module Web Worker running Piper ONNX inference
  lib/
    googleConfig.ts           # Public browser Google OAuth & Picker config
    googleDrive.ts            # Browser-only GIS OAuth + Picker + Drive v3 client
```

---

## Deployment Notes

- **Google Cloud Run only**: Production is the Cloud Run service `overheard` (`us-east1`, https://overheard-606573080592.us-east1.run.app). Merging to `main` does not deploy: run [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) by hand (Actions → Deploy to Cloud Run → Run workflow, or `gh workflow run deploy.yml --repo BPMData/OverHeard`) when no class is live, since a deploy restarts the server and ends every live room. It typechecks, tests, builds, smoke-tests, and then deploys `main`. No AI Studio rebuild or sync is involved. Every production setting is set by the deploy: API keys come from Secret Manager (`--set-secrets`), the rest from `--update-env-vars`, so nothing is hand-set in the Cloud Run console.
- **Student short links**: `bpmdata.github.io/<room>` is a GitHub Pages redirect to the Cloud Run service (see [ROOMS.md](ROOMS.md)). The deploy sets `SHORT_LINK_BASE=https://bpmdata.github.io`, and the post-deploy check fails if `/api/config` doesn't report it.
- **Renamed service (2026-11-28)**: production moved from `over-heard` to `overheard` so the service matches the app's name and its `/overheard` short link. Cutover order: merge the PR that renames the deploy (it creates `overheard` while `over-heard` keeps serving), check `overheard`, then merge the BPMData.github.io PR that points `404.html`, `/overheard/` and the hub at the new address (that merge is the switch, so do it when no class is running), then retire `over-heard`. Live rooms exist only in the memory of the service that created them, so the two must not both take new rooms for long.
- **Single instance required for live rooms**: Live classroom rooms and translation request coalescing currently reside in server process memory — keep Cloud Run **maximum instances set to `1`** (see [ROOMS.md](ROOMS.md)).
- **Node 22 native TypeScript stripping**: Server and shared files imported by `server.ts` must stay strictly erasable TypeScript with explicit `.ts` extensions on relative server imports (see [AGENTS.md](AGENTS.md)).
- **Roadmap**: See [TODO.md](TODO.md) for planned features and future enhancements.

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first: submitting a pull request gives
the project's owner the right to relicense your contribution, including under commercial terms.

## License

Copyright (C) 2026 Bryan Murphy. OverHeard's code is licensed under the
[GNU Affero General Public License v3.0](LICENSE) (AGPLv3): you may use, change and share it, but if you share a
changed version, or run one as a website or online service, you must share its source code under AGPLv3 too.

The voice and translation models OverHeard downloads keep their own licenses, which are not covered by this one.
Some are non-commercial: the Meta MMS reader voices are CC BY-NC 4.0 (see [docs/mms-voices.md](docs/mms-voices.md)).
