# Lecture summaries

At the end of a lecture of at least 20 lines, the teacher can add a short AI summary. It sits above
the first line in its own green box, labelled "Lecture summary: Written by AI from the transcript.
Not said in class.", so nobody mistakes it for something the teacher said.

## How it works

- **Offer.** When the teacher stops listening (or ends the room) and the lecture has 20 or more
  lines, a green bar asks "Add a summary at the top for students?". **File → Make summary** does the
  same at any time. Shorter lectures don't get the offer (`MIN_SUMMARY_LINES`,
  `src/summary/protocol.ts`).
- **Model.** The server sends the transcript to Claude Haiku 5.5 through OpenRouter
  (`server/summary.ts`), with thinking off and `data_collection: deny`. The prompt keeps it to the
  lesson only: no swearing or side talk picked up by the mic, no teacher digressions (holiday plans,
  shopping), no classroom management, never a word about how the lesson went, never a student's
  name. It writes 3 to 7 short "- " points in simple English, or `NO_LESSON` when there's nothing to
  summarize.
- **Translation.** The teacher's page translates each point into the lecture's caption languages
  with the normal translator; a student page whose language the teacher didn't pick translates it
  itself.
- **Where it goes.** At the top of the lecture JSON (`"summary"`, right after `format` and
  `version`), in Drive saves, in the live room (students see it at once), and in student exports.
  Files from before summaries still open.
- **Out of date.** If lines are added or deleted after it was made, the teacher sees "Made from N
  lines; the lecture has M now" with **Make again** and **Remove**.
- **Limits.** 20 requests per address per 10 minutes, and `SUMMARY_DAILY_LIMIT` (default 200) per
  day for the whole service. The server log has one `[summary]` line per request with the outcome,
  line count and time; never the transcript or the summary.

## Settings (owner)

| Variable | Where | Default |
| --- | --- | --- |
| `OPENROUTER_API_KEY` | Secret Manager secret `overheard-openrouter-api-key` | Unset: summaries are hidden |
| `SUMMARY_MODEL` | Optional env var, an OpenRouter model id | `anthropic/claude-haiku-5.5` |
| `SUMMARY_DAILY_LIMIT` | Optional env var (`0` = unlimited) | `200` |

`deploy.yml` attaches the key only when the secret exists and `github-deployer` can see it, so the
deploy never fails over it. Its log says "Lecture summaries: on" or explains why they're off. PR test
copies (`preview.yml`) don't get the key, so summaries are hidden there.

Check it: `https://<service>/api/summary/status` shows `{"available":true}` once the key is set.
