# Status

> When Max says **"continue lifting development"** in a new session: read CLAUDE.md, docs/ARCHITECTURE.md, then this file, and pick up at **Next**.

**Production check after #8:** the new endpoints are served; `GET /templates` and `GET /exercises` return 200 (they read `archived`, so the migration ran); 5 workouts and 18 exercises, the same as before.
**Current milestone:** M1 (look and feel + installable app). Built on branch `m1-look-and-feel-pwa`; PR open. **Waiting on Max's phone test.**
**Last updated:** 2026-12-13

## Done
- [x] Step 0: docs, CLAUDE.md, GEMINI.md, this file (PR #1, branch `docs/architecture`). Rules 1–11 are complete.
- [x] M1: palette tokens in Tailwind v4 `@theme`, with the default palette removed (raw colours produce no CSS)
- [x] M1: App.jsx split into `screens/`, restyled mobile-first with 48px+ tap targets and screen transitions
- [x] M1: `lib/api.js` checks every response. A failed set save now shows an error and is not recorded locally (this was a known issue).
- [x] M1: skeletons on every data view; splash with "Waking up the server…" after 3 s; offline and server-error screens
- [x] M1: original barbell mark plus `npm run icons` (SVG, favicon, 192, 512, 512 maskable, 180 apple-touch)
- [x] M1: vite-plugin-pwa with an app-shell-only precache, no runtime caching of API calls; manifest; iOS meta tags
- [x] M1: lint is clean (both existing react-hooks errors fixed); build passes; preview serves the manifest, service worker and icons (checked over HTTP)

- [x] M1: browser test in headless Chrome at the iPhone viewport with a mocked API, **43/43 passing**. Covered: splash and "Waking up the server…", skeletons, palette-only computed colours, tap targets of 44px or more, no overflow, active service worker, Chrome reports the manifest as installable, a failed save shows an error and records nothing, a successful save bumps the recommendation, offline mid-workout and recovery, offline cold launch from the service worker cache, a cache holding no API responses, and server-down retry. A read-only smoke test against the real API loaded 5 workouts in 0.4 s.
- [x] M1: app renamed "Max Lifts" (tab title, home-screen name, manifest name/short_name, splash), at Max's request. This replaces "Lifting" from the original brief.
- [x] Post-M1: "End workout" button on the workout screen (confirm with a second tap). With sets logged it goes to Workout done; with none, back to the list. Logged sets are already saved server-side. Tested headless, 51/51.
- [x] Post-M1: remove a logged set (× on the row, then confirm). New `DELETE /sets/{id}` renumbers the remaining sets; Max approved Claude writing it mid-workout, with a walkthrough afterwards. Backend tested on temporary SQLite (7/7).
- [x] Post-M1: automatic updates. The app checks on launch and on return to the foreground, then reloads when idle. Tested headless: 59/59 checks, plus a version A to version B auto-reload.
- [x] Post-M1: progress page per lift (frontend done; headless 70/70). `GET /exercises/{id}/history` is **scaffolded**: until Max writes TODOs 1–3 it returns no points, and the page shows its empty state.
- [x] Post-M1 (PR #8, merged and live 2026-11-30; Max chose to skip the backup): edit and remove workouts and exercises. Removing archives anything with history and deletes anything unused; re-creating by name restores it. Alembic is set up, with migration 0002 adding `archived`. Backend tests 12/12 (plus Max's 4 history TODOs); headless browser 90/90. The migration is tested on SQLite only, since no local Postgres was available.
- [x] Post-M1: `get_exercise_history` logic written by Claude at Max's request (walkthrough given in chat). Backend tests 16/16; progress graphs show real data.
- [x] Post-M1: "Last time" line on the workout screen. It shows the top set (heaviest, ties go to more reps) from the last workout that had that lift, e.g. "Last time: 185 × 6 · Dec 8", and is hidden if the lift has no history. Adds a `last_top_set` field to `GET /templates/{id}/workout`; nothing else changes and there's no schema change. Backend tests 21/21; lint and build pass; checked headless at iPhone size with a mocked API. Branch `claude/last-top-set`. **Waiting on Max's review and phone test.**
- [x] M1 fix from testing: the error screens retry automatically every 5 s, because `navigator.onLine` can stay true with no real connection.

## Next
1. (Optional) Repeat the check with the Claude in Chrome extension once it's connected.
2. Run the code-review and security-review plugins on the M1 PR (rule 8) and fix their findings.
3. Max: phone test on the Vercel preview URL (see to-dos). Once it passes, merge PR #1, then the M1 PR.
4. M2: start with a plan. Alembic setup comes first, after Max backs up the database.

## Max's open to-dos
- [ ] (Optional) Check the Railway deploy log for `migrate: existing pre-Alembic database found; stamping 0001_baseline` and `schema is up to date`. If a custom Start Command is set in Railway, it must also run `python migrate.py` first.
equirements-dev.txt` and then `venv\Scripts\python -m pytest backend	ests -q`. They should go from 4 failing to 6 passing.
- [ ] Connect the Claude in Chrome extension (it wasn't connected), so the agent can check the app in Chrome.
- [ ] Decide on rule 8: install the "security-guidance" plugin, or change the rule to the `security-review` skill?
- [ ] Should the "How to work with me" section be added to CLAUDE.md?
- [ ] iPhone test of M1 (steps are in PR #2). The preview (https://lifting-app-git-m1-look-and-feel-pwa-maxmartiinn.vercel.app) is behind Vercel Deployment Protection, and an installed iOS app can't get past that login. Choose one: turn on a protection-bypass "Shareable Link" in Vercel for the preview, turn off protection for previews, or test on production after merging.
- [ ] Review and merge PR #1 (docs), then the M1 PR.
- [ ] Before M2: **back up the Railway Postgres database**.
- [ ] Open questions for M2/M3: should the 5–8 rep range be fixed or set per lift? Should there be a unique `(template_id, exercise_id)`?

## Known issues (logged, not yet fixed)
- UTF-16 `requirements.txt` files and the stale README (ARCHITECTURE.md §1.8).
- `npm audit`: 4 high in build-time deps (vite/postcss/nanoid via Tailwind and Vite); no shipped code is affected. Bump them after M1.
- There is no way to abandon a workout midway. The Finish button only appears once every lift has a set, which matches the old behaviour.
