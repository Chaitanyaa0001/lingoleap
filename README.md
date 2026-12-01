# LingoLeap 🐸

**Learn German. One leap at a time.**

LingoLeap is a Duolingo-style web app for **English speakers learning German**. Learners follow a path of units and skills and play short lessons made of interactive exercises. They earn XP, keep a streak, lose and regain hearts, collect gems, climb a weekly league and unlock achievements, with Leapy, an animated frog, cheering them on.

| | |
| --- | --- |
| 🌐 **Live demo** | _add your deployed URL here_ |
| 📦 **Repository** | https://github.com/Chaitanyaa0001/lingoleap |
| 📘 **Technical report** | [REPORT.md](REPORT.md): a file-by-file walkthrough of the backend, the frontend and how they connect |

> **Demo mode:** there is no login. Every request acts as one built-in learner who already has some progress. The other league members and friends are seeded, simulated accounts labelled "demo".

---

## Contents

1. [Features](#features)
2. [Tech stack](#tech-stack)
3. [Quick start](#quick-start)
4. [Project structure](#project-structure)
5. [Architecture](#architecture)
6. [How a lesson works](#how-a-lesson-works)
7. [Game rules](#game-rules)
8. [Database schema](#database-schema)
9. [API overview](#api-overview)
10. [Voice](#voice)
11. [Security and robustness](#security-and-robustness)
12. [Testing](#testing)
13. [Configuration](#configuration)
14. [Deployment](#deployment)
15. [Assumptions](#assumptions)
16. [Known limitations](#known-limitations)
17. [Requirements checklist](#requirements-checklist)

---

## Features

**Learning path**
- 5 German units with 35 skills: lessons, stories, listening, treasure chests and unit reviews (trophies).
- Locked, available and completed states. A progress ring shows the current skill, and crowns count finished levels.
- A sticky unit banner, a guidebook with phrases, vocabulary and grammar tips, a unit overview, and a "jump to current lesson" button.

**Lesson player**
- 9 exercise types:
  - multiple choice with pictures, and choosing the meaning;
  - word-tile translation in both directions;
  - listen and tap what you hear;
  - match pairs;
  - fill in the blank;
  - type the answer (missing accents and small typos are forgiven);
  - speak the sentence.
- A green or red feedback bar right after **Check**, a progress bar, combo streaks, keyboard shortcuts (`1`–`9`, `Enter`), skip, and quitting with confirmation.
- Hearts: a wrong answer costs one heart, and that exercise comes back at the end. Running out shows the out-of-hearts screen (refill with gems, or practise).
- When you finish: XP, time and accuracy cards, confetti, the frog celebrating, and a streak screen if your streak grew.
- **Timed challenge:** 10 exercises in 90 seconds for +20 XP. The server enforces the deadline.

**Gamification**
- XP with a daily-goal ring in the top bar. Streaks follow the learner's local calendar, and streak freezes cover missed days.
- Hearts come back over time (+1 every 4 h), with a gem refill, or by practising.
- Gems and a shop (heart refill, streak freeze, 2× XP boost), daily quests and a monthly challenge.
- Treasure chests, a weekly league of 30 players with promotion and demotion, and tiered achievements.

**Pages**
- A landing page, Learn, Practice (with your past mistakes), Sounds, Leaderboard, Quests, Shop, Profile (stats, weekly XP chart, achievements, friends) and Settings.

**Experience**
- Leapy the frog idles, blinks, waves hello, points at the lesson you pick, celebrates, sleeps beside locked units and wiggles when you hover over it. All of this stops if you've asked for reduced motion.
- Modals, toasts and confetti. Dark, light or system theme. Works on phones, tablets and desktops.
- Crash screens instead of blank pages. Other languages are shown as **Coming soon**.

**Voice (optional, free, runs locally)**
- Speech output from a German voice, and speech recognition for speaking exercises. Works in every browser via local engines (Piper, Whisper) or the browser's built-in ones.

---

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | **Next.js 16** (App Router), **React 19**, **TypeScript**, **Tailwind CSS v4** |
| Backend | **Python 3.12**, **FastAPI**, **Pydantic 2**, **SQLAlchemy 2**, **Alembic** |
| Database | **SQLite** (one file, created automatically) |
| Voice | Browser Web Speech API; **Piper** (text-to-speech) and **faster-whisper** (speech-to-text) on the server, both free |
| Testing | **pytest** (backend). Playwright browser checks were run during development and aren't included in the repo |

---

## Quick start

**Requirements:** Python 3.12 and Node.js 20 or newer. No database server is needed. [`uv`](https://docs.astral.sh/uv/) is optional but installs much faster.

**Terminal 1: backend** → http://localhost:8000 (interactive API docs at http://localhost:8000/docs)

```bash
cd backend
python3.12 -m venv .venv                          # or: uv venv --python 3.12 .venv
.venv/bin/pip install -r requirements.txt         # or: uv pip install -r requirements.txt --python .venv/bin/python
.venv/bin/python -m uvicorn app.main:app --reload --port 8000
```

**Terminal 2: frontend** → http://localhost:3000

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:3000** and click **Start learning**, or go straight to **http://localhost:3000/learn**.

On first start, the backend creates the database tables, loads the German course and creates the demo learner with some progress. Restarting never duplicates data or resets progress.

**Windows:** use `.venv\Scripts\python` and `.venv\Scripts\pip` instead of `.venv/bin/python` and `.venv/bin/pip`.

### Optional

| What | Command |
| --- | --- |
| Free local voice models (German voice + speech recognition, ~205 MB) | `cd backend && .venv/bin/python -m app.voice_setup` |
| Backend settings | `cp backend/.env.example backend/.env` |
| Backend URL used by the frontend (default `http://localhost:8000`) | `cp frontend/.env.example frontend/.env.local` |
| Run migrations and seed by hand | `cd backend && .venv/bin/python -m alembic upgrade head && .venv/bin/python -m app.database.seed` |
| Start over with fresh demo data | Stop the backend, delete `backend/lingoleap.db*`, start it again |
| Reset or reload the demo from the app | Settings → **Reset progress** / **Load demo progress** |

### Troubleshooting

| Symptom | Fix |
| --- | --- |
| The app says **"Can't reach the LingoLeap server"** | The backend isn't running, or isn't on port 8000. Check http://localhost:8000/health |
| `Address already in use` | Another process is using the port: `fuser -k 8000/tcp` (or find it with `lsof -i :8000`) |
| `bad interpreter` / `No such file` for `.venv/bin/...` | The virtualenv was created in a different folder. Run `rm -rf .venv` and repeat the backend steps |
| No sound in listening or speaking exercises | Run the optional voice setup (Brave and some Linux browsers have no built-in voices) |

---

## Project structure

```
lingoleap/
├── README.md                    this file
├── REPORT.md                    detailed technical walkthrough
├── backend/                     FastAPI application
│   ├── app/
│   │   ├── main.py              app setup: middleware, routers, migrate + seed on startup
│   │   ├── core/                config, game rules (constants), clock, errors, rate/size limits
│   │   ├── database/            engine + sessions, idempotent seed, seed_data/courses.json
│   │   ├── models/              SQLAlchemy tables
│   │   ├── schemas/             Pydantic request/response models (camelCase JSON)
│   │   ├── routers/             HTTP endpoints (thin)
│   │   ├── services/            business logic: lessons, exercises, progress, hearts, streak,
│   │   │                        quests/shop/achievements, leaderboard, learner state, voice
│   │   └── voice_setup.py       downloads the free voice models
│   ├── alembic/                 database migrations
│   ├── tests/                   pytest suite (86 tests)
│   ├── requirements.txt
│   └── .env.example
└── frontend/                    Next.js application
    ├── app/                     routes: / (landing), /learn, /practice, /sounds, /leaderboard,
    │                            /quests, /shop, /profile, /settings, /lesson/[lessonId],
    │                            /privacy, /terms, error screens
    ├── components/
    │   ├── learn/               learning path + path node
    │   ├── lesson/              lesson player, 9 exercise components, end screens
    │   ├── layout/              sidebar, mobile nav, top stats bar, right-column cards
    │   ├── pages/               profile, leaderboard, quests/shop, settings, practice/sounds
    │   ├── landing/             landing-page pieces, footer, legal layout
    │   ├── ui/                  buttons, cards, modals, popovers, toasts, confetti
    │   ├── Mascot.tsx           Leapy the frog (animated SVG + reactions)
    │   └── StateGate.tsx        loading / error gate for learner data
    ├── lib/
    │   ├── api.ts               the only place that calls the backend
    │   ├── types.ts             TypeScript types matching the backend's responses
    │   ├── store.ts             client cache of the learner state + actions
    │   └── media.ts             sound effects, text-to-speech, microphone recording
    └── .env.example
```

---

## Architecture

```
┌──────────────────── FRONTEND (Next.js) ────────────────────┐
│ pages → components → lib/store.ts → lib/api.ts             │
│              ▲                            │ JSON over HTTP │
│              └── re-render ◀── new state  │                │
└───────────────────────────────────────────┼────────────────┘
                                            ▼
┌──────────────────── BACKEND (FastAPI) ─────────────────────┐
│ CORS · rate limit · size limit → routers → services        │
│                                    → models → SQLite       │
└────────────────────────────────────────────────────────────┘
```

**Key principles**

- **The server is the single authority.** The browser never receives correct answers and never calculates XP, hearts, gems, streaks or unlocks. It sends what the learner did and shows what the server returns.
- **Every change returns the full learner state.** Each endpoint that changes data responds with the fresh `AppState`, the same snapshot as `GET /me`. The client's store simply replaces its copy, so the screen can't drift from the database.
- **Layered backend.** Routers only handle HTTP, services hold every rule, and models map tables. Each rule lives in exactly one function.
- **Content lives in the database.** The course is seeded from `backend/app/database/seed_data/courses.json`. The only thing stored in the browser is the theme preference, so the first paint uses the right theme.

### What happens on every request

1. **CORS:** only the configured frontend origins may call the API from a browser.
2. **Rate limit and size limit:** too many requests gets `429`, an oversized body gets `413`.
3. **Router:** Pydantic validates the input and rejects unknown fields (`422`).
4. **Transaction:** `get_db` opens one with `BEGIN IMMEDIATE`, so writes run one at a time.
5. **Learner and upkeep:** `current_learner` loads the learner and catches up on elapsed time:
   - hearts regenerate;
   - missed days use streak freezes or break the streak;
   - a new week settles the league.
6. **Service:** applies the rule with conditional updates, e.g. gems are only taken if `gems >= price`.
7. **Commit:** the changes are saved, and `build_state()` returns the updated state.

Every error has the same shape: `{"error": {"code": "NODE_LOCKED", "message": "…"}}`.

---

## How a lesson works

```
1. POST /lessons/start {lessonId}
   server: skill unlocked? hearts left? → builds exercises from the unit's words and sentences
           → saves them WITH answers in lesson_attempts → returns them WITHOUT answers

2. POST /lessons/answer {attemptId, exerciseId, answer}      (once per exercise)
   server: is this the current exercise? correct?
           wrong → −1 heart (not in practice), exercise moved to the end, mistake saved
   UI: green/red feedback bar, sound, progress bar

3. POST /lessons/complete {attemptId}
   server: every exercise answered (and in time for challenges)?
           → XP, skill level, daily activity, streak, quests, achievements
           → reward saved, so repeating the call never pays twice
   UI: lesson-complete screen → streak screen
```

| Exercise | Learner sends | Server check |
| --- | --- | --- |
| Select (pictures) / Assist (meaning) | option number | equals the stored answer |
| Translate / Listen (word tiles) | list of words | matches the main or an alternative accepted answer, ignoring case and punctuation |
| Fill in the blank | word | exact word |
| Type the answer | text | exact, or accepted with a note for missing accents or 1–2 typos |
| Match pairs | matched pairs | every pair correct |
| Speak | recognised text | fuzzy character match, 75% or more passes (never costs hearts) |

A second "start" for the same lesson within 10 seconds, before any answer, returns the same session. This happens with double clicks, retried requests, or React running effects twice in development.

---

## Game rules

All values live in `backend/app/core/constants.py`.

| Rule | Value |
| --- | --- |
| XP | lesson 10 · unit review 20 · replay of a finished skill 5 · practice 10 · timed challenge 20 · ×2 during a boost |
| Hearts | max 5 · −1 per wrong answer (not in practice) · +1 every 4 h · refill 350 gems · +1 per completed practice |
| Streak | the first lesson of the learner's **local** day adds +1 if the last active day was yesterday, otherwise the streak restarts at 1. Missed days use streak freezes (200 gems each, max 2) |
| Daily goal | 10 / 20 / 30 / 50 XP (Settings), shown as a ring in the top bar |
| Daily quests | reach the daily goal (+10 gems) · 2 lessons (+15) · 5 correct in a row (+20). They reset at local midnight |
| Shop | heart refill 350 · streak freeze 200 · 2× XP boost for 15 min, 100 |
| Chests | 20–30 gems, claimable once |
| League | 30 players · top 12 promoted · bottom 5 demoted · weekly XP from Monday in the learner's timezone |
| Path | finished skills are completed → the first unfinished one is available → the rest are locked. Chests never block the path |
| Timed challenge | 10 exercises in 90 s, no audio, no hearts lost. Late answers or completion get `409 TIME_UP` (3 s grace for latency) |
| Achievements | Wildfire (streak), Sage (XP), Scholar (words), Sharpshooter (perfect lessons), Conqueror (units), Dedicated (lessons), each with several tiers |

---

## Database schema

SQLite with **20 tables** in three groups. Migrations are managed by Alembic (`backend/alembic/versions/`).

| Group | Tables |
| --- | --- |
| **Course content** (seeded, read-only) | `courses`, `units`, `path_nodes`, `vocab`, `sentences`, `sentence_alternatives`, `guide_tips`, `course_sounds` |
| **Learner state** | `users` (profile, timezone, XP, gems, hearts, streak, league), `user_settings`, `enrollments`, `node_progress`, `chest_claims` |
| **Activity and history** | `lesson_attempts`, `daily_activity`, `quest_claims`, `mistakes`, `purchases`, `user_achievements`, `follows` |

IDs are stable and readable: course `de`, unit `de-u1`, skill `de-u1-n3`. Timestamps are epoch milliseconds (UTC). Calendar dates are `YYYY-MM-DD` in the learner's timezone.

### Entity-relationship diagram

```mermaid
erDiagram
    courses ||--o{ units : has
    courses ||--o{ course_sounds : has
    units ||--o{ path_nodes : has
    units ||--o{ vocab : has
    units ||--o{ sentences : has
    units ||--o{ guide_tips : has
    sentences ||--o{ sentence_alternatives : accepts

    users ||--|| user_settings : has
    users ||--o{ enrollments : ""
    courses ||--o{ enrollments : ""
    users ||--o{ node_progress : ""
    path_nodes ||--o{ node_progress : ""
    users ||--o{ chest_claims : ""
    path_nodes ||--o{ chest_claims : ""
    users ||--o{ lesson_attempts : plays
    path_nodes |o--o{ lesson_attempts : "for (null = practice)"
    users ||--o{ daily_activity : "one per local day"
    users ||--o{ quest_claims : ""
    users ||--o{ mistakes : ""
    users ||--o{ purchases : ""
    users ||--o{ user_achievements : ""
    users ||--o{ follows : "follower / followee"

    courses {
        string id PK "de"
        string language
        string tts_lang
        int position
    }
    units {
        string id PK "de-u1"
        string course_id FK
        int section
        int number
        int position
        string title
        string color
    }
    path_nodes {
        string id PK "de-u1-n3"
        string unit_id FK
        int position
        string kind "lesson|story|listen|chest|trophy"
        int levels
    }
    vocab {
        string id PK
        string unit_id FK
        string target
        string english
        string emoji
    }
    sentences {
        string id PK
        string unit_id FK
        string target
        string english
    }
    sentence_alternatives {
        string id PK
        string sentence_id FK
        string lang "english|target"
        string text
    }
    users {
        int id PK
        string username UK
        string timezone
        int xp_total
        int gems "≥ 0"
        int hearts "0–5"
        int hearts_updated_at
        int streak
        string last_active_date
        int streak_freezes "0–2"
        int boost_until
        string league_id
        string active_course_id FK
    }
    user_settings {
        int user_id PK,FK
        string theme
        bool sound
        bool animations
        bool listening
        bool speaking
        int daily_goal "10|20|30|50"
    }
    enrollments {
        int user_id PK,FK
        string course_id PK,FK
        int enrolled_at
    }
    node_progress {
        int user_id PK,FK
        string node_id PK,FK
        int levels_completed
    }
    chest_claims {
        int user_id PK,FK
        string node_id PK,FK
        int gems
    }
    lesson_attempts {
        string id PK
        int user_id FK
        string node_id FK
        string status "active|completed|abandoned"
        json exercises "with answers"
        json queue
        int mistakes
        json reward "idempotent completion"
    }
    daily_activity {
        int user_id PK,FK
        string date PK "learner-local"
        int xp
        int lessons
        int perfect
        bool frozen
    }
    quest_claims {
        int user_id PK,FK
        string quest_id PK
        string date PK
        int reward
    }
    mistakes {
        int id PK
        int user_id FK
        string course_id FK
        string prompt
        string solution
    }
    purchases {
        int id PK
        int user_id FK
        string item
        int price
        string request_id "unique per user"
    }
    user_achievements {
        int user_id PK,FK
        string achievement_id PK
        int tier PK
        int unlocked_at
    }
    follows {
        int follower_id PK,FK
        int followee_id PK,FK
    }
```

### Design decisions

- **Content and learner data are separate.** The course can be re-seeded or extended without touching anyone's progress.
- **Composite primary keys enforce the game rules:**
  - `chest_claims (user, node)`: a chest opens once;
  - `quest_claims (user, quest, date)`: a quest is claimed once per day;
  - `user_achievements (user, achievement, tier)`: each tier unlocks once.
- **CHECK constraints** keep values legal even if the code had a bug: gems ≥ 0, hearts 0–5, freezes 0–2, a valid node kind, and a daily goal of 10, 20, 30 or 50.
- **`daily_activity`** has one row per learner per local day. It is the single source for the streak calendar, the weekly XP chart, league XP and daily quests.
- **`lesson_attempts`** keeps the exercises with their answers on the server, and stores the final reward so completion is idempotent.
- **`purchases.request_id`** is unique per learner, so a retried purchase is only charged once.
- **Fixed rules aren't tables.** Quests, shop items, leagues and achievement definitions are versioned in `constants.py`. Only per-learner progress against them is stored.

---

## API overview

Interactive documentation: **http://localhost:8000/docs**

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Liveness + database check |
| GET | `/courses` (`?detail=true`), `/courses/{id}` | Course list / full content |
| GET · PATCH | `/me` | Full learner state / update profile and timezone |
| PATCH | `/me/settings` | Theme, sound, animations, motivational messages, listening, speaking, daily goal |
| POST · DELETE | `/me/courses`, `/me/courses/{id}` | Enroll / unenroll |
| POST | `/me/reset` | `{"mode": "blank" \| "demo"}` |
| GET | `/me/progress/{course}`, `/me/learning-path/{course}` | Skill levels, claimed chests, skill statuses |
| POST | `/lessons/start`, `/lessons/answer`, `/lessons/complete`, `/lessons/abandon` | Lesson engine |
| POST | `/me/hearts/lose`, `/me/hearts/practice` | Heart operations |
| POST | `/shop/purchase` | `refill` / `freeze` / `boost`, with an optional `requestId` for idempotency |
| POST | `/chests/{node}/claim` | Open a chest |
| GET · POST | `/quests`, `/quests/{id}/claim` | Daily quests |
| GET | `/leaderboard` | Weekly league |
| GET | `/achievements`, `/me/achievements` | Definitions / learner progress |
| GET | `/voice/capabilities`, `/voice/languages` | Installed voice engines / speech language per course |
| GET | `/voice/tts?text=&lang=&slow=` | Speech audio (WAV, cached) |
| POST | `/voice/transcribe` (multipart `audio`, `lang`) | Transcribe a short recording |
| POST | `/voice/pronunciation` | Score a transcript against the expected sentence |

**Error codes the UI reacts to:**

| Code | Meaning |
| --- | --- |
| `NODE_LOCKED` (403) | The skill is locked |
| `OUT_OF_HEARTS` (409) | No hearts left |
| `TIME_UP` (409) | The challenge deadline passed |
| `LESSON_NOT_ACTIVE` (409) | The lesson session was replaced or ended |
| `INSUFFICIENT_GEMS` (409) | Not enough gems for the purchase |
| `RATE_LIMITED` (429) | Too many requests |
| `PAYLOAD_TOO_LARGE` (413) | The request is too large |
| `VALIDATION_ERROR` (422) | The input is invalid |

---

## Voice

| | First choice | Fallback |
| --- | --- | --- |
| **Speech output** | The browser's German voice | **Piper** on the server (`GET /voice/tts`), else `espeak-ng` |
| **Speech input** | **Whisper** on the server: the browser records up to 8 s and uploads it (`POST /voice/transcribe`) | The browser's `SpeechRecognition` (Chrome/Edge) |

The server engines exist because Brave blocks Google's speech service, Firefox has no speech recognition, and Brave/Chromium on Linux ship without voices. With them, listening and speaking work in every browser.

Install the models once (~205 MB in `backend/voice_models/`, not committed):

```bash
cd backend && .venv/bin/python -m app.voice_setup
```

- **Privacy:**
  - Recordings go to a temporary file only while Whisper reads them, then they're deleted. Nothing is logged or stored.
  - With server recognition, no audio leaves your server.
  - If the server has no Whisper model, Chrome's built-in recognition is used, and Chrome sends audio to Google.
- **Microphone:** requested only when you tap it, and released when you stop, leave the screen or switch tabs.
- **When something's wrong:** a denied permission, no microphone, silence or a busy server each show an explanation and a "type instead" box.
- **Scoring** compares characters (ignoring accents and punctuation) with the best-matching part of what was said. It's approximate practice feedback, so a miss never costs hearts. Whisper is weak on single isolated words, so learners always say full sentences.

---

## Security and robustness

| Concern | Protection |
| --- | --- |
| Cheating | Answers never leave the server, exercises must be answered in order, rewards are computed only on the server, and unknown request fields are rejected |
| Double clicks and retries | Lesson completion is atomic and returns the stored reward. Purchases take an idempotency key. Chests and quests are protected by primary keys |
| Two requests at once | `BEGIN IMMEDIATE` runs writes one at a time, and gem and heart changes are conditional, so they can't go negative |
| Flooding | 300 requests/min per visitor (`429` with `Retry-After`) |
| Oversized requests | 64 KB JSON and ~3 MB audio, checked while the upload streams in (`413`) |
| Voice overload | 20 recordings/min and 60 newly generated clips/min per visitor. One transcription and two speech generations run at a time; others wait up to 15 s, then get `503 …_BUSY` |
| Disk usage | The speech cache is capped at 200 MB and deletes the least recently used files first |
| Error leakage | Unexpected exceptions are logged on the server and return a generic `INTERNAL_ERROR` |
| Frontend crashes | `app/error.tsx` and `app/global-error.tsx` show a "Something went wrong · Try again" screen |

The limits are kept in memory for each running server process, which suits a single instance. Every value can be changed through environment variables.

---

## Testing

```bash
cd backend && .venv/bin/python -m pytest -q                       # 86 tests
cd frontend && npm run typecheck && npm run lint && npm run build  # types, lint, production build
```

- **Backend (86 tests):**
  - **path and answers:** path progression and locked skills; checking every exercise type, including typos, accents and invalid input;
  - **completing lessons:** duplicate and concurrent completion, XP values, practice and replays;
  - **hearts and gems:** losing, regenerating and limits; purchases, including insufficient gems and idempotent or concurrent purchases; boost expiry;
  - **streaks:** freezes and the local-midnight boundary in another timezone;
  - **game features:** quests, chests, achievements, and the league with weekly promotion;
  - **timed challenge:** finishing in time, a late answer and a late completion;
  - **robustness:** duplicate lesson starts, rate limits, size limits, the voice queue, the speech-cache cap and the German-only migration;
  - **voice:** a real Piper → Whisper round trip when the models are installed.
- **Browser (91 Playwright checks, run during development, not committed)**, against a production build and a separate test database:
  - the landing page: links and CTAs, no API calls, responsive layout;
  - the learning path: node geometry, locked and unlocked skills, crowns;
  - the full lesson loop, chests, the shop, practice and the timed challenge, plus persistence after reload;
  - every mascot state and reduced motion;
  - voice fallbacks;
  - error states: API down, a 429 message, the crash screen, and the "speech checking is busy" message.
- **Not tested:** a real human voice through a real microphone. Recognition was verified with synthetic speech through a fake microphone.

---

## Configuration

**Backend** (`backend/.env`, prefix `LINGOLEAP_`; see `backend/.env.example`)

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | `sqlite:///<backend>/lingoleap.db` | Database location |
| `CORS_ORIGINS` | `http://localhost:3000,http://127.0.0.1:3000` | Frontend origins allowed to call the API |
| `AUTO_MIGRATE` | `true` | Run migrations + seed on startup |
| `LOG_LEVEL` | `INFO` | Logging |
| `WHISPER_MODEL` | `base` | Server speech recognition (`""` turns it off) |
| `RATE_LIMIT_PER_MINUTE` | `300` | Requests per visitor per minute (`0` = off) |
| `STT_PER_MINUTE` / `TTS_PER_MINUTE` | `20` / `60` | Voice limits per visitor |
| `STT_CONCURRENCY` / `TTS_CONCURRENCY` | `1` / `2` | Heavy voice jobs at once |
| `VOICE_QUEUE_WAIT_SECONDS` | `15` | How long a voice job waits for a free slot |
| `MAX_BODY_KB` / `MAX_UPLOAD_KB` | `64` / `3136` | Request size limits |
| `TTS_CACHE_MAX_MB` | `200` | Speech cache size |

**Frontend** (`frontend/.env.local`)

| Variable | Default | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` | Backend URL (read at build time) |

---

## Deployment

The frontend and backend deploy separately. All production settings come from environment variables.

### 1. Backend (Render, Railway, Fly.io or any VM)

Set the root directory to `backend` and use Python 3.12 (`backend/.python-version`).

| Setting | Value |
| --- | --- |
| Build command | `pip install -r requirements.txt` (add `&& python -m app.voice_setup` for server voices) |
| Start command | `uvicorn app.main:app --host 0.0.0.0 --port $PORT --proxy-headers --forwarded-allow-ips='*'` |
| `LINGOLEAP_DATABASE_URL` | `sqlite:////data/lingoleap.db` on a **persistent disk**, otherwise progress resets on every deploy |
| `LINGOLEAP_CORS_ORIGINS` | Your frontend URL, e.g. `https://lingoleap.vercel.app` |
| `LINGOLEAP_WHISPER_MODEL` | `""` on small or free instances (speaking then uses the browser's recognition) |

The proxy flags in the start command make rate limits apply per visitor rather than to the host's proxy. Migrations and the seed run automatically on startup.

### 2. Frontend (Vercel)

Set the root directory to `frontend`, keep the default Next.js settings, and set `NEXT_PUBLIC_API_URL` to the backend URL. Redeploy after changing it, because it's read at build time.

### 3. Check

Open `https://<backend>/health` and confirm it returns `"status": "ok"`. Then open the frontend: `/` is the landing page and `/learn` is the app. Finish one lesson and refresh the page to confirm progress is saved.

---

## Assumptions

- **One default logged-in learner.** There's no authentication, as the brief allows. Every request acts as the seeded demo learner, and "Log in" on the landing page only explains this.
- **One seeded language.** German for English speakers: 5 units, 35 skills. English, Spanish, French, Italian, Japanese and Portuguese are shown as **Coming soon** (display only).
- **Simulated social features.** The 29 league rivals and the friends are seeded demo accounts labelled "demo". Rival XP is generated deterministically. "Find friends" is a placeholder.
- **Mocked purchases.** Gems are earned in the game, and the "Max" subscription is a Coming soon modal.
- **Local days.** "Today" is the learner's calendar day in the browser's timezone, which is synced to the server. Tests freeze and move time with `app.core.clock.set_now`.
- **Original design.** The layout and interactions follow Duolingo's patterns, but the mascot, icons and artwork are original. No Duolingo assets are used.

---

## Known limitations

- All visitors share the single demo learner (no accounts).
- Rate limits are counted per server process. With several instances, each counts separately.
- For speaking exercises, the browser sends the recognised text, so a determined user could fake it. The impact is low: speaking is practice and never costs hearts.
- Speech recognition is approximate (Whisper "base" on CPU, about 1–2 s per sentence) and weak on single words.
- SQLite is ideal for this scope. For many concurrent users, the next step is PostgreSQL, which needs only a configuration change plus a migration review.

### Migrating an older database

Alembic revision `b7d41e2c9a10` retires the former Spanish and French courses. Learners are moved to German, and course-specific history is deleted children-first, so no rows are orphaned. Account-wide progress (XP, gems, streak, achievements) is kept. Back up `backend/lingoleap.db` first if you need the old history.

---

## Requirements checklist

| Requirement | Status |
| --- | --- |
| Learning path with locked / available / completed states, progress rings and crowns | ✅ |
| Top bar: streak, XP, hearts, gems | ✅ |
| Exercise types: multiple choice, word bank, match pairs, fill in the blank, type the answer | ✅ (+ listen, speak) |
| Feedback bar, progress bar, hearts, failure handling | ✅ |
| XP and skill progress on completion | ✅ |
| Streak with testable day logic | ✅ |
| XP totals and leaderboard | ✅ |
| Heart regeneration, refill and practice | ✅ |
| Daily goal indicator | ✅ |
| Progress saved per user | ✅ |
| Course content in the database, seeded, with a sample learner | ✅ |
| Profile with stats and achievements | ✅ |
| Mascot, animations, modals, toasts, celebrations, settings | ✅ |
| Placeholders: subscription, friends, more languages | ✅ |
| Bonus: audio, achievements, real leaderboard, timed challenge, dark mode, responsive | ✅ |
| README: setup, tech stack, architecture, schema, API, assumptions | ✅ |
