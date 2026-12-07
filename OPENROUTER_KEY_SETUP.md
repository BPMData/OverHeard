# One-time setup: give OverHeard the OpenRouter key (delete this file when done)

For the agent on Bryan's computer. This turns on lecture summaries (PR 125, `docs/SUMMARIES.md`) by
copying the OpenRouter key AllHail already uses into a new Secret Manager secret for OverHeard. Both
apps live in the same Google Cloud project, `loyal-rookery-403218`.

Rules while you do this:

- Never print, echo, log, paste or save the key. Pipe it straight from one secret into the other.
- Run each command, show Bryan its result, and stop if one fails.
- Don't run the Cloud Run deploy yourself. Bryan runs it from GitHub Actions when no class is live.

## Steps

1. Check that gcloud is signed in as Bryan and pointed at the project. If not signed in, have Bryan
   run `gcloud auth login`.

   ```
   gcloud auth list
   gcloud config set project loyal-rookery-403218
   ```

2. Make sure OverHeard's secret doesn't exist yet. If it does, skip to step 4.

   ```
   gcloud secrets describe overheard-openrouter-api-key
   ```

3. Copy AllHail's key into a new secret for OverHeard, without showing it:

   ```
   gcloud secrets versions access latest --secret=allhail-openrouter-api-key \
     | gcloud secrets create overheard-openrouter-api-key --replication-policy=automatic --data-file=-
   ```

4. Let OverHeard's server read it, and let the deploy workflow see that it exists:

   ```
   gcloud secrets add-iam-policy-binding overheard-openrouter-api-key \
     --member=serviceAccount:overheard-run@loyal-rookery-403218.iam.gserviceaccount.com \
     --role=roles/secretmanager.secretAccessor
   gcloud secrets add-iam-policy-binding overheard-openrouter-api-key \
     --member=serviceAccount:github-deployer@loyal-rookery-403218.iam.gserviceaccount.com \
     --role=roles/secretmanager.viewer
   ```

5. Delete this file on a new branch, commit ("Remove one-time OpenRouter key setup notes") and open
   a pull request for Bryan to merge. Nothing else goes in that PR.

6. Tell Bryan what's left for him:
   1. Merge PR 125 (if not merged yet) and the PR from step 5.
   2. When no class is in a room, run **Actions → Deploy to Cloud Run**. Its log should say
      "Lecture summaries: on".
   3. Open `https://overheard-606573080592.us-east1.run.app/api/summary/status`. It should show
      `{"available":true}`.

AllHail and OverHeard will share one OpenRouter key and one spending limit. If Bryan later wants
OverHeard's spending tracked or capped on its own, make a separate key in OpenRouter and add it with
`gcloud secrets versions add overheard-openrouter-api-key --data-file=-`.
