# LingoLeap API (FastAPI + SQLite)

See the [root README](../README.md) for the full picture.

```bash
uv venv --python 3.12 .venv && uv pip install -r requirements.txt --python .venv/bin/python
.venv/bin/python -m app.voice_setup                    # optional: German Piper voice + Whisper (~205 MB)
.venv/bin/uvicorn app.main:app --reload --port 8000   # migrates + seeds on startup
.venv/bin/python -m pytest -q
```

Swagger UI: http://localhost:8000/docs

## Layout

```
app/
  main.py               app factory, CORS, startup migrate + seed
  core/                 config (env), constants (game rules), clock (time + timezones), exceptions
  database/             engine (SQLite, BEGIN IMMEDIATE), Base, idempotent seed + seed_data/courses.json
  models/               SQLAlchemy tables
  schemas/              Pydantic request/response models (camelCase JSON)
  routers/              HTTP layer only
  services/             business logic
    exercise_service    lesson generation + answer checking (single implementation)
    lesson_service      start / answer / complete / abandon
    progress_service    learning-path status
    hearts_service      regeneration, loss, refill
    streak_service      streaks + freezes on the learner's local calendar
    gamification_service quests, chests, shop, achievements, periodic upkeep
    leaderboard_service weekly league, rollover, simulated rivals
    user_service        learner state snapshot, profile, settings, courses, reset
    voice_service       Piper / espeak-ng TTS, faster-whisper STT, pronunciation scoring
  routers/voice.py      /voice/capabilities, /voice/tts, /voice/transcribe (no DB lock while inferring)
  voice_setup.py        downloads the free voice models into voice_models/
alembic/                migrations (b7d41e2c9a10 retires Spanish + French)
tests/                  pytest + TestClient
```

## Configuration (`.env`, prefix `LINGOLEAP_`)

| Variable | Default |
| --- | --- |
| `DATABASE_URL` | `sqlite:///<backend>/lingoleap.db` |
| `CORS_ORIGINS` | `http://localhost:3000,http://127.0.0.1:3000` |
| `AUTO_MIGRATE` | `true` |
| `LOG_LEVEL` | `INFO` |
| `WHISPER_MODEL` | `base` (`""` disables server speech recognition) |

## Data integrity

- Every transaction starts with `BEGIN IMMEDIATE`, so concurrent requests for the learner are serialized.
- Rewards use conditional updates: `gems >= price`, `hearts > 0`, `status = 'active'`. Primary keys prevent duplicate chest and quest claims. Purchases accept an idempotency key (`requestId`).
- Lesson completion is idempotent: the reward is stored on the attempt and returned again on retry.
