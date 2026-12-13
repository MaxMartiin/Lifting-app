# Lifting: Architecture

Last updated: 2026-11-29 (M1 built; §1 still describes the pre-M1 frontend, and §2.1 describes the result of M1).

This document covers the system as it is today and the changes planned in Milestones 1–3. If a change contradicts this document, update the document in the same PR.

---

## 1. Current system

### 1.1 Stack at a glance

| Layer | What it is | Where it lives |
|---|---|---|
| Frontend | React 19, **Vite 8.1**, **Tailwind CSS v4.3** via `@tailwindcss/vite` (CSS-first config, no `tailwind.config.js`) | `frontend/` deployed to **Vercel**: https://lifting-app-rho.vercel.app |
| Backend | FastAPI 0.136, SQLAlchemy 2.0, Pydantic 2, uvicorn | `backend/` deployed to **Railway** (`backend/Procfile`): https://lifting-app-production.up.railway.app |
| Database | PostgreSQL on Railway (`DATABASE_URL`); falls back to local SQLite `lifting.db` when the variable is unset | Railway |
| Migrations | **Alembic** (since the edit/remove PR). `backend/migrate.py` runs before uvicorn on every deploy (`Procfile`). On the first run it stamps `0001_baseline` on the existing production tables (recorded only, nothing changed), then upgrades to head. `create_all` is gone from `main.py`. | `backend/migrations/` |
| Tests / CI | None | — |

The facts the brief asked me to check:

- **Bundler:** Vite 8 (`frontend/vite.config.js`). `vite-plugin-pwa` 2.0.0 declares `vite ^8.0.0` as a peer, so it is compatible.
- **Tailwind:** v4. The theme goes in CSS with an `@theme { … }` block in `frontend/src/index.css`, not in a JS config.
- **Alembic:** not set up (see §3.1).
- **Backend host:** Railway. The URL is hardcoded as `const API` at `frontend/src/App.jsx:3`.

### 1.2 Repository layout

```
lifting-app/
├─ backend/
│  ├─ main.py          FastAPI app, CORS (*), create_all, GET /
│  ├─ routes.py        every API endpoint + the recommendation rule
│  ├─ database.py      engine, SessionLocal, all ORM models
│  ├─ models.py        empty
│  ├─ logic.py         empty
│  ├─ Procfile         web: uvicorn main:app --host 0.0.0.0 --port $PORT
│  └─ requirements.txt (UTF-16 encoded; see Known issues)
├─ frontend/
│  ├─ index.html       title is still "frontend", favicon.svg from the Vite template
│  ├─ vite.config.js   react() + tailwindcss()
│  └─ src/
│     ├─ main.jsx      mounts <App/>
│     ├─ index.css     @import "tailwindcss";
│     ├─ App.jsx       the whole UI: state, fetches, and 7 screen components
│     ├─ App.css       unused Vite template CSS (not imported)
│     └─ assets/       unused Vite template images
├─ requirements.txt    duplicate of backend/requirements.txt (UTF-16)
└─ README.md           still says "SQLite"; it is Postgres now
```

### 1.3 System diagram

```mermaid
flowchart LR
  subgraph Phone["iPhone / browser"]
    UI["React SPA<br/>App.jsx"]
    LS[("localStorage<br/>lifting_session")]
    UI <--> LS
  end

  subgraph Vercel
    Static["Static build<br/>(vite build → dist/)"]
  end

  subgraph Railway
    API["FastAPI<br/>uvicorn main:app"]
    PG[("PostgreSQL")]
    API <--> PG
  end

  Static -- "HTML/JS/CSS" --> UI
  UI -- "fetch JSON (CORS *)" --> API
```

There is no auth: it is a single-user app. Railway may sleep the service, which is why the first request can be slow (M1 adds the "Waking up the server…" message).

### 1.4 Data model (current)

```mermaid
erDiagram
  exercises {
    int id PK
    string name "unique, not null"
    string category "Push / Pull / Legs (free text)"
    float increment "default 5.0"
    bool archived "0002: hidden, history kept"
  }
  templates {
    int id PK
    string name "unique, not null"
    bool archived "0002: hidden, history kept"
  }
  template_exercises {
    int id PK
    int template_id FK
    int exercise_id FK
  }
  sessions {
    int id PK
    datetime date "default utcnow"
    int template_id FK "not null"
  }
  sets {
    int id PK
    int session_id FK
    int exercise_id FK
    float weight "not null"
    int reps "not null"
    bool is_pr "default false"
    int set_number "not null, 1-based per session+exercise"
  }

  templates ||--o{ template_exercises : contains
  exercises ||--o{ template_exercises : "appears in"
  templates ||--o{ sessions : "started from"
  sessions ||--o{ sets : has
  exercises ||--o{ sets : "logged for"
```

