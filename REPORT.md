# LingoLeap: Technical Report

This report explains how LingoLeap is built: every backend folder and file, the frontend, and exactly how the two talk to each other. Setup steps are in the [README](README.md#fast-setup-about-3-minutes).

**Contents**

1. [What LingoLeap is](#1-what-lingoleap-is)
2. [Repository layout](#2-repository-layout)
3. [Backend](#3-backend)
4. [Database](#4-database)
5. [Frontend](#5-frontend)
6. [Frontend ↔ backend integration](#6-frontend--backend-integration)
7. [Key flows end to end](#7-key-flows-end-to-end)
8. [Correctness, security and concurrency](#8-correctness-security-and-concurrency)
9. [Testing](#9-testing)
10. [Requirements coverage](#10-requirements-coverage)
11. [Design decisions and trade-offs](#11-design-decisions-and-trade-offs)

---

## 1. What LingoLeap is

LingoLeap is a Duolingo-style web app for **English speakers learning German**. A learner follows a path of units and skills, plays lessons made of interactive exercises, and earns XP, streaks, gems and achievements. Hearts are lost on mistakes and regained over time or by practising.

| Layer | Technology |
| --- | --- |
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4 |
| Backend | Python 3.12, FastAPI, Pydantic 2, SQLAlchemy 2, Alembic |
| Database | SQLite (one file, `backend/lingoleap.db`) |
| Voice (optional) | Browser Web Speech API, plus local server engines: Piper (text-to-speech) and faster-whisper (speech-to-text) |

**The single most important design rule:** the **server is the only authority**. The browser never sees correct answers, and it never calculates XP, hearts, gems, streaks or unlocks. It shows what the server returns. Everything else in this report follows from that rule.

---

## 2. Repository layout

```
lingoleap/
├── README.md          setup, architecture summary, ER diagram, API table, deployment
├── REPORT.md          this file
├── backend/           FastAPI application (API, game rules, database)
└── frontend/          Next.js application (UI)
```

---

## 3. Backend

### 3.1 Architecture: four layers

```
HTTP request
   │
   ▼
routers/      HTTP only: validate input (Pydantic schemas), pick the learner, call a service, return JSON
   │
   ▼
services/     all business logic and game rules (no HTTP knowledge)
   │
   ▼
models/       SQLAlchemy tables (one Python class per table)
   │
   ▼
database/     engine, sessions, transactions, seed data → SQLite file
```

Each layer only talks to the layer below it. Routers are thin, so every rule (XP, hearts, unlocks) lives in exactly one service function, and tests can call services or endpoints directly.

### 3.2 Folder and file guide

```
backend/
├── app/
│   ├── main.py            app factory: CORS, error handlers, routers, migrate + seed on startup
│   ├── voice_setup.py     downloads the free voice models (python -m app.voice_setup)
│   ├── core/              configuration and cross-cutting helpers
│   ├── database/          engine, sessions, seed
│   ├── models/            database tables
│   ├── schemas/           request/response shapes (Pydantic)
│   ├── routers/           HTTP endpoints
│   └── services/          business logic
├── alembic/               database migrations
├── tests/                 pytest suite (75 tests)
├── requirements.txt       pinned Python dependencies
├── .env.example           settings template
└── .python-version        3.12, for hosting platforms
```

#### `app/main.py`

- `create_app()` builds the FastAPI app:
  - adds CORS (which frontend origins may call the API);
  - installs the error handlers;
  - registers the routers.
- `migrate_and_seed()` runs `alembic upgrade head` and then the idempotent seed. It runs automatically on startup (the `lifespan` hook) unless `LINGOLEAP_AUTO_MIGRATE=false`. That's why `uvicorn app.main:app` is the only command needed to get a working database.

#### `app/core/` (settings, rules, time, errors)

| File | Responsibility |
| --- | --- |
| `config.py` | `Settings`, read from environment variables with the `LINGOLEAP_` prefix: `DATABASE_URL`, `CORS_ORIGINS`, `AUTO_MIGRATE`, `LOG_LEVEL`, `WHISPER_MODEL`. |
| `constants.py` | **Every game rule in one place:** XP per lesson type (10/20/5/10, challenge 20), max hearts (5), regeneration (4 h), shop prices (refill 350, freeze 200, boost 100), boost length (15 min, ×2), challenge timing (90 s + 3 s grace), daily quests, leagues (30 members, top 12 up, bottom 5 down), achievement tiers, seeded rivals and friends. |
| `clock.py` | Time helpers. `now_ms()` can be frozen with `set_now()`, which is how tests simulate "tomorrow". `local_today(tz)` gives the learner's calendar date in their timezone, and `week_start()` gives the Monday of that week. |
| `exceptions.py` | `AppError(status, code, message)` plus helpers (`not_found`, `conflict`, `forbidden`, `bad_request`). It also installs handlers so **every** error has the same JSON shape, `{"error": {"code": "NODE_LOCKED", "message": "…"}}`, and internal crashes return a generic 500 without leaking details. |

#### `app/database/`

| File | Responsibility |
| --- | --- |
| `base.py` | SQLAlchemy declarative `Base`. |
| `database.py` | Creates the engine and `SessionLocal`. SQLite is configured with foreign keys on, WAL mode and a busy timeout, and **every transaction begins with `BEGIN IMMEDIATE`** (see §8). `get_db()` is the FastAPI dependency: one session per request, committed on success and rolled back on error. |
| `seed.py` | **Idempotent seed:** <br>• loads `seed_data/courses.json` with `session.merge` (upsert by stable id, so re-running never duplicates); <br>• creates the demo learner, rivals and friends only if missing; <br>• removes courses that are no longer in the JSON (`retire_courses`). <br>It also holds `reset_learner` and `apply_demo_progress`, used by Settings → "Reset progress" / "Load demo progress". |
| `seed_data/courses.json` | The course content: German, 5 units × 7 nodes, with vocabulary, sentences, alternative accepted answers, grammar tips and sounds. |

#### `app/models/` (tables)

| File | Tables |
| --- | --- |
| `course.py` | `courses`, `units`, `path_nodes`, `vocab`, `sentences`, `sentence_alternatives`, `guide_tips`, `course_sounds` (read-only content) |
| `user.py` | `users` (profile, timezone, XP, gems, hearts, streak, league…), `user_settings`, `enrollments` |
| `progress.py` | `node_progress` (levels finished per skill), `chest_claims` |
| `lesson.py` | `lesson_attempts`: one row per lesson session, holding the exercises **with answers**, the remaining queue, counters and the final reward |
| `activity.py` | `daily_activity` (one row per learner per local day), `quest_claims`, `mistakes`, `purchases` |
| `achievement.py` | `user_achievements` (one row per unlocked tier) |
| `social.py` | `follows` |

The [database section](#4-database) explains the schema.

#### `app/schemas/` (API contract)

Pydantic models that describe every request body and response.

- `common.py` defines `CamelModel`. Python code uses `snake_case`, JSON uses `camelCase` (to match TypeScript), and **unknown fields are rejected** (`extra="forbid"`), so a client can't sneak in `"xp": 9999`.
- `course.py` holds the course, unit, node and vocabulary output.
- `user.py` holds `AppStateOut`, the full learner snapshot the UI renders, plus profile and settings updates.
- `lesson.py` holds lesson start, answer, complete and abandon, the reward, and the pronunciation check.
- `gamification.py` holds purchases, chests, quests, the leaderboard and achievements.

#### `app/routers/` (endpoints)

| File | Endpoints |
| --- | --- |
| `deps.py` | Shared dependencies: `DB` (a session per request) and `Learner` (the current user). There is no login, so this always resolves to the seeded demo learner and **runs time-based upkeep first** (`gamification_service.refresh`). `state()` commits and returns the fresh `AppState`. |
| `health.py` | `GET /health`: liveness plus a database check |
| `courses.py` | `GET /courses`, `GET /courses?detail=true`, `GET /courses/{id}` |
| `users.py` | `GET/PATCH /me`, `PATCH /me/settings`, `POST/DELETE /me/courses`, `POST /me/reset`, `POST /me/hearts/lose`, `POST /me/hearts/practice` |
| `progress.py` | `GET /me/progress/{course}`, `GET /me/learning-path/{course}` |
| `lessons.py` | `POST /lessons/start`, `/lessons/answer`, `/lessons/complete`, `/lessons/abandon` |
| `gamification.py` | `POST /shop/purchase`, `POST /chests/{node}/claim`, `GET /quests`, `POST /quests/{id}/claim`, `GET /leaderboard`, `GET /achievements`, `GET /me/achievements` |
| `voice.py` | `GET /voice/capabilities`, `GET /voice/languages`, `GET /voice/tts`, `POST /voice/transcribe`, `POST /voice/pronunciation` |

Interactive documentation for all of them is at **http://localhost:8000/docs**.

#### `app/services/` (business logic)

| Service | What it does |
| --- | --- |
| `course_service` | Loads courses with units, nodes, vocabulary and sentences in one query, and turns content into plain dicts for the exercise generator. |
| `progress_service` | **Path unlocking.** `path_status()` walks the nodes in order: finished nodes are `completed`, the first unfinished one is `active`, the rest are `locked`. Chests never block the path. `set_level()` records a finished level. |
| `exercise_service` | **Generates exercises and checks answers.** `generate_lesson()` follows a plan per lesson type (intro, lesson, story, listen, trophy, practice, pronunciation, challenge) and builds select, assist, translate, listen, match, fill, type and speak exercises from the unit's words and sentences. `public_exercise()` strips the answers. `check_answer()` validates each kind: <br>• typed answers forgive missing accents and 1–2 typos, with a note like "You have a typo."; <br>• match must contain every pair; <br>• speech uses fuzzy character similarity with a 75% pass mark. |
| `lesson_service` | **The lesson loop** (see §7.2): `start`, `answer`, `complete`, `abandon`, and the timed-challenge deadline check. |
| `hearts_service` | `regenerate` (+1 per 4 h of elapsed time, calculated on read), `lose_heart` (a conditional decrement that can never go below 0), `gain_heart`, `refill`. |
| `streak_service` | `register_lesson_day`: the first lesson of a local day adds +1 if the previous active day was yesterday, otherwise the streak restarts at 1. `apply_missed_days` uses streak freezes for missed days, or breaks the streak. `day_row` gets or creates the `daily_activity` row. |
| `gamification_service` | `refresh()` is the upkeep run on every request: heart regeneration, missed-day freezes, league week rollover. It also handles quests (progress computed from `daily_activity`, claimed once per day), chests (20–30 gems, claimed once), shop purchases (conditional gem debit plus an idempotency key) and achievements (`sync_achievements` compares stats with tier thresholds and records new tiers). |
| `leaderboard_service` | The weekly league: the learner plus 29 seeded rivals. Rival XP is generated **deterministically** per day (a hash of rival id and date), so the board is stable and repeatable. At the start of a new week `rollover_week` settles the previous one: promotion, demotion and top-3 count. |
| `user_service` | `get_demo_learner`, and **`build_state()`**, which assembles the whole `AppState` the frontend renders. That covers profile, settings, per-course progress and node statuses, XP (total, weekly, per day), hearts and next heart time, streak, calendar, quests, league summary, shop and mistakes. It also handles profile and settings updates and reset. |
| `voice_service` | Text-to-speech (Piper neural voice, else espeak-ng, with WAVs cached on disk), speech-to-text (faster-whisper, CPU), capability detection, and pronunciation scoring. |

#### `alembic/`

- `versions/a0850c454c39_initial_schema.py` creates all 20 tables, with keys, foreign keys, CHECK constraints and indexes.
- `versions/b7d41e2c9a10_german_only.py` is a data migration that safely retired Spanish and French: learners are moved to German, and dependent rows are deleted children-first so nothing is orphaned.
- `env.py` uses `render_as_batch`, needed for SQLite `ALTER TABLE`.

#### `tests/`

`conftest.py` builds a template database once (migrate + seed) and copies it for every test, freezes the clock at a fixed date, and provides helpers (`play`, `answer`, `complete`) that read the real answers from the database to play lessons. See §9.

---

## 4. Database

The full ER diagram with every column is in the [README](README.md#entity-relationship-diagram). Summary:

```
CONTENT (seeded, read-only)                LEARNER STATE                       ACTIVITY / HISTORY
courses ─< units ─< path_nodes             users ── user_settings (1:1)        lesson_attempts
               ├─< vocab                     ├─< enrollments >── courses        daily_activity  (user, local date)
               ├─< sentences ─< sentence_    ├─< node_progress >── path_nodes   quest_claims    (user, quest, date)
               │               alternatives  └─< chest_claims  >── path_nodes   mistakes
               └─< guide_tips                                                   purchases       (unique request_id)
courses ─< course_sounds                                                        user_achievements (user, id, tier)
                                                                                follows (follower, followee)
```

**Why it's designed this way:**

- **Content and learner data are separate.** Course content can be re-seeded or extended without touching anyone's progress.
- **Stable text IDs** (`de`, `de-u1`, `de-u1-n3`) are readable in URLs and logs, and identical on the frontend.
- **Composite primary keys enforce the rules in the database itself.** A chest can only be claimed once (`(user, node)`), a quest once per day (`(user, quest, date)`), and an achievement tier once (`(user, achievement, tier)`).
- **CHECK constraints** keep values legal even if code has a bug: gems ≥ 0, hearts between 0 and 5, freezes between 0 and 2, a valid node kind, and a daily goal of 10, 20, 30 or 50.
- **`daily_activity` is the single source of truth** for the streak calendar, the weekly XP chart, the league's weekly XP and daily quest progress, keyed by the **learner's local date**.
- **`lesson_attempts` keeps the answers on the server.** The stored `reward` JSON makes completion idempotent: a repeated call returns the stored reward.
- **Fixed rules aren't tables.** Quests, shop items, leagues and achievement definitions live in `constants.py`, versioned with the code. Only per-learner progress against them is stored.
- **Timestamps** are epoch milliseconds (UTC). Calendar dates are `YYYY-MM-DD` strings in the learner's timezone.

---

## 5. Frontend

### 5.1 Folder and file guide

```
frontend/
├── app/                         routes (Next.js App Router)
│   ├── layout.tsx               root: font, theme script (no flash of wrong theme), <ThemeSync/>, <Toaster/>
│   ├── page.tsx                 "/" landing page (static, no API calls)
│   ├── privacy/, terms/         static pages
│   ├── (main)/layout.tsx        app shell: sidebar, mobile stats bar, bottom nav
│   ├── (main)/learn|practice|sounds|leaderboard|quests|shop|profile|settings/page.tsx
│   └── lesson/[lessonId]/page.tsx   full-screen lesson player
├── components/
│   ├── StateGate.tsx            loads learner data before rendering children (loading / error + retry)
│   ├── ThemeSync.tsx            applies theme + motion settings, refreshes state every 60 s / on focus
│   ├── Mascot.tsx               Leapy the frog: animated SVG, speech bubble, reactions
│   ├── ComingSoonLanguages.tsx  upcoming languages list / grid
│   ├── voice.tsx                microphone button, pronunciation check, missing-voice notice
│   ├── icons.tsx, Logo.tsx, Avatar.tsx
│   ├── ui/                      Button (3D press), Card, Modal, Popover, Toggle, ProgressBar, Toast, Confetti
│   ├── layout/                  nav.tsx (sidebar + mobile nav), StatsBar.tsx (top bar + popovers), Rail.tsx (right column cards)
│   ├── learn/                   LearningPath.tsx (path layout, banner, guidebook), PathNode.tsx (one node)
│   ├── lesson/                  LessonPlayer.tsx (flow), exercises.tsx (9 exercise UIs), screens.tsx (complete / streak / out of hearts / time's up)
│   ├── pages/                   Leaderboard, Profile, QuestsShop, Settings, PracticeSounds
│   └── landing/                 hero art + login placeholder, footer, legal page layout
└── lib/
    ├── api.ts                   the ONLY place that calls the backend
    ├── types.ts                 TypeScript types mirroring the backend schemas
    ├── store.ts                 client cache of the learner state + actions
    ├── media.ts                 sound effects, text-to-speech, speech recognition hook
    ├── display.ts               display-only constants (colours, labels, exercise titles)
    ├── useFetch.ts              small data hook for leaderboard and achievements
    ├── clock.ts                 hydration-safe "now" for countdowns
    └── utils.ts                 cn(), dates, formatting, shuffling
```

### 5.2 How pages are built

- **Pages are thin.** `app/(main)/learn/page.tsx` just renders `<PageColumns><LearningPath/></PageColumns>`, and the logic lives in `components/`.
- **`(main)/layout.tsx`** always renders its page. Parts that need learner data (sidebar, stats bar, page content) are each wrapped in `<StateGate>`, which shows a skeleton while loading, an error screen with **Try again** if the API is down, and the content once data arrives.
- **The landing page** (`app/page.tsx`) is a server component with small client "islands" (`HeroArt`, `LoginButton`). It never calls the API, so it works even when the backend is down.
- **The lesson page** awaits its route parameter inside `<Suspense>` and renders `<LessonPlayer lessonId=…>`.

---

## 6. Frontend ↔ backend integration

This is how data moves between the two apps.

```
 React component ──calls──▶ store action (lib/store.ts) ──calls──▶ api.ts ──HTTP JSON──▶ FastAPI router
        ▲                                                                                       │
        │                                                                                       ▼
        └──── re-renders ◀── store replaces its cached AppState ◀── response (fresh AppState) ◀─ service + DB
```

### 6.1 The pieces

| Piece | File | Role |
| --- | --- | --- |
| Backend URL | `frontend/.env.example` → `NEXT_PUBLIC_API_URL` | Default `http://localhost:8000`. Read at build time. |
| CORS | `backend/app/core/config.py` → `LINGOLEAP_CORS_ORIGINS` | Which frontend origins may call the API. Default `localhost:3000`. |
| HTTP client | `frontend/lib/api.ts` | `request()` sends JSON or `FormData`, applies a 15 s timeout, and turns every failure into an `ApiError(status, code, message)`. A network failure becomes code `NETWORK`, and server errors keep the server's `code` (e.g. `NODE_LOCKED`). The exported `api` object has one typed function per endpoint. |
| Shared types | `frontend/lib/types.ts` ⇄ `backend/app/schemas/*` | The TypeScript interfaces mirror the Pydantic models. `CamelModel` produces camelCase JSON, so field names match exactly (`dailyGoal`, `timeLimitMs`, …). |
| State cache | `frontend/lib/store.ts` | A small external store (`useSyncExternalStore`) holding `me` (the `AppState` from `GET /me`), `courses` and `voice` capabilities. |
| Loading gate | `frontend/components/StateGate.tsx` | Calls `boot()` and decides between loading, error and content. |
| Freshness | `frontend/components/ThemeSync.tsx` | Calls `refresh()` (re-`GET /me`) every 60 s and on window focus, so hearts regenerate and midnight rolls over in the UI. |

### 6.2 `store.ts` in detail

- **`boot()`** runs `GET /me`, `GET /courses?detail=true` and `GET /voice/capabilities` in parallel. Voice failures are ignored. It then syncs the browser's timezone to the server with `PATCH /me` if it differs, so "today" and "midnight" are the learner's. Concurrent calls are deduplicated.
- **The core pattern:** every mutating endpoint returns the **complete fresh `AppState`**, and the store simply replaces its copy (`setMe`). There's no client-side merging, and the UI can't drift from the server.
- **Optimistic settings:** `updateSettings()` flips a toggle instantly, then confirms with the server or rolls back on error.
- **Double-click safety:** `once(key, fn)` collapses identical in-flight requests. Purchases also send a `requestId` (UUID) that the server uses for idempotency.
- **Selectors** like `courseProgress()`, `boostActive()` and `shopPrice()` only *read* server data.
- The only thing kept in `localStorage` is the theme preference, so the first paint uses the right theme.

### 6.3 Which UI uses which endpoint

| UI feature | Frontend file(s) | Endpoint(s) | Service(s) | Tables touched |
| --- | --- | --- | --- | --- |
| Load the app | `StateGate`, `store.boot` | `GET /me`, `GET /courses?detail=true`, `GET /voice/capabilities`, `PATCH /me` | `user_service.build_state`, `course_service` | all learner tables (read) |
| Learning path statuses | `LearningPath`, `PathNode` | (inside `GET /me` → `progress[course].status`) | `progress_service.path_status` | `node_progress`, `chest_claims` |
| Play a lesson | `LessonPlayer`, `exercises.tsx` | `POST /lessons/start`, `/answer`, `/complete`, `/abandon` | `lesson_service`, `exercise_service`, `hearts_service`, `streak_service`, `gamification_service` | `lesson_attempts`, `users`, `node_progress`, `daily_activity`, `mistakes`, `user_achievements` |
| Open a chest | `LearningPath` | `POST /chests/{node}/claim` | `gamification_service.claim_chest` | `chest_claims`, `users` |
| Shop / refill hearts | `QuestsShop`, `StatsBar`, out-of-hearts screen | `POST /shop/purchase` | `gamification_service.purchase` | `users`, `purchases` |
| Quests | `Rail`, `QuestsShop` | (inside `GET /me`), `POST /quests/{id}/claim` | `gamification_service` | `quest_claims`, `daily_activity` |
| Leaderboard | `pages/Leaderboard` (`useFetch`) | `GET /leaderboard` | `leaderboard_service` | `users`, `daily_activity` |
| Profile achievements | `pages/Profile` (`useFetch`) | `GET /me/achievements` | `gamification_service.achievements_for` | `user_achievements` |
| Settings / profile edit | `pages/Settings` | `PATCH /me/settings`, `PATCH /me`, `POST /me/reset` | `user_service` | `user_settings`, `users` (+ reset clears learner rows) |
| Speech output | `lib/media.ts` `speak()` | `GET /voice/tts` (only if the browser has no German voice) | `voice_service.synthesize` | none (file cache) |
| Speech input | `lib/media.ts` `useSpeechRecognition` | `POST /voice/transcribe`, then the lesson `answer` call or `POST /voice/pronunciation` | `voice_service.transcribe`, `exercise_service.check_speech` | none |

### 6.4 Error codes → what the user sees

| Server code | HTTP | Where it's handled | What the user sees |
| --- | --- | --- | --- |
| `NETWORK` (client-side) | none | `StateGate` | "Can't reach the LingoLeap server" + Try again |
| `NODE_LOCKED` | 403 | `LessonPlayer` | Locked screen; the path popover shows a disabled **Locked** button |
| `OUT_OF_HEARTS` | 409 | `LessonPlayer` | Out-of-hearts screen (refill with gems / practice) |
| `TIME_UP` | 409 | `LessonPlayer` | Time's up screen (timed challenge) |
| `INSUFFICIENT_GEMS`, `HEARTS_FULL`, `MAX_FREEZES`, `BOOST_ACTIVE` | 409 | `buyItem` | Toast with the server's message |
| `VALIDATION_ERROR` | 422 | any | Toast. It shouldn't happen from the UI; it guards against bad or malicious requests |

---

## 7. Key flows end to end

### 7.1 Opening the app

1. The browser loads `/learn`. Static HTML with skeletons appears immediately.
2. `StateGate` → `boot()` → `GET /me`.
3. The backend's `current_learner` dependency finds the demo learner and runs `refresh()`: hearts regenerate for elapsed time, missed days use streak freezes or break the streak, and a new week settles the league.
4. `build_state()` returns the snapshot, and the path, top bar and side cards render from it.

### 7.2 Playing a lesson (the core loop)

```
LessonPlayer                         Backend
────────────                         ───────
POST /lessons/start {lessonId}  ──▶  check the node isn't locked and hearts > 0
                                     generate exercises from the unit's words/sentences
                                     save them WITH answers in lesson_attempts
                                ◀──  exercises WITHOUT answers + queue (+ timeLimitMs for challenges)

for each exercise:
POST /lessons/answer            ──▶  check it's the current exercise (no skipping ahead)
  {attemptId, exerciseId, answer}    check the answer against the stored solution
                                     wrong → -1 heart (not in practice), exercise re-queued at the end,
                                             mistake saved for Practice
                                ◀──  correct?, solution, hearts left, queue, combo
  → feedback bar (green/red), sound, progress bar update

POST /lessons/complete          ──▶  only if the queue is empty (and in time, for challenges)
                                     atomically mark the attempt completed (a duplicate call gets the same reward)
                                     XP = 10 lesson | 20 unit review | 5 replay | 10 practice | 20 challenge, ×2 with boost
                                     save the skill level, add to daily_activity, update the streak, +1 heart for practice,
                                     unlock any achievement tiers
                                ◀──  reward + fresh AppState
  → "Lesson complete!" screen (frog celebrates), then the streak screen if the streak grew
```

If hearts reach 0 the answer response says `failed: true` and the player shows the out-of-hearts screen. Quitting calls `/lessons/abandon`.

### 7.3 Streak and the day boundary

The learner's timezone is stored on `users` (synced by the browser). "Today" is always `local_today(timezone)`. The first completed lesson of a local day calls `register_lesson_day`. On every request, `apply_missed_days` checks for gaps: one or more missed days use streak freezes if enough are equipped, otherwise the streak resets to 0. Tests move the frozen clock to simulate days.

### 7.4 Hearts

Hearts are never decremented by the browser. A wrong answer triggers a conditional `UPDATE … WHERE hearts > 0`. Regeneration is computed from `hearts_updated_at` whenever the learner is loaded: +1 per full 4 hours, up to 5. A refill costs 350 gems, and each completed practice session gives +1.

---

## 8. Correctness, security and concurrency

| Concern | How it's handled |
| --- | --- |
| Cheating on answers | Answers never leave the server. `public_exercise()` strips them, and exercises must be answered in order. |
| Cheating on rewards | XP, gems and hearts are computed only in services. `extra="forbid"` rejects unknown fields like `xp`. |
| Double clicks / retries | Lesson completion is atomic (`UPDATE … WHERE status='active'`) and stores the reward. Purchases take an idempotency `requestId`. Chest and quest claims are protected by primary keys. The client also deduplicates in-flight calls. |
| Races (two tabs) | Every transaction starts with `BEGIN IMMEDIATE`, so writes for a learner run one at a time. Gem and heart changes use conditional updates (`gems >= price`, `hearts > 0`), so they can't go negative. |
| Duplicate lesson starts | React runs page effects twice in development, so a lesson is started twice. A second start of the same lesson within 10 s, before any answer, returns the same session instead of replacing it. Without this, the page could keep a cancelled session and every answer would fail with `409 LESSON_NOT_ACTIVE`. If an answer still hits an inactive session (e.g. the lesson was opened in another tab), the player restarts the lesson. |
| Timed challenge | The deadline is checked on the server (`started_at + 90 s + 3 s grace`) for both answers and completion. The browser's countdown is only for display. |
| Error leakage | Unhandled exceptions are logged on the server and return a generic `INTERNAL_ERROR`. |
| Input validation | Pydantic validates types and lengths. Voice uploads are capped at 3 MB and text-to-speech text at 200 characters. |
| Overload / abuse (`core/limits.py`) | **Rate limits:** 300 requests/min per visitor for the API, 20 recordings/min and 60 new speech clips/min per visitor (`429 RATE_LIMITED`). **Size limits:** oversized requests are cut off while still uploading (`413`). **Concurrency:** one Whisper and two Piper jobs at a time, others wait up to 15 s then get `503 …_BUSY`. **Disk:** the speech cache is capped at 200 MB and deletes the least recently used files. |
| Frontend crashes | `app/error.tsx` and `app/global-error.tsx` show a "Something went wrong · Try again" screen instead of a blank page. Voice "busy" errors show a retry message plus the typing fallback. |
| Voice privacy | Recordings are written to a temporary file only while Whisper reads them, then deleted; nothing is logged or stored. With server recognition no audio leaves your server. If the server has no Whisper model, Chrome's built-in recognition is used, and Chrome sends audio to Google. |

---

## 9. Testing

- **Backend, pytest, 75 tests** (`cd backend && .venv/bin/python -m pytest -q`). They cover:
  - **content:** the seeded course matches the seed file;
  - **path:** unlocking, locked nodes rejected, chests not blocking;
  - **answer checking:** every exercise type, typos, accents, invalid payloads;
  - **completion:** duplicate and concurrent completion, XP values, replay and practice;
  - **hearts:** loss, regeneration, limits;
  - **gems:** purchases, insufficient gems, idempotent and concurrent purchases, boost expiry;
  - **streak:** streaks and freezes across a local-midnight boundary in another timezone;
  - **gamification:** quests, chests, achievements, the league and weekly promotion;
  - **timed challenge:** finishing in time, a late answer and a late completion;
  - **data safety:** the German-only migration, persistence across a restart;
  - **voice:** a real text-to-speech → speech-to-text round trip, when the models are installed.
- **Frontend:** `npx tsc --noEmit`, `npm run lint` and `npm run build` are all clean.
- **Browser, Playwright, 88 checks**, run against a production build and a separate test database during development. They cover:
  - the landing page and its links;
  - path geometry;
  - the full lesson loop, chests, the shop, practice and the timed challenge;
  - persistence after reload;
  - the mascot's states and reduced motion;
  - voice fallbacks;
  - the API-down state.

---

## 10. Requirements coverage

| Requirement | Where |
| --- | --- |
| Learning path, locked/available/completed, rings and crowns | `LearningPath.tsx`, `PathNode.tsx` ← `progress_service.path_status` |
| Top bar: streak, XP, hearts, gems | `StatsBar.tsx` |
| Exercise types: multiple choice, word bank, match, fill in the blank, typing (+ listen, speak) | `exercises.tsx` ← `exercise_service` |
| Feedback bar, progress bar, hearts, failure | `LessonPlayer.tsx`, `screens.tsx` ← `lesson_service.answer` |
| XP and skill progress on completion | `lesson_service.complete` |
| Streak (testable day logic) | `streak_service`, `core/clock.py` |
| Leaderboard | `leaderboard_service`, `pages/Leaderboard.tsx` |
| Hearts regeneration and refill | `hearts_service`, shop |
| Daily goal indicator | XP popover in `StatsBar.tsx`, daily quest |
| Everything saved per user | SQLite tables in §4 |
| Seeded content and a learner with progress | `seed.py`, `courses.json` |
| Profile with stats and achievements | `pages/Profile.tsx` ← `GET /me`, `GET /me/achievements` |
| Mascot, animations, modals, toasts, celebrations | `Mascot.tsx`, `ui/primitives.tsx`, `screens.tsx` |
| Placeholders | Subscription ("Max" coming soon), friends search, more languages ("Coming soon") |
| Bonus | Audio, achievements, real league, timed challenge, dark mode, responsive layout |

---

## 11. Design decisions and trade-offs

- **Server-authoritative game.** It costs a request per answer, but it prevents cheating and keeps one source of truth.
- **The whole state is returned after every change.** Responses are slightly larger, but the client stays very simple: replace the cache and re-render.
- **SQLite with `BEGIN IMMEDIATE`.** It's simple to set up and deploy, and serializing writes is fine for one learner per request. For many concurrent users, Postgres would be the next step. SQLAlchemy and Alembic make that a configuration change plus a migration review.
- **No authentication.** The brief allows one default learner. Every request resolves to the demo learner in `deps.current_learner`. Adding auth means replacing that one dependency with token-based user lookup, and every service already takes a `user` argument.
- **Game rules in code, not in the database.** Rules are versioned and reviewed with the code. The database stores only facts about learners.
- **Original visual identity.** The layout and interactions follow Duolingo's patterns, but the frog mascot, icons and artwork are original, as the brief's original-work rule requires.
- **Voice runs locally and for free.** Piper and Whisper work in every browser (including Brave and Firefox) without paid APIs. They're optional, and the app falls back to browser engines.
