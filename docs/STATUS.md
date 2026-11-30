# Status

> When Max says **"continue lifting development"** in a new session: read CLAUDE.md, docs/ARCHITECTURE.md, then this file, and pick up at **Next**.

**Current milestone:** Step 0 (docs) is done. Waiting for Max's OK on the **M1 plan**.
**Last updated:** 2026-11-29

## Done
- [x] Step 0: read the codebase. Findings: Vite 8, Tailwind v4, backend on Railway, Postgres, **no Alembic**. Every endpoint caller is in `frontend/src/App.jsx`.
- [x] Step 0: wrote `docs/ARCHITECTURE.md`, `CLAUDE.md`, `GEMINI.md`, and this file. Opened branch `docs/architecture` and its PR.

## Next
1. Max approves (or edits) the M1 plan posted in the PR / chat.
2. M1 on branch `m1-look-and-feel-pwa`, in this order:
   1. Theme tokens and splitting `App.jsx` into screens, restyled
   2. API wrapper with error handling, skeletons, splash with "Waking up the server…"
   3. Icon SVG and the icon-generation script
   4. vite-plugin-pwa, manifest, iOS meta tags, offline screen
   5. Lighthouse check, then the iPhone install test (Max)

## Max's open to-dos
- [ ] **Finish rule 7** in CLAUDE.md / ARCHITECTURE.md. It was cut off at "Hand Max only".
- [ ] Review and merge the docs PR.
- [ ] OK the M1 plan.
- [ ] Before M2: **back up the Railway Postgres database** (Alembic gets set up at the start of M2).
- [ ] Open questions for M2/M3:
  - Keep the rep range fixed at 5–8 for every lift, or make it per lift (`rep_min`/`rep_max`)?
  - Add a unique constraint on `(template_id, exercise_id)`? I'll check prod for duplicates first.

## Known issues (logged, not yet fixed)
See ARCHITECTURE.md §1.8: UTF-16 requirements files, `logSet` ignores failed saves, README is stale, Vite boilerplate is still in the repo.