In the UI a **template** is a "workout" and an **exercise** is a "lift".

What matters for the planned work:

- `template_exercises` has **no ordering column**. `GET /templates` and `GET /templates/{id}/workout` return rows in whatever order Postgres hands back (in practice insertion order, with no guarantee).
- There is **no unique constraint** on `(template_id, exercise_id)`.
- **History hangs off `exercise_id`, not the template.** `sets` link to `exercises` directly and to `sessions`, and the recommendation query (below) filters on `exercise_id` only. Moving a lift between templates therefore cannot orphan its history, as long as we only touch `template_exercises`.
- No foreign key cascades. Postgres enforces the FKs; local SQLite enforces them through the `PRAGMA` hook.

### 1.5 API endpoints and their callers

Every caller is in `frontend/src/App.jsx`. No other client exists.

| Method & path | Handler (`routes.py`) | Called from | Notes |
|---|---|---|---|
| `GET /` | `main.root` | nobody (health check only) | |
| `GET /templates` | `get_templates` | `fetchTemplates()` on mount and after saving a template | returns `[{template_id, name, exercises:[{exercise_id, name}]}]` |
| `POST /templates` | `create_template` | `saveTemplate()` | body `{name, exercise_ids[]}` → `{template_ID, name}` (capital ID) |
| `GET /exercises` | `get_exercises` | `fetchExercises()` on mount and after saving an exercise | |
| `POST /exercises` | `create_exercise` | `saveExercise()` | body `{name, category, increment}` → `{exercise_ID, name}` |
| `POST /sessions` | `create_session` | `startWorkout()` | body `{template_id}` → `{session_id}` |
| `GET /templates/{id}/workout?session_id=` | `get_template_workout` | `startWorkout()` | calls `get_recommendation()` once per exercise. Each exercise also has `last_top_set`: `{weight, reps, date}` or `null`. That is the heaviest set (ties go to more reps) from the most recent other session with sets for that lift. `WorkoutScreen` shows it as "Last time: 185 × 6 · Dec 8". Tests: `backend/tests/test_last_top_set.py`. |
| `POST /sets` | `log_set` | `logSet()` | computes `is_pr` and `set_number` on the server |
| `DELETE /sets/{id}` | `delete_set` | `removeSet()` (Today's sets: × button, then confirm) | added after M1. Deletes one set, then renumbers that session+exercise's remaining sets 1..n so `get_recommendation` stays correct. 404 if missing. Never touches other sessions. |
| `GET /exercises/{id}/history?months=12` | `get_exercise_history` | `LiftDetailScreen` (progress page) | added after M1, scaffolded for Max: TODOs 1–3 are the core logic (join sets to session dates, keep the best set per month, sort). Best = heaviest, then most reps, then latest date. Response `{exercise_id, name, months, points:[{month, best_weight, reps, date}]}`. Tests: `backend/tests/test_history.py`. Returns `points: []` until the TODOs are written. |
| `PUT /templates/{id}` | `update_template` | `updateTemplate()` (Edit workout) | renames the workout and replaces its exercise list in order, in one transaction. 409 on a duplicate name; 400 if the list is empty, has duplicates, or has unknown ids. Never touches sessions or sets. |
| `DELETE /templates/{id}` | `remove_template` | `removeTemplate()` | `archived` if it has sessions (history kept), otherwise `deleted`. |
| `PATCH /exercises/{id}` | `update_exercise` | `updateExercise()` (Edit lift) | name, category and/or increment; 409 on a duplicate name. |
| `DELETE /exercises/{id}` | `remove_exercise` | `removeExercise()` | takes it out of every workout, then `archived` if it has logged sets, otherwise `deleted`. Re-creating it with `POST /exercises` and the same name restores it and its history. The same goes for workouts. |
| `GET /recommend/{exercise_id}?session_id=` | `get_recommendation` | `logSet()` after each set; also called internally by `get_template_workout` | response shape varies, see below |

The `GET /recommend` response comes in two shapes:
- No history: `{"weight": null, "note": "No history yet — start light!"}`
- Otherwise: `{"recommended_weight", "based_on": {weight, reps, set_number}}`

`WorkoutScreen` reads it as `rec?.recommended_weight ?? rec?.weight`. Any change to this endpoint has to keep both shapes working, or change both together.

### 1.6 The recommendation rule today (double progression)

In `get_recommendation` (`routes.py:160`), with the rep range hardcoded at **5–8**:

1. **Mid-session:** if this session already has sets for the exercise, the basis is the set with the highest `set_number`.
2. **New session:** otherwise the basis is the most recent (highest `id`) set with `set_number == 1` for this exercise, from any session.
3. Apply the rule to the basis set:
   - `reps >= 8` → `weight + increment`
   - `5 <= reps < 8` → same weight
   - `reps < 5` → `weight - increment`

The UI shows "target 5–8 reps" and highlights rep buttons 5–8 (`App.jsx:294`, `:315`).

### 1.7 Frontend structure today

- One `App` component holds all state; `screen` is a string acting as a router: `templates | workout | done | newTemplate | manageExercises | newExercise`.
- An in-progress workout (`sessionId`, `workout`, `currentExerciseId`, `todaysSets`) is mirrored to `localStorage['lifting_session']` and restored on reload.
- Styling: dark theme with raw Tailwind palette classes (`bg-gray-950`, `blue-600`, `green-700`). There are no loading states apart from "Starting workout..." text, and fetch errors are not handled (a failed `POST /sets` still appends the set locally).
- There is **no lift detail page** yet. M2 creates one.

### 1.8 Known issues found while reading (not fixed in Step 0)

1. `requirements.txt` (both copies) is **UTF-16 LE with a BOM**, the result of `pip freeze > requirements.txt` in PowerShell 5.1. pip copes with BOM'd files, but other tools may not. It should be re-saved as UTF-8 the next time it is touched (Alembic in M2 will touch it).
2. `logSet()` doesn't check `res.ok`, so a failed save still shows as logged. This is the "half-saved set" risk. M1 fixes the UI side of this (show an error, don't append).
3. README says SQLite; it is Postgres.
4. Template boilerplate (`App.css`, `src/assets/*`, `public/icons.svg`, `<title>frontend</title>`) is unused. M1 removes it.
5. `get_templates` would crash with `AttributeError` if a `template_exercises` row pointed at a deleted exercise. No delete endpoint exists, so this is theoretical.

