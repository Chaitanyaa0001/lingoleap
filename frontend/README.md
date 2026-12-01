# LingoLeap — frontend

Next.js 16 (App Router, Cache Components) + Tailwind CSS v4 frontend for LingoLeap, a gamified English → German learning app inspired by Duolingo's learning experience.

All learner data and course content come from the FastAPI backend in `../backend` (see the root README). Set `NEXT_PUBLIC_API_URL` in `.env.local` (default `http://localhost:8000`).

## Run

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
npm run lint
```

## Features

| Area | What works |
| --- | --- |
| Landing page | `/`: hero with the animated frog, languages (German now, six more coming soon), how it works, features, about, call to action, footer; `/privacy`, `/terms` |
| Learning path | Units with evenly spaced nodes in fixed 104px slots; completed, active and locked states; progress ring; crowns per skill; START bubble; sticky unit banner that changes color as you scroll; claimable chests; guidebook; unit overview; jump-to-current button |
| Lesson player | 9 exercise types: picture select, select meaning, word-bank translate, listen and tap (text-to-speech), match pairs, fill in the blank, free typing (accepts typos and missing accents), speaking (server Whisper or browser speech recognition). Timed challenge: 10 exercises in 90 seconds. Wrong answers are asked again at the end. Keyboard: `1`–`9` to pick, `Enter` to check or continue |
| Lesson end | Lesson-complete screen with XP, time and accuracy cards and confetti; streak celebration; out-of-hearts screen; quit confirmation; lesson review |
| Gamification | XP and daily-goal ring in the top bar, daily goal, streaks with streak freezes, hearts (regenerate over time, refill with gems, earn by practicing), gems, daily and monthly quests, shop, XP boost, Silver League leaderboard with promotion and demotion zones |
| Profile | Stats, weekly XP chart, course progress, tiered achievements, friends |
| Settings | Light, dark or system theme; sound effects; animations; motivational messages; listening and speaking exercises; profile editing; daily goal; course info; reset progress or load demo progress |
| Mascot | Leapy the frog: idle bob, blink, sleep, wave hello, point at the chosen lesson, celebrate progress, hover wiggle, tap for a German phrase. Respects `prefers-reduced-motion` and the Animations setting |
| Courses | German for English speakers. English, Spanish, French, Italian, Japanese and Portuguese are shown as *Coming soon* |
| Responsive | Full sidebar at 1160px and wider, icon sidebar on tablets, bottom tab bar and top stats bar on phones |

## Structure

```
app/
  page.tsx           public landing page (static, no API calls)
  privacy/, terms/   short static pages
  (main)/            sidebar layout: learn, sounds, practice, leaderboard, quests, shop, profile, settings
  lesson/[lessonId]/ full-screen lesson player (node id, "practice", "pronunciation" or "challenge")
components/
  StateGate.tsx      loads learner state + courses from the API (loading / error + retry)
  ui/                Button (3D press), Card, Modal, Popover, Toggle, ProgressBar, Toast, Confetti
  layout/            Sidebar / MobileNav, StatsBar popovers, right-rail cards
  learn/             LearningPath, PathNode (node status comes from the server)
  lesson/            LessonPlayer (server-driven), exercise components incl. SpeakExercise, end screens
  voice.tsx          mic button, pronunciation check, missing-voice notice
  Mascot.tsx         Leapy: animated SVG, speech bubble, companion + reaction hook
  landing/           landing-page islands (hero art, login placeholder), site footer, legal layout
  ComingSoonLanguages.tsx  upcoming languages (menu / settings / landing)
  pages/             page-level client components
lib/
  api.ts             centralized API client (typed, timeouts, ApiError)
  store.ts           cache of GET /me + actions that call the API
  types.ts           API types (mirror backend/app/schemas)
  media.ts           sound effects, text-to-speech (voice selection), speech recognition hook
  display.ts         display-only constants (colors, titles); no game rules
  useFetch.ts        per-section fetching (leaderboard, achievements)
  clock.ts           hydration-safe "now" for countdowns
```

Game rules, answer checking and rewards live only on the server.
