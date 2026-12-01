/**
 * Domain + API types. These mirror the FastAPI response models
 * (backend/app/schemas), which serialize to camelCase.
 */

/** LingoLeap is an English → German course; "de" is the only course. */
export type CourseId = "de";
/** Flags for the live course plus the "coming soon" languages. */
export type FlagCode = CourseId | "us" | "es" | "fr" | "it" | "jp" | "br";

export type UnitColor = "green" | "purple" | "teal" | "blue" | "orange" | "pink";

export type NodeKind = "lesson" | "story" | "listen" | "chest" | "trophy";
export type NodeStatus = "completed" | "active" | "locked";

/* ------------------------------------------------------------------ */
/* Course content  (GET /courses?detail=true)                          */
/* ------------------------------------------------------------------ */

export interface Vocab {
  target: string;
  english: string;
  emoji: string;
}

export interface Sentence {
  target: string;
  english: string;
  altEnglish: string[];
  altTarget: string[];
}

export interface PathNodeDef {
  id: string;
  kind: NodeKind;
  title: string;
  /** How many lessons ("levels") the node contains. Chests have 1. */
  levels: number;
}

export interface GuideTip {
  title: string;
  body: string;
}

export interface UnitDef {
  id: string;
  courseId: CourseId;
  section: number;
  number: number;
  title: string;
  description: string;
  color: UnitColor;
  vocab: Vocab[];
  sentences: Sentence[];
  tips: GuideTip[];
  nodes: PathNodeDef[];
}

export interface SoundDef {
  symbol: string;
  example: string;
  english: string;
}

export interface CourseDef {
  id: CourseId;
  language: string;
  ttsLang: string;
  learners: string;
  units: UnitDef[];
  sounds: SoundDef[];
}

/* ------------------------------------------------------------------ */
/* Exercises: as sent to the browser, WITHOUT answers                  */
/* ------------------------------------------------------------------ */

export type Exercise =
  | { kind: "select"; id: string; prompt: string; options: { label: string; emoji: string }[] }
  | { kind: "assist"; id: string; prompt: string; options: string[] }
  | { kind: "translate"; id: string; source: string; answerLang: "target" | "english"; bank: string[] }
  | { kind: "listen"; id: string; audio: string; bank: string[] }
  | { kind: "match"; id: string; pairs: { target: string; english: string }[] }
  | { kind: "fill"; id: string; before: string; after: string; options: string[]; translation: string }
  | { kind: "type"; id: string; source: string }
  | { kind: "speak"; id: string; text: string; translation: string };

export type ExerciseKind = Exercise["kind"];

export type MatchPair = { target: string; english: string };

/** What the learner submits, depending on the exercise kind. */
export type Answer = number | string | string[] | MatchPair[];

export interface LessonSession {
  attemptId: string;
  lessonId: string;
  courseId: CourseId;
  language: string;
  ttsLang: string;
  mode: string;
  title: string;
  isPractice: boolean;
  isReplay: boolean;
  exercises: Exercise[];
  queue: string[];
  total: number;
  solved: number;
  status: "active" | "completed" | "abandoned";
  /** Timed challenge only: the server rejects answers after this many ms. */
  timeLimitMs: number | null;
}

export interface AnswerResult {
  correct: boolean;
  solution: string;
  note: string | null;
  transcript: string | null;
  score: number | null;
  penalized: boolean;
  skipped: boolean;
  hearts: number;
  failed: boolean;
  queue: string[];
  solved: number;
  total: number;
  combo: number;
  finished: boolean;
}

export interface AchievementUnlock {
  id: string;
  title: string;
  tier: number;
  icon: string;
}

export interface LessonReward {
  xp: number;
  boosted: boolean;
  streak: number;
  streakExtended: boolean;
  dailyGoalReached: boolean;
  heartGained: boolean;
  perfect: boolean;
  accuracy: number;
  durationMs: number;
  achievements: AchievementUnlock[];
}

/* ------------------------------------------------------------------ */
/* Learner state  (GET /me)                                            */
/* ------------------------------------------------------------------ */

export type ThemePref = "system" | "light" | "dark";

export interface Settings {
  theme: ThemePref;
  sound: boolean;
  animations: boolean;
  motivational: boolean;
  listening: boolean;
  speaking: boolean;
  dailyGoal: number;
}

export interface Profile {
  name: string;
  username: string;
  email: string;
  joinedAt: number;
  avatarColor: string;
  status: string | null;
  timezone: string;
}

export interface CourseProgress {
  levels: Record<string, number>;
  claimedChests: string[];
  /** Computed by the server, which is the authority on progression. */
  status: Record<string, NodeStatus>;
  wordsLearned: number;
  unitsCompleted: number;
}

export interface Quest {
  id: string;
  title: string;
  metric: string;
  icon: "bolt" | "target" | "book" | "clock";
  goal: number;
  progress: number;
  reward: number;
  complete: boolean;
  claimed: boolean;
}

export interface League {
  id: string;
  name: string;
  color: string;
  dark: string;
}

export interface LeagueSummary {
  league: League;
  rank: number;
  total: number;
  zone: "promotion" | "safe" | "demotion";
  daysLeft: number;
  promotionSpots: number;
  demotionSpots: number;
}

export interface Friend {
  id: number;
  name: string;
  xp: number;
  avatarColor: string;
  isDemo: boolean;
}

export interface Mistake {
  courseId: CourseId;
  prompt: string;
  solution: string;
}

export type ShopItemId = "refill" | "freeze" | "boost";

export interface AppState {
  user: { id: number; isDemoLearner: boolean };
  profile: Profile;
  settings: Settings;
  activeCourse: CourseId;
  courses: CourseId[];
  progress: Partial<Record<CourseId, CourseProgress>>;
  xp: number;
  weeklyXp: number;
  xpByDay: Record<string, number>;
  gems: number;
  hearts: number;
  maxHearts: number;
  nextHeartAt: number | null;
  streak: number;
  longestStreak: number;
  lastActive: string | null;
  practicedToday: boolean;
  /** Learner-local date (YYYY-MM-DD). */
  today: string;
  activeDays: string[];
  frozenDays: string[];
  streakFreezes: number;
  maxStreakFreezes: number;
  boostUntil: number | null;
  daily: { date: string; xp: number; lessons: number; perfect: number; bestCombo: number; claimed: string[] };
  monthLessons: number;
  stats: { lessons: number; perfect: number; top3: number };
  quests: Quest[];
  league: LeagueSummary;
  social: { following: Friend[]; followers: number };
  shop: { id: ShopItemId; title: string; price: number }[];
  mistakes: Mistake[];
  serverTime: number;
}

/* ------------------------------------------------------------------ */
/* Leaderboard / achievements                                          */
/* ------------------------------------------------------------------ */

export interface LeagueUser {
  id: number;
  name: string;
  xp: number;
  rank: number;
  avatarColor: string;
  avatarEmoji: string | null;
  status: string | null;
  isMe: boolean;
  /** Simulated demo account. */
  isDemo: boolean;
}

export interface Leaderboard {
  league: League;
  leagues: League[];
  leagueIndex: number;
  weekStart: string;
  daysLeft: number;
  promotionSpots: number;
  demotionSpots: number;
  rank: number;
  zone: string;
  users: LeagueUser[];
  simulated: boolean;
}

export interface AchievementProgress {
  id: string;
  title: string;
  metric: string;
  icon: string;
  color: string;
  tiers: number[];
  level: number;
  value: number;
  goal: number;
  description: string;
  maxed: boolean;
}