---

## 2. Planned changes

### 2.1 M1: Look and feel + installable app (frontend only)

**Theme tokens (Tailwind v4)** in `src/index.css`:

```css
@import "tailwindcss";
@theme {
  --color-*: initial;          /* drop the default palette so raw colors can't creep in */
  --color-ivory:    #FFFFE3;
  --color-charcoal: #4A4A4A;
  --color-mist:     #CBCBCB;
  --color-slate:    #6D8196;
  --color-white: #fff; --color-transparent: transparent; --color-current: currentColor;
}
```

Components use `bg-ivory`, `text-charcoal`, `border-mist`, `bg-slate` and so on, with no hex values. Clearing `--color-*` means a stray `bg-gray-900` simply produces no CSS, so the mistake shows up immediately.

**Colour roles and contrast rules**

| Token | Used for | Never |
|---|---|---|
| ivory | page and card backgrounds; text on slate buttons (large or bold only) | — |
| charcoal | all text, headings, icons, the double-progression bar fill | text on slate |
| mist | borders, dividers, skeleton blocks, empty bar tracks | any text |
| slate | main bar fill, buttons, active states, drag highlight | small or regular-weight text on ivory |

State is never shown by colour alone: "current" and "done" each get an icon or label alongside the colour. Light theme only.

**New frontend pieces**

As built:

```
src/
  index.css                   @theme tokens (the only hex in the app), keyframes, base styles, reduced motion
  App.jsx                     state, bootstrap (splash), actions, screen switch
  lib/api.js                  fetch wrapper: VITE_API_URL, res.ok check, ApiError {kind: offline|network|http}
  lib/useOnline.js            navigator.onLine via useSyncExternalStore
  brand/mark.js               barbell mark geometry (shared by React, index.html splash, icon script)
  components/ui.jsx           Screen, Button, Choice, Card, TextInput, ErrorBanner…
  components/Skeleton.jsx     mist pulse blocks + list skeletons
  components/StatusScreens.jsx Splash, OfflineScreen, ServerErrorScreen
  components/icons.jsx        Mark + small stroke icons
  screens/*.jsx               the six screens split out of App.jsx
public/
  icon.svg, favicon.svg, pwa-192x192.png, pwa-512x512.png, pwa-maskable-512x512.png, apple-touch-icon.png
scripts/
  palette.mjs                 reads hex values from src/index.css for build-time files
  generate-icons.mjs          `npm run icons`: writes everything in public/ above (sharp)
```

