# LingoLeap

A Duolingo-inspired **English → German** learning app: a public landing page, a learning path, 9 exercise types, XP, hearts, streaks, gems, quests, a weekly league, achievements, text-to-speech, pronunciation practice and Leapy, an animated frog companion.

English is the interface language: instructions, hints, translations and grammar tips are in English, and the learner practises German.

| Part | Stack |
| --- | --- |
| `frontend/` | Next.js 16 (App Router, Cache Components), React 19, TypeScript, Tailwind CSS v4 |
| `backend/` | Python 3.12, FastAPI, SQLAlchemy 2, Alembic, Pydantic 2, SQLite |
| Voice | Browser Web Speech API, plus free local server engines: Piper (TTS) and faster-whisper (STT). No paid service. |

> **Demo mode:** there is no login. Every request acts as one built-in demo learner, marked as a demo account in the API and the UI. The other league members and friends are seeded, **simulated** demo accounts and are labeled "demo".

> 📘 For a walkthrough of every backend and frontend file and how they connect, see **[REPORT.md](REPORT.md)**.

## Fast setup (about 3 minutes)

**You need:** Python 3.12 and Node.js 20 or newer. [`uv`](https://docs.astral.sh/uv/) is optional but makes the install much faster. No database server is needed: SQLite creates `backend/lingoleap.db` by itself.

**Terminal 1: backend** → http://localhost:8000 (API docs at `/docs`)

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

Open **http://localhost:3000** for the landing page, then click **Start learning**, or go straight to **http://localhost:3000/learn**.

That's all. On first start the backend creates the database tables, loads the German course and creates a demo learner with some progress. Restarting never duplicates data or resets your progress.

**Windows:** use `.venv\Scripts\python` instead of `.venv/bin/python` (and `.venv\Scripts\pip` instead of `.venv/bin/pip`).

### Optional

| What | Command |
| --- | --- |
| Free local voice models: German voice + speech recognition, ~205 MB | `cd backend && .venv/bin/python -m app.voice_setup` |
| Backend settings | `cp backend/.env.example backend/.env` (database path, CORS origins, Whisper model) |
| Backend URL for the frontend (default `http://localhost:8000`) | `cp frontend/.env.example frontend/.env.local` |
| Run the migrations and seed by hand | `cd backend && .venv/bin/python -m alembic upgrade head && .venv/bin/python -m app.database.seed` |
| Start over with fresh demo data | Stop the backend, delete `backend/lingoleap.db*`, then start it again |

### If something goes wrong

| Symptom | Fix |
| --- | --- |
| The app says **"Can't reach the LingoLeap server"** | The backend isn't running, or isn't on port 8000. Check http://localhost:8000/health |
| `Address already in use` | Another process uses the port: `fuser -k 8000/tcp` (or `lsof -i :8000` and kill it) |
| `bad interpreter` / `No such file` when running `.venv/bin/...` | The virtualenv was created in another folder. Run `rm -rf .venv` and repeat the backend steps |
| No sound in speaking/listening exercises | Run the optional voice setup (Brave and Linux browsers have no built-in voices) |

## Tests

```bash
cd backend && .venv/bin/python -m pytest -q      # 75 backend tests
cd frontend && npx tsc --noEmit && npm run lint && npm run build
```

## Frontend

| Route | What |
| --- | --- |
| `/` | Public landing page (static, no API calls): hero, how it works, features, about, call to action, footer |
| `/privacy`, `/terms` | Short static pages |
| `/learn` | Learning path (the app's home). The top bar shows the course, streak, XP (with the daily-goal ring), gems and hearts |
| `/practice`, `/sounds`, `/leaderboard`, `/quests`, `/shop`, `/profile`, `/settings` | App pages |
| `/lesson/[lessonId]` | Lesson player |

- **Learning path** (`components/learn/`): every node sits in the same 104 px slot with a 72 px circle and a 7 px 3D edge. Nodes are positioned on a uniform 120 px vertical step along a sine swing, with a dotted track that turns green where completed. States: completed (green + check), active (green + level ring + pulse + "Start"), locked (grey), chest, and trophy (gold when done).
- **Leapy** (`components/Mascot.tsx`): one SVG with CSS-animated parts. It handles idle bob, blinking, sleeping on locked units, waving hello on `/learn`, pointing at the lesson you pick, celebrating progress and finished lessons, and a hover wiggle. Tapping it gives a German phrase with the English. The animations are transform-only and turn off with `prefers-reduced-motion` and with the Animations setting.

## Architecture

```
Components ── store actions (frontend/lib/store.ts) ── API client (frontend/lib/api.ts)
                                                             │  REST / JSON (camelCase)
FastAPI routers ── services (all game rules) ── SQLAlchemy ── SQLite
```

- **The server is the single authority** on correctness, XP, hearts, gems, streaks and progression. The browser never computes rewards and never receives answers.
- The client store is a cache of `GET /me`. Every mutating endpoint returns the fresh learner state, which replaces the cache.
- Course content lives only in SQLite, seeded from `backend/app/database/seed_data/courses.json`. There is one course, German (`de`), with 5 units (35 path nodes).
- The only thing stored in `localStorage` is the theme preference (`lingoleap:prefs`), so the page can paint in the right theme before the API responds.

### Lesson flow

1. `POST /lessons/start` generates the exercises on the server (`exercise_service.py`) and stores them **with answers** in `lesson_attempts`. The response contains them **without** answers.
2. `POST /lessons/answer` is called for each exercise. The server checks the answer, deducts a heart for a wrong answer (except in practice), puts the exercise back at the end of the queue and records the mistake.
3. `POST /lessons/complete` is only accepted once the queue is empty. XP is calculated on the server. The call is idempotent: repeating it, even concurrently, returns the same reward without paying it twice.

### Game rules (`backend/app/core/constants.py`)

| Rule | Value |
| --- | --- |
| XP | lesson 10 · unit review (trophy) 20 · replay of a completed node 5 · practice 10 · timed challenge 20 · ×2 with boost |
| Timed challenge | 10 exercises (no audio) in 90 s. No hearts lost. The **server** rejects answers and completion after the deadline (+3 s latency grace) with `409 TIME_UP` |
| Hearts | max 5, −1 per wrong answer (not in practice), +1 every 4 h (elapsed time), refill 350 gems, +1 per completed practice session |
| Streak | first lesson of the learner's **local** day: +1 if the previous active day was yesterday, otherwise reset to 1. Missed days use streak freezes (200 gems, max 2). |
| Daily quests | reach the daily goal (+10 gems), 2 lessons (+15), 5 in a row (+20). Rewards are gems, as in the original UI. Quests reset at the learner's local midnight. |
| Chests | 20–30 gems, claimable once (primary key on `(user, node)`) |
| League | 30 members, top 12 promoted, bottom 5 demoted. Weekly XP counts from Monday in the learner's timezone. Results are settled when a new week starts. |
| Path | completed → first unfinished lesson is active → the rest are locked. Chests never block. Locked nodes can't be started. |

### Data model (SQLite)

| Group | Tables |
| --- | --- |
| Content (seeded) | `courses`, `units`, `path_nodes`, `vocab`, `sentences`, `sentence_alternatives`, `guide_tips`, `course_sounds` |
| Learner | `users` (incl. timezone, hearts, gems, streak, league), `user_settings`, `enrollments`, `node_progress`, `chest_claims` |
| Activity | `lesson_attempts`, `daily_activity` (one row per learner per local date), `quest_claims`, `mistakes`, `purchases` (idempotency keys), `user_achievements`, `follows` |

IDs match the frontend: course `de`, units `de-u1`, nodes `de-u1-n4`.

#### Entity-relationship diagram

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

Design notes:

- **Composite primary keys enforce the game rules.** `chest_claims (user, node)` means a chest can only be opened once, `quest_claims (user, quest, date)` means once per day, and `user_achievements (user, achievement, tier)` means each tier unlocks once.
- **CHECK constraints guard the limits:** gems ≥ 0, hearts 0–5, freezes 0–2, a valid node kind, and a daily goal of 10, 20, 30 or 50.
- **`daily_activity` is the single source** for the streak calendar, the XP chart, weekly league XP and daily quests.
- **A lesson attempt keeps the answers on the server.** The client only ever receives the answer-free copy.
- **Fixed rules aren't tables:** quests, shop items, leagues and achievement definitions are versioned in `backend/app/core/constants.py`. Timestamps are epoch milliseconds (UTC). Calendar dates are `YYYY-MM-DD` in the learner's timezone.

### API

Full interactive docs are at `http://localhost:8000/docs`.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Liveness + DB check |
| GET | `/courses` (`?detail=true`) | Course list / all content |
| GET | `/courses/{id}` | One course with units, nodes, vocab, sentences, tips, sounds |
| GET / PATCH | `/me` | Learner state (the `AppState` the UI renders) / profile + timezone |
| PATCH | `/me/settings` | Theme, sound, animations, motivational, listening, speaking, daily goal |
| POST / DELETE | `/me/courses`, `/me/courses/{id}` | Enroll + switch course / unenroll |
| POST | `/me/reset` | `{"mode": "blank" \| "demo"}` |
| GET | `/me/progress/{course}`, `/me/learning-path/{course}` | Levels, claimed chests, node status |
| POST | `/lessons/start`, `/lessons/answer`, `/lessons/complete`, `/lessons/abandon` | Lesson engine |
| POST | `/me/hearts/lose`, `/me/hearts/practice` | Heart operations |
| POST | `/shop/purchase` | `refill` / `freeze` / `boost`, optional `requestId` for idempotency |
| POST | `/chests/{node}/claim` | Open a chest |
| GET / POST | `/quests`, `/quests/{id}/claim` | Daily quests |
| GET | `/leaderboard` | Weekly league (`simulated: true`) |
| GET | `/achievements`, `/me/achievements` | Definitions / learner progress |
| GET | `/voice/capabilities`, `/voice/languages` | Installed server voice engines / TTS language per course |
| GET | `/voice/tts?text=&lang=&slow=` | Speech audio (WAV, cached) from Piper / espeak-ng |
| POST | `/voice/transcribe` (multipart `audio`, `lang`) | Whisper transcription of a short recording |
| POST | `/voice/pronunciation` | Score a transcript against expected text |

Errors always have the shape `{"error": {"code": "NODE_LOCKED", "message": "…"}}` with a matching HTTP status (400, 403, 404, 409, 422 or 500). Internal exception details are never sent to the client.

## Voice

Everything runs locally and for free. No paid API is used, and no audio leaves your machine.

| | First choice | Fallback (used when the browser can't) |
| --- | --- | --- |
| **Speech output** | Browser voice for the course language (exact region → same language, never English) | **Piper** neural voices on the server (`GET /voice/tts`), else `espeak-ng` |
| **Speech input** | **Whisper** on the server: the browser records with `MediaRecorder` (`POST /voice/transcribe`) | Browser `SpeechRecognition` (Chrome/Edge) |

Why the server engines exist: Brave blocks Google's recognition service ("speech service unavailable"), Firefox has no recognition at all, and Brave/Chromium on Linux ship without TTS voices. With the server engines, speaking and listening work in every browser.

Set up the models once (about 205 MB in `backend/voice_models/`, git-ignored):

```bash
cd backend && .venv/bin/python -m app.voice_setup   # Piper German voice + Whisper "base"
```

`GET /voice/capabilities` reports what's installed. Without the models, the app still works with browser engines only and explains what's missing.

- **Listening exercises** play the sentence in the course language with normal and slow replay. If listening is off, they become translation exercises.
- **Speaking:** there's a "Speak this sentence" exercise, a *Pronunciation practice* session on the Practice page, and a "Say it yourself" sentence check on the Sounds page. The microphone is requested only when you tap it, and it's released when you stop, leave the screen or switch tabs. Recordings are capped at 8 s and aren't stored. Denied permission, no microphone, silence and unavailable services each show an explanation with a "type instead" fallback.
- **Scoring** compares characters, ignoring accents and punctuation, against the best-matching part of what you said, so repeats and filler words are fine. A match of 75% or more passes. **It's approximate practice feedback, not a pronunciation assessment, so misses never cost hearts.** Whisper is reliable on short sentences but often mishears a single isolated word, so the app always asks learners to say sentences.

## Testing coverage

- **Automated, backend (pytest, 75 tests):** timed challenge deadline (in time, late answer, late completion), the German-only migration, voice endpoints, including a real Piper→Whisper round trip; course content against the original source, path progression, locked nodes, correct, wrong, skipped and invalid answers, matching completeness, duplicate and concurrent completion, XP values, practice and replay, heart deduction, regeneration and limits, purchases, insufficient gems, idempotent and concurrent purchases, boost expiry, streaks and freezes, local-midnight boundary in another timezone, quests, chests, achievements, leaderboard and weekly promotion, restart persistence, invalid payloads.
- **Automated, browser (Playwright, run during development, not committed):** 88 checks against a production build and a separate test database. These cover:
  - the landing page: links, CTAs, no API calls, no horizontal scroll at 390/820px;
  - German only: no Spanish/French anywhere, English instructions;
  - path geometry: every slot 104×104, every circle 72×72, centred icons and ring, uniform 120px spacing;
  - path progression: locked nodes refused in the UI and by the server (403), completing a node unlocks the next one, chests;
  - the full lesson flow with server-validated answers, plus XP, hearts, streak, mistakes, practice, shop and persistence after reload;
  - crowns per skill, the timed challenge (finished in time for +20 XP, and time running out with a fake clock), XP and daily goal in the top bar, coming-soon languages;
  - every mascot state (greeting, blink, sleep, pointing, hover, tap, celebration) and both reduced-motion paths;
  - German TTS voice choice and fallbacks, speech recognition in `de-DE`, and the API-down state.
- **Real audio pipeline (Playwright, development only):** Chromium with a *fake microphone device* fed a Piper-generated WAV. Recording, upload, Whisper transcription, scoring, and Piper playback in a browser with no voices were all verified.
- **Not tested:** a real human voice through a real microphone. Recognition accuracy for real speakers and accents may differ from synthetic speech.

## Deployment

The two apps deploy separately. Production settings come from environment variables only: no code changes are needed.

**Backend** (Render, Railway, Fly.io or any VM). Use Python 3.12 (`backend/.python-version`) and set the root directory to `backend`.

| Setting | Value |
| --- | --- |
| Build command | `pip install -r requirements.txt` (add `&& python -m app.voice_setup` for server voices) |
| Start command | `uvicorn app.main:app --host 0.0.0.0 --port $PORT --proxy-headers --forwarded-allow-ips='*'` (migrations and the seed run on startup). The proxy flags make rate limits apply per visitor instead of to the host's proxy |
| `LINGOLEAP_DATABASE_URL` | `sqlite:////data/lingoleap.db` on a **persistent disk/volume**, otherwise progress resets on every deploy |
| `LINGOLEAP_CORS_ORIGINS` | Your frontend URL, e.g. `https://lingoleap.vercel.app` |
| `LINGOLEAP_WHISPER_MODEL` | `base`, or `""` on small instances (speech recognition then uses the browser's engine) |

**Frontend** (Vercel). Set the root directory to `frontend`, use the default Next.js settings, and set `NEXT_PUBLIC_API_URL` to the backend URL. The variable is read at build time, so redeploy after changing it.

**Protection for public traffic** (all adjustable with environment variables, see `backend/.env.example`):

| Protection | Default |
| --- | --- |
| API rate limit per visitor (IP) | 300 requests/min → `429 RATE_LIMITED` with `Retry-After` |
| Speech recognition per visitor | 20 recordings/min |
| Newly generated speech audio per visitor | 60/min (replaying cached audio is free) |
| Heavy voice jobs at the same time | 1 transcription, 2 speech generations; others wait up to 15 s, then `503 …_BUSY` |
| Request size | 64 KB JSON, ~3 MB audio → `413 PAYLOAD_TOO_LARGE` (checked while the upload streams in) |
| Speech audio cache on disk | 200 MB, least recently used files deleted first |
| Crash screens | Frontend error boundaries (`app/error.tsx`, `app/global-error.tsx`) instead of a blank page |

The limits are kept in memory per process, which is right for a single instance. With several instances behind a load balancer, each instance counts separately.

Check the deployment with `GET /health` on the backend, then open the frontend: `/` is the landing page and `/learn` the app.

## Migrating an existing database

Alembic revision `b7d41e2c9a10` retires Spanish and French:

1. Every learner on them is enrolled in German and switched to it.
2. Their course-specific history (lesson attempts, mistakes, node progress, chest claims) and content are deleted, children first, so no rows are orphaned.

Account-wide progress (total XP, gems, streak, daily activity, achievements) is kept. The seed also removes any course that is no longer in `courses.json`. The deleted history can't be restored by a downgrade, so back up `backend/lingoleap.db` first if you need it.

## Assumptions

- **One logged-in learner.** There is no authentication: every request acts as the seeded demo learner. "Log in" on the landing page only explains this.
- **One seeded language.** German, for English speakers, with 5 units and 35 path nodes. English, Spanish, French, Italian, Japanese and Portuguese are shown as **Coming soon**: in the course menu, in Settings and on the landing page. They're display-only, with no content or API.
- **Simulated social features.** The other 29 league members and the friends are seeded demo accounts, labelled "demo". Find friends is a placeholder.
- **Mocked purchases.** Gems are earned in the game, and "Max" (subscription) is a Coming soon modal.
- **Calendar days are the learner's local days**, using the browser's timezone, which is synced to the server. In tests, time is frozen and moved forward with `app.core.clock.set_now` to simulate days.
- **Voice is optional.** Pronunciation scoring is approximate practice feedback and never costs hearts.

## Known limitations

- No authentication: a single demo learner, by design for this MVP. The landing page's "Log in" button only explains this.
- League rivals and friends are simulated, seeded accounts. Their weekly XP is generated deterministically and stored in `daily_activity`.
- Speech recognition is approximate: Whisper "base" on CPU, about 1–2 s per sentence, weak on single isolated words.