`vite.config.js` reads the palette (manifest colours) and injects `%PALETTE_IVORY%` and the `%SPLASH_MARK%` SVG into `index.html`. As a result, `index.html` contains a static splash that is visible before JavaScript loads, and React replaces it with the identical `<Splash/>`.

Lighthouse dropped its PWA category in v12 (2024). "Passes the PWA check" therefore means Chrome DevTools > Application > Manifest shows no installability errors, the service worker is active, and Chrome offers to install the app.

iOS does not build a launch screen from the manifest. Before the static splash paints, there is a brief blank screen; removing it would require per-device `apple-touch-startup-image` files, which are not planned.

**PWA:** `vite-plugin-pwa` with `registerType: 'autoUpdate'`, Workbox `generateSW`, and `globPatterns` limited to the built shell (`**/*.{js,css,html,svg,png,woff2}`). There are **no `runtimeCaching` entries**, so API requests to the Railway origin always go to the network and are never cached or queued. `navigateFallback: '/index.html'`, with the API origin denylisted.

**Updates (added after M1):** `src/lib/registerUpdates.js` registers the service worker with `workbox-window` (`injectRegister: false`). The worker uses `skipWaiting` + `clientsClaim`. The app checks for a new version on launch and whenever it returns to the foreground (`visibilitychange`/`focus`), because iOS home-screen apps resume rather than reload. When a new worker takes control, the app reloads **once no API request is in flight** (`whenIdle()` in `lib/api.js`), so an update can't cut off a save. The workout in progress survives the reload via localStorage.

**Progress page (added after M1):** `screens/LiftDetailScreen.jsx` + `components/ProgressChart.jsx`. It opens from **Progress** on the workout screen or by tapping a lift in Manage exercises. It shows the latest best (weight × reps) and the change from the lowest month. Below that is a hand-drawn SVG line: a single slate series, a mist grid, and direct labels on the **lowest and latest** points only, with a tap-to-inspect caption. The month table lists every value, so the line is never the only way to read them.

**Offline behaviour:** the app watches `navigator.onLine` and `online`/`offline` events, and treats a failed fetch as a hint. While offline it shows `Offline.jsx` in place of the active screen and doesn't allow logging. The localStorage session restore stays as it is, so an in-progress workout returns once the connection does.

```mermaid
sequenceDiagram
  participant U as User
  participant SW as Service worker
  participant App as React app
  participant API as Railway API
  U->>SW: open app (standalone)
  SW-->>App: app shell from cache
  App->>App: show Splash
  App->>API: GET /templates, GET /exercises
  alt response in < 3 s
    API-->>App: data → hide Splash
  else still waiting at 3 s
    App->>App: Splash shows "Waking up the server…"
    API-->>App: data → hide Splash
  else offline or network error
    App->>App: show "You're offline"
  end
```

### 2.2 M2: Progression bars (Max writes the core logic)

**Schema** (Alembic migration; back up the database first):

| Table | New column | Type | Notes |
|---|---|---|---|
| `exercises` | `target_weight` | `Float`, nullable | goal weight; null means no main bar |

The rep range stays at the existing 5–8 so it matches the current rule. Making it per lift (`rep_min`/`rep_max`) is listed in STATUS.md as an open question for Max, not part of the plan.

**API changes (additive only, so no existing caller breaks)**
- `GET /exercises` and the items in `GET /templates/{id}/workout` gain `target_weight` plus a `progress` object.
- New `PATCH /exercises/{id}` with body `{target_weight}`.
- New `GET /exercises/{id}` returning detail and history for the lift detail page.

**Bar semantics**
- Main bar = current working weight / `target_weight`, capped at 100%, slate fill on a mist track, with a text label such as "185 / 225 lb".
- Double-progression bar = reps of the basis set / top of range (8), charcoal fill on a mist track, with a label such as "6 / 8 reps". When it is full, the label changes to "↑ +5 lb next session" (icon and text, not just colour).

```mermaid
flowchart TD
  A["Set logged: POST /sets"] --> B["GET /recommend/{id}?session_id"]
  B --> C{"basis set exists?"}
  C -- no --> D["weight null, note 'start light'<br/>bars empty"]
  C -- yes --> E{"basis.reps"}
  E -- ">= 8 (top of range)" --> F["small bar full<br/>recommend weight + increment"]
  E -- "5–7" --> G["small bar = reps/8<br/>recommend same weight"]
  E -- "< 5" --> H["small bar = reps/8<br/>recommend weight − increment"]
  F --> I["main bar = recommended / target_weight"]
  G --> I
  H --> I
```

Max writes the core logic: the `progress` calculation in the backend (preferably moved into the empty `logic.py`). The agent builds the migration scaffolding, endpoints, and UI.

### 2.3 M3: Moveable lifts (Max writes the core logic)

**Schema** (Alembic migration; back up the database first):

| Table | New column | Type | Notes |
|---|---|---|---|
| `template_exercises` | `position` | `Integer`, not null | backfilled from the current `id` order within each template |

A unique constraint on `(template_id, exercise_id)` is an option. It needs a check for existing duplicates first, so it is listed as an open question.

**API**
- `GET /templates` and `GET /templates/{id}/workout` gain `ORDER BY position`. The response shape doesn't change.
- `POST /templates` writes `position` from the order of `exercise_ids`.
- New `PUT /templates/layout` with body `{"templates":[{"template_id":1,"exercise_ids":[3,1,7]}, …]}`. In **one transaction** it validates that every id exists and that no exercise appears twice within a template, updates `template_exercises.template_id` and `position`, and commits. Any failure rolls back and returns 4xx. It **never touches `sets` or `sessions`**, so history cannot be lost or orphaned.

**Frontend:** `@dnd-kit/core` + `@dnd-kit/sortable` on a "Edit workouts" screen. It uses touch sensors with a press delay so scrolling still works on the phone, and the slate drag highlight. Updates are optimistic with rollback:

```mermaid
sequenceDiagram
  participant U as User
  participant UI as React (dnd-kit)
  participant API as FastAPI
  participant DB as Postgres
  U->>UI: drag lift to another workout / new position
  UI->>UI: snapshot = current layout
  UI->>UI: apply new layout immediately (optimistic)
  UI->>API: PUT /templates/layout (full layout)
  API->>DB: BEGIN
  API->>DB: validate ids, UPDATE template_exercises (template_id, position)
  alt all good
    API->>DB: COMMIT
    API-->>UI: 200 + saved layout
    UI->>UI: reconcile with server response
  else any error
    API->>DB: ROLLBACK
    API-->>UI: 4xx/5xx
    UI->>UI: restore snapshot, show "Couldn't save, order restored"
  end
```

Max writes the core logic: the body of the layout transaction (validation plus updates). The agent builds the endpoint skeleton, schema, migration, and UI.

---

## 3. Cross-cutting decisions

### 3.1 Alembic (now set up)

Done in the edit/remove PR, with automatic stamping in `migrate.py` instead of a manual `alembic stamp`. For a new migration, add a revision to `backend/migrations/versions/` and add a test, then remind Max to back up before merging. The original plan, kept for reference:
1. Add `alembic` to `backend/requirements.txt` and re-save the file as UTF-8.
2. Run `alembic init` in `backend/` and have `env.py` read `DATABASE_URL` using the same `postgres://` fix as `database.py`.
3. Write a **baseline** revision that matches the current schema exactly, then run `alembic stamp head` against production. Stamping records the version and runs no DDL.
4. Put each new column in its own revision.
5. Change the Procfile to `alembic upgrade head && uvicorn …` and remove `create_all` from `main.py`.

### 3.2 Environments
- The API base URL moves from the hardcoded constant into `import.meta.env.VITE_API_URL`, with the current Railway URL as the default, so local development can point at `localhost:8000`.
- No secrets in the repo. `DATABASE_URL` lives in Railway env vars only.

---

## 4. Rules for agents

1. Read docs/ARCHITECTURE.md and docs/STATUS.md before changing anything. If a change contradicts the architecture doc, update the doc in the same PR.
2. One milestone at a time. Start each with a short plan and wait for Max's OK. Commit after each working piece.
3. Before any schema change, remind Max to back up the Postgres database (he has lost data to a bad deploy before), then write an Alembic migration. If Alembic isn't set up, say so before doing anything.
4. Don't break existing endpoints. Check every caller before changing one.
5. Commands are Windows PowerShell, run natively, never WSL. Write and edit files with the Edit/Write tools, not PowerShell Set-Content (PowerShell 5.1 adds a byte-order mark and mangles characters like → and …).
6. Never print or commit secrets. Public values (Vercel URLs, VAPID public keys and similar) are fine.
7. Do everything you can yourself: git, gh, npm, builds, lint, and checking the running app in Chrome. Hand Max only the steps that need his logins or his phone.
8. Before merging any PR, run the code-review and security-guidance plugins and fix what they find.
9. Use the palette tokens only. Never use raw hex in components.
10. A milestone isn't done until it works on Max's phone with the app installed, not just in a desktop browser.
11. Keep docs/STATUS.md current after every step.
